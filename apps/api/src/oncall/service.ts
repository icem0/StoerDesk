import { and, asc, eq, gt, inArray, isNotNull, isNull, lt, max, sql } from 'drizzle-orm'

import { loadEffectivePermissions } from '../auth/requirePermission'
import { loadEnv } from '../config/env'
import type { Database } from '../db/client'
import {
  groups,
  oncallPools,
  users,
  oncallShifts,
  oncallSwapRequests,
  outbox,
  type OnCallShiftState,
} from '../db/schema'
import { enqueueOncallOutbox } from '../notifications/outbox'
import { appendOncallEvent } from './events'
import { resolveGroupMemberIds, resolvePoolMemberIds } from './members'
import {
  generateOncallWeekSlots,
  mergeOncallBlocks,
  generateOncallSlots,
  resolveOncallBlocks,
  type OncallBlockPattern,
  type OncallSlot,
  PERMISSIONS,
} from '@stoerdesk/shared'
import { readOncallSettings } from './settings'

type Db = Database['database']

/** A generated slot: a shift of a block carries its pattern, a shift of the
 * continuous plan covers its whole span and has none. */
type GeneratedSlot = OncallSlot & { patterns?: OncallBlockPattern[] }

const CREATABLE_STATES = new Set<OnCallShiftState>(['UNFILLED', 'DRAFT', 'PLANNED', 'DECLINED'])

/** The states whose technician holds the shift and is told of its delete. */
const RELEASE_STATES = new Set<OnCallShiftState>([
  'DRAFT',
  'PLANNED',
  'CONFIRMED',
  'SWAP_REQUESTED',
])
const UPDATABLE_TO = new Set<OnCallShiftState>(['UNFILLED', 'DRAFT', 'PLANNED'])

export class OncallServiceError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'OncallServiceError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

export type CreateShiftInput = {
  poolId: string
  userId?: string | null
  publish?: boolean
  startsAt?: Date
  endsAt?: Date
  createdByUserId?: string | null
}

export type GenerateShiftsInput = {
  poolId: string
  from: Date
  to: Date
  createdByUserId?: string | null
}

export type UpdateShiftPatch = {
  userId?: string | null
  publish?: boolean
}

export type ShiftResult = {
  id: string
  poolId: string
  userId: string | null
  state: OnCallShiftState
  startsAt: Date
  endsAt: Date
}

function toShiftResult(row: {
  id: string
  poolId: string
  userId: string | null
  state: string
  startsAt: Date
  endsAt: Date
}): ShiftResult {
  return { ...row, state: row.state as OnCallShiftState }
}

async function requirePool(database: Db, poolId: string) {
  const [pool] = await database
    .select({
      id: oncallPools.id,
      weeklyWindows: oncallPools.weeklyWindows,
      active: oncallPools.active,
    })
    .from(oncallPools)
    .where(eq(oncallPools.id, poolId))
    .limit(1)

  if (pool === undefined) {
    throw new OncallServiceError(404, 'oncall_pool_not_found', { fields: ['poolId'] })
  }

  return pool
}

async function findShift(database: Db, shiftId: string) {
  const [shift] = await database
    .select({
      id: oncallShifts.id,
      poolId: oncallShifts.poolId,
      userId: oncallShifts.userId,
      state: oncallShifts.state,
      startsAt: oncallShifts.startsAt,
      endsAt: oncallShifts.endsAt,
      confirmedAt: oncallShifts.confirmedAt,
      declinedAt: oncallShifts.declinedAt,
    })
    .from(oncallShifts)
    .where(eq(oncallShifts.id, shiftId))
    .limit(1)

  return shift
}

/**
 * One `oncall.assigned` announcement per shift **and technician**
 * (`ADR-0021`, WP-M14-29): the allocation is already queued while the row of
 * that technician is still `PENDING` or already `SENT`.
 *
 * The target of the row names its technician (`assignedTo`, WP-M23-08): the
 * guard of a reassignment after a decline asks for the row of the *new*
 * technician, so the announcement reaches him. A row without the field — one
 * written before the change — belongs to nobody and blocks nothing.
 */
async function assignedAnnouncementQueued(
  executor: Pick<Db, 'select'>,
  shiftId: string,
  userId: string,
) {
  const rows = await executor
    .select({ state: outbox.state })
    .from(outbox)
    .where(
      and(
        eq(outbox.shiftId, shiftId),
        eq(outbox.eventType, 'oncall.assigned'),
        inArray(outbox.state, ['PENDING', 'SENT']),
        sql`${outbox.target}->>'assignedTo' = ${userId}`,
      ),
    )

  return rows.length > 0
}

/**
 * Creates one shift. Without a technician the slot is `UNFILLED`, with a
 * technician it is `DRAFT`, and with `publish` it is `PLANNED`.
 * Writes one `shift_created` event in the same transaction.
 */
export async function createShift(database: Db, input: CreateShiftInput): Promise<ShiftResult> {
  const { poolId, userId, publish, startsAt, endsAt, createdByUserId } = input

  await requirePool(database, poolId)

  let state: OnCallShiftState

  if (userId === undefined || userId === null) {
    state = 'UNFILLED'
  } else if (publish === true) {
    state = 'PLANNED'
  } else {
    state = 'DRAFT'
  }

  const now = new Date()
  const slotStart = startsAt ?? new Date(now.getTime() + 24 * 60 * 60 * 1000)
  const slotEnd = endsAt ?? new Date(slotStart.getTime() + 7 * 24 * 60 * 60 * 1000)

  // A shift ends after it starts (WP-M46-10).
  if (slotEnd.getTime() <= slotStart.getTime()) {
    throw new OncallServiceError(422, 'oncall_shift_range_invalid', {
      fields: ['startsAt', 'endsAt'],
    })
  }

  return await database.transaction(async (tx) => {
    // A parallel shift of the same pool takes the next free slot (WP-M53-09).
    const [taken] = await tx
      .select({ slot: max(oncallShifts.slot) })
      .from(oncallShifts)
      .where(
        and(
          eq(oncallShifts.poolId, poolId),
          eq(oncallShifts.startsAt, slotStart),
          eq(oncallShifts.endsAt, slotEnd),
        ),
      )
    const slot = taken?.slot === null || taken?.slot === undefined ? 0 : taken.slot + 1

    const [created] = await tx
      .insert(oncallShifts)
      .values({
        poolId,
        userId: userId ?? null,
        state,
        startsAt: slotStart,
        endsAt: slotEnd,
        slot,
        createdByUserId: createdByUserId ?? null,
      })
      .returning({
        id: oncallShifts.id,
        poolId: oncallShifts.poolId,
        userId: oncallShifts.userId,
        state: oncallShifts.state,
        startsAt: oncallShifts.startsAt,
        endsAt: oncallShifts.endsAt,
      })

    if (created === undefined) {
      throw new OncallServiceError(500, 'shift_create_failed', {})
    }

    await appendOncallEvent(tx, {
      shiftId: created.id,
      type: 'shift_created',
      actorUserId: createdByUserId ?? null,
      payload: { poolId, userId: userId ?? null, state },
    })

    if (
      userId !== undefined &&
      userId !== null &&
      !(await assignedAnnouncementQueued(tx, created.id, userId))
    ) {
      await enqueueOncallOutbox(
        tx,
        {
          shift: {
            id: created.id,
            poolId: created.poolId,
            state: created.state,
            startsAt: created.startsAt,
            endsAt: created.endsAt,
          },
          eventType: 'oncall.assigned',
          userId,
        },
        loadEnv(),
      )
    }

    return toShiftResult(created)
  })
}

/**
 * Generates slots for one pool over `[from, to)` using the resolved on-call
 * settings and inserts them idempotently (`ON CONFLICT (pool_id, starts_at,
 * ends_at, slot) DO NOTHING`, WP-M53-09). Returns `{ created, skipped,
 * overlapping }` and never moves an existing slot.
 *
 * WP-M46-09: an inactive pool offers no new slots (§4a.2, `409
 * oncall_pool_inactive`), and a slot of the continuous plan that overlaps an
 * existing shift of the pool with other times is not inserted but counted in
 * `overlapping`.
 */
export async function generateShifts(
  database: Db,
  input: GenerateShiftsInput,
): Promise<{ created: number; skipped: number; overlapping: number }> {
  const { poolId, from, to, createdByUserId } = input

  const pool = await requirePool(database, poolId)

  if (!pool.active) {
    throw new OncallServiceError(409, 'oncall_pool_inactive', { fields: ['poolId'] })
  }

  const settings = await readOncallSettings(database)

  // The window plan (`specs/04-oncall.md` §4a.3.3, ADR-0040) belongs to the
  // pool and creates one shift per duty block; a stored day window of
  // ADR-0035 reads as a block of one day. Without a block the continuous plan
  // of ADR-0011 is the plan.
  //
  // The plan is normalised (`specs/04-oncall.md` §4a.3.4, ADR-0044): blocks
  // with the same daily window on consecutive weekdays become one block, so a
  // pool of the older version creates one shift per week and not one per day.
  const blocks = mergeOncallBlocks(resolveOncallBlocks(pool.weeklyWindows))

  const slots: GeneratedSlot[] =
    blocks.length > 0
      ? generateOncallWeekSlots({ from, to, blocks })
      : generateOncallSlots({
          from,
          to,
          weekStartWeekday: settings.weekStartWeekday,
          startTime: settings.startTime,
          durationDays: settings.durationDays,
        })

  if (slots.length === 0) {
    return { created: 0, skipped: 0, overlapping: 0 }
  }

  return await database.transaction(async (tx) => {
    // The shifts of the pool that touch the span of the new slots. A slot with
    // the same times is the idempotent repetition of an earlier run (skipped
    // by the conflict target below); a slot that only overlaps one is skipped
    // and counted.
    const spanStart = new Date(Math.min(...slots.map((slot) => slot.startsAt.getTime())))
    const spanEnd = new Date(Math.max(...slots.map((slot) => slot.endsAt.getTime())))
    const existing = await tx
      .select({ startsAt: oncallShifts.startsAt, endsAt: oncallShifts.endsAt })
      .from(oncallShifts)
      .where(
        and(
          eq(oncallShifts.poolId, poolId),
          lt(oncallShifts.startsAt, spanEnd),
          gt(oncallShifts.endsAt, spanStart),
        ),
      )

    // The week plan keeps its own rule (ADR-0080, WP-M53-13, later than this
    // package): its weekly shift is added next to a shift of the older plan.
    // The check guards the continuous plan, whose cadence could overlap the
    // shifts of an earlier setting.
    const overlapsExisting = (slot: GeneratedSlot) =>
      blocks.length === 0 &&
      existing.some(
        (shift) =>
          shift.startsAt < slot.endsAt &&
          shift.endsAt > slot.startsAt &&
          !(
            shift.startsAt.getTime() === slot.startsAt.getTime() &&
            shift.endsAt.getTime() === slot.endsAt.getTime()
          ),
      )
    const fresh = slots.filter((slot) => !overlapsExisting(slot))
    const overlapping = slots.length - fresh.length

    if (fresh.length === 0) {
      return { created: 0, skipped: 0, overlapping }
    }

    const inserted = await tx
      .insert(oncallShifts)
      .values(
        fresh.map((slot, index) => ({
          poolId,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          // The week plan makes one slot per week (ADR-0080), so the slot is 0
          // and a second run of the same range finds every slot and creates
          // nothing. Parallel shifts of the same hours are created by hand
          // (WP-M53-09).
          slot: fresh
            .slice(0, index)
            .filter(
              (earlier) =>
                earlier.startsAt.getTime() === slot.startsAt.getTime() &&
                earlier.endsAt.getTime() === slot.endsAt.getTime(),
            ).length,
          state: 'UNFILLED',
          createdByUserId: createdByUserId ?? null,
          // A shift of the week plan carries every block of the plan as its
          // pattern (ADR-0080); a shift of the continuous plan covers its whole
          // span and has none. The single columns keep the first block for the
          // readers of an older version.
          ...(slot.patterns === undefined || slot.patterns.length === 0
            ? {}
            : {
                patternBlocks: slot.patterns,
                weekdays: slot.patterns[0]!.weekdays.join(','),
                dailyStart: slot.patterns[0]!.dailyStart,
                dailyEnd: slot.patterns[0]!.dailyEnd,
              }),
        })),
      )
      .onConflictDoNothing({
        target: [
          oncallShifts.poolId,
          oncallShifts.startsAt,
          oncallShifts.endsAt,
          oncallShifts.slot,
        ],
      })
      .returning({ id: oncallShifts.id })

    return {
      created: inserted.length,
      skipped: fresh.length - inserted.length,
      overlapping,
    }
  })
}

/**
 * Whether the user holds the right of the readiness office (`oncall.admin`).
 * The handover of a confirmed shift belongs to them alone (WP-M23-10).
 */
async function isAdmin(database: Db, userId: string): Promise<boolean> {
  const permissions = await loadEffectivePermissions(database, userId)

  return permissions.includes('oncall.admin')
}

/**
 * Assigns, publishes or reassigns a shift following the §4a.3 transitions:
 * `UNFILLED / DRAFT / PLANNED / DECLINED → DRAFT | PLANNED` and
 * `DRAFT → PLANNED`. Clears `declined_at` on assign/reassign.
 *
 * The handover (WP-M23-10): an admin may reassign a `CONFIRMED` or a
 * `SWAP_REQUESTED` shift — `PLAN.md` §8 and §4a.3 promise it. The shift goes
 * to `PLANNED` with the new technician, so it counts for the coupling again and
 * the new technician has to accept it. The reassign of a `SWAP_REQUESTED`
 * shift cancels the open swap and writes `swap_cancelled` (§4a.3).
 */
export async function updateShift(
  database: Db,
  shiftId: string,
  patch: UpdateShiftPatch,
  actorUserId: string,
): Promise<ShiftResult> {
  const shift = await findShift(database, shiftId)

  if (shift === undefined) {
    throw new OncallServiceError(404, 'oncall_shift_not_found', { fields: ['id'] })
  }

  const fromState = shift.state as OnCallShiftState
  let toState: OnCallShiftState | undefined

  // A staffed shift always names its technician (WP-M46-10): removing the
  // technician makes the shift `UNFILLED` again, whatever it was.
  if (patch.userId === null) {
    toState = 'UNFILLED'
  } else if (patch.userId !== undefined) {
    toState = patch.publish === true ? 'PLANNED' : 'DRAFT'
  } else if (patch.publish === true) {
    toState = 'PLANNED'
  }

  if (toState === undefined) {
    return toShiftResult(shift)
  }

  const staffed = fromState === 'CONFIRMED' || fromState === 'SWAP_REQUESTED'

  // A handover to the technician who already holds the shift changes nothing.
  if (staffed && patch.userId !== undefined && patch.userId === shift.userId) {
    return toShiftResult(shift)
  }

  const nextUserId = patch.userId !== undefined ? patch.userId : shift.userId

  if (toState === 'PLANNED' && nextUserId === null) {
    throw new OncallServiceError(409, 'oncall_shift_unassigned', { shiftId })
  }

  // The technician who declined never gets the shift back silently: the
  // publication of a declined shift needs a new technician.
  if (
    fromState === 'DECLINED' &&
    toState === 'PLANNED' &&
    (patch.userId === undefined || patch.userId === shift.userId)
  ) {
    throw new OncallServiceError(409, 'oncall_shift_invalid_transition', {
      shiftId,
      from: fromState,
      to: toState,
    })
  }

  // The handover of the admin: a confirmed or swapped shift goes back to
  // `PLANNED` with the new technician (WP-M23-10) — it counts for the coupling
  // again and the new technician has to accept it.
  const handover = patch.userId !== undefined && staffed

  if (handover) {
    // The handover belongs to the admin alone (WP-M23-10): the route is
    // guarded by `oncall.admin`, the service checks it again so the rule holds
    // whoever calls the function.
    if (!(await isAdmin(database, actorUserId))) {
      throw new OncallServiceError(403, 'forbidden', { fields: ['shiftId'] })
    }

    // A release (no technician) is the release of ADR-0058: the shift is
    // `UNFILLED` again and the technician learns that his duty is gone.
    toState = patch.userId === null ? 'UNFILLED' : 'PLANNED'
  }

  if (!handover && (!CREATABLE_STATES.has(fromState) || !UPDATABLE_TO.has(toState))) {
    throw new OncallServiceError(409, 'oncall_shift_invalid_transition', {
      shiftId,
      from: fromState,
      to: toState!,
    })
  }

  if (fromState === toState && patch.userId === shift.userId) {
    return toShiftResult(shift)
  }

  return await database.transaction(async (tx) => {
    const [updated] = await tx
      .update(oncallShifts)
      .set({
        state: toState!,
        userId: patch.userId !== undefined ? patch.userId : shift.userId,
        declinedAt:
          patch.userId !== undefined || toState !== 'DECLINED' ? null : (shift.declinedAt ?? null),
        // An assignment of the admin ends the offer to the pool (§4a.11.1).
        ...(patch.userId !== undefined && patch.userId !== null
          ? { offeredAt: null, offeredByUserId: null, offeredGroupId: null }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(oncallShifts.id, shiftId))
      .returning({
        id: oncallShifts.id,
        poolId: oncallShifts.poolId,
        userId: oncallShifts.userId,
        state: oncallShifts.state,
        startsAt: oncallShifts.startsAt,
        endsAt: oncallShifts.endsAt,
      })

    if (updated === undefined) {
      throw new OncallServiceError(404, 'oncall_shift_not_found', { fields: ['id'] })
    }

    await appendOncallEvent(tx, {
      shiftId: updated.id,
      type: 'shift_updated',
      actorUserId,
      payload: {
        from: fromState,
        to: toState,
        userId: patch.userId,
        publish: patch.publish,
      },
    })

    // The handover of a swapped shift cancels the open swap (§4a.3): the swap
    // is answered by the reassignment itself.
    if (handover && fromState === 'SWAP_REQUESTED') {
      await tx
        .update(oncallSwapRequests)
        .set({ status: 'CANCELLED', updatedAt: new Date() })
        .where(
          and(
            eq(oncallSwapRequests.shiftId, updated.id),
            inArray(oncallSwapRequests.status, ['PENDING', 'ACCEPTED']),
          ),
        )

      await appendOncallEvent(tx, {
        shiftId: updated.id,
        type: 'swap_cancelled',
        actorUserId,
        payload: { cancelledByUserId: actorUserId },
      })
    }

    if (
      patch.userId !== undefined &&
      patch.userId !== null &&
      !(await assignedAnnouncementQueued(tx, updated.id, patch.userId))
    ) {
      await enqueueOncallOutbox(
        tx,
        {
          shift: {
            id: updated.id,
            poolId: updated.poolId,
            state: updated.state,
            startsAt: updated.startsAt,
            endsAt: updated.endsAt,
          },
          eventType: 'oncall.assigned',
          userId: patch.userId,
        },
        loadEnv(),
      )
    }

    // The technician who had the shift learns that his duty is gone
    // (`ADR-0058`): the shift goes to another technician. A shift that the
    // technician declined himself is no duty of his — the decline is his own
    // act.
    if (
      patch.userId !== undefined &&
      shift.userId !== null &&
      patch.userId !== shift.userId &&
      fromState !== 'DECLINED'
    ) {
      await enqueueOncallOutbox(
        tx,
        {
          shift: {
            id: updated.id,
            poolId: updated.poolId,
            state: updated.state,
            startsAt: updated.startsAt,
            endsAt: updated.endsAt,
          },
          eventType: 'oncall.released',
          userId: shift.userId,
          release: 'reassigned',
          // Who handed the shift over and where it went (ADR-0068): a
          // technician by name, or back to the pool when nobody has it.
          actorUserId,
          successorUserId: patch.userId,
        },
        loadEnv(),
      )
    }

    return toShiftResult(updated)
  })
}

/**
 * The lock of a shift that started (ADR-0047, ADR-0058), or `undefined` when the
 * shift may be deleted: a confirmed or swapped shift (`state`), a shift that
 * was confirmed at some moment (`confirmed`) and a published shift (`started`).
 */
function startedLock(shift: {
  state: string
  confirmedAt: Date | null
}): 'state' | 'confirmed' | 'started' | undefined {
  if (shift.state === 'CONFIRMED' || shift.state === 'SWAP_REQUESTED') {
    return 'state'
  }

  // The duty the shift held stays part of the history — also when the
  // technician declined afterwards (`confirmed_at` is set then).
  if (shift.confirmedAt !== null) {
    return 'confirmed'
  }

  if (shift.state === 'PLANNED') {
    return 'started'
  }

  return undefined
}

/** Whether the user may delete a locked shift of the past (ADR-0066). */
async function mayDeletePast(database: Db, userId: string): Promise<boolean> {
  const permissions = await loadEffectivePermissions(database, userId)

  return permissions.includes(PERMISSIONS.oncall.deletePast)
}

/**
 * Deletes a shift (ADR-0047, ADR-0058, `specs/04-oncall.md` §4a.3).
 *
 * A shift that **has not started** is released by the delete: the duty of a
 * shift of the future was never held, so every state is deletable — also a
 * confirmed one.
 *
 * A shift that started keeps its place in the history: a confirmed or swapped
 * shift, and every shift that was confirmed at some moment — also when it was
 * declined afterwards, the confirmation stays in the row. A shift that was
 * never confirmed may be deleted even after it started: the office removes the
 * slots that nobody accepted. A `PLANNED` shift that started stays locked,
 * because it counted for the ticket coupling (§4a.6) and the office may have
 * offered a ticket on it. Every other lock answers `409 oncall_shift_locked`
 * with the reason in its params.
 *
 * The delete of the past (ADR-0066): with `past: true` a user who holds the
 * right `oncall.delete_past` removes a locked shift that started as well. The
 * right belongs to no role except `admin`; the administration grants it to a
 * role or a colleague. Without the right the call answers `403 forbidden`, so
 * the history stays undeletable for everybody else. The technician is not
 * informed: the duty lies in the past, there is nothing left to release.
 */
export async function deleteShift(
  database: Db,
  shiftId: string,
  actorUserId: string,
  options: { past?: boolean } = {},
): Promise<void> {
  const shift = await findShift(database, shiftId)

  if (shift === undefined) {
    throw new OncallServiceError(404, 'oncall_shift_not_found', { fields: ['id'] })
  }

  const started = shift.startsAt <= new Date()
  const lock = started ? startedLock(shift) : undefined

  if (lock !== undefined) {
    if (options.past !== true) {
      throw new OncallServiceError(409, 'oncall_shift_locked', {
        shiftId,
        state: shift.state,
        reason: lock,
      })
    }

    // The route checks the right as well; the service checks it again so the
    // rule holds whoever calls the function (ADR-0066).
    if (!(await mayDeletePast(database, actorUserId))) {
      throw new OncallServiceError(403, 'forbidden', { fields: ['past'] })
    }
  }

  await database.transaction(async (tx) => {
    await appendOncallEvent(tx, {
      shiftId,
      type: 'shift_deleted',
      actorUserId,
      payload: lock === undefined ? { state: shift.state } : { state: shift.state, past: true },
    })

    // The technician who had the shift learns that his duty is gone
    // (`ADR-0058`): the message is written before the delete and points at no
    // shift, so it survives the delete of the shift. The technician of a
    // locked shift of the past is not told: the duty was held already
    // (ADR-0066).
    // Only a technician who holds the shift loses a duty: the one who declined
    // it gave it back himself (WP-M46-10).
    if (
      lock === undefined &&
      shift.userId !== null &&
      RELEASE_STATES.has(shift.state as OnCallShiftState)
    ) {
      await enqueueOncallOutbox(
        tx,
        {
          shift: {
            id: shift.id,
            poolId: shift.poolId,
            state: shift.state,
            startsAt: shift.startsAt,
            endsAt: shift.endsAt,
          },
          eventType: 'oncall.released',
          userId: shift.userId,
          release: 'deleted',
          standalone: true,
          // Who deleted the shift (ADR-0068).
          actorUserId,
        },
        loadEnv(),
      )
    }

    const deleted = await tx
      .delete(oncallShifts)
      .where(eq(oncallShifts.id, shiftId))
      .returning({ id: oncallShifts.id })

    if (deleted.length === 0) {
      throw new OncallServiceError(404, 'oncall_shift_not_found', { fields: ['id'] })
    }
  })
}

/**
 * The members an offer reaches (§4a.11.1, WP-M53-08): the members of the
 * user group of the offer, else the members of the pool.
 */
async function offerMemberIds(
  database: Db,
  shift: { poolId: string; offeredGroupId: string | null },
): Promise<string[]> {
  if (shift.offeredGroupId !== null) {
    return resolveGroupMemberIds(database, shift.offeredGroupId)
  }

  const [pool] = await database
    .select({ groupId: oncallPools.groupId })
    .from(oncallPools)
    .where(eq(oncallPools.id, shift.poolId))
    .limit(1)

  if (pool?.groupId !== null && pool?.groupId !== undefined) {
    return resolvePoolMemberIds(database, shift.poolId)
  }

  // A pool without a group (WP-M53-15): everybody who may confirm a shift
  // may take the offer — not only the users of the system role `oncall`. An
  // administrator or a user of an own role with `oncall.confirm` would
  // otherwise never see the offer of such a pool.
  return resolveConfirmingUserIds(database)
}

/** The active users who hold `oncall.confirm` through any of their roles. */
async function resolveConfirmingUserIds(database: Db): Promise<string[]> {
  const rows = await database
    .select({ id: users.id })
    .from(users)
    .where(eq(users.active, true))
    .orderBy(asc(users.familyName), asc(users.givenName), asc(users.email))

  const confirming: string[] = []

  for (const row of rows) {
    if ((await loadEffectivePermissions(database, row.id)).includes(PERMISSIONS.oncall.confirm)) {
      confirming.push(row.id)
    }
  }

  return confirming
}

/** The states a shift may be offered from: every state that holds no duty. */
const OFFERABLE_STATES = new Set<string>(['UNFILLED', 'DRAFT', 'PLANNED', 'DECLINED'])

const shiftColumns = {
  id: oncallShifts.id,
  poolId: oncallShifts.poolId,
  userId: oncallShifts.userId,
  state: oncallShifts.state,
  startsAt: oncallShifts.startsAt,
  endsAt: oncallShifts.endsAt,
}

/**
 * Offers a shift to its pool (`specs/04-oncall.md` §4a.11.1, ADR-0078).
 *
 * A shift that holds no duty and whose duty still lies ahead goes back to
 * `UNFILLED` without a technician and waits for a member of its pool. A
 * technician who had the published or the drafted shift learns that it went
 * back to the pool; a technician who declined it declined it himself. Every
 * member of the pool receives `oncall.offered`. A shift that is offered
 * already is answered unchanged.
 */
export async function offerShift(
  database: Db,
  shiftId: string,
  actorUserId: string,
  target: { groupId?: string | null } = {},
): Promise<ShiftResult> {
  const groupId = target.groupId ?? null
  const [shift] = await database
    .select({
      ...shiftColumns,
      offeredAt: oncallShifts.offeredAt,
      offeredGroupId: oncallShifts.offeredGroupId,
    })
    .from(oncallShifts)
    .where(eq(oncallShifts.id, shiftId))
    .limit(1)

  if (shift === undefined) {
    throw new OncallServiceError(404, 'oncall_shift_not_found', { fields: ['id'] })
  }

  // The duty of the shift must still lie ahead (ADR-0088): the plan of a pool
  // is one shift per week (ADR-0080), so the shift starts on Monday and runs
  // to Friday — an unstaffed week may be offered while the week lasts.
  if (shift.endsAt <= new Date()) {
    throw new OncallServiceError(409, 'oncall_shift_ended', { shiftId })
  }

  // The same target again answers the shift unchanged; another target
  // offers it anew (WP-M53-08).
  if (shift.offeredAt !== null && shift.userId === null && shift.offeredGroupId === groupId) {
    return toShiftResult(shift)
  }

  if (!OFFERABLE_STATES.has(shift.state)) {
    throw new OncallServiceError(409, 'oncall_shift_invalid_transition', {
      shiftId,
      from: shift.state,
      to: 'UNFILLED',
    })
  }

  if (groupId !== null) {
    const [group] = await database
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.id, groupId))
      .limit(1)

    if (group === undefined) {
      throw new OncallServiceError(400, 'invalid_target', { fields: ['groupId'] })
    }
  }

  const members = await offerMemberIds(database, { poolId: shift.poolId, offeredGroupId: groupId })

  return await database.transaction(async (tx) => {
    const [updated] = await tx
      .update(oncallShifts)
      .set({
        offeredGroupId: groupId,
        state: 'UNFILLED',
        userId: null,
        declinedAt: null,
        offeredAt: new Date(),
        offeredByUserId: actorUserId === '' ? null : actorUserId,
        updatedAt: new Date(),
      })
      .where(eq(oncallShifts.id, shiftId))
      .returning(shiftColumns)

    if (updated === undefined) {
      throw new OncallServiceError(404, 'oncall_shift_not_found', { fields: ['id'] })
    }

    await appendOncallEvent(tx, {
      shiftId,
      type: 'shift_offered',
      actorUserId: actorUserId === '' ? null : actorUserId,
      payload: { from: shift.state, previousUserId: shift.userId, groupId },
    })

    const outboxShift = {
      id: updated.id,
      poolId: updated.poolId,
      state: updated.state,
      startsAt: updated.startsAt,
      endsAt: updated.endsAt,
    }

    // The technician of the drafted or published shift learns that it went
    // back to the pool (ADR-0058, ADR-0068).
    if (shift.userId !== null && shift.state !== 'DECLINED') {
      await enqueueOncallOutbox(
        tx,
        {
          shift: outboxShift,
          eventType: 'oncall.released',
          userId: shift.userId,
          release: 'reassigned',
          ...(actorUserId === '' ? {} : { actorUserId }),
          successorUserId: null,
        },
        loadEnv(),
      )
    }

    for (const memberId of members) {
      await enqueueOncallOutbox(
        tx,
        { shift: outboxShift, eventType: 'oncall.offered', userId: memberId },
        loadEnv(),
      )
    }

    return toShiftResult(updated)
  })
}

/**
 * A member of the pool takes an offered shift (`specs/04-oncall.md`
 * §4a.11.1, ADR-0078). One conditional update: the first claim wins, a later
 * one finds the shift taken. Taking an offer is the acceptance — the shift is
 * `CONFIRMED` with the claimer.
 */
export async function claimShift(
  database: Db,
  shiftId: string,
  userId: string,
): Promise<ShiftResult> {
  const [shift] = await database
    .select({
      ...shiftColumns,
      offeredAt: oncallShifts.offeredAt,
      offeredGroupId: oncallShifts.offeredGroupId,
    })
    .from(oncallShifts)
    .where(eq(oncallShifts.id, shiftId))
    .limit(1)

  if (shift === undefined) {
    throw new OncallServiceError(404, 'oncall_shift_not_found', { fields: ['id'] })
  }

  const members = await offerMemberIds(database, shift)

  if (!members.includes(userId)) {
    throw new OncallServiceError(403, 'forbidden', { fields: ['shiftId'] })
  }

  const now = new Date()

  return await database.transaction(async (tx) => {
    const [claimed] = await tx
      .update(oncallShifts)
      .set({
        userId,
        state: 'CONFIRMED',
        confirmedAt: now,
        declinedAt: null,
        offeredAt: null,
        offeredByUserId: null,
        offeredGroupId: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(oncallShifts.id, shiftId),
          isNotNull(oncallShifts.offeredAt),
          isNull(oncallShifts.userId),
          // The duty of the shift must still lie ahead (ADR-0088): the claim
          // of a week that has begun is the acceptance of the rest of it.
          gt(oncallShifts.endsAt, now),
        ),
      )
      .returning(shiftColumns)

    if (claimed === undefined) {
      if (shift.endsAt <= now) {
        throw new OncallServiceError(409, 'oncall_shift_ended', { shiftId })
      }

      throw new OncallServiceError(
        409,
        shift.offeredAt === null && shift.userId === null
          ? 'oncall_shift_not_offered'
          : 'oncall_shift_already_taken',
        { shiftId },
      )
    }

    await appendOncallEvent(tx, {
      shiftId,
      type: 'shift_claimed',
      actorUserId: userId,
      payload: { from: 'UNFILLED', to: 'CONFIRMED', userId },
    })

    return toShiftResult(claimed)
  })
}

/**
 * The open offers of the pools the user is a member of (§4a.11.1): offered
 * shifts without a technician whose duty still lies ahead, oldest first.
 */
export async function listOffers(database: Db, userId: string): Promise<ShiftResult[]> {
  const rows = await database
    .select({ ...shiftColumns, offeredGroupId: oncallShifts.offeredGroupId })
    .from(oncallShifts)
    .where(
      and(
        isNotNull(oncallShifts.offeredAt),
        isNull(oncallShifts.userId),
        // The duty of the shift must still lie ahead (ADR-0088).
        gt(oncallShifts.endsAt, new Date()),
      ),
    )
    .orderBy(asc(oncallShifts.startsAt), asc(oncallShifts.id))

  // The target of an offer: its user group, else its pool (WP-M53-08).
  const targets = new Map<string, boolean>()
  const offers: ShiftResult[] = []

  for (const row of rows) {
    const key = row.offeredGroupId === null ? `pool:${row.poolId}` : `group:${row.offeredGroupId}`

    if (!targets.has(key)) {
      targets.set(key, (await offerMemberIds(database, row)).includes(userId))
    }

    if (targets.get(key) === true) {
      offers.push(toShiftResult(row))
    }
  }

  return offers
}

export type { OnCallShiftState }
