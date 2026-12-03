import { and, asc, eq, gt, inArray, lte } from 'drizzle-orm'
import { ONCALL_TIMEZONE, isCoveredByPattern, parseOncallPattern, t } from '@stoerdesk/shared'

import type { Database } from '../db/client'
import { oncallPools, oncallShifts, users } from '../db/schema'
import { readCompliance } from '../notifications/compliance'

type Db = Database['database']

/**
 * The readiness of a moment as text (ADR-0079, WP-M53-11): the internal
 * comment of the action `readiness_note` („Bereitschaftslage notieren“).
 *
 * The note lists every active pool by name. Per pool it names every shift that
 * covers the moment — its span and, for a duty block, its weekdays and daily
 * window — with its period, its state and its technician: display name,
 * mobile number and whether he fulfils the channel rule of the administration
 * with at least one confirmed channel (the rule of the condition `shift`). A
 * shift without a technician reads „nicht besetzt“, or „dem Pool angeboten“
 * while it waits for a member; a pool without a shift reads „keine aktive
 * Schicht“.
 *
 * The note carries names and mobile numbers: it is an internal comment and
 * never reaches the customer portal.
 */
export async function buildReadinessReport(
  database: Db,
  at: Date = new Date(),
  locale: string = 'de',
): Promise<string> {
  const lang = locale === 'en' ? 'en' : 'de'
  const tr = (key: string, params?: Record<string, string>) =>
    t(lang, `oncall.readinessNote.${key}`, params)
  const intlLocale = lang === 'en' ? 'en-GB' : 'de-DE'
  const stamp = new Intl.DateTimeFormat(intlLocale, {
    timeZone: ONCALL_TIMEZONE,
    dateStyle: 'short',
    timeStyle: 'short',
  })
  const weekdayName = (day: number) =>
    new Intl.DateTimeFormat(intlLocale, { weekday: 'short', timeZone: 'UTC' }).format(
      // 2023-01-01 was a Sunday: day 0 of the pattern.
      new Date(Date.UTC(2023, 0, 1 + day)),
    )

  const pools = await database
    .select({ id: oncallPools.id, name: oncallPools.name })
    .from(oncallPools)
    .where(eq(oncallPools.active, true))
    .orderBy(asc(oncallPools.name))

  const header = tr('title', { time: stamp.format(at) })

  if (pools.length === 0) {
    return `${header}\n${tr('noPools')}`
  }

  const rows = await database
    .select({
      id: oncallShifts.id,
      poolId: oncallShifts.poolId,
      userId: oncallShifts.userId,
      state: oncallShifts.state,
      startsAt: oncallShifts.startsAt,
      endsAt: oncallShifts.endsAt,
      weekdays: oncallShifts.weekdays,
      dailyStart: oncallShifts.dailyStart,
      dailyEnd: oncallShifts.dailyEnd,
      offeredAt: oncallShifts.offeredAt,
    })
    .from(oncallShifts)
    .where(
      and(
        inArray(
          oncallShifts.poolId,
          pools.map((pool) => pool.id),
        ),
        lte(oncallShifts.startsAt, at),
        gt(oncallShifts.endsAt, at),
      ),
    )
    .orderBy(asc(oncallShifts.startsAt), asc(oncallShifts.slot))

  const active = rows.filter((row) =>
    isCoveredByPattern(
      { startsAt: row.startsAt, endsAt: row.endsAt, pattern: parseOncallPattern(row) },
      at,
    ),
  )

  const technicianIds = [
    ...new Set(active.flatMap((row) => (row.userId === null ? [] : [row.userId]))),
  ]
  const people = new Map(
    (technicianIds.length === 0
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
    ).map((person) => [person.id, person]),
  )
  const reachable =
    technicianIds.length === 0
      ? new Set<string>()
      : new Set(
          (await readCompliance(database))
            .filter((entry) => entry.compliant && entry.channelCount > 0)
            .map((entry) => entry.userId),
        )

  const lines = [header]

  for (const pool of pools) {
    const shifts = active.filter((row) => row.poolId === pool.id)

    if (shifts.length === 0) {
      lines.push(`• ${tr('noShift', { pool: pool.name })}`)
      continue
    }

    for (const shift of shifts) {
      const pattern = parseOncallPattern(shift)
      const period =
        pattern === null
          ? `${stamp.format(shift.startsAt)} – ${stamp.format(shift.endsAt)}`
          : `${pattern.weekdays.map(weekdayName).join(', ')} ${pattern.dailyStart}–${pattern.dailyEnd} (${stamp.format(shift.startsAt)} – ${stamp.format(shift.endsAt)})`
      const person = shift.userId === null ? undefined : people.get(shift.userId)
      let holder: string

      if (person === undefined) {
        holder = shift.offeredAt === null ? tr('unstaffed') : tr('offered')
      } else {
        const name = `${person.givenName} ${person.familyName}`.trim() || person.email

        holder = tr('person', {
          name,
          phone: person.mobilePhone ?? tr('noPhone'),
          reach: reachable.has(person.id) ? tr('reachable') : tr('notReachable'),
        })
      }

      lines.push(
        `• ${tr('shift', {
          pool: pool.name,
          period,
          state: t(lang, `oncall.report.states.${shift.state}`),
          holder,
        })}`,
      )
    }
  }

  return lines.join('\n')
}
