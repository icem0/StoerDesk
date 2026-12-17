import { asc, eq, inArray } from 'drizzle-orm'
import fp from 'fastify-plugin'
import {
  computeTicketTimeline,
  PERMISSIONS,
  ticketDetailResponseSchema,
  ticketNoSchema,
  type TicketAssignmentStatus,
  type TicketDetailResponse,
} from '@stoerdesk/shared'

import { requirePermission } from '../auth/requirePermission'
import type { Database } from '../db/client'
import { readReachableStages } from '../escalation/config'
import { pinnedFieldsOf, readPinnedActions, visibleStages } from '../escalation/stage-entry'
import { locationRoutes } from '../locations/routes'
import { commentLocationId, readCommentLocations, readTicketLocation } from '../locations/service'
import { readTitleEnabled } from '../settings/branding-state'
import {
  objects,
  ticketEvents,
  ticketAttachments,
  ticketPauses,
  ticketPhotos,
  tickets,
  users,
} from '../db/schema'
import { isClosedTicketStatus } from './status-service'

/**
 * Ticket detail (`PLAN.md` §6/§7, WP-M2-18a).
 *
 * Authenticated `GET /api/v1/tickets/:ticketNo` for staff. Returns the ticket
 * with object info, the append-only event history and photo metadata.
 * Requires `ticket.read`.
 */

type Db = Database['database']

class TicketDetailRouteError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'TicketDetailRouteError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

/**
 * The detail of a ticket as the reader sees it (§20.3, ADR-0089): the stages
 * of the ticket view are the buttons of the signed-in user — a stage whose
 * display condition names him stands for him alone. `userId` is `null` when no
 * reader is known.
 */
export async function getTicketDetail(
  database: Db,
  ticketNo: string,
  userId: string | null = null,
): Promise<TicketDetailResponse> {
  const [ticketRow] = await database
    .select({
      id: tickets.id,
      ticketNo: tickets.ticketNo,
      objectNo: objects.objectNo,
      objectName: objects.name,
      objectStreet: objects.street,
      objectHouseNumber: objects.houseNumber,
      objectPostalCode: objects.postalCode,
      objectCity: objects.city,
      status: tickets.status,
      priority: tickets.priority,
      title: tickets.title,
      description: tickets.description,
      /** Free text about the object of a ticket without an object (ADR-0042). */
      objectInfoText: tickets.objectInfoText,
      faultTemplateKeys: tickets.faultTemplateKeys,
      source: tickets.source,
      reportedAt: tickets.reportedAt,
      receivedAt: tickets.receivedAt,
      deadlineAt: tickets.deadlineAt,
      acknowledgedAt: tickets.acknowledgedAt,
      closedAt: tickets.closedAt,
      updatedAt: tickets.updatedAt,
      reporterName: tickets.reporterName,
      reporterPhone: tickets.reporterPhone,
      reporterEmail: tickets.reporterEmail,
      statusToken: tickets.statusToken,
      workOrderText: tickets.workOrderText,
      /** The technician of the assignment (§7.14, ADR-0039). */
      assignedUserId: tickets.assignedUserId,
      /** The state of the assignment (§7.14, ADR-0039). */
      assignmentStatus: tickets.assignmentStatus,
    })
    .from(tickets)
    .innerJoin(objects, eq(tickets.objectId, objects.id))
    .where(eq(tickets.ticketNo, ticketNo))
    .limit(1)

  if (ticketRow === undefined) {
    throw new TicketDetailRouteError(404, 'ticket_not_found', { fields: ['ticketNo'] })
  }

  const titleEnabled = await readTitleEnabled(database)

  const events = await database
    .select({
      id: ticketEvents.id,
      type: ticketEvents.type,
      actorKind: ticketEvents.actorKind,
      actorUserId: ticketEvents.actorUserId,
      payload: ticketEvents.payload,
      createdAt: ticketEvents.createdAt,
    })
    .from(ticketEvents)
    .where(eq(ticketEvents.ticketId, ticketRow.id))
    .orderBy(asc(ticketEvents.createdAt))

  const pauses = await database
    .select()
    .from(ticketPauses)
    .where(eq(ticketPauses.ticketId, ticketRow.id))
    .orderBy(asc(ticketPauses.startedAt))

  const photos = await database
    .select({
      id: ticketPhotos.id,
      filePath: ticketPhotos.filePath,
      mimeType: ticketPhotos.mimeType,
      sizeBytes: ticketPhotos.sizeBytes,
      createdAt: ticketPhotos.createdAt,
    })
    .from(ticketPhotos)
    .where(eq(ticketPhotos.ticketId, ticketRow.id))
    .orderBy(asc(ticketPhotos.createdAt))

  /**
   * The positions the comments of the ticket carry (`specs/20-location-sharing.md`
   * §20.8, ADR-0089, WP-M71-07): the attachment rides with the comment, so the
   * office sees it next to the comment in the history. A position that the
   * retention job deleted with the deadline (§20.9) is gone — the comment
   * stays.
   */
  const commentLocations = await readCommentLocations(database, events)

  // The files of the comments (WP-M73-01): metadata only, the bytes come
  // through the guarded download route.
  const attachments = await database
    .select({
      id: ticketAttachments.id,
      eventId: ticketAttachments.eventId,
      fileName: ticketAttachments.fileName,
      mimeType: ticketAttachments.mimeType,
      sizeBytes: ticketAttachments.sizeBytes,
    })
    .from(ticketAttachments)
    .where(eq(ticketAttachments.ticketId, ticketRow.id))
    .orderBy(asc(ticketAttachments.createdAt), asc(ticketAttachments.id))

  // The technician of the assignment (§7.14, ADR-0039): one person handles the
  // ticket — id and name only, never a contact value.
  let assignee: { id: string; name: string } | null = null

  if (ticketRow.assignedUserId !== null) {
    const [assigned] = await database
      .select({
        givenName: users.givenName,
        familyName: users.familyName,
      })
      .from(users)
      .where(eq(users.id, ticketRow.assignedUserId))
      .limit(1)

    const name = `${assigned?.givenName ?? ''} ${assigned?.familyName ?? ''}`.trim()

    if (assigned !== undefined && name !== '') {
      assignee = { id: ticketRow.assignedUserId, name }
    }
  }

  const actorUserIds = new Set<string>()
  for (const e of events) {
    if (e.actorUserId !== null && e.actorUserId !== undefined) {
      actorUserIds.add(e.actorUserId)
    }
  }

  const actorNames: Map<string, string> = new Map()
  const actorFullNames: Map<string, string> = new Map()
  if (actorUserIds.size > 0) {
    const actorRows = await database
      .select({
        id: users.id,
        email: users.email,
        givenName: users.givenName,
        familyName: users.familyName,
      })
      .from(users)
      .where(inArray(users.id, [...actorUserIds]))

    for (const row of actorRows) {
      const fullName = `${row.givenName ?? ''} ${row.familyName ?? ''}`.trim()
      if (fullName !== '') {
        actorNames.set(row.id, fullName)
        actorFullNames.set(row.id, fullName)
      }
    }
  }

  /** Erfasser: der Nutzer, der den Vorgang eingetragen hat (Actor 'user' des `created`-Events),
   *  andernfalls null (QR-/E-Mail-/System-Meldung → "System" wird in der UI übersetzt). */
  const createdEvent = events.find((event) => event.type === 'created')
  let recordedBy: string | null = null
  if (
    createdEvent !== undefined &&
    createdEvent.actorUserId !== null &&
    createdEvent.actorUserId !== undefined
  ) {
    recordedBy = actorFullNames.get(createdEvent.actorUserId) ?? null
  }

  // A ticket is finished with the status `CLOSED` or `CANCELLED` (WP-M68-02).
  const terminal = isClosedTicketStatus(ticketRow.status)
  const stoppedAt = ticketRow.acknowledgedAt ??
    (terminal ? (ticketRow.closedAt ?? ticketRow.updatedAt) : null)
  const openPause = pauses.find((pause) => pause.endedAt === null) ?? null
  const markerTypes = new Set([
    'created',
    'review_started',
    'work_order_set',
    'accepted',
    'acknowledged',
  ])
  const timeline = computeTicketTimeline({
    reportedAt: ticketRow.reportedAt,
    deadlineAt: ticketRow.deadlineAt,
    stoppedAt,
    pauses,
  })

  return {
    timeline: {
      ...timeline,
      pause: openPause === null
        ? null
        : {
            id: openPause.id,
            reason: openPause.reason,
            startedAt: openPause.startedAt.toISOString(),
          },
      markers: events
        .filter((event) => markerTypes.has(event.type))
        .map((event) => ({ type: event.type, at: event.createdAt.toISOString() })),
    },
    // The request for a position of a colleague and — while the visibility
    // lasts — the position itself (§20.5, §20.7, ADR-0089). The customer views
    // read the same service and never show the position (the public view is
    // WP-M71-05).
    location: await readTicketLocation(database, ticketRow.id),
    // A stage button stands only where the display condition of the stage
    // holds (ADR-0073); the server re-checks the press. The buttons are the
    // buttons of the signed-in user (§20.3, ADR-0089): a stage whose condition
    // names the technician of the ticket stands for him alone. The fields of the
    // stage (ADR-0087) travel with it — the office fills them when it enters
    // the stage.
    availableStages: await (async () => {
      const visible = await visibleStages(database, ticketRow.id, new Date(), userId)

      return (await readReachableStages(database))
        .filter((stage) => visible.has(stage.key))
        .map((stage) => ({
          ...stage,
          fields: visible.get(stage.key)?.fields ?? [],
          // The assignments of the press: the ticket view names their targets.
          assignments: visible.get(stage.key)?.assignments ?? [],
        }))
    })(),
    // The pinned fields („Anpinnen“): the last captured value of each pinned
    // action `capture_text` stands at the top of the ticket view.
    pinnedFields: pinnedFieldsOf(await readPinnedActions(database), events).map((field) => ({
      key: `${field.ruleKey}.${field.key}`,
      names: field.names,
      value: field.value,
      setAt: field.setAt,
    })),
    pauses: pauses.map((pause) => ({
      id: pause.id,
      ticketId: pause.ticketId,
      reason: pause.reason,
      startedAt: pause.startedAt.toISOString(),
      endedAt: pause.endedAt?.toISOString() ?? null,
      startedByUserId: pause.startedByUserId,
      endedByUserId: pause.endedByUserId,
      createdAt: pause.createdAt.toISOString(),
    })),
    ticket: {
      id: ticketRow.id,
      ticketNo: ticketRow.ticketNo,
      objectNo: ticketRow.objectNo,
      objectName: ticketRow.objectName,
      objectStreet: ticketRow.objectStreet,
      objectHouseNumber: ticketRow.objectHouseNumber,
      objectPostalCode: ticketRow.objectPostalCode,
      objectCity: ticketRow.objectCity,
      status: ticketRow.status,
      priority: ticketRow.priority,
      title: titleEnabled ? ticketRow.title : null,
      description: ticketRow.description,
      objectInfoText: ticketRow.objectInfoText,
      faultTemplateKeys: ticketRow.faultTemplateKeys,
      source: ticketRow.source,
      reportedAt: ticketRow.reportedAt.toISOString(),
      receivedAt: ticketRow.receivedAt.toISOString(),
      deadlineAt: ticketRow.deadlineAt.toISOString(),
      reporterName: ticketRow.reporterName,
      reporterPhone: ticketRow.reporterPhone,
      reporterEmail: ticketRow.reporterEmail,
      recordedBy,
      statusToken: ticketRow.statusToken,
      workOrderText: ticketRow.workOrderText,
      assignee,
      assignmentStatus: (ticketRow.assignmentStatus as TicketAssignmentStatus | null) ?? null,
      statusFinal: terminal,
    },
    events: events.map((e) => {
      const locationId = commentLocationId(e.payload)

      return {
        id: e.id,
        type: e.type,
        actorKind: e.actorKind,
        actorName: e.actorKind === 'public'
          ? (ticketRow.reporterName ?? null)
          : e.actorUserId !== null && e.actorUserId !== undefined
            ? (actorNames.get(e.actorUserId) ?? null)
            : null,
        payload: e.payload as Record<string, unknown>,
        // The position the comment carries (§20.8) — empty when the comment
        // carries none.
        location: locationId === null ? null : (commentLocations.get(locationId) ?? null),
        createdAt: e.createdAt.toISOString(),
      }
    }),
    photos: photos.map((p) => ({
      id: p.id,
      filePath: p.filePath,
      mimeType: p.mimeType,
      sizeBytes: p.sizeBytes,
      createdAt: p.createdAt.toISOString(),
    })),
    attachments,
  }
}

export type TicketDetailRouteOptions = {
  database: Db
}

export const ticketDetailRoutes = fp<TicketDetailRouteOptions>(
  async (app, { database }) => {
    // The routes of the position of a colleague (§20.5) live in their own
    // module (`locations/routes.ts`); the ticket plugin registers them, so the
    // server keeps one place where the routes of a ticket are registered.
    await app.register(locationRoutes, { database })

    app.get<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo',
      { preHandler: requirePermission(database, PERMISSIONS.ticket.read) },
      async (request, reply) => {
        const { ticketNo } = request.params

        if (!ticketNoSchema.safeParse(ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        try {
          const result = await getTicketDetail(database, ticketNo, request.user?.id ?? null)
          return reply.code(200).send(ticketDetailResponseSchema.parse(result))
        } catch (error) {
          if (error instanceof TicketDetailRouteError) {
            return reply.code(error.statusCode).send({ code: error.code, params: error.params })
          }
          throw error
        }
      },
    )
  },
  { name: 'stoerdesk-ticket-detail' },
)
