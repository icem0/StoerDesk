import { eq } from 'drizzle-orm'
import fp from 'fastify-plugin'

import {
  PERMISSIONS,
  locationShareBodySchema,
  ticketNoSchema,
  type TicketLocation,
} from '@stoerdesk/shared'

import { requirePermission } from '../auth/requirePermission'
import type { Database } from '../db/client'
import { auditEvents, tickets } from '../db/schema'
import {
  LocationServiceError,
  declineLocation,
  readTicketLocation,
  shareLocation,
  stopLocationTrack,
  trackLocation,
} from './service'

/**
 * The routes of the position of a colleague (`specs/20-location-sharing.md`
 * §20.5, ADR-0089, WP-M71-03):
 *
 * - `GET /api/v1/tickets/:ticketNo/location` — the request of the ticket with
 *   its state, the deadline, the time of the answer and the position while it
 *   is visible; the permission `ticket.read`,
 * - `POST /api/v1/tickets/:ticketNo/location/share` — the answer of the
 *   colleague with the position; the permission `ticket.location`,
 * - `POST /api/v1/tickets/:ticketNo/location/decline` — the refusal of the
 *   colleague; the same permission and the same rules.
 * - `POST /api/v1/tickets/:ticketNo/location/track` — one further point of the
 *   running course of the colleague (WP-M71-08).
 * - `POST /api/v1/tickets/:ticketNo/location/stop` — the colleague ends his
 *   course early (WP-M71-08).
 *
 * The colleague alone decides (§20.5): only the colleague the request names may
 * answer it, and only after his consent does the app read the position.
 */

type Db = Database['database']

export type LocationRouteOptions = {
  database: Db
}

/**
 * The protocol of the instance (ADR-0071, §20.10): the share is an entry of
 * the protocol next to the entry of the history. The row carries no position —
 * the numbers are personal data and stay in `locations`.
 */
async function writeProtocol(
  database: Db,
  entry: {
    action: string
    actorUserId: string
    actorLabel: string | null
    ip: string | null
    route: string
    method: string
    target: string
    statusCode: number
    outcome: 'ok' | 'denied' | 'failed'
    details: Record<string, unknown>
  },
): Promise<void> {
  try {
    await database.insert(auditEvents).values({
      area: 'tickets',
      action: entry.action,
      actorKind: 'user',
      actorUserId: entry.actorUserId,
      actorLabel: entry.actorLabel,
      ip: entry.ip,
      method: entry.method,
      route: entry.route,
      target: entry.target,
      statusCode: entry.statusCode,
      outcome: entry.outcome,
      changes: [],
      details: entry.details,
    })
  } catch {
    // The protocol never fails a request (ADR-0071).
  }
}

export const locationRoutes = fp<LocationRouteOptions>(
  async (app, { database }) => {
    app.get<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/location',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.read) },
      async (request, reply) => {
        const { ticketNo } = request.params

        if (!ticketNoSchema.safeParse(ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        const [ticket] = await database
          .select({ id: tickets.id })
          .from(tickets)
          .where(eq(tickets.ticketNo, ticketNo))
          .limit(1)

        if (ticket === undefined) {
          return reply.code(404).send({ code: 'ticket_not_found', params: { ticketNo } })
        }

        const location: TicketLocation = await readTicketLocation(database, ticket.id)

        return reply.code(200).send(location)
      },
    )

    app.post<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/location/share',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.location) },
      async (request, reply) => {
        const { ticketNo } = request.params
        const actor = request.user

        if (actor === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        const body = locationShareBodySchema.safeParse(request.body ?? {})

        if (!body.success) {
          return reply.code(400).send({ code: 'invalid_request', params: {} })
        }

        const [ticket] = await database
          .select({ id: tickets.id })
          .from(tickets)
          .where(eq(tickets.ticketNo, ticketNo))
          .limit(1)

        if (ticket === undefined) {
          return reply.code(404).send({ code: 'ticket_not_found', params: { ticketNo } })
        }

        try {
          const answer = await shareLocation(database, {
            ticketId: ticket.id,
            userId: actor.id,
            latitude: body.data.latitude,
            longitude: body.data.longitude,
            accuracyM: body.data.accuracy ?? null,
            capturedAt: new Date(body.data.capturedAt),
          })

          await writeProtocol(database, {
            action: 'ticket.location_shared',
            actorUserId: actor.id,
            actorLabel: `${actor.givenName} ${actor.familyName}`.trim(),
            ip: request.ip ?? null,
            route: '/api/v1/tickets/:ticketNo/location/share',
            method: request.method,
            target: ticketNo,
            statusCode: 200,
            outcome: 'ok',
            details: { requestId: answer.requestId },
          })

          return reply.code(200).send(answer)
        } catch (error) {
          if (error instanceof LocationServiceError) {
            return reply.code(error.statusCode).send({ code: error.code, params: error.params })
          }

          throw error
        }
      },
    )

    app.post<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/location/decline',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.location) },
      async (request, reply) => {
        const { ticketNo } = request.params
        const actor = request.user

        if (actor === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        const [ticket] = await database
          .select({ id: tickets.id })
          .from(tickets)
          .where(eq(tickets.ticketNo, ticketNo))
          .limit(1)

        if (ticket === undefined) {
          return reply.code(404).send({ code: 'ticket_not_found', params: { ticketNo } })
        }

        try {
          const answer = await declineLocation(database, {
            ticketId: ticket.id,
            userId: actor.id,
          })

          await writeProtocol(database, {
            action: 'ticket.location_declined',
            actorUserId: actor.id,
            actorLabel: `${actor.givenName} ${actor.familyName}`.trim(),
            ip: request.ip ?? null,
            route: '/api/v1/tickets/:ticketNo/location/decline',
            method: request.method,
            target: ticketNo,
            statusCode: 200,
            outcome: 'ok',
            details: { requestId: answer.requestId },
          })

          return reply.code(200).send(answer)
        } catch (error) {
          if (error instanceof LocationServiceError) {
            return reply.code(error.statusCode).send({ code: error.code, params: error.params })
          }

          throw error
        }
      },
    )

    /**
     * One further point of the running course (§20.2, WP-M71-08): the app of
     * the colleague sends it while it stays open. The protocol names the
     * start and the end of the course, not every point.
     */
    app.post<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/location/track',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.location) },
      async (request, reply) => {
        const { ticketNo } = request.params
        const actor = request.user

        if (actor === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        const body = locationShareBodySchema.safeParse(request.body ?? {})

        if (!body.success) {
          return reply.code(400).send({ code: 'invalid_request', params: {} })
        }

        const [ticket] = await database
          .select({ id: tickets.id })
          .from(tickets)
          .where(eq(tickets.ticketNo, ticketNo))
          .limit(1)

        if (ticket === undefined) {
          return reply.code(404).send({ code: 'ticket_not_found', params: { ticketNo } })
        }

        try {
          const answer = await trackLocation(database, {
            ticketId: ticket.id,
            userId: actor.id,
            latitude: body.data.latitude,
            longitude: body.data.longitude,
            accuracyM: body.data.accuracy ?? null,
            capturedAt: new Date(body.data.capturedAt),
          })

          return reply.code(200).send(answer)
        } catch (error) {
          if (error instanceof LocationServiceError) {
            return reply.code(error.statusCode).send({ code: error.code, params: error.params })
          }

          throw error
        }
      },
    )

    /** The colleague ends his course early (§20.2, WP-M71-08). */
    app.post<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/location/stop',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.location) },
      async (request, reply) => {
        const { ticketNo } = request.params
        const actor = request.user

        if (actor === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        const [ticket] = await database
          .select({ id: tickets.id })
          .from(tickets)
          .where(eq(tickets.ticketNo, ticketNo))
          .limit(1)

        if (ticket === undefined) {
          return reply.code(404).send({ code: 'ticket_not_found', params: { ticketNo } })
        }

        try {
          const answer = await stopLocationTrack(database, {
            ticketId: ticket.id,
            userId: actor.id,
          })

          await writeProtocol(database, {
            action: 'ticket.location_track_stopped',
            actorUserId: actor.id,
            actorLabel: `${actor.givenName} ${actor.familyName}`.trim(),
            ip: request.ip ?? null,
            route: '/api/v1/tickets/:ticketNo/location/stop',
            method: request.method,
            target: ticketNo,
            statusCode: 200,
            outcome: 'ok',
            details: { requestId: answer.requestId },
          })

          return reply.code(200).send(answer)
        } catch (error) {
          if (error instanceof LocationServiceError) {
            return reply.code(error.statusCode).send({ code: error.code, params: error.params })
          }

          throw error
        }
      },
    )
  },
  { name: 'stoerdesk-ticket-location' },
)
