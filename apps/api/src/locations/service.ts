import { and, eq } from 'drizzle-orm'

import type { EscalationLocationTarget } from '@stoerdesk/shared'

import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { locationRequests, objects, tickets, users } from '../db/schema'
import { resolveGroupMemberIds, resolvePoolMemberIds } from '../oncall/members'
import { writeItems } from '../notifications/items'
import { enqueuePersonalDeliveries } from '../notifications/outbox'
import { personalRecipients } from '../notifications/receivers'

/**
 * The request for a position (`specs/20-location-sharing.md` §20.2, ADR-0089):
 * the action `request_location` asks a colleague for his position — it writes
 * the **request** and the task of the colleague in his inbox, never a position.
 * The colleague alone decides whether he shares his position (§20.6).
 *
 * The request waits in the inbox of the colleague until its deadline; the
 * visibility of the position he may share is the `minutes` of the action
 * (§20.2), the answer of the colleague is WP-M71-03.
 */

type Db = Database['database']

/**
 * The window a colleague has to answer the request (§20.2): the request waits
 * in his inbox until its deadline. The chapter names no setting for it — the
 * visibility of the position is the `minutes` of the action, the answer window
 * is the hour below.
 */
export const LOCATION_REQUEST_MINUTES = 60

/** The event type of the task of the colleague in his inbox (§20.2). */
export const LOCATION_REQUEST_EVENT = 'ticket.location_requested'

/** A request of the workflow as the service writes it (§20.4). */
export type LocationRequestRow = {
  id: string
  ticketId: string
  ruleKey: string
  actionKey: string
  userId: string
  requestedByUserId: string | null
  status: string
  expiresAt: Date
  answeredAt: Date | null
  createdAt: Date
}

/** The context of a request: the ticket, the rule, the action and the target (§20.2). */
export type LocationRequestContext = {
  /** The ticket of the request. */
  ticketId: string
  /** The rule that asked. */
  ruleKey: string
  /** The stage of the rule — empty for a rule without a stage. */
  stageKey: string | null
  /** The action that asked. */
  actionKey: string
  /** The colleague who is asked: the target of the action (§20.2). */
  target: EscalationLocationTarget
  /** The colleague of the office who pressed the stage — empty for the minute scan. */
  requestedByUserId: string | null
  /**
   * The environment of the installation — the fallback of a colleague without a
   * channel of his own (§11.7, ADR-0045).
   */
  env?: Env
}

/**
 * The colleagues of the target of the action (§20.2): one technician, a
 * readiness pool, a user group or the technician of the ticket (`assigned`).
 * The target is resolved like the target of a `notify` action
 * (`escalation/distribution.ts`); a deactivated account is nobody.
 */
async function colleaguesOf(
  database: Db,
  target: EscalationLocationTarget,
  ticketId: string,
): Promise<string[]> {
  if (target.kind === 'user') {
    const rows = await database
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, target.id), eq(users.active, true)))

    return rows.map((row) => row.id)
  }

  if (target.kind === 'pool') {
    return resolvePoolMemberIds(database, target.id)
  }

  if (target.kind === 'group') {
    return resolveGroupMemberIds(database, target.id)
  }

  // The technician of the ticket (§7.14, ADR-0033): a ticket without a
  // technician asks nobody.
  const rows = await database
    .select({ assignedUserId: tickets.assignedUserId })
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .limit(1)

  const assigned = rows[0]?.assignedUserId

  return assigned === null || assigned === undefined ? [] : [assigned]
}

/**
 * Writes the request of one colleague — or nothing, when his request is still
 * open (§20.2): a rule that fires twice (the minute scan) writes one request
 * per colleague and per ticket, and the deadline of the open request stays.
 *
 * A request whose deadline is past is `expired` (§20.5); the new request
 * replaces it.
 */
async function writeRequest(
  database: Db,
  input: {
    ctx: LocationRequestContext
    userId: string
    now: Date
    expiresAt: Date
  },
): Promise<LocationRequestRow | null> {
  const open = await database
    .select({
      id: locationRequests.id,
      expiresAt: locationRequests.expiresAt,
    })
    .from(locationRequests)
    .where(
      and(
        eq(locationRequests.ticketId, input.ctx.ticketId),
        eq(locationRequests.userId, input.userId),
        eq(locationRequests.status, 'pending'),
      ),
    )
    .limit(1)

  const existing = open[0]

  if (existing !== undefined) {
    if (existing.expiresAt.getTime() > input.now.getTime()) {
      // The request is open: the deadline stays, no second request is written.
      return null
    }

    await database
      .update(locationRequests)
      .set({ status: 'expired' })
      .where(eq(locationRequests.id, existing.id))
  }

  const inserted = await database
    .insert(locationRequests)
    .values({
      ticketId: input.ctx.ticketId,
      ruleKey: input.ctx.ruleKey,
      actionKey: input.ctx.actionKey,
      userId: input.userId,
      requestedByUserId: input.ctx.requestedByUserId,
      status: 'pending',
      expiresAt: input.expiresAt,
    })
    .onConflictDoNothing()
    .returning({
      id: locationRequests.id,
      ticketId: locationRequests.ticketId,
      ruleKey: locationRequests.ruleKey,
      actionKey: locationRequests.actionKey,
      userId: locationRequests.userId,
      requestedByUserId: locationRequests.requestedByUserId,
      status: locationRequests.status,
      expiresAt: locationRequests.expiresAt,
      answeredAt: locationRequests.answeredAt,
      createdAt: locationRequests.createdAt,
    })

  return inserted[0] ?? null
}

/**
 * The task of the colleague in his inbox (§20.2): one task per colleague and
 * ticket, with the deep link into the ticket. The message over the channels he
 * chose rides with it (ADR-0037, ADR-0052) — a colleague without a channel of
 * his own still finds the task under `/notifications`.
 */
async function notifyColleagues(
  database: Db,
  input: {
    ctx: LocationRequestContext
    colleagues: readonly string[]
  },
): Promise<void> {
  const rows = await database
    .select({
      ticketNo: tickets.ticketNo,
      priority: tickets.priority,
      objectName: objects.name,
    })
    .from(tickets)
    .innerJoin(objects, eq(objects.id, tickets.objectId))
    .where(eq(tickets.id, input.ctx.ticketId))
    .limit(1)

  const ticket = rows[0]

  if (ticket === undefined) {
    return
  }

  const target = {
    ticketNo: ticket.ticketNo,
    priority: ticket.priority,
    objectName: ticket.objectName,
    escalationRule: input.ctx.ruleKey,
    escalationStage: input.ctx.stageKey,
    requestedBy: input.ctx.requestedByUserId,
  }

  const recipients = await personalRecipients(database, input.colleagues, input.ctx.env)

  await enqueuePersonalDeliveries(
    database,
    recipients.map((recipient) => ({
      userId: recipient.userId,
      channel: recipient.channel,
      eventType: LOCATION_REQUEST_EVENT,
      title: ticket.ticketNo,
      body: [ticket.priority, ticket.objectName, input.ctx.ruleKey, input.ctx.stageKey]
        .filter((value) => value !== '' && value !== null && value !== undefined)
        .join(' · '),
      ticketId: input.ctx.ticketId,
      target: {
        ...target,
        ...(recipient.target === '' ? {} : { recipientTarget: recipient.target }),
        ...(recipient.channel === 'ntfy' && recipient.target !== ''
          ? { ntfyTopic: recipient.target }
          : {}),
      },
    })),
  )

  // The task of a colleague without a channel of his own (§11.18): the message
  // never vanishes because no way carries it.
  const reached = new Set(recipients.map((recipient) => recipient.userId))
  const unreached = input.colleagues.filter((userId) => !reached.has(userId))

  await writeItems(
    database,
    unreached.map((userId) => ({
      userId,
      eventType: LOCATION_REQUEST_EVENT,
      target,
    })),
  )
}

/**
 * Asks the colleagues of the target for their position (§20.2): one request per
 * colleague and the task of the colleague in his inbox. An open request of a
 * colleague is not written again — the deadline stays (§20.2).
 *
 * The service writes the **request**, never a position: the colleague alone
 * decides whether he shares his position (ADR-0089).
 */
export async function requestLocation(
  database: Db,
  ctx: LocationRequestContext,
): Promise<LocationRequestRow[]> {
  const colleagues = await colleaguesOf(database, ctx.target, ctx.ticketId)

  if (colleagues.length === 0) {
    return []
  }

  const now = new Date()
  const expiresAt = new Date(now.getTime() + LOCATION_REQUEST_MINUTES * 60_000)
  const written: LocationRequestRow[] = []

  for (const userId of colleagues) {
    const request = await writeRequest(database, { ctx, userId, now, expiresAt })

    if (request !== null) {
      written.push(request)
    }
  }

  await notifyColleagues(database, { ctx, colleagues })

  return written
}
