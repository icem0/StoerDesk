import fp from 'fastify-plugin'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import type { PermissionKey } from '@stoerdesk/shared'

import {
  answerAssignmentBodySchema,
  assignBodySchema,
  closeRequestSchema,
  PERMISSIONS,
  stageFieldsBodySchema,
  ticketNoSchema,
  type StageFieldValue,
  type StageTargetChoice,
} from '@stoerdesk/shared'
import type { FastifyRequest } from 'fastify'

import { effectivePermissions, requirePermission } from '../auth/requirePermission'
import type { Database } from '../db/client'
import { ticketEvents, tickets } from '../db/schema'
import { offerTicket } from '../oncall/coupling'
import { answerAssignment, assignTicket, readAssignTargets, targetExists } from './assignment'
import { transitionTicket } from './workflow'
import { applyInternalAction } from './internal-actions'
import { enterStage, withStageEntry } from '../escalation/stage-entry'

/**
 * Workflow API routes (`PLAN.md` §7, WP-M2-19c).
 *
 * One POST route per workflow event, each guarded by the matching `ticket.*`
 * permission and delegating to `transitionTicket()`. The route resolves the
 * public `ticket_no` (e. g. `ST-2026-0001`) to the internal UUID before calling
 * `transitionTicket()`.
 */

type Db = Database['database']

const DECLINE_REASON = z.string().trim().min(5).max(1000)

function fieldPaths(error: z.ZodError): string[] {
  return [...new Set(error.issues.map((issue) => issue.path.join('.')))]
}
const OFFER_BODY = z.object({ poolId: z.string().uuid().optional() })
const ACK_RESULT = z.enum(['fixed', 'partially_fixed', 'follow_up_required', 'no_fault_found'])

type RouteDef = {
  path: string
  event: string
  permission: PermissionKey
  body?: z.ZodTypeAny
  /** When set, the route accepts an optional `clientUuid` and replays through `applyInternalAction`. */
  action?: 'acknowledge' | 'decline' | 'comment'
}

function makeHandler(event: string, bodySchema?: z.ZodTypeAny, action?: RouteDef['action']) {
  return async (request: any, reply: any) => {
    const { ticketNo } = request.params
    const actor = request.user
    const { database } = request.server as { database: Db }

    if (actor === undefined) {
      return reply.code(401).send({ code: 'session_invalid', params: {} })
    }

    if (!ticketNoSchema.safeParse(ticketNo).success) {
      return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
    }

    // Resolve public ticket_no → internal UUID.
    const [row] = await database
      .select({ id: tickets.id })
      .from(tickets)
      .where(eq(tickets.ticketNo, ticketNo))
      .limit(1)

    if (row === undefined) {
      return reply.code(404).send({ code: 'ticket_not_found', params: { ticketNo } })
    }

    const result = bodySchema?.safeParse(request.body ?? {})
    if (bodySchema !== undefined && (!result || !result.success)) {
      return reply.code(400).send({ code: 'invalid_request', params: {} })
    }

    const body = result?.data ?? {}
    const clientUuid = (body as { clientUuid?: string }).clientUuid
    // The values of the fields of the stage (ADR-0087): the press of a stage
    // carries them and the dispatcher writes them into the history.
    const values = (body as { fields?: StageFieldValue[] }).fields ?? []
    // The targets the presser chose for the choosable assignments of the stage.
    const targets = (body as { targets?: StageTargetChoice[] }).targets ?? []
    // The assignment the presser chose when several hold.
    const assignment = (body as { assignment?: string }).assignment ?? null

    if (!(await mayChooseTargets(request, database, targets))) {
      return reply.code(403).send({ code: 'forbidden', params: {} })
    }

    // With a clientUuid the action is idempotent: replay short-circuits through
    // `applyInternalAction`, which shares the receipt with the client outbox.
    if (action !== undefined && clientUuid !== undefined) {
      try {
        // The press of a stage enters it (ADR-0073): the display condition is
        // checked before the write, the actions of the stage run after it.
        // The conditions are read for the signed-in user (§20.3, ADR-0089).
        const applied = await withStageEntry(
          database,
          row.id,
          [event],
          () =>
            applyInternalAction({
              database,
              ticketNo,
              clientUuid,
              action,
              actorUserId: actor.id,
              payload: body as Record<string, unknown>,
            }),
          values,
          actor.id,
          targets,
          assignment,
        )

        return reply.code(applied.replayed ? 200 : 200).send({ ...applied.ticket, replayed: applied.replayed })
      } catch (error) {
        const err = error as { statusCode?: number; code?: string; params?: Record<string, unknown> }
        if (err.statusCode !== undefined) {
          return reply.code(err.statusCode).send({ code: err.code, params: err.params })
        }
        throw error
      }
    }

    const payload: Record<string, unknown> = Object.assign({}, body) as Record<string, unknown>

    // The chosen targets belong to the actions of the stage, not to the event.
    delete payload.targets
    delete payload.assignment

    try {
      const { ticket: updated } = await withStageEntry(
        database,
        row.id,
        [event],
        () =>
          transitionTicket({
            database,
            ticketId: row.id,
            event,
            actorUserId: actor.id,
            payload,
          }),
        values,
        actor.id,
        targets,
        assignment,
      )

      return reply.code(200).send(updated)
    } catch (error) {
      const err = error as { statusCode?: number; code?: string; params?: Record<string, unknown> }
      if (err.statusCode !== undefined) {
        return reply.code(err.statusCode).send({ code: err.code, params: err.params })
      }
      throw error
    }
  }
}

/**
 * A press that chooses the target of an assignment (`targets`) assigns the
 * ticket: it needs the right `ticket.assign` like the manual assignment.
 */
async function mayChooseTargets(
  request: FastifyRequest,
  database: Db,
  targets: readonly StageTargetChoice[],
): Promise<boolean> {
  if (targets.length === 0) {
    return true
  }

  const held = await effectivePermissions(request, database)

  return held.includes(PERMISSIONS.ticket.assign as PermissionKey)
}

export type WorkflowRoutesOptions = {
  database: Db
}

const PERM = (key: string): PermissionKey => key as PermissionKey

export const workflowRoutes = fp<WorkflowRoutesOptions>(
  async (app, { database }) => {
    app.decorate('database', database)

    /*
     * Every press of a workflow event carries the values of the fields of the
     * stage it enters (ADR-0087): the events that reach no stage carry none.
     * The work order of the office has no free text any more — the stage asks
     * what its rule defines; the free text of the external API stays where it
     * is (`tickets/external.ts`).
     */
    const routes: RouteDef[] = [
      { path: '/api/v1/tickets/:ticketNo/review', event: 'review_started', permission: PERM(PERMISSIONS.ticket.review), body: stageFieldsBodySchema },
      { path: '/api/v1/tickets/:ticketNo/work-order', event: 'work_order_set', permission: PERM(PERMISSIONS.ticket.review), body: stageFieldsBodySchema },
      { path: '/api/v1/tickets/:ticketNo/claim', event: 'claimed', permission: PERM(PERMISSIONS.ticket.claim), body: stageFieldsBodySchema },
      { path: '/api/v1/tickets/:ticketNo/accept', event: 'accepted', permission: PERM(PERMISSIONS.ticket.accept), body: stageFieldsBodySchema },
      { path: '/api/v1/tickets/:ticketNo/decline', event: 'declined', permission: PERM(PERMISSIONS.ticket.decline), body: z.object({ reason: DECLINE_REASON, clientUuid: z.string().uuid().optional() }).extend(stageFieldsBodySchema.shape), action: 'decline' },
      { path: '/api/v1/tickets/:ticketNo/acknowledge', event: 'acknowledged', permission: PERM(PERMISSIONS.ticket.acknowledge), body: z.object({ result: ACK_RESULT, note: z.string().trim().max(2000).optional(), clientUuid: z.string().uuid().optional() }).extend(stageFieldsBodySchema.shape), action: 'acknowledge' },
      { path: '/api/v1/tickets/:ticketNo/reopen', event: 'reopened', permission: PERM(PERMISSIONS.ticket.reopen), body: z.object({ reason: DECLINE_REASON }).extend(stageFieldsBodySchema.shape) },
      { path: '/api/v1/tickets/:ticketNo/cancel', event: 'cancelled', permission: PERM(PERMISSIONS.ticket.cancel), body: z.object({ reason: DECLINE_REASON }).extend(stageFieldsBodySchema.shape) },
      { path: '/api/v1/tickets/:ticketNo/uncancel', event: 'uncancelled', permission: PERM(PERMISSIONS.ticket.cancel), body: z.object({ reason: DECLINE_REASON }).extend(stageFieldsBodySchema.shape) },
    ]

    for (const route of routes) {
      app.post<{ Params: { ticketNo: string } }>(
        route.path,
        { preHandler: requirePermission(database, route.permission) },
        makeHandler(route.event, route.body, route.action),
      )
    }

    // The manual assignment names a target of the installation (§7.14,
    // ADR-0057): a readiness pool, a user group or one technician. The status
    // of the assignment is `offered` when the technician has to answer,
    // `accepted` at once otherwise. The user who made the assignment is stored
    // with the ticket.
    app.post<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/assign',
      { preHandler: requirePermission(database, PERM(PERMISSIONS.ticket.assign)) },
      async (request, reply) => {
        const actor = request.user

        if (actor === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(request.params.ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        const parsed = assignBodySchema.extend(stageFieldsBodySchema.shape).safeParse(request.body ?? {})
        if (!parsed.success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: fieldPaths(parsed.error) } })
        }

        const target = parsed.data.target

        const [row] = await database
          .select({ id: tickets.id })
          .from(tickets)
          .where(eq(tickets.ticketNo, request.params.ticketNo))
          .limit(1)

        if (row === undefined) {
          return reply.code(404).send({ code: 'ticket_not_found', params: { ticketNo: request.params.ticketNo } })
        }

        // The target must name a row of the installation — a readiness pool,
        // a user group or a technician (§7.14, ADR-0057).
        const known = await targetExists(database, target)

        if (!known) {
          return reply.code(400).send({ code: 'invalid_target', params: { fields: ['target.id'] } })
        }

        try {
          const result = await withStageEntry(
            database,
            row.id,
            ['assigned', 'offered'],
            () =>
              assignTicket(database, {
                ticketId: row.id,
                target,
                acceptance: parsed.data.acceptance,
                assignedBy: actor.id,
              }),
            parsed.data.fields ?? [],
            actor.id,
          )

          return reply.code(200).send(result.ticket)
        } catch (error) {
          const err = error as { statusCode?: number; code?: string; params?: Record<string, unknown> }
          if (err.statusCode !== undefined) {
            return reply.code(err.statusCode).send({ code: err.code, params: err.params })
          }
          throw error
        }
      },
    )

    // The button of a stage that no workflow event reaches: the actions of its
    // matching rules run, the status stays as it is. The conditions are read for
    // the signed-in user (§20.3, ADR-0089).
    app.post<{ Params: { ticketNo: string; stageKey: string } }>(
      '/api/v1/tickets/:ticketNo/stages/:stageKey/enter',
      { preHandler: requirePermission(database, PERM(PERMISSIONS.ticket.read)) },
      async (request, reply) => {
        const actor = request.user

        if (actor === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(request.params.ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        const parsed = stageFieldsBodySchema.safeParse(request.body ?? {})
        if (!parsed.success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: fieldPaths(parsed.error) } })
        }

        const [row] = await database
          .select({ id: tickets.id })
          .from(tickets)
          .where(eq(tickets.ticketNo, request.params.ticketNo))
          .limit(1)

        if (row === undefined) {
          return reply.code(404).send({ code: 'ticket_not_found', params: { ticketNo: request.params.ticketNo } })
        }

        const targets = parsed.data.targets ?? []

        if (!(await mayChooseTargets(request, database, targets))) {
          return reply.code(403).send({ code: 'forbidden', params: {} })
        }

        try {
          const fired = await enterStage(
            database,
            row.id,
            request.params.stageKey,
            parsed.data.fields ?? [],
            actor.id,
            targets,
            parsed.data.assignment ?? null,
          )

          return reply.code(200).send({ fired })
        } catch (error) {
          const err = error as { statusCode?: number; code?: string; params?: Record<string, unknown> }
          if (err.statusCode !== undefined) {
            return reply.code(err.statusCode).send({ code: err.code, params: err.params })
          }
          throw error
        }
      },
    )

    // The technician answers the assignment (§7.14, ADR-0039, ADR-0057): only
    // the assigned technician may answer. A refusal passes the ticket to the
    // next member of the target of the assignment.
    app.post<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/assignment-answer',
      { preHandler: requirePermission(database, PERM(PERMISSIONS.ticket.read)) },
      async (request, reply) => {
        const actor = request.user

        if (actor === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(request.params.ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        const parsed = answerAssignmentBodySchema.safeParse(request.body ?? {})
        if (!parsed.success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: fieldPaths(parsed.error) } })
        }

        const [row] = await database
          .select({ id: tickets.id })
          .from(tickets)
          .where(eq(tickets.ticketNo, request.params.ticketNo))
          .limit(1)

        if (row === undefined) {
          return reply.code(404).send({ code: 'ticket_not_found', params: { ticketNo: request.params.ticketNo } })
        }

        try {
          const result = await answerAssignment(database, {
            ticketId: row.id,
            actorUserId: actor.id,
            answer: parsed.data.answer,
          })

          return reply.code(200).send(result.ticket)
        } catch (error) {
          const err = error as { statusCode?: number; code?: string; params?: Record<string, unknown> }
          if (err.statusCode !== undefined) {
            return reply.code(err.statusCode).send({ code: err.code, params: err.params })
          }
          throw error
        }
      },
    )

    // The targets the office can choose in the assignment (§7.14, ADR-0057):
    // the readiness pools and the user groups of the installation with their
    // members, and the technicians of the installation. Permission:
    // ticket.assign.
    app.get(
      '/api/v1/ticket-assign-targets',
      { preHandler: requirePermission(database, PERM(PERMISSIONS.ticket.assign)) },
      async () => readAssignTargets(database),
    )

    // Close accepts an optional body: `comment` is written as a `comment`
    // event, `detectedErrorKeys` is stored on `tickets.detected_error_keys`.
    // Both are optional; the `closed` state transition runs in the same
    // transaction (specs/13-detected-errors.md §13.3, WP-M11-04).
    app.post<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/close',
      { preHandler: requirePermission(database, PERM(PERMISSIONS.ticket.close)) },
      async (request, reply) => {
        const actor = request.user

        if (actor === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(request.params.ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        const parsed = closeRequestSchema.safeParse(request.body ?? {})
        if (!parsed.success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: fieldPaths(parsed.error) } })
        }

        const { comment, detectedErrorKeys } = parsed.data

        // Resolve public ticket_no → internal UUID.
        const [row] = await database
          .select({ id: tickets.id, status: tickets.status })
          .from(tickets)
          .where(eq(tickets.ticketNo, request.params.ticketNo))
          .limit(1)

        if (row === undefined) {
          return reply.code(404).send({ code: 'ticket_not_found', params: { ticketNo: request.params.ticketNo } })
        }

        try {
          const result = await database.transaction(async (tx) => {
            // 1. Optional comment event (append-only, like applyInternalAction).
            if (comment !== undefined && comment !== null) {
              await tx.insert(ticketEvents).values({
                ticketId: row.id,
                type: 'comment',
                actorKind: 'user',
                actorUserId: actor.id,
                payload: { text: comment },
              })
            }

            // 2. Optional detected_error_keys on the ticket row.
            if (detectedErrorKeys !== undefined && detectedErrorKeys !== null) {
              await tx
                .update(tickets)
                .set({ detectedErrorKeys, updatedAt: new Date() })
                .where(eq(tickets.id, row.id))
            }

            // 3. The closed state transition (its own event + timestamp).
            const { ticket: updated } = await transitionTicket({
              database: tx as unknown as Db,
              ticketId: row.id,
              event: 'closed',
              actorUserId: actor.id,
            })

            return updated
          })

          return reply.code(200).send(result)
        } catch (error) {
          const err = error as { statusCode?: number; code?: string; params?: Record<string, unknown> }
          if (err.statusCode !== undefined) {
            return reply.code(err.statusCode).send({ code: err.code, params: err.params })
          }
          throw error
        }
      },
    )

    // The offer is the only transition coupled to the on-call calendar
    // (`specs/04-oncall.md` §4a.6): it resolves the on-call person and assigns
    // the ticket inside the same transaction.
    app.post<{ Params: { ticketNo: string } }>(
      '/api/v1/tickets/:ticketNo/offer',
      { preHandler: requirePermission(database, PERM(PERMISSIONS.ticket.offer)) },
      async (request, reply) => {
        const actor = request.user

        if (actor === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        if (!ticketNoSchema.safeParse(request.params.ticketNo).success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['ticketNo'] } })
        }

        const parsed = OFFER_BODY.extend(stageFieldsBodySchema.shape).safeParse(request.body ?? {})

        if (!parsed.success) {
          return reply.code(400).send({ code: 'invalid_request', params: {} })
        }

        try {
          const [row] = await database
            .select({ id: tickets.id })
            .from(tickets)
            .where(eq(tickets.ticketNo, request.params.ticketNo))
            .limit(1)
          const offer = () =>
            offerTicket({
              database,
              ticketNo: request.params.ticketNo,
              actorUserId: actor.id,
              poolId: parsed.data.poolId,
            })
          const { ticket, warning } =
            row === undefined
              ? await offer()
              : await withStageEntry(
                  database,
                  row.id,
                  ['offered'],
                  offer,
                  parsed.data.fields ?? [],
                  actor.id,
                )

          return reply.code(200).send({
            ...ticket,
            ...(warning === undefined ? {} : { warning }),
          })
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
  { name: 'stoerdesk-workflow-routes' },
)
