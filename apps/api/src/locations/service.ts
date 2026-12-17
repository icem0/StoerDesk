import { and, desc, eq, gt, inArray, isNotNull } from 'drizzle-orm'

import {
  LOCATION_REQUEST_STATUS_VALUES,
  LOCATION_VISIBILITY_MINUTES_DEFAULT,
  type LocationPosition,
  type LocationRequestState,
  type LocationRequestStatusValue,
  type LocationShareMode,
  type LocationTrailPoint,
  type TicketCommentLocation,
  type TicketLocation,
} from '@stoerdesk/shared'

import type { Database } from '../db/client'
import { locationRequests, locations, ticketEvents, users } from '../db/schema'

/**
 * The share of a position (`specs/20-location-sharing.md` §20.2, ADR-0089,
 * WP-M71-08): the action `request_location` opens the share for the colleague
 * who **pressed** the stage — his own position, nobody else's. It writes the
 * **request**, never a position: the colleague still confirms, and the
 * browser asks for the permission before anything is read (§20.6).
 *
 * The request carries the way of the share: `static` — one fixed point that
 * stays in the ticket — or `track` — the course of the position for the
 * configured minutes while the app of the colleague stays open.
 */

type Db = Database['database']

/**
 * The window the colleague has to confirm the share (§20.2): he pressed the
 * stage himself, so the request waits only a short time for his confirmation.
 */
export const LOCATION_REQUEST_MINUTES = 15

/** A request of the workflow as the service writes it (§20.4). */
export type LocationRequestRow = {
  id: string
  ticketId: string
  ruleKey: string
  actionKey: string
  userId: string
  requestedByUserId: string | null
  status: string
  mode: string
  minutes: number | null
  expiresAt: Date
  answeredAt: Date | null
  createdAt: Date
}

const requestColumns = {
  id: locationRequests.id,
  ticketId: locationRequests.ticketId,
  ruleKey: locationRequests.ruleKey,
  actionKey: locationRequests.actionKey,
  userId: locationRequests.userId,
  requestedByUserId: locationRequests.requestedByUserId,
  status: locationRequests.status,
  mode: locationRequests.mode,
  minutes: locationRequests.minutes,
  expiresAt: locationRequests.expiresAt,
  answeredAt: locationRequests.answeredAt,
  createdAt: locationRequests.createdAt,
}

/** The context of a request: the ticket, the rule, the action and the presser (§20.2). */
export type LocationRequestContext = {
  /** The ticket of the request. */
  ticketId: string
  /** The rule that asked. */
  ruleKey: string
  /** The action that asked. */
  actionKey: string
  /** The colleague who pressed the stage — he shares his own position. */
  userId: string
  /** The way of the share (§20.2). */
  mode: LocationShareMode
  /** The length of the course in minutes — only for `track`. */
  minutes: number
}

/**
 * Opens the share for the colleague who pressed the stage (§20.2): one request
 * with the mode of the action. An open request of the colleague on the same
 * ticket is not written again — a second press while he still confirms
 * changes nothing. A request whose deadline is past is `expired` (§20.5) and
 * the new request replaces it.
 *
 * No message is sent: the colleague stands in the ticket view he just pressed.
 */
export async function requestLocation(
  database: Db,
  ctx: LocationRequestContext,
): Promise<LocationRequestRow | null> {
  const now = new Date()
  const open = await database
    .select({ id: locationRequests.id, expiresAt: locationRequests.expiresAt })
    .from(locationRequests)
    .where(
      and(
        eq(locationRequests.ticketId, ctx.ticketId),
        eq(locationRequests.userId, ctx.userId),
        eq(locationRequests.status, 'pending'),
      ),
    )
    .limit(1)

  const existing = open[0]

  if (existing !== undefined) {
    if (existing.expiresAt.getTime() > now.getTime()) {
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
      ticketId: ctx.ticketId,
      ruleKey: ctx.ruleKey,
      actionKey: ctx.actionKey,
      userId: ctx.userId,
      requestedByUserId: ctx.userId,
      status: 'pending',
      mode: ctx.mode,
      minutes: ctx.mode === 'track' ? ctx.minutes : null,
      expiresAt: new Date(now.getTime() + LOCATION_REQUEST_MINUTES * 60_000),
    })
    .onConflictDoNothing()
    .returning(requestColumns)

  return inserted[0] ?? null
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

/** The state of a request as the database holds it (§20.4). */
function asRequestStatus(value: string): LocationRequestStatusValue {
  return LOCATION_REQUEST_STATUS_VALUES.includes(value as LocationRequestStatusValue)
    ? (value as LocationRequestStatusValue)
    : 'pending'
}

/** The mode of a request as the database holds it (§20.2). */
function asMode(value: string): LocationShareMode {
  return value === 'track' ? 'track' : 'static'
}

/** The length of the course of a request — the default for a row without one. */
function minutesOf(request: Pick<LocationRequestRow, 'minutes'>): number {
  const minutes = request.minutes ?? 0

  return minutes > 0 && minutes <= 1440 ? minutes : LOCATION_VISIBILITY_MINUTES_DEFAULT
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
    .select(requestColumns)
    .from(locationRequests)
    .where(eq(locationRequests.ticketId, ticketId))
    .orderBy(desc(locationRequests.createdAt))

  const stale = rows
    .filter((row) => row.status === 'pending' && row.expiresAt.getTime() <= now.getTime())
    .map((row) => row.id)

  if (stale.length > 0) {
    await database
      .update(locationRequests)
      .set({ status: 'expired' })
      .where(and(inArray(locationRequests.id, stale), eq(locationRequests.status, 'pending')))
  }

  const names = await displayNames(
    database,
    rows.flatMap((row) => [row.requestedByUserId ?? '', row.userId]),
  )

  return rows.map((row) => {
    const mode = asMode(row.mode)

    return {
      id: row.id,
      ticketId: row.ticketId,
      userId: row.userId,
      requestedByUserId: row.requestedByUserId,
      requestedByName:
        row.requestedByUserId === null ? null : (names.get(row.requestedByUserId) ?? null),
      status: stale.includes(row.id) ? 'expired' : asRequestStatus(row.status),
      expiresAt: row.expiresAt.toISOString(),
      answeredAt: row.answeredAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      mode,
      visibilityMinutes: mode === 'track' ? minutesOf(row) : null,
    }
  })
}

/**
 * The current position of the ticket (§20.7, WP-M71-08): the newest position
 * a colleague shared through the workflow. A fixed point (`visible_until`
 * empty) stays visible; a course is visible while it runs, and after its end
 * the ticket shows no position — an older fixed point does not come back.
 * The positions of the comments ride with their comments and are never the
 * position of the ticket (§20.8).
 */
async function readVisiblePosition(
  database: Db,
  ticketId: string,
  now: Date,
): Promise<{ position: LocationPosition; trail: LocationTrailPoint[] } | null> {
  const [row] = await database
    .select({
      requestId: locations.requestId,
      userId: locations.userId,
      latitude: locations.latitude,
      longitude: locations.longitude,
      accuracyM: locations.accuracyM,
      visibleUntil: locations.visibleUntil,
      capturedAt: locations.capturedAt,
    })
    .from(locations)
    .where(and(eq(locations.ticketId, ticketId), isNotNull(locations.requestId)))
    .orderBy(desc(locations.createdAt))
    .limit(1)

  if (row === undefined) {
    return null
  }

  if (row.visibleUntil !== null && row.visibleUntil.getTime() <= now.getTime()) {
    return null
  }

  const names = await displayNames(database, [row.userId])
  const mode: LocationShareMode = row.visibleUntil === null ? 'static' : 'track'

  // The trail of a running course: every point of the same request, oldest
  // first (§20.2). A fixed point has no trail.
  const trail =
    mode === 'track' && row.requestId !== null
      ? await database
          .select({
            latitude: locations.latitude,
            longitude: locations.longitude,
            capturedAt: locations.capturedAt,
          })
          .from(locations)
          .where(eq(locations.requestId, row.requestId))
          .orderBy(locations.capturedAt)
      : []

  return {
    position: {
      latitude: row.latitude,
      longitude: row.longitude,
      accuracyM: row.accuracyM,
      visibleUntil: row.visibleUntil?.toISOString() ?? null,
      capturedAt: row.capturedAt.toISOString(),
      mode,
      userId: row.userId,
      sharedByName: names.get(row.userId) ?? null,
    },
    trail: trail.map((point) => ({
      latitude: point.latitude,
      longitude: point.longitude,
      capturedAt: point.capturedAt.toISOString(),
    })),
  }
}

/**
 * The state of the position of a ticket (§20.5, §20.7): the requests of the
 * ticket with their state and — while it is visible — the position of the
 * colleague with the trail of a running course.
 */
export async function readTicketLocation(
  database: Db,
  ticketId: string,
  now = new Date(),
): Promise<TicketLocation> {
  const requests = await readLocationRequests(database, ticketId, now)
  const visible = await readVisiblePosition(database, ticketId, now)
  const answered = requests.find((request) => request.status === 'accepted')

  return {
    requests,
    position: visible?.position ?? null,
    trail: visible?.trail ?? [],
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
    .select(requestColumns)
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
  /** The way of the share (§20.2). */
  mode: LocationShareMode
  /** The end of the course — empty for a fixed point and for a refusal. */
  visibleUntil: string | null
}

/**
 * The share of the colleague (§20.5, §20.6): the position the browser read
 * after his consent, the state of the request (`accepted`) and an **internal**
 * entry in the history of the ticket (§20.7). A fixed point has no end of its
 * visibility; a course ends after the minutes of the request and the app adds
 * its further points with `trackLocation`. The numbers never reach the history
 * — the entry names the colleague and the time.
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
  const mode = asMode(request.mode)
  const minutes = mode === 'track' ? minutesOf(request) : null
  const visibleUntil = minutes === null ? null : new Date(now.getTime() + minutes * 60_000)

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
      payload: {
        requestId: request.id,
        mode,
        ...(minutes === null ? {} : { visibilityMinutes: minutes }),
      },
    })

    return {
      requestId: request.id,
      answeredAt: now.toISOString(),
      mode,
      visibleUntil: visibleUntil?.toISOString() ?? null,
    }
  })
}

/**
 * The running course of the colleague on the ticket (§20.2, WP-M71-08): his
 * newest position whose end lies ahead. `null` when he runs no course.
 */
async function runningCourseOf(
  database: Db,
  ticketId: string,
  userId: string,
  now: Date,
): Promise<{ requestId: string; visibleUntil: Date } | null> {
  const [row] = await database
    .select({ requestId: locations.requestId, visibleUntil: locations.visibleUntil })
    .from(locations)
    .where(
      and(
        eq(locations.ticketId, ticketId),
        eq(locations.userId, userId),
        isNotNull(locations.requestId),
        gt(locations.visibleUntil, now),
      ),
    )
    .orderBy(desc(locations.createdAt))
    .limit(1)

  if (row === undefined || row.requestId === null || row.visibleUntil === null) {
    return null
  }

  return { requestId: row.requestId, visibleUntil: row.visibleUntil }
}

/**
 * One further point of the running course (§20.2, WP-M71-08): the app of the
 * colleague sends it while it stays open. The point ends with the course —
 * the end never moves. Without a running course of the colleague the route
 * answers `409 location_track_closed`.
 */
export async function trackLocation(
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
): Promise<{ requestId: string; visibleUntil: string }> {
  const now = ctx.now ?? new Date()
  const course = await runningCourseOf(database, ctx.ticketId, ctx.userId, now)

  if (course === null) {
    throw new LocationServiceError(409, 'location_track_closed', { ticketId: ctx.ticketId })
  }

  await database.insert(locations).values({
    ticketId: ctx.ticketId,
    requestId: course.requestId,
    userId: ctx.userId,
    latitude: ctx.latitude,
    longitude: ctx.longitude,
    accuracyM: ctx.accuracyM,
    visibleUntil: course.visibleUntil,
    capturedAt: ctx.capturedAt,
  })

  return { requestId: course.requestId, visibleUntil: course.visibleUntil.toISOString() }
}

/**
 * The colleague ends his course early (§20.2, WP-M71-08): every point of the
 * course ends now, so the ticket and the public page stop showing it at once.
 */
export async function stopLocationTrack(
  database: Db,
  ctx: { ticketId: string; userId: string; now?: Date },
): Promise<{ requestId: string }> {
  const now = ctx.now ?? new Date()
  const course = await runningCourseOf(database, ctx.ticketId, ctx.userId, now)

  if (course === null) {
    throw new LocationServiceError(409, 'location_track_closed', { ticketId: ctx.ticketId })
  }

  await database
    .update(locations)
    .set({ visibleUntil: now })
    .where(eq(locations.requestId, course.requestId))

  return { requestId: course.requestId }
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
      mode: asMode(request.mode),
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
 * The position of a comment is a **fixed point** (§20.8, WP-M71-08): a
 * snapshot that rides with the comment — never a course and never the current
 * position of the ticket. The switch „nur intern" (ADR-0034) applies to it like
 * to the text: the position of an internal comment stays in the house, the
 * position of a normal comment reaches everybody who may see the ticket — the
 * reporter of the fault over the QR code included.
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
  },
): Promise<{ id: string }> {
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
      // A fixed point: no end of a course (§20.4).
      visibleUntil: null,
      capturedAt: input.capturedAt,
    })
    .returning({ id: locations.id })

  if (inserted === undefined) {
    throw new LocationServiceError(500, 'comment_location_not_written', { ticketId: input.ticketId })
  }

  return { id: inserted.id }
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
