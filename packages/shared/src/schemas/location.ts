import { z } from 'zod'

/**
 * The way a `request_location` action shares the position (§20.2, WP-M71-08):
 * `static` shares the position once — a fixed point that stays in the ticket —
 * and `track` shares the course of the position for the configured minutes
 * while the app of the colleague stays open.
 *
 * The action names no target: the colleague who presses the stage shares
 * **his own** position, nobody else's (§20.2).
 */
export const LOCATION_SHARE_MODES = ['static', 'track'] as const

export const locationShareModeSchema = z.enum(LOCATION_SHARE_MODES)

export type LocationShareMode = z.infer<typeof locationShareModeSchema>

/**
 * The position of a colleague (`specs/20-location-sharing.md` §20.4–§20.5,
 * ADR-0089, WP-M71-03): the contract of the **answer** of the colleague.
 *
 * The colleague alone decides (§20.5, §20.6): the body of the answer carries
 * the numbers the browser read after his consent, the state of the request
 * tells the office what happened, and the position carries the time until it
 * is visible to the readers of the ticket. Nothing here is a position of a
 * person who did not agree — the service writes the position only for the
 * colleague the request names.
 */

/**
 * The states of a request of the workflow (§20.4): `pending` waits for the
 * answer of the colleague, `accepted` and `declined` are his answer, and
 * `expired` is derived from the deadline of the request (§20.5).
 */
export const LOCATION_REQUEST_STATUS_VALUES = [
  'pending',
  'accepted',
  'declined',
  'expired',
] as const

export type LocationRequestStatusValue = (typeof LOCATION_REQUEST_STATUS_VALUES)[number]

/**
 * The length of a course in minutes — the default of the action
 * `request_location` in the mode `track` (§20.2). The action may configure
 * another value; the request carries the value that was configured.
 */
export const LOCATION_VISIBILITY_MINUTES_DEFAULT = 30

/**
 * The months a position is kept — the default of the setting of the instance
 * (`privacy.location_retention_months`, §20.9). WP-M71-06 makes the window
 * configurable; until then the confirmation of the colleague names this
 * default.
 */
export const LOCATION_RETENTION_MONTHS_DEFAULT = 3

/**
 * The body of the answer of the colleague (§20.5): the numbers the browser
 * read. The route checks them — the latitude in −90…90, the longitude in
 * −180…180 and an accuracy between 0 and 10 000 metres.
 */
export const locationShareBodySchema = z.object({
  /** The latitude of the position — a double precision number (§20.4). */
  latitude: z.number().min(-90).max(90),
  /** The longitude of the position — a double precision number (§20.4). */
  longitude: z.number().min(-180).max(180),
  /** The accuracy in metres the browser reported (§20.4). */
  accuracy: z.number().min(0).max(10_000).optional(),
  /** The time the browser read the position (§20.4). */
  capturedAt: z.iso.datetime(),
})

export type LocationShareBody = z.infer<typeof locationShareBodySchema>

/**
 * The state of a request of the workflow as the readers of the ticket see it
 * (§20.5, §20.7): the colleague who is asked, the colleague of the office who
 * asked, the state, the deadline of the request and the time of the answer.
 */
export const locationRequestStateSchema = z.object({
  id: z.uuid(),
  ticketId: z.uuid(),
  /** The colleague who is asked — the colleague alone decides (§20.6). */
  userId: z.uuid(),
  /** The colleague of the office who pressed the stage (§20.4). */
  requestedByUserId: z.uuid().nullable(),
  /** The name of the colleague of the office — display data, no contact. */
  requestedByName: z.string().nullable(),
  status: z.enum(LOCATION_REQUEST_STATUS_VALUES),
  /** The deadline of the request (§20.4). */
  expiresAt: z.iso.datetime(),
  /** The time of the answer — empty while the request waits. */
  answeredAt: z.iso.datetime().nullable(),
  /** The time of the request. */
  createdAt: z.iso.datetime(),
  /**
   * The way the position is shared (§20.2, WP-M71-08): `static` once as a
   * fixed point, `track` as a course for `visibilityMinutes`.
   */
  mode: locationShareModeSchema,
  /** The length of the course in minutes — empty for a fixed point (§20.2). */
  visibilityMinutes: z.number().int().positive().nullable(),
})

export type LocationRequestState = z.infer<typeof locationRequestStateSchema>

/**
 * The position of a colleague — only while it is visible to the readers of the
 * ticket (§20.7). After the visibility the answer carries no position.
 */
export const locationPositionSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  /** The accuracy in metres the browser reported — empty when it reported none. */
  accuracyM: z.number().nullable(),
  /**
   * The end of the course (§20.4, WP-M71-08) — empty for a fixed point, which
   * stays visible until the deadline of the deletion.
   */
  visibleUntil: z.iso.datetime().nullable(),
  /** The time the browser read the position. */
  capturedAt: z.iso.datetime(),
  /** `static` — a fixed point; `track` — the newest point of a course (§20.2). */
  mode: locationShareModeSchema,
  /** The colleague who shared his position. */
  userId: z.uuid(),
  /** The name of the colleague — display data, no contact. */
  sharedByName: z.string().nullable(),
})

export type LocationPosition = z.infer<typeof locationPositionSchema>

/** One point of a course (§20.2, WP-M71-08) — the trail on the map. */
export const locationTrailPointSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  capturedAt: z.iso.datetime(),
})

export type LocationTrailPoint = z.infer<typeof locationTrailPointSchema>

/**
 * The answer of `GET /api/v1/tickets/:ticketNo/location` (§20.5): the requests
 * of the ticket with their state and — while the visibility lasts — the
 * position of the colleague.
 */
export const ticketLocationResponseSchema = z.object({
  /** The requests of the ticket, newest first. */
  requests: z.array(locationRequestStateSchema),
  /** The newest position of the ticket — only while it is visible (§20.7). */
  position: locationPositionSchema.nullable(),
  /** The points of the running course, oldest first — empty for a fixed point. */
  trail: z.array(locationTrailPointSchema).default([]),
  /** The time of the last answer of a colleague (§20.7). */
  lastSharedAt: z.iso.datetime().nullable(),
})

export type TicketLocationResponse = z.infer<typeof ticketLocationResponseSchema>

/**
 * The location of a ticket inside the detail answer (§20.5): the same shape as
 * the answer of the route, so the ticket view reads one source.
 */
export const ticketLocationSchema = z.object({
  requests: z.array(locationRequestStateSchema),
  position: locationPositionSchema.nullable(),
  trail: z.array(locationTrailPointSchema).default([]),
  lastSharedAt: z.iso.datetime().nullable(),
})

export type TicketLocation = z.infer<typeof ticketLocationSchema>
