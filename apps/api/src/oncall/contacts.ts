import { and, asc, eq, gt, inArray, isNotNull, lt, ne } from 'drizzle-orm'

import type { Database } from '../db/client'
import { oncallPools, oncallShifts, users } from '../db/schema'
import { OncallServiceError } from './service'

type Db = Database['database']

/** A person of the readiness with the way to reach him (ADR-0072). */
export type ShiftContact = {
  id: string
  givenName: string
  familyName: string
  email: string
  mobilePhone: string | null
}

export type OverlappingShift = {
  id: string
  poolId: string
  poolName: string
  state: string
  startsAt: Date
  endsAt: Date
  technician: ShiftContact
}

export type ShiftContacts = {
  technician: ShiftContact | null
  overlapping: OverlappingShift[]
}

/** The states of a shift whose technician holds or is about to hold the duty. */
const HOLDING_STATES = ['DRAFT', 'PLANNED', 'CONFIRMED', 'SWAP_REQUESTED']

const contactColumns = {
  id: users.id,
  givenName: users.givenName,
  familyName: users.familyName,
  email: users.email,
  mobilePhone: users.mobilePhone,
}

/**
 * The contacts of one shift (`specs/04-oncall.md` §4a.11.2, ADR-0072): its
 * technician and the technicians of every other shift whose span overlaps it —
 * the administration, the security technology and the electrical emergency
 * service of the same hours reach each other. Each person carries the mobile
 * number of his own settings. A shift without a technician names nobody; an
 * overlapping shift counts while its technician holds or is about to hold the
 * duty, a declined one does not.
 */
export async function readShiftContacts(database: Db, shiftId: string): Promise<ShiftContacts> {
  const [shift] = await database
    .select({
      id: oncallShifts.id,
      userId: oncallShifts.userId,
      startsAt: oncallShifts.startsAt,
      endsAt: oncallShifts.endsAt,
    })
    .from(oncallShifts)
    .where(eq(oncallShifts.id, shiftId))
    .limit(1)

  if (shift === undefined) {
    throw new OncallServiceError(404, 'oncall_shift_not_found', { fields: ['id'] })
  }

  const [technician] =
    shift.userId === null
      ? []
      : await database.select(contactColumns).from(users).where(eq(users.id, shift.userId)).limit(1)

  const rows = await database
    .select({
      id: oncallShifts.id,
      poolId: oncallShifts.poolId,
      poolName: oncallPools.name,
      state: oncallShifts.state,
      startsAt: oncallShifts.startsAt,
      endsAt: oncallShifts.endsAt,
      technician: contactColumns,
    })
    .from(oncallShifts)
    .innerJoin(oncallPools, eq(oncallPools.id, oncallShifts.poolId))
    .innerJoin(users, eq(users.id, oncallShifts.userId))
    .where(
      and(
        ne(oncallShifts.id, shift.id),
        isNotNull(oncallShifts.userId),
        inArray(oncallShifts.state, HOLDING_STATES),
        lt(oncallShifts.startsAt, shift.endsAt),
        gt(oncallShifts.endsAt, shift.startsAt),
      ),
    )
    .orderBy(asc(oncallShifts.startsAt), asc(oncallPools.name))

  return { technician: technician ?? null, overlapping: rows }
}
