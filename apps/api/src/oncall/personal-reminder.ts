import { and, eq, gt, inArray, isNull, sql } from 'drizzle-orm'
import fp from 'fastify-plugin'
import { z } from 'zod'
import { PERMISSIONS } from '@stoerdesk/shared'

import { requirePermission } from '../auth/requirePermission'
import type { Env } from '../config/env'
import { loadEnv } from '../config/env'
import type { Database } from '../db/client'
import {
  oncallReminderPreferences,
  oncallShiftRemindersSent,
  oncallShifts,
} from '../db/schema'
import { enqueueOncallOutbox } from '../notifications/outbox'

type Db = Database['database']

/**
 * The personal reminder before the own shifts (`specs/04-oncall.md` §4a.11.4,
 * ADR-0078): on or off, the lead in hours or days, the priority of the
 * message. The contract belongs to this route alone — the web page of the
 * readiness reads and writes it.
 */
export const oncallReminderSchema = z.object({
  enabled: z.boolean(),
  leadAmount: z.number().int().min(1).max(99),
  leadUnit: z.enum(['hours', 'days']),
  priority: z.enum(['low', 'normal', 'high', 'urgent']),
})

export type OnCallReminder = z.infer<typeof oncallReminderSchema>

/**
 * The personal reminder before a shift (`specs/04-oncall.md` §4a.11.4,
 * ADR-0078, WP-M53-06).
 *
 * Every user decides for himself whether he is reminded of his own shifts,
 * how long before — a number of hours or days — and how loud. The escalation
 * scan of every minute sends `oncall.shift_reminder` once per shift and user
 * for every published or confirmed shift of the user whose start lies inside
 * the lead.
 */

/** The answer without a stored row: off, one day before, normal. */
export const DEFAULT_REMINDER: OnCallReminder = {
  enabled: false,
  leadAmount: 1,
  leadUnit: 'days',
  priority: 'normal',
}

/** The loudness of a priority: the ntfy level and the urgency of the browser push. */
export const REMINDER_LOUDNESS: Record<
  OnCallReminder['priority'],
  { ntfyPriority: number; urgency?: 'high' }
> = {
  low: { ntfyPriority: 2 },
  normal: { ntfyPriority: 3 },
  high: { ntfyPriority: 4, urgency: 'high' },
  urgent: { ntfyPriority: 5, urgency: 'high' },
}

/** The states of a shift whose technician holds or is about to hold the duty. */
const REMINDED_STATES = ['PLANNED', 'CONFIRMED', 'SWAP_REQUESTED']

export async function readReminder(database: Db, userId: string): Promise<OnCallReminder> {
  const [row] = await database
    .select({
      enabled: oncallReminderPreferences.enabled,
      leadAmount: oncallReminderPreferences.leadAmount,
      leadUnit: oncallReminderPreferences.leadUnit,
      priority: oncallReminderPreferences.priority,
    })
    .from(oncallReminderPreferences)
    .where(eq(oncallReminderPreferences.userId, userId))
    .limit(1)

  return row === undefined ? DEFAULT_REMINDER : oncallReminderSchema.parse(row)
}

export async function writeReminder(
  database: Db,
  userId: string,
  reminder: OnCallReminder,
): Promise<OnCallReminder> {
  await database
    .insert(oncallReminderPreferences)
    .values({ userId, ...reminder, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: oncallReminderPreferences.userId,
      set: { ...reminder, updatedAt: new Date() },
    })

  return reminder
}

/**
 * Sends the due personal reminders (§4a.11.4). A shift is due when its user
 * switched the reminder on, the shift holds or is about to hold the duty, it
 * has not started and its start is at most the lead away. The marker of
 * `oncall_shift_reminders_sent` is written first, so two scans never send the
 * same reminder twice. Returns the number of reminded shifts.
 */
export async function sendPersonalShiftReminders(
  database: Db,
  env: Env,
  now: Date = new Date(),
): Promise<{ remindersSent: number }> {
  const leadHours = sql`CASE WHEN ${oncallReminderPreferences.leadUnit} = 'days' THEN ${oncallReminderPreferences.leadAmount} * 24 ELSE ${oncallReminderPreferences.leadAmount} END`

  const due = await database
    .select({
      id: oncallShifts.id,
      poolId: oncallShifts.poolId,
      state: oncallShifts.state,
      startsAt: oncallShifts.startsAt,
      endsAt: oncallShifts.endsAt,
      userId: oncallReminderPreferences.userId,
      priority: oncallReminderPreferences.priority,
      leadAmount: oncallReminderPreferences.leadAmount,
      leadUnit: oncallReminderPreferences.leadUnit,
    })
    .from(oncallShifts)
    .innerJoin(
      oncallReminderPreferences,
      and(
        eq(oncallReminderPreferences.userId, oncallShifts.userId),
        eq(oncallReminderPreferences.enabled, true),
      ),
    )
    .leftJoin(
      oncallShiftRemindersSent,
      and(
        eq(oncallShiftRemindersSent.shiftId, oncallShifts.id),
        eq(oncallShiftRemindersSent.userId, oncallShifts.userId),
      ),
    )
    .where(
      and(
        inArray(oncallShifts.state, REMINDED_STATES),
        gt(oncallShifts.startsAt, now),
        sql`${oncallShifts.startsAt} <= ${now.toISOString()}::timestamptz + make_interval(hours => ${leadHours})`,
        isNull(oncallShiftRemindersSent.shiftId),
      ),
    )

  let remindersSent = 0

  for (const shift of due) {
    const priority = oncallReminderSchema.shape.priority.parse(shift.priority)

    const sent = await database.transaction(async (tx) => {
      const marked = await tx
        .insert(oncallShiftRemindersSent)
        .values({ shiftId: shift.id, userId: shift.userId })
        .onConflictDoNothing()
        .returning({ shiftId: oncallShiftRemindersSent.shiftId })

      if (marked.length === 0) {
        return false
      }

      await enqueueOncallOutbox(
        tx,
        {
          shift,
          eventType: 'oncall.shift_reminder',
          userId: shift.userId,
          extra: {
            ...REMINDER_LOUDNESS[priority],
            reminderPriority: priority,
            leadAmount: shift.leadAmount,
            leadUnit: shift.leadUnit,
          },
        },
        env,
      )

      return true
    })

    if (sent) {
      remindersSent += 1
    }
  }

  return { remindersSent }
}

export type PersonalReminderRoutesOptions = { database: Db }

/** `GET`/`PUT /api/v1/oncall/reminder`: the own reminder (§4a.11.4). */
export const personalReminderRoutes = fp<PersonalReminderRoutesOptions>(
  async (app, { database }) => {
    app.get(
      '/api/v1/oncall/reminder',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const userId = request.user?.id

        if (userId === undefined || userId === '') {
          return reply.code(403).send({ code: 'forbidden', params: {} })
        }

        return reply.send(await readReminder(database, userId))
      },
    )

    app.put(
      '/api/v1/oncall/reminder',
      { preHandler: requirePermission(database, PERMISSIONS.oncall.read) },
      async (request, reply) => {
        const userId = request.user?.id

        if (userId === undefined || userId === '') {
          return reply.code(403).send({ code: 'forbidden', params: {} })
        }

        const parsed = oncallReminderSchema.safeParse(request.body)

        if (!parsed.success) {
          return reply.code(400).send({
            code: 'invalid_request',
            params: {
              fields: [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))],
            },
          })
        }

        return reply.send(await writeReminder(database, userId, parsed.data))
      },
    )
  },
  { name: 'stoerdesk-oncall-personal-reminder-routes' },
)

/** The scan of the escalation job with the environment of the process. */
export function sendDuePersonalReminders(database: Db) {
  return sendPersonalShiftReminders(database, loadEnv())
}
