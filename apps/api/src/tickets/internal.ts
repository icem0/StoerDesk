import { and, eq } from 'drizzle-orm'
import fp from 'fastify-plugin'
import { z } from 'zod'
import {
  commentBodySchema,
  externalTicketCreateRequestSchema,
  internalCreateTicketRequestSchema,
  internalCreateTicketResponseSchema,
  PERMISSIONS,
  reporterUserListResponseSchema,
  ticketNoSchema,
  type InternalCreateTicketRequest,
  type InternalCreateTicketResponse,
} from '@stoerdesk/shared'

import { requirePermission, requireScopeOrPermission } from '../auth/requirePermission'
import { loadEnv } from '../config/env'
import type { Database } from '../db/client'
import { objectAssignments, objects, ticketEvents, tickets, users } from '../db/schema'
import { enqueueOutbox } from '../notifications/outbox'
import { effectiveNtfyConfig } from '../notifications/verification'
import { upsertObjectContact } from '../objects/contacts'
import { readObjectPriority } from '../objects/priority'
import { readTitleEnabled } from '../settings/branding-state'
import { deadlineAtForPriority } from './deadline'
import { evaluateTicketEscalations } from './escalation'
import { createExternalTicket, fieldPaths as externalFieldPaths } from './external'
import { applyInternalAction } from './internal-actions'
import { listTicketMentionable } from './mentions'
import { MAX_REPORT_PHOTOS, saveReportPhotos, validateReportPhotos } from './photos'
import { objectLocation } from './report'

/**
 * Internal ticket creation (`PLAN.md` §7 rule 1, WP-M2-15).
 *
 * Authenticated `POST /api/v1/tickets` for staff. Creates one `tickets` row with
 * `status = 'NEW'`, `source = 'INTERNAL'`, auto-generated `ticket_no` and
 * `status_token`, plus one append-only `created` event with `actor_kind = 'user'`.
 */

type Db = Database['database']

class InternalTicketRouteError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'InternalTicketRouteError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

function fieldPaths(error: z.ZodError) {
  return [...new Set(error.issues.map((issue) => issue.path.join('.')))]
}

export async function createInternalTicket(
  database: Db,
  input: InternalCreateTicketRequest,
  actorUserId: string,
  options?: { uploadDir: string; maxPhotoBytes: number },
): Promise<InternalCreateTicketResponse> {
  const { maxPhotoBytes } = options ?? { maxPhotoBytes: 0 }

  // §7.4/SEC-014: an invalid photo array (count, data URL, decoded size, magic
  // bytes) must be rejected before the ticket transaction, so an over-limit or
  // bad-type creation never leaves an orphan ticket row behind.
  const photos = input.photos ?? []
  if (photos.length > 0) {
    validateReportPhotos(photos, maxPhotoBytes)
  }

  // Resolve the object (must be active).
  const [object] = await database
    .select({
      id: objects.id,
      name: objects.name,
      street: objects.street,
      houseNumber: objects.houseNumber,
      postalCode: objects.postalCode,
      city: objects.city,
      externalType: objects.externalType,
    })
    .from(objects)
    .where(eq(objects.id, input.objectId))
    .limit(1)

  if (object === undefined) {
    throw new InternalTicketRouteError(404, 'object_not_found', { fields: ['objectId'] })
  }

  const titleEnabled = await readTitleEnabled(database)

  const receivedAt = new Date()
  const reportedAt = input.reportedAt === undefined ? receivedAt : new Date(input.reportedAt)

  // Intentional backdating is allowed; a report time in the future is not.
  if (reportedAt.getTime() > receivedAt.getTime() + 5 * 60 * 1000) {
    throw new InternalTicketRouteError(400, 'invalid_request', { fields: ['reportedAt'] })
  }

  // The priority of the ticket: the explicit choice of the user wins, else the
  // deviation of the object, else the standard of the instance (ADR-0029).
  const priority = input.priority ?? (await readObjectPriority(database, object.id))
  const deadlineAt = await deadlineAtForPriority(database, reportedAt, priority)

  let reporterName = input.contact?.name ?? null
  let reporterEmail = input.contact?.email ?? null
  let reportedByUserId: string | null = null

  if (input.reporterKind === 'internal') {
    if (input.reportedByUserId === undefined) {
      throw new InternalTicketRouteError(422, 'reporter_user_not_found', {
        fields: ['reportedByUserId'],
      })
    }

    const [reporter] = await database
      .select({
        id: users.id,
        email: users.email,
        givenName: users.givenName,
        familyName: users.familyName,
      })
      .from(users)
      .where(and(eq(users.id, input.reportedByUserId), eq(users.active, true)))
      .limit(1)

    if (reporter === undefined) {
      throw new InternalTicketRouteError(422, 'reporter_user_not_found', {
        fields: ['reportedByUserId'],
      })
    }

    reportedByUserId = reporter.id
    const fullName = `${reporter.givenName} ${reporter.familyName}`.trim()
    reporterName = reporterName ?? (fullName === '' ? reporter.email : fullName)
    reporterEmail = reporterEmail ?? reporter.email
  }

  // §19.7: the customer of the ticket is one of the trained people of the object
  // (ADR-0055). The reporter stays free text — the customer is not the
  // reporter.
  let customerUserId: string | null = null

  if (input.customerUserId !== undefined) {
    const [customer] = await database
      .select({ id: users.id })
      .from(users)
      .innerJoin(objectAssignments, eq(objectAssignments.userId, users.id))
      .where(and(eq(users.id, input.customerUserId), eq(objectAssignments.objectId, object.id)))
      .limit(1)

    if (customer === undefined) {
      throw new InternalTicketRouteError(422, 'customer_not_found', {
        fields: ['customerUserId'],
      })
    }

    customerUserId = customer.id
  }

  const env = loadEnv()
  // Only a verified ntfy target receives the event; an unconfirmed channel
  // gets no row at all (WP-M14-47).
  const ntfy = await effectiveNtfyConfig(database, env, { requireVerified: true })

  const created = await database.transaction(async (tx) => {
    const [ticket] = await tx
      .insert(tickets)
      .values({
        objectId: object.id,
        title: titleEnabled ? (input.title ?? null) : null,
        description: input.description ?? null,
        /** Free text about a foreign object the office cannot choose (ADR-0042). */
        objectInfoText: input.objectInfo ?? null,
        faultTemplateKeys: input.faultTemplateKeys,
        priority,
        source: 'INTERNAL',
        reportedAt,
        receivedAt,
        deadlineAt,
        reporterName,
        reporterPhone: input.contact?.phone ?? null,
        reporterEmail,
        reporterChannel: input.reporterChannel ?? null,
        reporterKind: input.reporterKind ?? null,
        reportedByUserId,
        customerUserId,
      })
      .returning()

    if (ticket === undefined) {
      throw new InternalTicketRouteError(500, 'ticket_create_failed', {})
    }

    // ADR-0076 §2: the office keeps the contact of the report for the object.
    if (input.saveContact === true && input.contact?.name !== undefined) {
      await upsertObjectContact(
        tx,
        object.id,
        { name: input.contact.name, email: input.contact.email, phone: input.contact.phone },
        'staff',
      )
    }

    await tx.insert(ticketEvents).values({
      ticketId: ticket.id,
      type: 'created',
      actorKind: 'user',
      actorUserId,
      payload: {
        source: 'INTERNAL',
        priority,
        faultTemplateKeys: input.faultTemplateKeys,
        hasContact: Boolean(input.contact?.name || input.contact?.phone || input.contact?.email),
        reportedAt: reportedAt.toISOString(),
        reporterChannel: input.reporterChannel ?? null,
        reporterKind: input.reporterKind ?? null,
        reportedByUserId,
      },
    })

    // §12: the office report reaches the channels as well — the outbox rows are
    // written in the ticket transaction, exactly like the public report path.
    await enqueueOutbox(
      tx,
      {
        id: ticket.id,
        ticketNo: ticket.ticketNo,
        priority: ticket.priority,
        objectName: object.name,
        objectLocation: objectLocation(object),
        systemType: object.externalType,
        shortText: ticket.description,
        workOrderNo: ticket.workOrderNumber,
      },
      env,
      'ticket.created',
      ntfy,
    )

    return {
      ticketId: ticket.id,
      ticketNo: ticket.ticketNo,
      status: ticket.status,
      statusToken: ticket.statusToken ?? '',
      reportedAt: ticket.reportedAt.toISOString(),
      receivedAt: ticket.receivedAt.toISOString(),
      deadlineAt: ticket.deadlineAt.toISOString(),
    }
  })

  // Store photos under `<UPLOAD_DIR>/tickets/<ticketId>/<photoId>.<ext>`.
  if (photos.length > 0) {
    await saveReportPhotos({ database, ...options! }, created.ticketId, photos)
  }

  await evaluateTicketEscalations(database, created.ticketId)

  return created
}

export type InternalTicketRouteOptions = {
  database: Db
  uploadDir: string
  maxPhotoBytes: number
}

export const internalTicketRoutes = fp<InternalTicketRouteOptions>(
  async (app, { database, uploadDir, maxPhotoBytes }) => {
    app.post(
      '/api/v1/tickets',
      {
        bodyLimit: Math.ceil(MAX_REPORT_PHOTOS * maxPhotoBytes * 1.4),
        preHandler: requireScopeOrPermission(database, 'tickets:write', PERMISSIONS.ticket.create),
      },
      async (request, reply) => {
        const apiKey = request.apiKey

        if (apiKey !== undefined) {
          const external = externalTicketCreateRequestSchema.safeParse(request.body)

          if (!external.success) {
            return reply.code(400).send({
              code: 'invalid_request',
              params: { fields: externalFieldPaths(external.error) },
            })
          }

          try {
            const result = await createExternalTicket(database, external.data, apiKey.id)
            return reply.code(201).send(internalCreateTicketResponseSchema.parse(result))
          } catch (error) {
            const err = error as {
              statusCode?: number
              code?: string
              params?: Record<string, unknown>
            }

            if (err.statusCode !== undefined) {
              return reply.code(err.statusCode).send({ code: err.code, params: err.params })
            }

            throw error
          }
        }

        const parsed = internalCreateTicketRequestSchema.safeParse(request.body)

        if (!parsed.success) {
          return reply
            .code(400)
            .send({ code: 'invalid_request', params: { fields: fieldPaths(parsed.error) } })
        }

        const user = request.user

        if (user === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        try {
          const result = await createInternalTicket(database, parsed.data, user.id, {
            uploadDir,
            maxPhotoBytes,
          })
          return reply.code(201).send(internalCreateTicketResponseSchema.parse(result))
        } catch (error) {
          if (error instanceof InternalTicketRouteError) {
            return reply.code(error.statusCode).send({ code: error.code, params: error.params })
          }
          throw error
        }
      },
    )

    app.get(
      '/api/v1/tickets/reporter-users',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.create) },
      async () => {
        const rows = await database
          .select({
            id: users.id,
            email: users.email,
            givenName: users.givenName,
            familyName: users.familyName,
          })
          .from(users)
          .where(eq(users.active, true))
          .orderBy(users.familyName, users.givenName, users.email)

        return reporterUserListResponseSchema.parse({
          users: rows.map((row) => {
            const fullName = `${row.givenName} ${row.familyName}`.trim()

            return { id: row.id, name: fullName === '' ? row.email : fullName, email: row.email }
          }),
        })
      },
    )

    /**
     * The users a comment may mention — the list after `@` (ADR-0085). Whoever
     * may write a comment may ask for it.
     */
    app.get(
      '/api/v1/tickets/mentionable',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.comment) },
      async () => ({ users: await listTicketMentionable(database) }),
    )

    /**
     * The body of a comment (`specs/20-location-sharing.md` §20.8, ADR-0089,
     * WP-M71-07): the text, the mentions and — optionally — the position of the
     * colleague. The contract lives in the shared package: the comment carries
     * text, a photo or a position — one of them or all three.
     */
    const COMMENT_BODY = commentBodySchema

    app.post<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/comments',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.comment) },
      async (request, reply) => {
        const parsed = COMMENT_BODY.safeParse(request.body)

        if (!parsed.success) {
          return reply
            .code(400)
            .send({ code: 'invalid_request', params: { fields: fieldPaths(parsed.error) } })
        }

        const user = request.user

        if (user === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(request.params.ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        try {
          const applied = await applyInternalAction({
            database,
            ticketNo: request.params.ticketNo,
            clientUuid: parsed.data.clientUuid,
            action: 'comment',
            actorUserId: user.id,
            payload: { text: parsed.data.text ?? '' },
            mentions: parsed.data.mentions ?? [],
            // The position the comment carries (§20.8) — the browser read it
            // after the consent of the colleague.
            location: parsed.data.location,
          })

          const body = {
            ticketNo: applied.ticket.ticketNo,
            at: applied.event.createdAt.toISOString(),
            replayed: applied.replayed,
          }

          return reply.code(applied.replayed ? 200 : 201).send(body)
        } catch (error) {
          const err = error as {
            statusCode?: number
            code?: string
            params?: Record<string, unknown>
          }
          if (err.statusCode !== undefined) {
            return reply.code(err.statusCode).send({ code: err.code, params: err.params })
          }
          throw error
        }
      },
    )

    /**
     * The internal comment (ADR-0034): the note of the colleagues that never
     * reaches the customer. It has a route of its own, because the key
     * `ticket.comment.internal` guards the write — a route with a flag in the
     * body would let every colleague with `ticket.comment` write the note.
     */
    app.post<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/comments/internal',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.internalComment) },
      async (request, reply) => {
        const parsed = COMMENT_BODY.safeParse(request.body)

        if (!parsed.success) {
          return reply
            .code(400)
            .send({ code: 'invalid_request', params: { fields: fieldPaths(parsed.error) } })
        }

        const user = request.user

        if (user === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(request.params.ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        try {
          const applied = await applyInternalAction({
            database,
            ticketNo: request.params.ticketNo,
            clientUuid: parsed.data.clientUuid,
            action: 'internal_comment',
            actorUserId: user.id,
            payload: { text: parsed.data.text ?? '' },
            mentions: parsed.data.mentions ?? [],
            // The position the comment carries (§20.8) — it stays in the house
            // with the comment.
            location: parsed.data.location,
          })

          const body = {
            ticketNo: applied.ticket.ticketNo,
            at: applied.event.createdAt.toISOString(),
            replayed: applied.replayed,
          }

          return reply.code(applied.replayed ? 200 : 201).send(body)
        } catch (error) {
          const err = error as {
            statusCode?: number
            code?: string
            params?: Record<string, unknown>
          }
          if (err.statusCode !== undefined) {
            return reply.code(err.statusCode).send({ code: err.code, params: err.params })
          }
          throw error
        }
      },
    )
  },
  { name: 'stoerdesk-internal-tickets' },
)
