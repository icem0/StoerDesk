import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  lt,
  lte,
  notInArray,
  or,
  sql,
} from 'drizzle-orm'
import fp from 'fastify-plugin'
import { z } from 'zod'
import {
  computeTicketTimeline,
  escapeLikePattern,
  externalTicketListQuerySchema,
  PERMISSIONS,
  ticketListQuerySchema,
  ticketListResponseSchema,
  type TicketListQuery,
  type TicketListResponse,
} from '@stoerdesk/shared'

import { requireScopeOrPermission } from '../auth/requirePermission'
import type { Database } from '../db/client'
import { objects, tickets, users } from '../db/schema'
import { resolveStatsRange } from '../stats/filters'

/**
 * Ticket list (`PLAN.md` §6, WP-M2-17).
 *
 * Authenticated `GET /api/v1/tickets` for staff. Paginated list with object
 * number/name, status, priority, reportedAt and deadlineAt. Filters: search
 * (object number / name), status, objectId, priority. Requires `ticket.read`.
 *
 * `order=deadlineAt` sorts by the deadline in the requested direction and
 * puts the open tickets before the finished ones (WP-M9-20,
 * `specs/05-timeline.md` §5.4).
 *
 * `order=priority` is the order of the office and the default of the staff
 * list (WP-M16-24a, `specs/13-ui.md` §14.9): the open tickets first, then the
 * urgency descending, then the nearest deadline and the ticket number. The
 * direction belongs to the two orders by time.
 */

type Db = Database['database']

/** A ticket is open while it is neither closed nor cancelled (`specs/06-report-form.md` §7.8). */
const CLOSED_STATUSES: string[] = ['CLOSED', 'CANCELLED']

/**
 * The deadline order puts the open tickets before the finished ones (WP-M9-20):
 * the nearest deadline is on top and the closed and cancelled tickets keep the
 * last places, so the list does not start with the oldest closed ticket.
 */
const OPEN_FIRST = sql`CASE WHEN ${tickets.status} IN ('CLOSED', 'CANCELLED') THEN 1 ELSE 0 END`

/**
 * The urgency of the order of the office (WP-M16-24a): the highest urgency
 * first. The rank is ascending, so `critical` (1) stands before `low` (4).
 */
const URGENCY_RANK = sql`CASE ${tickets.priority}
            WHEN 'critical' THEN 1
            WHEN 'high' THEN 2
            WHEN 'normal' THEN 3
            ELSE 4
          END`

function fieldPaths(error: z.ZodError) {
  return [...new Set(error.issues.map((issue) => issue.path.join('.')))]
}

type TicketListFilter = Omit<TicketListQuery, 'includeTest' | 'includeSpam'> & {
  updated_since?: string
  objectNo?: string
  includeTest?: boolean
  includeSpam?: boolean
}

export async function listTickets(
  database: Db,
  query: TicketListFilter,
): Promise<TicketListResponse> {
  const conditions = []

  if (query.search) {
    const pattern = `%${escapeLikePattern(query.search)}%`
    conditions.push(
      or(
        ilike(objects.objectNo, pattern),
        ilike(objects.name, pattern),
      ),
    )
  }

  if (query.status !== undefined) {
    conditions.push(eq(tickets.status, query.status))
  }

  if (query.open !== undefined) {
    conditions.push(
      query.open ? notInArray(tickets.status, CLOSED_STATUSES) : inArray(tickets.status, CLOSED_STATUSES),
    )
  }

  if (query.overdue !== undefined) {
    const pastDeadline = lt(tickets.deadlineAt, new Date())

    conditions.push(
      query.overdue
        ? and(pastDeadline, notInArray(tickets.status, CLOSED_STATUSES))
        : or(gte(tickets.deadlineAt, new Date()), inArray(tickets.status, CLOSED_STATUSES)),
    )
  }

  if (query.objectId !== undefined) {
    conditions.push(eq(tickets.objectId, query.objectId))
  }

  if (query.objectNo !== undefined) {
    conditions.push(eq(objects.objectNo, query.objectNo))
  }

  if (query.updated_since !== undefined) {
    conditions.push(gt(tickets.updatedAt, new Date(query.updated_since)))
  }

  if (query.priority !== undefined) {
    conditions.push(eq(tickets.priority, query.priority))
  }

  // The drill-down of the statistics (ADR-0083): the same predicates as
  // `buildStatsFilter` over `stats_tickets`, so the list shows the tickets
  // behind the number of a bar. The range is the Berlin days, inclusive.
  if (query.from !== undefined || query.to !== undefined) {
    const range = resolveStatsRange({ from: query.from, to: query.to }, new Date())
    conditions.push(gte(tickets.reportedAt, range.fromUtc), lte(tickets.reportedAt, range.toUtc))
  }

  if (query.includeTest === false) {
    conditions.push(eq(tickets.isTest, false))
  }

  if (query.includeSpam === false) {
    conditions.push(eq(tickets.suspectedSpam, false))
  }

  if (query.systemType !== undefined) {
    conditions.push(eq(objects.externalType, query.systemType))
  }

  if (query.technician !== undefined) {
    conditions.push(eq(tickets.assignedUserId, query.technician))
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined

  const [totalResult] = await database
    .select({ count: count() })
    .from(tickets)
    .innerJoin(objects, eq(tickets.objectId, objects.id))
    .where(where)

  const total = Number(totalResult?.count ?? 0)

  const orderDirection = query.direction === 'asc' ? asc : desc

  // The ticket number is the tie-breaker, so the pages of a list stay stable
  // when two tickets share a deadline.
  const orderColumns =
    query.updated_since !== undefined
      ? [asc(tickets.updatedAt), asc(tickets.ticketNo)]
      : query.order === 'deadlineAt'
        ? [asc(OPEN_FIRST), orderDirection(tickets.deadlineAt), asc(tickets.ticketNo)]
        : query.order === 'priority'
          // The order of the office (WP-M16-24a): the open tickets first, then
          // the urgency descending, then the nearest deadline. The direction
          // belongs to the two orders by time.
          ? [asc(OPEN_FIRST), asc(URGENCY_RANK), asc(tickets.deadlineAt), asc(tickets.ticketNo)]
          : [orderDirection(tickets.reportedAt)]

  const rows = await database
    .select({
      id: tickets.id,
      ticketNo: tickets.ticketNo,
      objectNo: objects.objectNo,
      objectName: objects.name,
      status: tickets.status,
      priority: tickets.priority,
      reportedAt: tickets.reportedAt,
      deadlineAt: tickets.deadlineAt,
      acknowledgedAt: tickets.acknowledgedAt,
      closedAt: tickets.closedAt,
      updatedAt: tickets.updatedAt,
      workOrderText: tickets.workOrderText,
      assignedUserName: sql`trim(${users.givenName} || ' ' || ${users.familyName})`.as('assigned_user_name'),
    })
    .from(tickets)
    .innerJoin(objects, eq(tickets.objectId, objects.id))
    .leftJoin(users, eq(tickets.assignedUserId, users.id))
    .where(where)
    .orderBy(...orderColumns)
    .limit(query.limit)
    .offset(query.offset)

  return {
    tickets: rows.map((row) => {
      const terminal = row.status === 'CLOSED' || row.status === 'CANCELLED'
      const stoppedAt = row.acknowledgedAt ??
        (terminal ? (row.closedAt ?? row.updatedAt) : null)
      const timeline = computeTicketTimeline({
        reportedAt: row.reportedAt,
        deadlineAt: row.deadlineAt,
        stoppedAt,
      })

      return {
        id: row.id,
        ticketNo: row.ticketNo,
        objectNo: row.objectNo,
        objectName: row.objectName,
        systemType: null,
        status: row.status,
        priority: row.priority,
        reportedAt: row.reportedAt.toISOString(),
        deadlineAt: row.deadlineAt.toISOString(),
        timelineState: timeline.state,
        percent: timeline.percent,
        remainingMs: timeline.remainingMs,
        workOrderText: row.workOrderText,
        assignedUserName: (row.assignedUserName as string | null),
      }
    }),
    total,
    limit: query.limit,
    offset: query.offset,
  }
}

export type TicketListRouteOptions = {
  database: Db
}

export const ticketListRoutes = fp<TicketListRouteOptions>(
  async (app, { database }) => {
    app.get(
      '/api/v1/tickets',
      { preHandler: requireScopeOrPermission(database, 'tickets:read', PERMISSIONS.ticket.read) },
      async (request, reply) => {
        const parsed =
          request.apiKey === undefined
            ? ticketListQuerySchema.safeParse(request.query)
            : externalTicketListQuerySchema.safeParse(request.query)

        if (!parsed.success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: fieldPaths(parsed.error) } })
        }

        const query =
          request.apiKey === undefined
            ? parsed.data
            : {
                ...parsed.data,
                open: undefined,
                overdue: undefined,
                order: 'reportedAt' as const,
                direction: 'desc' as const,
                offset: 0,
              }
        const result = await listTickets(database, query as TicketListFilter)
        return reply.code(200).send(ticketListResponseSchema.parse(result))
      },
    )
  },
  { name: 'stoerdesk-ticket-list' },
)
