import { and, count, eq, type SQL, gte } from 'drizzle-orm'

import type { Database } from '../db/client'
import { reportThrottle } from '../db/schema'

/**
 * Report throttle of the public report endpoint (`specs/06-report-form.md` §7.6,
 * WP-M2-07) and of the public routes of the customer (`specs/19-customer-portal.md`
 * §19.12, ADR-0081). "Suspicious" is more than three attempts per ten minutes per
 * IP **or** per shared dimension — the QR token of a report, the account of a
 * registration. The stack has no cache and no Redis (`PLAN.md` §4), so the window
 * is counted over the append-only `report_throttle` rows — the only store every
 * API instance shares, and the only brake an unauthenticated write path has.
 *
 * This module only detects. The honeypot, the Altcha proof of work and the write
 * of `tickets.suspected_spam` are WP-M2-07b/07c on the create path; the refusal
 * of a suspicious registration is WP-M55-01 on the customer routes.
 */

type Db = Database['database']

/** §7.6: the fourth attempt inside the window is the one that tips over. */
export const SUSPICION_MAX = 3

/** §7.6: every count is measured over this window. */
export const SUSPICION_WINDOW_MS = 10 * 60 * 1000

/**
 * One attempt. `ip` is always there; a second dimension is there when the route
 * has one: the QR token a report arrived with or the hashed address a request
 * for the customer portal carries (ADR-0081 — the rows never hold an address).
 */
export type ReportAttempt = { ip: string; qrToken?: string; account?: string }

/** One attempt, recorded before the request itself is decided (WP-M2-07c). */
export async function recordReportAttempt(database: Db, attempt: ReportAttempt): Promise<void> {
  await database.insert(reportThrottle).values({
    ip: attempt.ip,
    qrToken: attempt.qrToken ?? null,
    account: attempt.account ?? null,
  })
}

async function countAttempts(database: Db, dimension: SQL, since: Date): Promise<number> {
  const [row] = await database
    .select({ total: count() })
    .from(reportThrottle)
    .where(and(gte(reportThrottle.createdAt, since), dimension))

  return Number(row?.total ?? 0)
}

/**
 * The higher of the window counts: an attacker may rotate the second dimension
 * over one IP or spread one dimension over many IPs, and either one has to be
 * caught (§7.6, ADR-0081). A dimension the route does not have is not counted.
 */
export async function recentReportCount(
  database: Db,
  attempt: ReportAttempt,
  windowMs = SUSPICION_WINDOW_MS,
): Promise<number> {
  const since = new Date(Date.now() - windowMs)
  const dimensions: SQL[] = [eq(reportThrottle.ip, attempt.ip)]

  if (attempt.qrToken !== undefined) {
    dimensions.push(eq(reportThrottle.qrToken, attempt.qrToken))
  }

  if (attempt.account !== undefined) {
    dimensions.push(eq(reportThrottle.account, attempt.account))
  }

  const counts = await Promise.all(
    dimensions.map((dimension) => countAttempts(database, dimension, since)),
  )

  return Math.max(...counts)
}

/** §7.6: more attempts than `SUSPICION_MAX` inside `SUSPICION_WINDOW_MS`. */
export async function isReportSuspicious(database: Db, attempt: ReportAttempt): Promise<boolean> {
  return (await recentReportCount(database, attempt)) > SUSPICION_MAX
}
