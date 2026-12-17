import { and, desc, eq, inArray } from 'drizzle-orm'

import {
  LOCATION_REQUEST_STATUS_VALUES,
  LOCATION_VISIBILITY_MINUTES_DEFAULT,
  type EscalationLocationTarget,
  type LocationPosition,
  type LocationRequestState,
  type LocationRequestStatusValue,
  type TicketCommentLocation,
  type TicketLocation,
} from '@stoerdesk/shared'

import type { Env } from '../config/env'
import type { Database } from '../db/client'
import {
  escalationActions,
  locationRequests,
  locations,
  objects,
  ticketEvents,
  tickets,
  users,
} from '../db/schema'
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

/**
 * The error of the answer of a colleague (`specs/20-location-sharing.md` §20.5):
 * the route turns it into the `{ code, params }` envelope of the API — never
 * translated text.
 */
export class LocationServiceError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'LocationServiceError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

/** The name of a colleague — display data, never a contact value. */
async function displayNames(database: Db, ids: readonly string[]): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter((id) => id !== ''))]

  if (wanted.length === 0) {
    return new Map()
  }

  const rows = await database
    .select({ id: users.id, givenName: users.givenName, familyName: users.familyName })
    .from(users)
    .where(inArray(users.id, wanted))

  const names = new Map<string, string>()

  for (const row of rows) {
    const name = `${row.givenName ?? ''} ${row.familyName ?? ''}`.trim()

    if (name !== '') {
      names.set(row.id, name)
    }
  }

  return names
}

/**
 * The visibility of the position of a request (§20.2): the `minutes` of the
 * action that asked. A request whose action is gone — or one that never named
 * a visibility — keeps the default of 30 minutes.
 */
async function visibilityMinutesOf(database: Db, request: LocationRequestRow): Promise<number> {
  const [action] = await database
    .select({ config: escalationActions.config })
    .from(escalationActions)
    .where(
      and(
        eq(escalationActions.ruleKey, request.ruleKey),
        eq(escalationActions.key, request.actionKey),
        eq(escalationActions.type, 'request_location'),
      ),
    )
    .limit(1)

  const config =
    typeof action?.config === 'object' && action.config !== null
      ? (action.config as Record<string, unknown>)
      : {}
  const minutes = typeof config.minutes === 'number' ? Math.trunc(config.minutes) : 0

  if (minutes <= 0 || minutes > 1440) {
    return LOCATION_VISIBILITY_MINUTES_DEFAULT
  }

  return minutes
}

/** The state of a request as the database holds it (§20.4). */
function asRequestStatus(value: string): LocationRequestStatusValue {
  return LOCATION_REQUEST_STATUS_VALUES.includes(value as LocationRequestStatusValue)
    ? (value as LocationRequestStatusValue)
    : 'pending'
}

/**
 * The requests of a ticket with their state (§20.5, §20.7). A request whose
 * deadline is past is `expired`: the state is derived from the deadline and
 * the write follows the derivation (§20.5).
 */
export async function readLocationRequests(
  database: Db,
  ticketId: string,
  now = new Date(),
): Promise<LocationRequestState[]> {
  const rows = await database
    .select({
      id: locationRequests.id,
      ticketId: locationRequests.ticketId,
      userId: locationRequests.userId,
      requestedByUserId: locationRequests.requestedByUserId,
      status: locationRequests.status,
      expiresAt: locationRequests.expiresAt,
      answeredAt: locationRequests.answeredAt,
      createdAt: locationRequests.createdAt,
      ruleKey: locationRequests.ruleKey,
      actionKey: locationRequests.actionKey,
    })
    .from(locationRequests)
    .where(eq(locationRequests.ticketId, ticketId))
    .orderBy(desc(locationRequests.createdAt))

  for (const row of rows) {
    if (row.status === 'pending' && row.expiresAt.getTime() <= now.getTime()) {
      await database
        .update(locationRequests)
        .set({ status: 'expired' })
        .where(eq(locationRequests.id, row.id))
    }
  }

  const names = await displayNames(
    database,
    rows.flatMap((row) => [row.requestedByUserId ?? '', row.userId]),
  )

  const states: LocationRequestState[] = []

  for (const row of rows) {
    const expired = row.status === 'pending' && row.expiresAt.getTime() <= now.getTime()

    states.push({
      id: row.id,
      ticketId: row.ticketId,
      userId: row.userId,
      requestedByUserId: row.requestedByUserId,
      requestedByName:
        row.requestedByUserId === null ? null : (names.get(row.requestedByUserId) ?? null),
      status: expired ? 'expired' : asRequestStatus(row.status),
      expiresAt: row.expiresAt.toISOString(),
      answeredAt: row.answeredAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      visibilityMinutes: await visibilityMinutesOf(database, {
        id: row.id,
        ticketId: row.ticketId,
        ruleKey: row.ruleKey,
        actionKey: row.actionKey,
        userId: row.userId,
        requestedByUserId: row.requestedByUserId,
        status: row.status,
        expiresAt: row.expiresAt,
        answeredAt: row.answeredAt,
        createdAt: row.createdAt,
      }),
    })
  }

  return states
}

/**
 * The newest position of the ticket — only while it is visible (§20.7). After
 * the visibility the answer carries no position; the office still sees that the
 * colleague shared one.
 */
async function readVisiblePosition(
  database: Db,
  ticketId: string,
  now: Date,
): Promise<LocationPosition | null> {
  const rows = await database
    .select({
      userId: locations.userId,
      latitude: locations.latitude,
      longitude: locations.longitude,
      accuracyM: locations.accuracyM,
      visibleUntil: locations.visibleUntil,
      capturedAt: locations.capturedAt,
    })
    .from(locations)
    .where(eq(locations.ticketId, ticketId))
    .orderBy(desc(locations.createdAt))

  const row = rows.find((entry) => entry.visibleUntil.getTime() > now.getTime())

  if (row === undefined) {
    return null
  }

  const names = await displayNames(database, [row.userId])

  return {
    latitude: row.latitude,
    longitude: row.longitude,
    accuracyM: row.accuracyM,
    visibleUntil: row.visibleUntil.toISOString(),
    capturedAt: row.capturedAt.toISOString(),
    userId: row.userId,
    sharedByName: names.get(row.userId) ?? null,
  }
}

/**
 * The state of the position of a ticket (§20.5, §20.7): the requests of the
 * ticket with their state and — while the visibility lasts — the position of
 * the colleague. The customer views read the same service and never show the
 * position (the public view is WP-M71-05).
 */
export async function readTicketLocation(
  database: Db,
  ticketId: string,
  now = new Date(),
): Promise<TicketLocation> {
  const requests = await readLocationRequests(database, ticketId, now)
  const position = await readVisiblePosition(database, ticketId, now)
  const answered = requests.find((request) => request.status === 'accepted')

  return {
    requests,
    position,
    lastSharedAt: answered?.answeredAt ?? null,
  }
}

/**
 * The open request of the colleague (§20.5): the colleague must be the one the
 * request names — another colleague gets `403 forbidden` — and the request
 * must be open: a request that was answered or whose deadline is past gets
 * `409 location_request_closed`. A ticket without a request at all gets
 * `404 location_request_not_found`.
 */
async function openRequestOf(
  database: Db,
  ticketId: string,
  userId: string,
  now: Date,
): Promise<LocationRequestRow> {
  const rows = await database
    .select({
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
    .from(locationRequests)
    .where(eq(locationRequests.ticketId, ticketId))
    .orderBy(desc(locationRequests.createdAt))

  if (rows.length === 0) {
    throw new LocationServiceError(404, 'location_request_not_found', { ticketId })
  }

  const own = rows.filter((row) => row.userId === userId)
  const open = own.find((row) => row.status === 'pending')

  if (open === undefined) {
    if (own.length === 0) {
      // The request names another colleague — the colleague alone decides (§20.5).
      throw new LocationServiceError(403, 'forbidden', { ticketId })
    }

    throw new LocationServiceError(409, 'location_request_closed', { ticketId })
  }

  if (open.expiresAt.getTime() <= now.getTime()) {
    // The deadline is past: the request is expired — the write follows the
    // derivation (§20.5).
    await database
      .update(locationRequests)
      .set({ status: 'expired' })
      .where(eq(locationRequests.id, open.id))

    throw new LocationServiceError(409, 'location_request_closed', {
      ticketId,
      requestId: open.id,
    })
  }

  return open
}

/** The answer of the colleague: the request, the time of the answer (§20.5). */
export type LocationAnswer = {
  /** The request the answer belongs to. */
  requestId: string
  /** The time of the answer. */
  answeredAt: string
  /** The time until the position is visible to the readers of the ticket (§20.4). */
  visibleUntil: string | null
}

/**
 * The share of the colleague (§20.5, §20.6): the position the browser read
 * after his consent, the state of the request (`accepted`) and an **internal**
 * entry in the history of the ticket (§20.7). The numbers never reach the
 * history — the entry names the colleague and the time.
 */
export async function shareLocation(
  database: Db,
  ctx: {
    ticketId: string
    userId: string
    latitude: number
    longitude: number
    accuracyM: number | null
    capturedAt: Date
    now?: Date
  },
): Promise<LocationAnswer> {
  const now = ctx.now ?? new Date()
  const request = await openRequestOf(database, ctx.ticketId, ctx.userId, now)
  const minutes = await visibilityMinutesOf(database, request)
  const visibleUntil = new Date(now.getTime() + minutes * 60_000)

  return await database.transaction(async (tx) => {
    // The answer closes the request: the first answer wins, a second one gets
    // `409 location_request_closed` (§20.5).
    const claimed = await tx
      .update(locationRequests)
      .set({ status: 'accepted', answeredAt: now })
      .where(
        and(eq(locationRequests.id, request.id), eq(locationRequests.status, 'pending')),
      )
      .returning({ id: locationRequests.id })

    if (claimed.length === 0) {
      throw new LocationServiceError(409, 'location_request_closed', {
        ticketId: ctx.ticketId,
        requestId: request.id,
      })
    }

    await tx.insert(locations).values({
      ticketId: ctx.ticketId,
      requestId: request.id,
      userId: ctx.userId,
      latitude: ctx.latitude,
      longitude: ctx.longitude,
      accuracyM: ctx.accuracyM,
      visibleUntil,
      capturedAt: ctx.capturedAt,
    })

    // The entry of the history stays in the house (§20.7): the office sees that
    // the colleague shared his position — the position itself never lands here.
    await tx.insert(ticketEvents).values({
      ticketId: ctx.ticketId,
      type: 'location_shared',
      actorKind: 'user',
      actorUserId: ctx.userId,
      payload: { requestId: request.id, visibilityMinutes: minutes },
    })

    return {
      requestId: request.id,
      answeredAt: now.toISOString(),
      visibleUntil: visibleUntil.toISOString(),
    }
  })
}

/**
 * The refusal of the colleague (§20.5, §20.6): the state of the request
 * (`declined`) and an **internal** entry in the history of the ticket — the
 * office sees that the colleague was asked and what he decided, without a
 * position (§20.6).
 */
export async function declineLocation(
  database: Db,
  ctx: {
    ticketId: string
    userId: string
    now?: Date
  },
): Promise<LocationAnswer> {
  const now = ctx.now ?? new Date()
  const request = await openRequestOf(database, ctx.ticketId, ctx.userId, now)

  return await database.transaction(async (tx) => {
    const claimed = await tx
      .update(locationRequests)
      .set({ status: 'declined', answeredAt: now })
      .where(
        and(eq(locationRequests.id, request.id), eq(locationRequests.status, 'pending')),
      )
      .returning({ id: locationRequests.id })

    if (claimed.length === 0) {
      throw new LocationServiceError(409, 'location_request_closed', {
        ticketId: ctx.ticketId,
        requestId: request.id,
      })
    }

    await tx.insert(ticketEvents).values({
      ticketId: ctx.ticketId,
      type: 'location_declined',
      actorKind: 'user',
      actorUserId: ctx.userId,
      payload: { requestId: request.id },
    })

    return {
      requestId: request.id,
      answeredAt: now.toISOString(),
      visibleUntil: null,
    }
  })
}

/**
 * The position of a comment (`specs/20-location-sharing.md` §20.8, ADR-0089,
 * WP-M71-07): the colleague shares his position **with a comment** — without a
 * request of the workflow. The row belongs to the ticket and to nothing else,
 * and the retention job deletes it with the deadline of the positions (§20.9).
 *
 * The switch „nur intern" (ADR-0034) applies to **everything** the comment
 * carries: the position of an internal comment stays in the house. It is
 * therefore not the current position of the ticket — it rides with the comment
 * and reaches the colleagues of the house only. The position of a normal
 * comment reaches everybody who may see the ticket — the reporter of the fault
 * over the QR code included — like the text of the comment does (§20.8).
 */
export async function writeCommentLocation(
  database: Db,
  input: {
    ticketId: string
    userId: string
    latitude: number
    longitude: number
    accuracyM: number | null
    capturedAt: Date
    /** `true` — the comment is internal: the position stays in the house (§20.8). */
    internal: boolean
    now?: Date
  },
): Promise<{ id: string; visibleUntil: Date }> {
  const now = input.now ?? new Date()

  // The position of a normal comment is the current position of the ticket for
  // the visibility window of a position of a colleague (§20.2, §20.7). The
  // position of an internal comment is not one: it never reaches the customer
  // (§20.8, ADR-0034) — it rides with the comment.
  const visibleUntil = input.internal
    ? now
    : new Date(now.getTime() + LOCATION_VISIBILITY_MINUTES_DEFAULT * 60_000)

  const [inserted] = await database
    .insert(locations)
    .values({
      ticketId: input.ticketId,
      // The position answers no request of the workflow (§20.4): the colleague
      // shares it with the comment.
      requestId: null,
      userId: input.userId,
      latitude: input.latitude,
      longitude: input.longitude,
      accuracyM: input.accuracyM,
      visibleUntil,
      capturedAt: input.capturedAt,
    })
    .returning({ id: locations.id })

  if (inserted === undefined) {
    throw new LocationServiceError(500, 'comment_location_not_written', { ticketId: input.ticketId })
  }

  return { id: inserted.id, visibleUntil }
}

/**
 * The id of the position a comment carries (§20.8): the comment event names
 * the position in its payload — the position itself lives in `locations` and
 * the retention job deletes it with the deadline (§20.9). A comment without a
 * position has no id.
 */
export function commentLocationId(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) {
    return null
  }

  const id = (payload as { locationId?: unknown }).locationId

  return typeof id === 'string' && id !== '' ? id : null
}

/**
 * The positions of the comments of a ticket (§20.8): the attachment rides with
 * the comment. The map from the id of the position to the position itself — a
 * comment without a position has no entry, and a position that the retention
 * job deleted with the deadline (§20.9) has none either: the comment stays,
 * the position is gone (§20.8).
 */
export async function readCommentLocations(
  database: Db,
  events: readonly { payload: unknown }[],
): Promise<Map<string, TicketCommentLocation>> {
  const ids = new Set<string>()

  for (const event of events) {
    const id = commentLocationId(event.payload)

    if (id !== null) {
      ids.add(id)
    }
  }

  if (ids.size === 0) {
    return new Map()
  }

  const rows = await database
    .select({
      id: locations.id,
      latitude: locations.latitude,
      longitude: locations.longitude,
      accuracyM: locations.accuracyM,
      capturedAt: locations.capturedAt,
    })
    .from(locations)
    .where(inArray(locations.id, [...ids]))

  return new Map(
    rows.map((row) => [
      row.id,
      {
        latitude: row.latitude,
        longitude: row.longitude,
        accuracyM: row.accuracyM,
        capturedAt: row.capturedAt.toISOString(),
      },
    ]),
  )
}
