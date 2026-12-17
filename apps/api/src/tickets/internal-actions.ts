import { eq } from 'drizzle-orm'

import type { Database } from '../db/client'
import {
  internalActionReceipts,
  ticketEvents,
  tickets,
  type Ticket,
  type TicketEvent,
} from '../db/schema'
import { userDisplayName } from '../notifications/outbox'
import { LOCATION_VISIBILITY_MINUTES_DEFAULT, type CommentLocation } from '@stoerdesk/shared'

import { writeCommentLocation } from '../locations/service'
import { removeAttachmentFiles, saveAttachments, type DecodedAttachment } from './attachments'
import { notifyMentions, resolveMentions } from './mentions'
import { TicketTransitionError, transitionTicket } from './workflow'

type Db = Database['database']

/**
 * Idempotent execution of an internal offline action (`PLAN.md` §10,
 * WP-M5-03).
 *
 * `applyInternalAction` is the single service function the acknowledge,
 * comment and decline routes of WP-M5-04 share. The route of the internal
 * comment (WP-M14-149b) shares it as well — the internal comment is a
 * comment of its own kind, and only the event type differs. Replay validation of an
 * offline outbox write lives here in exactly one place:
 *
 * - a receipt for `client_uuid` short-circuits a replay (`replayed: true`,
 *   nothing is written),
 * - a receipt whose actor differs throws `403 action_actor_mismatch`,
 * - an invalid state-machine transition throws `409 invalid_transition`
 *   with `from` in `params` and writes no receipt.
 *
 * The action execution (transition or comment event) and the receipt insert
 * run in the same transaction, so a conflict never leaves a receipt behind.
 */

class InternalActionError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'InternalActionError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

const ACTION_EVENT: Record<'acknowledge' | 'decline', string> = {
  acknowledge: 'acknowledged',
  decline: 'declined',
}

/**
 * The event type of the two comment kinds (ADR-0034): the normal comment
 * travels to the customer with the prepared send view, the internal comment
 * never leaves the house.
 */
const COMMENT_EVENT: Record<'comment' | 'internal_comment', string> = {
  comment: 'comment',
  internal_comment: 'internal_comment',
}

type ApplyInternalActionCtx = {
  database: Db
  ticketNo: string
  clientUuid: string
  action: 'acknowledge' | 'comment' | 'internal_comment' | 'decline'
  actorUserId: string
  payload?: Record<string, unknown>
  /** The users a comment mentions with `@` (ADR-0085) — only for the two comment kinds. */
  mentions?: readonly string[]
  /**
   * The checked files of a comment (WP-M73-01) and the uploads volume they go
   * to — only for the two comment kinds. A replay writes no file again.
   */
  attachments?: { files: readonly DecodedAttachment[]; uploadDir: string }
  /**
   * The position of the colleague the comment carries (`specs/20-location-sharing.md`
   * §20.8, ADR-0089, WP-M71-07) — only for the two comment kinds.
   */
  location?: CommentLocation
}

export type ApplyInternalActionResult = {
  replayed: boolean
  ticket: Ticket
  event: TicketEvent
}

/**
 * Apply one internal action idempotently (§PLAN.md §10).
 *
 * Throws `InternalActionError` with an HTTP status code and an `{ code,
 * params }` error contract on replay-actor mismatch, unknown ticket or
 * invalid transition.
 */
export async function applyInternalAction(
  ctx: ApplyInternalActionCtx,
): Promise<ApplyInternalActionResult> {
  const {
    database,
    ticketNo,
    clientUuid,
    action,
    actorUserId,
    payload = {},
    mentions: wantedMentions = [],
    attachments,
    location,
  } = ctx
  // The files written in this call, removed again when the transaction fails.
  const written: string[] = []

  try {
    return await runInternalAction()
  } catch (error) {
    if (attachments !== undefined && written.length > 0) {
      await removeAttachmentFiles(attachments.uploadDir, written)
    }
    throw error
  }

  async function runInternalAction(): Promise<ApplyInternalActionResult> {
    return await database.transaction(async (tx) => {
      // Resolve the ticket by its public number.
      const [ticket] = await tx
        .select()
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))
        .limit(1)

      if (ticket === undefined) {
        throw new InternalActionError(404, 'ticket_not_found', { ticketNo })
      }

      // Look up an existing receipt for the idempotency key.
      const [receipt] = await tx
        .select()
        .from(internalActionReceipts)
        .where(eq(internalActionReceipts.clientUuid, clientUuid))
        .limit(1)

      if (receipt !== undefined) {
        // Actor binding: the same client_uuid replayed by a different actor is
        // a conflict, not a silent replay.
        if (receipt.actorUserId !== actorUserId) {
          throw new InternalActionError(403, 'action_actor_mismatch', {
            clientUuid,
            action: receipt.action,
            ticketNo,
          })
        }

        // Replay short-circuit: return the stored event and write nothing.
        const [event] = await tx
          .select()
          .from(ticketEvents)
          .where(eq(ticketEvents.id, receipt.eventId))
          .limit(1)

        if (event === undefined) {
          throw new InternalActionError(404, 'ticket_event_not_found', {
            eventId: receipt.eventId,
          })
        }

        return { replayed: true, ticket, event }
      }

      // Execute the action inside the same transaction as the receipt insert.
      let event: TicketEvent

      if (action === 'comment' || action === 'internal_comment') {
        // The mentions that count (ADR-0085): readers of tickets, never the
        // author. The event keeps who was mentioned, so the history shows it.
        const mentions = await resolveMentions(tx as unknown as Db, actorUserId, wantedMentions)

        // The position of the comment (§20.8, ADR-0089): the colleague shares it
        // with the comment — without a request of the workflow. The row and the
        // comment are written in the same transaction: a comment never stands
        // without its position and a position never stands without its comment.
        const internal = action === 'internal_comment'
        const position =
          location === undefined
            ? null
            : await writeCommentLocation(tx as unknown as Db, {
                ticketId: ticket.id,
                userId: actorUserId,
                latitude: location.latitude,
                longitude: location.longitude,
                accuracyM: location.accuracy ?? null,
                capturedAt: new Date(location.capturedAt),
                internal,
              })

        const [inserted] = await tx
          .insert(ticketEvents)
          .values({
            ticketId: ticket.id,
            type: COMMENT_EVENT[action],
            actorKind: 'user',
            actorUserId,
            payload: {
              ...(mentions.length === 0 ? payload : { ...payload, mentions }),
              // The comment names the position it carries (§20.8) — the position
              // itself lives in `locations` and rides with the comment.
              ...(position === null ? {} : { locationId: position.id }),
            },
          })
          .returning()

        if (inserted === undefined) {
          throw new InternalActionError(500, 'comment_not_written', { ticketNo })
        }

        // The share of a position is an entry of the history (§20.7): a comment
        // that is not internal announces the position to everybody who may see
        // the ticket — the reporter of the fault over the QR code included
        // (§20.8). The position of an internal comment stays in the house: no
        // public event, no position for the customer (ADR-0034).
        if (position !== null && !internal) {
          await tx.insert(ticketEvents).values({
            ticketId: ticket.id,
            type: 'location_shared',
            actorKind: 'user',
            actorUserId,
            payload: {
              source: 'comment',
              visibilityMinutes: LOCATION_VISIBILITY_MINUTES_DEFAULT,
            },
          })
        }

        if (attachments !== undefined && attachments.files.length > 0) {
          await saveAttachments(
            tx as unknown as Db,
            {
              uploadDir: attachments.uploadDir,
              ticketId: ticket.id,
              eventId: inserted.id,
              uploaderUserId: actorUserId,
            },
            attachments.files,
            written,
          )
        }

        if (mentions.length > 0) {
          await notifyMentions(tx as unknown as Db, {
            ticketId: ticket.id,
            authorUserId: actorUserId,
            authorName: (await userDisplayName(tx as unknown as Db, actorUserId)) ?? '',
            text: typeof payload.text === 'string' ? payload.text : '',
            mentions,
            internal: action === 'internal_comment',
          })
        }

        event = inserted
      } else {
        const eventName = ACTION_EVENT[action]

        try {
          const result = await transitionTicket({
            database: tx as unknown as Db,
            ticketId: ticket.id,
            event: eventName,
            actorUserId,
            payload,
          })

          event = result.event
        } catch (error) {
          // An invalid transition (409) must not write a receipt — rethrow as
          // the conflict signal of WP-M5-04/WP-M5-07.
          if (error instanceof TicketTransitionError) {
            throw error
          }
          throw error
        }
      }

      // Write the receipt only when the action executed; never for a conflict.
      await tx.insert(internalActionReceipts).values({
        clientUuid,
        ticketId: ticket.id,
        actorUserId,
        action,
        eventId: event.id,
      })

      return { replayed: false, ticket, event }
    })
  }
}

export type ApplyInternalActionInput = ApplyInternalActionCtx
