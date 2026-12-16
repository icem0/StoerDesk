import { and, asc, eq, gt, gte, inArray, lt, lte } from 'drizzle-orm'
import fp from 'fastify-plugin'
import { z } from 'zod'

import {
  confirmShiftRequestSchema,
  createShiftRequestSchema,
  generateShiftsRequestSchema,
  generateShiftsResponseSchema,
  oncallShiftSchema,
  oncallSettingsResponseSchema,
  PERMISSIONS,
  shiftListResponseSchema,
  updateOncallSettingsRequestSchema,
  updateShiftRequestSchema,
  icalUrlResponseSchema,
  oncallMemberListResponseSchema,
  oncallShiftHistoryResponseSchema,
  oncallOfferListResponseSchema,
  oncallInboxResponseSchema,
  offerShiftRequestSchema,
  oncallOfferGroupListResponseSchema,
  oncallShiftContactsResponseSchema,
  createShiftCommentRequestSchema,
  oncallMentionableResponseSchema,
  oncallShiftCommentListResponseSchema,
  oncallShiftCommentSchema,
  parseOncallPatterns,
} from '@stoerdesk/shared'

import { loadEffectivePermissions, requirePermission } from '../auth/requirePermission'
import { loadEnv } from '../config/env'
import type { Database } from '../db/client'
import { groups, oncallPools, oncallShifts, users } from '../db/schema'
import {
  claimShift,
  createShift,
  deleteShift,
  generateShifts,
  listOffers,
  offerShift,
  updateShift,
} from './service'
import { confirmShift, declineShift } from './confirm'
import { readShiftHistory } from './events'
import { readShiftContacts } from './contacts'
import { addComment, listComments, listMentionable } from './comments'
import { enqueueOncallReminder, resolveDefaultPool } from './coupling'
import { resolvePoolMemberIds } from './members'
import { serializeIcal, verifyIcalToken, icalTokenFor } from './ical'
import { readOncallSettings, writeOncallSettings } from './settings'
import { swapRoutes } from './swap-routes'
import { listSwapInbox } from './swaps'
import { personalReminderRoutes } from './personal-reminder'
import { renderYearReport, toolVersion } from './year-report'

type Db = Database['database']

const MAX_RANGE_DAYS = 366
const MAX_RANGE_MS = MAX_RANGE_DAYS * 24 * 60 * 60 * 1000

// The reason length is checked in the service, after existence and state (409 first).
const declineBodySchema = z.object({
  reason: z.string().optional(),
  clientUuid: z.string().uuid().optional(),
})

function invalidRequest(fields: string[]) {
  return { code: 'invalid_request', params: { fields } as Record<string, unknown> }
}

function parseUuidParam(value: unknown): string | null {
  return typeof value === 'string' && z.uuid().safeParse(value).success ? value : null
}

function shiftRow(row: {
  id: string
  poolId: string
  userId: string | null
  state: string
  startsAt: Date
  endsAt: Date
  createdAt: Date
  updatedAt: Date
  offeredAt?: Date | null
  offeredGroupId?: string | null
}) {
  return {
    id: row.id,
    poolId: row.poolId,
    userId: row.userId,
    state: row.state,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    // The offer to the pool (§4a.11.1, ADR-0078).
    ...(row.offeredAt === undefined ? {} : { offeredAt: row.offeredAt }),
    ...(row.offeredGroupId === undefined ? {} : { offeredGroupId: row.offeredGroupId }),
  }
}

async function requireShift(database: Db, shiftId: string) {
  const [shift] = await database
    .select({
      id: oncallShifts.id,
      poolId: oncallShifts.poolId,
      userId: oncallShifts.userId,
      state: oncallShifts.state,
      startsAt: oncallShifts.startsAt,
      endsAt: oncallShifts.endsAt,
      createdAt: oncallShifts.createdAt,
      updatedAt: oncallShifts.updatedAt,
      offeredAt: oncallShifts.offeredAt,
      offeredGroupId: oncallShifts.offeredGroupId,
    })
    .from(oncallShifts)
    .where(eq(oncallShifts.id, shiftId))
    .limit(1)

  if (shift === undefined) {
    throw { statusCode: 404, code: 'oncall_shift_not_found', params: { fields: ['id'] } }
  }

  return shiftRow(shift)
}

export type OncallRoutesOptions = {
  database: Db
}

export const oncallRoutes = fp<OncallRoutesOptions>(
  async (app, { database }) => {
    // Public: the signed token is the only authorization (ADR-0011 decision 5).
    app.get<{ Params: { token: string } }>(
      '/api/v1/oncall/ical/:token.ics',
      // SEC-011: a raised `logLevel` keeps Fastify from writing every request/response
      // log line for the feed at the app's default `info` level; capability tokens
      // never land in `docker logs`, the JSON file log or a log aggregator.
      { logLevel: 'warn' },
      async (request, reply) => {
        const notFound = { code: 'ical_not_found', params: {} }
        const userId = verifyIcalToken(request.params.token, loadEnv().SESSION_SECRET)

        if (userId === null) {
          return reply.code(404).send(notFound)
        }

        // SEC-005: the route re-checks the live ACL — a deactivated user or a role
        // change that removes `oncall.read` invalidates the feed immediately, not
        // only on the next `SESSION_SECRET` rotation.
        const [user] = await database
          .select({ locale: users.locale, active: users.active })
          .from(users)
          .where(and(eq(users.id, userId), eq(users.active, true)))
          .limit(1)

        if (user === undefined) {
          return reply.code(404).send(notFound)
        }

        const held = await loadEffectivePermissions(database, userId)

        if (!held.includes(PERMISSIONS.oncall.read)) {
          return reply.code(404).send(notFound)
        }

        const now = Date.now()
        const from = new Date(now - 30 * 24 * 60 * 60 * 1000)
        const to = new Date(now + 180 * 24 * 60 * 60 * 1000)

        const rows = await database
          .select({
            id: oncallShifts.id,
            startsAt: oncallShifts.startsAt,
            endsAt: oncallShifts.endsAt,
            updatedAt: oncallShifts.updatedAt,
            weekdays: oncallShifts.weekdays,
            dailyStart: oncallShifts.dailyStart,
            dailyEnd: oncallShifts.dailyEnd,
            patternBlocks: oncallShifts.patternBlocks,
            poolName: oncallPools.name,
          })
          .from(oncallShifts)
          .innerJoin(oncallPools, eq(oncallPools.id, oncallShifts.poolId))
          .where(
            and(
              eq(oncallShifts.userId, userId),
              inArray(oncallShifts.state, ['PLANNED', 'CONFIRMED']),
              gte(oncallShifts.startsAt, from),
              lt(oncallShifts.startsAt, to),
            ),
          )
          .orderBy(oncallShifts.startsAt)

        return reply
          .header('content-type', 'text/calendar; charset=utf-8')
          .header('cache-control', 'no-store')
          .send(
            serializeIcal(
              rows.map((row) => ({ ...row, patterns: parseOncallPatterns(row) })),
              user.locale,
            ),
          )
      },
    )

    app.get<{ Querystring: { from?: string; to?: string; poolId?: string } }>(
      '/api/v1/oncall/shifts',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const parsed = z
          .object({
            from: z.string().datetime(),
            to: z.string().datetime(),
            poolId: z.string().uuid().optional(),
          })
          .safeParse(request.query)

        if (!parsed.success) {
          return reply
            .code(400)
            .send(
              invalidRequest([
                ...new Set(parsed.error.issues.map((issue) => issue.path.join('.'))),
              ]),
            )
        }

        const { from, to, poolId } = parsed.data

        const fromDate = new Date(from)
        const toDate = new Date(to)

        if (
          fromDate.getTime() >= toDate.getTime() ||
          toDate.getTime() - fromDate.getTime() >= MAX_RANGE_MS
        ) {
          return reply.code(422).send({
            code: 'oncall_range_too_large',
            params: { fields: ['from', 'to'], maxDays: MAX_RANGE_DAYS },
          })
        }

        const rows = await database
          .select({
            id: oncallShifts.id,
            poolId: oncallShifts.poolId,
            userId: oncallShifts.userId,
            state: oncallShifts.state,
            startsAt: oncallShifts.startsAt,
            endsAt: oncallShifts.endsAt,
            createdAt: oncallShifts.createdAt,
            updatedAt: oncallShifts.updatedAt,
            offeredAt: oncallShifts.offeredAt,
            offeredGroupId: oncallShifts.offeredGroupId,
            weekdays: oncallShifts.weekdays,
            dailyStart: oncallShifts.dailyStart,
            dailyEnd: oncallShifts.dailyEnd,
            patternBlocks: oncallShifts.patternBlocks,
          })
          .from(oncallShifts)
          .innerJoin(oncallPools, eq(oncallPools.id, oncallShifts.poolId))
          .where(
            poolId === undefined
              ? and(gte(oncallShifts.startsAt, fromDate), lt(oncallShifts.startsAt, toDate))
              : and(
                  eq(oncallShifts.poolId, poolId),
                  gte(oncallShifts.startsAt, fromDate),
                  lt(oncallShifts.startsAt, toDate),
                ),
          )
          // A fixed order (WP-M53-09): parallel shifts of the same start keep
          // their place after every write — start, pool name, slot, id.
          .orderBy(
            asc(oncallShifts.startsAt),
            asc(oncallPools.name),
            asc(oncallShifts.slot),
            asc(oncallShifts.id),
          )

        // The technician of a shift need not be a member of its pool
        // (`specs/04-oncall.md` §4a.3 allows any user, §4a.2 the pool only names
        // the candidates of a swap), so the shift list answers the display data of
        // `user_id` itself (ADR-0032, WP-M14-151). The readiness calendar reads the
        // name from the shift instead of resolving it over the members of a pool —
        // the same guard `oncall.read` as the members route, the gate to the names
        // stays in the web app (`oncall.read_names`, WP-M14-131/132).
        const technicianIds = [
          ...new Set(rows.flatMap((row) => (row.userId === null ? [] : [row.userId]))),
        ]

        // The mobile number of the technician (ADR-0079, WP-M53-12): the
        // colleagues reach each other from the calendar. A number is personal
        // data, so only a role with the right to the names receives it — the
        // server checks the right, the web app does not decide it.
        const mayReadNames = (
          await loadEffectivePermissions(database, request.user?.id ?? '')
        ).includes(PERMISSIONS.oncall.readNames)

        const nameRows =
          technicianIds.length === 0
            ? []
            : await database
                .select({
                  id: users.id,
                  givenName: users.givenName,
                  familyName: users.familyName,
                  email: users.email,
                  mobilePhone: users.mobilePhone,
                })
                .from(users)
                .where(inArray(users.id, technicianIds))

        const technicians = new Map(
          nameRows.map(({ mobilePhone, ...row }) => [
            row.id,
            mayReadNames ? { ...row, mobilePhone } : row,
          ]),
        )

        return reply.send(
          shiftListResponseSchema.parse({
            shifts: rows.map((row) => ({
              ...shiftRow(row),
              technician: row.userId === null ? null : (technicians.get(row.userId) ?? null),
              // The planning shows what a block shift means (WP-M46-12).
              patterns: parseOncallPatterns(row),
            })),
          }),
        )
      },
    )

    app.get<{ Params: { id: string } }>(
      '/api/v1/oncall/shifts/:id/history',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        await requireShift(database, shiftId)

        const events = await readShiftHistory(database, shiftId)

        return reply.send(oncallShiftHistoryResponseSchema.parse({ events }))
      },
    )

    // The contacts of a shift (`specs/04-oncall.md` §4a.11.2, ADR-0078): the
    // technician and the technicians of the overlapping shifts with their
    // mobile numbers. A number is personal data, so the server checks the
    // right to the names itself — the gate is not left to the web app.
    app.get<{ Params: { id: string } }>(
      '/api/v1/oncall/shifts/:id/contacts',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        const held = await loadEffectivePermissions(database, request.user?.id ?? '')

        if (!held.includes(PERMISSIONS.oncall.readNames)) {
          return reply.code(403).send({ code: 'forbidden', params: {} })
        }

        const contacts = await readShiftContacts(database, shiftId)

        return reply.send(oncallShiftContactsResponseSchema.parse(contacts))
      },
    )

    // The comments of a shift (`specs/04-oncall.md` §4a.11.3, ADR-0078): every
    // state takes a comment, from the planning on; a comment notifies only the
    // users it mentions.
    app.get<{ Params: { id: string } }>(
      '/api/v1/oncall/shifts/:id/comments',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        const comments = await listComments(database, shiftId)

        return reply.send(oncallShiftCommentListResponseSchema.parse({ comments }))
      },
    )

    app.post<{ Params: { id: string } }>(
      '/api/v1/oncall/shifts/:id/comments',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        const parsed = createShiftCommentRequestSchema.safeParse(request.body)

        if (!parsed.success) {
          return reply
            .code(400)
            .send(
              invalidRequest([
                ...new Set(parsed.error.issues.map((issue) => issue.path.join('.'))),
              ]),
            )
        }

        // A comment has an author: a request without a signed-in user (an API
        // key) may read the comments, not write one.
        const authorUserId = request.user?.id

        if (authorUserId === undefined || authorUserId === '') {
          return reply.code(403).send({ code: 'forbidden', params: {} })
        }

        const comment = await addComment(database, loadEnv(), {
          shiftId,
          authorUserId,
          body: parsed.data.body,
          mentions: parsed.data.mentions ?? [],
        })

        return reply.code(201).send(oncallShiftCommentSchema.parse(comment))
      },
    )

    // The list after `@`: the names of the readiness, so the right to the
    // names guards it (`oncall.read_names`).
    app.get(
      '/api/v1/oncall/mentionable',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.readNames) },
      async (_request, reply) => {
        const mentionable = await listMentionable(database)

        return reply.send(oncallMentionableResponseSchema.parse({ users: mentionable }))
      },
    )

    app.post(
      '/api/v1/oncall/shifts',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.plan) },
      async (request, reply) => {
        const parsed = createShiftRequestSchema.safeParse(request.body)

        if (!parsed.success) {
          return reply
            .code(400)
            .send(
              invalidRequest([
                ...new Set(parsed.error.issues.map((issue) => issue.path.join('.'))),
              ]),
            )
        }

        const { poolId, userId, publish, startsAt, endsAt } = parsed.data

        const created = await createShift(database, {
          poolId,
          userId: userId ?? null,
          publish,
          startsAt: startsAt === undefined ? undefined : new Date(startsAt),
          endsAt: endsAt === undefined ? undefined : new Date(endsAt),
          createdByUserId: request.user?.id ?? null,
        })

        const full = await requireShift(database, created.id)

        return reply.code(201).send(oncallShiftSchema.parse(full))
      },
    )

    app.post(
      '/api/v1/oncall/shifts/generate',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.plan) },
      async (request, reply) => {
        const parsed = generateShiftsRequestSchema.safeParse(request.body)

        if (!parsed.success) {
          return reply
            .code(400)
            .send(
              invalidRequest([
                ...new Set(parsed.error.issues.map((issue) => issue.path.join('.'))),
              ]),
            )
        }

        const { poolId, from, to } = parsed.data
        const fromDate = new Date(from)
        const toDate = new Date(to)

        // WP-M46-09: the generation has the bounds of the shift list.
        if (
          fromDate.getTime() >= toDate.getTime() ||
          toDate.getTime() - fromDate.getTime() > MAX_RANGE_MS
        ) {
          return reply.code(422).send({
            code: 'oncall_range_invalid',
            params: { fields: ['from', 'to'], maxDays: MAX_RANGE_DAYS },
          })
        }

        const result = await generateShifts(database, {
          poolId,
          from: fromDate,
          to: toDate,
          createdByUserId: request.user?.id ?? null,
        })

        return reply.send(generateShiftsResponseSchema.parse(result))
      },
    )

    app.patch<{ Params: { id: string } }>(
      '/api/v1/oncall/shifts/:id',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.admin) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        const parsed = updateShiftRequestSchema.safeParse(request.body)

        if (!parsed.success) {
          return reply
            .code(400)
            .send(
              invalidRequest([
                ...new Set(parsed.error.issues.map((issue) => issue.path.join('.'))),
              ]),
            )
        }

        const updated = await updateShift(database, shiftId, parsed.data, request.user?.id ?? '')

        const full = await requireShift(database, updated.id)

        return reply.send(oncallShiftSchema.parse(full))
      },
    )

    // `?past=true` asks for the delete of a locked shift of the past
    // (ADR-0066); the service checks the right `oncall.delete_past`.
    app.delete<{ Params: { id: string }; Querystring: { past?: string } }>(
      '/api/v1/oncall/shifts/:id',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.admin) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        const past = request.query.past

        if (past !== undefined && past !== 'true' && past !== 'false') {
          return reply.code(400).send(invalidRequest(['past']))
        }

        await deleteShift(database, shiftId, request.user?.id ?? '', {
          past: past === 'true',
        })

        if (past === 'true') {
          // The events of the shift go with it (ADR-0058); the log keeps who
          // removed a shift of the past.
          request.log.warn({ shiftId, actorUserId: request.user?.id }, 'past on-call shift deleted')
        }

        return reply.code(204).send()
      },
    )

    // Unstaffed slots inside `unfilled_warning_days` and `PLANNED` slots that
    // start within `reminder_unconfirmed_h` (`specs/04-oncall.md` §4a.6).
    app.get(
      '/api/v1/oncall/warnings',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async () => {
        const now = new Date()
        const settingsResolved = await readOncallSettings(database)
        const defaultPoolId = await resolveDefaultPool(database)

        const unstaffedUntil = new Date(
          now.getTime() + settingsResolved.unfilledWarningDays * 24 * 60 * 60 * 1000,
        )
        const unconfirmedUntil = new Date(
          now.getTime() + settingsResolved.reminderUnconfirmedH * 60 * 60 * 1000,
        )

        const columns = {
          id: oncallShifts.id,
          poolId: oncallShifts.poolId,
          userId: oncallShifts.userId,
          state: oncallShifts.state,
          startsAt: oncallShifts.startsAt,
          endsAt: oncallShifts.endsAt,
          createdAt: oncallShifts.createdAt,
          updatedAt: oncallShifts.updatedAt,
        }

        const [unstaffedRows, unconfirmedRows] = await Promise.all([
          database
            .select(columns)
            .from(oncallShifts)
            .where(
              and(
                inArray(oncallShifts.state, ['UNFILLED', 'DECLINED']),
                lte(oncallShifts.startsAt, unstaffedUntil),
                gt(oncallShifts.endsAt, now),
              ),
            )
            .orderBy(asc(oncallShifts.startsAt), asc(oncallShifts.poolId), asc(oncallShifts.id)),
          database
            .select(columns)
            .from(oncallShifts)
            .where(
              and(
                eq(oncallShifts.state, 'PLANNED'),
                lte(oncallShifts.startsAt, unconfirmedUntil),
                gt(oncallShifts.endsAt, now),
              ),
            )
            .orderBy(asc(oncallShifts.startsAt), asc(oncallShifts.poolId), asc(oncallShifts.id)),
        ])

        return {
          defaultPoolId,
          unstaffed: unstaffedRows.map(shiftRow),
          unconfirmed: unconfirmedRows.map(shiftRow),
        }
      },
    )

    app.get(
      '/api/v1/settings/oncall',
      { preHandler: requirePermission(database, PERMISSIONS.settings.read) },
      async () => {
        const settingsResolved = await readOncallSettings(database)

        return oncallSettingsResponseSchema.parse({
          weekStartWeekday: settingsResolved.weekStartWeekday,
          startTime: settingsResolved.startTime,
          durationDays: settingsResolved.durationDays,
          swapRequiresAdminApproval: settingsResolved.swapRequiresAdminApproval,
          escalateToGroupAfterMin: settingsResolved.escalateToGroupAfterMin,
          reminderUnconfirmedH: settingsResolved.reminderUnconfirmedH,
          reminderRepeatH: settingsResolved.reminderRepeatH,
          unfilledWarningDays: settingsResolved.unfilledWarningDays,
          defaultPoolId: settingsResolved.defaultPoolId ?? null,
        })
      },
    )

    app.put(
      '/api/v1/settings/oncall',
      { preHandler: requirePermission(database, PERMISSIONS.settings.write) },
      async (request, reply) => {
        const parsed = updateOncallSettingsRequestSchema.safeParse(request.body)

        if (!parsed.success) {
          return reply
            .code(400)
            .send(
              invalidRequest([
                ...new Set(parsed.error.issues.map((issue) => issue.path.join('.'))),
              ]),
            )
        }

        const written = await writeOncallSettings(database, parsed.data)

        return oncallSettingsResponseSchema.parse({
          weekStartWeekday: written.weekStartWeekday,
          startTime: written.startTime,
          durationDays: written.durationDays,
          swapRequiresAdminApproval: written.swapRequiresAdminApproval,
          escalateToGroupAfterMin: written.escalateToGroupAfterMin,
          reminderUnconfirmedH: written.reminderUnconfirmedH,
          reminderRepeatH: written.reminderRepeatH,
          unfilledWarningDays: written.unfilledWarningDays,
          defaultPoolId: written.defaultPoolId ?? null,
        })
      },
    )

    app.post<{ Params: { id: string } }>(
      '/api/v1/oncall/shifts/:id/confirm',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.confirm) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        const parsed = confirmShiftRequestSchema.safeParse(request.body ?? {})

        if (!parsed.success) {
          return reply
            .code(400)
            .send(
              invalidRequest([
                ...new Set(parsed.error.issues.map((issue) => issue.path.join('.'))),
              ]),
            )
        }

        try {
          const result = await confirmShift(database, {
            shiftId,
            actorUserId: request.user?.id ?? '',
            clientUuid: parsed.data.clientUuid ?? null,
          })

          const full = await requireShift(database, result.shift.id)

          return reply.send(oncallShiftSchema.parse(full))
        } catch (error) {
          const err = error as {
            statusCode?: number
            code?: string
            params?: Record<string, unknown>
          }

          if (err.statusCode !== undefined) {
            return reply.code(err.statusCode).send({ code: err.code, params: err.params })
          }

          throw error
        }
      },
    )

    app.post<{ Params: { id: string } }>(
      '/api/v1/oncall/shifts/:id/decline',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.confirm) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        const parsed = declineBodySchema.safeParse(request.body ?? {})

        if (!parsed.success) {
          return reply
            .code(400)
            .send(
              invalidRequest([
                ...new Set(parsed.error.issues.map((issue) => issue.path.join('.'))),
              ]),
            )
        }

        try {
          const result = await declineShift(database, {
            shiftId,
            actorUserId: request.user?.id ?? '',
            reason: parsed.data.reason ?? '',
            clientUuid: parsed.data.clientUuid ?? null,
          })

          const full = await requireShift(database, result.shift.id)

          return reply.send(oncallShiftSchema.parse(full))
        } catch (error) {
          const err = error as {
            statusCode?: number
            code?: string
            params?: Record<string, unknown>
          }

          if (err.statusCode !== undefined) {
            return reply.code(err.statusCode).send({ code: err.code, params: err.params })
          }

          throw error
        }
      },
    )

    // The reminder of one shift, sent by hand (WP-M23-09e): the admin of the
    // readiness asks the technician again, without waiting for the interval of
    // the sweep.
    app.post<{ Params: { id: string } }>(
      '/api/v1/oncall/shifts/:id/remind',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.admin) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        try {
          const result = await enqueueOncallReminder(database, loadEnv(), shiftId)

          return reply.send({
            remindersQueued: result.remindersQueued,
            reminderNumber: result.reminderNumber,
          })
        } catch (error) {
          const err = error as {
            statusCode?: number
            code?: string
            params?: Record<string, unknown>
          }

          if (err.statusCode !== undefined) {
            return reply.code(err.statusCode).send({ code: err.code, params: err.params })
          }

          throw error
        }
      },
    )

    // The offer to the pool (`specs/04-oncall.md` §4a.11.1, ADR-0078): the
    // admin offers a shift without a duty, the first member who claims it
    // holds it confirmed.
    app.post<{ Params: { id: string } }>(
      '/api/v1/oncall/shifts/:id/offer',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.admin) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        const parsed = offerShiftRequestSchema.safeParse(request.body ?? {})

        if (!parsed.success) {
          return reply
            .code(400)
            .send(
              invalidRequest([
                ...new Set(parsed.error.issues.map((issue) => issue.path.join('.'))),
              ]),
            )
        }

        const offered = await offerShift(database, shiftId, request.user?.id ?? '', {
          groupId: parsed.data.groupId ?? null,
        })

        return reply.send(oncallShiftSchema.parse(await requireShift(database, offered.id)))
      },
    )

    app.post<{ Params: { id: string } }>(
      '/api/v1/oncall/shifts/:id/claim',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.confirm) },
      async (request, reply) => {
        const shiftId = parseUuidParam(request.params.id)

        if (shiftId === null) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        const claimed = await claimShift(database, shiftId, request.user?.id ?? '')

        return reply.send(oncallShiftSchema.parse(await requireShift(database, claimed.id)))
      },
    )

    // The user groups an offer may go to (WP-M53-08): the names only.
    app.get(
      '/api/v1/oncall/offer-groups',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.admin) },
      async (_request, reply) => {
        const rows = await database
          .select({ id: groups.id, name: groups.name })
          .from(groups)
          .orderBy(groups.name)

        return reply.send(oncallOfferGroupListResponseSchema.parse({ groups: rows }))
      },
    )

    app.get(
      '/api/v1/oncall/offers',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const offers = await listOffers(database, request.user?.id ?? '')
        const shifts = await Promise.all(offers.map((offer) => requireShift(database, offer.id)))

        return reply.send(oncallOfferListResponseSchema.parse({ shifts }))
      },
    )

    // The personal inbox of the readiness (WP-M69-01, §4a.5.1): what waits for
    // the answer of the caller, in one request — the page puts it on top and
    // the header counts it.
    app.get(
      '/api/v1/oncall/inbox',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const userId = request.user?.id ?? ''
        const permissions = await loadEffectivePermissions(database, userId)
        const now = new Date()
        const own = await database
          .select({ id: oncallShifts.id })
          .from(oncallShifts)
          .where(
            and(
              eq(oncallShifts.userId, userId),
              inArray(oncallShifts.state, ['DRAFT', 'PLANNED']),
              gt(oncallShifts.startsAt, now),
            ),
          )
          .orderBy(asc(oncallShifts.startsAt), asc(oncallShifts.id))
        const offers = await listOffers(database, userId)
        const swaps = await listSwapInbox(database, userId, {
          withNames: permissions.includes(PERMISSIONS.oncall.readNames),
        })

        return reply.send(
          oncallInboxResponseSchema.parse({
            awaiting: await Promise.all(own.map((row) => requireShift(database, row.id))),
            offers: await Promise.all(offers.map((offer) => requireShift(database, offer.id))),
            ...swaps,
          }),
        )
      },
    )

    // The year of the readiness as a PDF for the audit (§4a.11.5, ADR-0078):
    // the date of the print, the version of the tool and every shift with its
    // history and comments.
    app.get<{ Params: { year: string } }>(
      '/api/v1/oncall/report/:year.pdf',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.admin) },
      async (request, reply) => {
        const year = /^\d{4}$/.test(request.params.year) ? Number(request.params.year) : NaN

        if (!Number.isInteger(year) || year < 2000 || year > 2100) {
          return reply.code(400).send(invalidRequest(['year']))
        }

        const [printer] = await database
          .select({
            givenName: users.givenName,
            familyName: users.familyName,
            email: users.email,
            locale: users.locale,
          })
          .from(users)
          .where(eq(users.id, request.user?.id ?? '00000000-0000-0000-0000-000000000000'))
          .limit(1)
        const printedBy =
          printer === undefined
            ? '—'
            : `${printer.givenName} ${printer.familyName}`.trim() || printer.email

        const pdf = await renderYearReport(database, {
          year,
          locale: printer?.locale ?? 'de',
          printedBy,
          version: toolVersion(loadEnv()),
        })

        return reply
          .header('content-type', 'application/pdf')
          .header('content-disposition', `attachment; filename="bereitschaft-${year}.pdf"`)
          .header('cache-control', 'no-store')
          .send(pdf)
      },
    )

    await app.register(swapRoutes, { database })
    // The personal reminder before the own shifts (§4a.11.4, ADR-0078).
    await app.register(personalReminderRoutes, { database })

    // Personal iCal URL: the caller resolves the relative path against its own
    // origin; the token itself never leaves this route and is never logged.
    app.get(
      '/api/v1/oncall/ical-url',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const secret = loadEnv().SESSION_SECRET
        const userId = request.user?.id ?? ''
        const url = `/api/v1/oncall/ical/${icalTokenFor(userId, secret)}.ics`

        return reply.send(icalUrlResponseSchema.parse({ url }))
      },
    )

    // Pool members eligible as a swap target (`specs/04-oncall.md` §4a.5):
    // group members for grouped pools, every active `oncall` user otherwise.
    app.get<{ Params: { id: string } }>(
      '/api/v1/oncall/pools/:id/members',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const parsedId = z.uuid().safeParse(request.params.id)

        if (!parsedId.success) {
          return reply.code(400).send(invalidRequest(['id']))
        }

        const [pool] = await database
          .select({ id: oncallPools.id, groupId: oncallPools.groupId })
          .from(oncallPools)
          .where(eq(oncallPools.id, parsedId.data))
          .limit(1)

        if (pool === undefined) {
          return reply.code(404).send({ code: 'oncall_pool_not_found', params: { fields: ['id'] } })
        }

        const memberUserIds = await resolvePoolMemberIds(database, parsedId.data)

        const members =
          memberUserIds.length === 0
            ? []
            : await database
                .select({
                  id: users.id,
                  givenName: users.givenName,
                  familyName: users.familyName,
                  email: users.email,
                })
                .from(users)
                .where(inArray(users.id, memberUserIds))
                .orderBy(users.familyName, users.givenName, users.email)

        return reply.send(
          oncallMemberListResponseSchema.parse({
            members: members.map((member) => ({
              id: member.id,
              givenName: member.givenName,
              familyName: member.familyName,
              email: member.email,
            })),
          }),
        )
      },
    )
  },
  { name: 'stoerdesk-oncall-routes' },
)
