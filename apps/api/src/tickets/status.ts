import { and, asc, eq, inArray } from 'drizzle-orm'
import fp from 'fastify-plugin'
import {
  PUBLIC_TICKET_EVENT_TYPES,
  publicTicketStatusResponseSchema,
  qrTokenSchema,
  type PublicTicketLocation,
  type PublicTicketStatus,
} from '@stoerdesk/shared'

import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { ticketEvents, tickets } from '../db/schema'
import { readVisiblePosition, capabilityDeadline, tileCapabilityFor } from '../maps/tiles'

/**
 * Public status endpoint (`specs/06-report-form.md` §7.3.4/§7.7, WP-M2-06).
 *
 * The reporter follows `/s/<status_token>` from the confirmation page and has no
 * session, so this route is unauthenticated. It answers only the ticket number,
 * the current status and the public timeline — never event payloads, actors,
 * contact data, descriptions or internal comments. The UI is WP-M2-06b.
 *
 * The position of a colleague rides with the answer since WP-M71-05
 * (`specs/20-location-sharing.md` §20.7, ADR-0089): the sentence of the public
 * page („Der Techniker ist unterwegs“) and the marker — only while the
 * visibility lasts.
 */

type Db = Database['database']

class StatusRouteError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'StatusRouteError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

/**
 * The position of a colleague for the **public** answer of a ticket
 * (`specs/20-location-sharing.md` §20.7, ADR-0089, WP-M71-05).
 *
 * The position rides only while `visible_until` lies ahead: after it the
 * answer keeps the sentence of the public page and loses the coordinates — the
 * route never delivers an expired position, not even in the history of the
 * public page.
 *
 * The answer names the position and nothing else: never the colleague, never
 * the request of the workflow (§20.10).
 */
export async function readPublicLocation(
  database: Db,
  ticketId: string,
  now: Date = new Date(),
): Promise<PublicTicketLocation | null> {
  const position = await readVisiblePosition(database, ticketId, now)

  if (position === null) {
    return null
  }

  return {
    latitude: position.latitude,
    longitude: position.longitude,
    accuracyM: position.accuracyM,
    visibleUntil: position.visibleUntil?.toISOString() ?? null,
    capturedAt: position.capturedAt.toISOString(),
  }
}

/**
 * Reads one public status by token. An unknown token and a malformed token both
 * answer the same `404`, so the route never tells a caller which one it was.
 *
 * The answer carries the **capability of the public tile route** (§20.9,
 * WP-M71-05b) while the position is visible: the public pages have no
 * session, so they need it to ask for the tiles of the map.
 */
export async function getPublicTicketStatus(
  database: Db,
  token: string,
  secret: string,
): Promise<PublicTicketStatus> {
  if (!qrTokenSchema.safeParse(token).success) {
    throw new StatusRouteError(404, 'status_token_not_found')
  }

  const [ticket] = await database
    .select()
    .from(tickets)
    .where(eq(tickets.statusToken, token))
    .limit(1)

  if (ticket === undefined) {
    throw new StatusRouteError(404, 'status_token_not_found')
  }

  const events = await database
    .select({ type: ticketEvents.type, createdAt: ticketEvents.createdAt })
    .from(ticketEvents)
    .where(
      and(
        eq(ticketEvents.ticketId, ticket.id),
        inArray(ticketEvents.type, [...PUBLIC_TICKET_EVENT_TYPES]),
      ),
    )
    .orderBy(asc(ticketEvents.createdAt), asc(ticketEvents.id))

  const location = await readPublicLocation(database, ticket.id)

  return publicTicketStatusResponseSchema.parse({
    ticketNo: ticket.ticketNo,
    status: ticket.status,
    reportedAt: ticket.reportedAt.toISOString(),
    deadlineAt: ticket.deadlineAt.toISOString(),
    events: events.map((event) => ({
      type: event.type,
      at: event.createdAt.toISOString(),
    })),
    // The position rides with the answer — only while the visibility lasts
    // (§20.7, WP-M71-05).
    location,
    // The capability of the public tile route rides with it: the page asks
    // for the tiles of the map only while the position is visible (§20.9,
    // WP-M71-05b).
    tileCapability:
      location === null
        ? null
        : tileCapabilityFor(
            ticket.id,
            capabilityDeadline(location.visibleUntil === null ? null : new Date(location.visibleUntil)),
            secret,
          ),
  })
}

export type PublicStatusRouteOptions = {
  database: Db
  env: Env
}

export const publicStatusRoutes = fp<PublicStatusRouteOptions>(
  async (app, { database, env }) => {
    app.get<{ Params: { token: string } }>(
      '/api/v1/public/tickets/:token/status',
      async (request, reply) => {
        const status = await getPublicTicketStatus(database, request.params.token, env.SESSION_SECRET)

        // The answer is addressed by a capability token, so a shared cache (the
        // CDN in front of the stack) must never store a copy of it.
        return reply.code(200).header('cache-control', 'no-store').send(status)
      },
    )
  },
  { name: 'public-status-routes' },
)
