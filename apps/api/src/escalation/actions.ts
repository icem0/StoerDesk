import { and, asc, eq, inArray } from 'drizzle-orm'

import {
  ESCALATION_NOTIFY_PRIORITIES,
  evaluateEscalationCondition,
  LOCATION_VISIBILITY_MINUTES_DEFAULT,
  escalationNotifyTargetSchema,
  NTFY_PRIORITY_NUMBERS,
  stageFieldName,
  stageFieldNamesSchema,
  stageFieldValueOf,
  stageFieldValuesSchema,
  type EscalationCondition,
  type EscalationFacts,
  type EscalationNotifyPriority,
  type EscalationNotifyTarget,
  type EscalationTarget,
  type StageFieldValue,
} from '@stoerdesk/shared'

import { loadEnv, type Env } from '../config/env'
import type { Database } from '../db/client'
import {
  escalationActions,
  escalationStages,
  objects,
  oncallPools,
  outbox,
  ticketEvents,
  tickets,
  users,
  webhookDeliveries,
  webhookEndpoints,
} from '../db/schema'
import { writeItems } from '../notifications/items'
import { personalRecipients } from '../notifications/receivers'
import { enqueuePersonalDeliveries, installationEnv } from '../notifications/outbox'
import { resolvePoolMemberIds } from '../oncall/members'
import { buildReadinessReport } from '../oncall/readiness-report'
import { requestLocation } from '../locations/service'
import { WORKFLOW_EVENT_STATUS, isWorkflowEvent } from '../tickets/workflow'
import { distributeTicket } from './distribution'

/**
 * The actions of a fired rule (`specs/07-escalation.md` §7.5, ADR-0017,
 * WP-M13-07b).
 *
 * `notify` writes one outbox row per selected channel, `webhook` one delivery
 * row per selected endpoint, `history` one normal comment in the ticket
 * history and `status_change` sets the status of the ticket to the configured
 * target and appends one `escalation_note` event documenting the change
 * (§7.5, ADR-0027). The `offer` and the `assign` action
 * distribute the ticket (§7.14, ADR-0026): they hand it to the
 * technicians of their target. A `notify` action with a readiness pool as its
 * target reaches every member of that pool — a shift is a condition, not a
 * filter of the target (ADR-0067); the target `assigned` reaches the technicians of the ticket
 * (ADR-0033). The way of such a notification is the one the recipient chose
 * for `ticket.escalated` (ADR-0037); without a target the action keeps the
 * broadcast over the channels of the installation. The action
 * `request_location` asks the colleagues of its target for their position and
 * writes the request and the task of the colleague in his inbox (§20.2,
 * ADR-0089) — a request, never a position. Every action carries its own condition: an
 * action whose condition does not match does not run. Apart from the two
 * distribution actions no action changes an assignment, a priority, a deadline
 * or a work order.
 */

type Db = Database['database']

export type EscalationFiring = {
  ticketId: string
  ruleKey: string
  stageKey: string | null
  /** The `escalated` event of the firing; the webhook delivery refers to it. */
  eventId: string
  /**
   * The targets the presser of a stage chose for its choosable `assign`
   * actions (key of the action to the target); they replace the configured
   * target of those actions.
   */
  targets?: ReadonlyMap<string, EscalationTarget>
  /**
   * The `assign` action the presser chose among several that hold; the other
   * `assign` actions of the firing do not run.
   */
  assignment?: string
}

export type EscalationActionResult = {
  notified: number
  webhooks: number
  notes: number
  /** The ticket status the `status_change` actions moved (WP-M14-40b). */
  statusChanged: number
  /** The tickets the `assign` actions distributed (WP-M14-82, WP-M52-05). */
  assigned: number
  /** The requests for a position the `request_location` actions wrote (WP-M71-01). */
  locationRequests: number
}

type ActionRow = {
  key: string
  type: string
  config: unknown
  condition: unknown
}

function configOf(row: ActionRow): Record<string, unknown> {
  return typeof row.config === 'object' && row.config !== null
    ? (row.config as Record<string, unknown>)
    : {}
}

/**
 * The workflow event of a status change (WP-M68-01): the target is a status of
 * the status administration; the dispatcher writes the event of the first
 * active stage (by position) whose event sets that status, so the stage counts
 * as reached and its clock starts. `null` when no stage leads to the status —
 * the change is then a plain note of the escalation.
 */
async function stageEventOfStatus(database: Db, toStatus: string): Promise<string | null> {
  const stages = await database
    .select({ reachedBy: escalationStages.reachedBy })
    .from(escalationStages)
    .where(eq(escalationStages.active, true))
    .orderBy(asc(escalationStages.position))

  for (const stage of stages) {
    const event = (stage.reachedBy ?? []).find(
      (type) => isWorkflowEvent(type) && WORKFLOW_EVENT_STATUS[type] === toStatus,
    )

    if (event !== undefined) {
      return event
    }
  }

  return null
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0)
}

/**
 * The name of the target a `notify` action was configured for (§7.5, §11.8,
 * WP-M14-152b): the name of the readiness pool or the name of the user — given
 * and family name, the e-mail only as the fallback like the inbox of §11.16.
 * The target `assigned` names the technicians of the ticket, who are already
 * visible on the ticket, so it has no single name.
 */
async function targetNameOf(database: Db, target: EscalationNotifyTarget): Promise<string | null> {
  if (target.kind === 'pool') {
    const [pool] = await database
      .select({ name: oncallPools.name })
      .from(oncallPools)
      .where(eq(oncallPools.id, target.id))
      .limit(1)

    return pool?.name ?? null
  }

  if (target.kind === 'user') {
    const [user] = await database
      .select({ givenName: users.givenName, familyName: users.familyName, email: users.email })
      .from(users)
      .where(eq(users.id, target.id))
      .limit(1)

    if (user === undefined) {
      return null
    }

    const name = `${user.givenName} ${user.familyName}`.trim()

    return name === '' ? user.email : name
  }

  return null
}

/**
 * The recipients of the targets `assigned` and `assigner` (§7.14, ADR-0039):
 * the technician of the ticket and the user who made the assignment. A ticket
 * without an assignee or without an assigner reaches nobody.
 */
async function resolveAssignmentTarget(
  database: Db,
  ticketId: string,
  kind: 'assigned' | 'assigner',
): Promise<string[]> {
  const rows = await database
    .select({
      assignedUserId: tickets.assignedUserId,
      assignedByUserId: tickets.assignedByUserId,
    })
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .limit(1)

  const ticket = rows[0]
  const userId = kind === 'assigned' ? ticket?.assignedUserId : ticket?.assignedByUserId

  if (userId === null || userId === undefined) {
    return []
  }

  return [userId]
}

/**
 * The target of an `assign` action (§7.14, ADR-0057): a readiness pool, a
 * user group or one technician. A stored action of the former shape carries
 * the mode and the technician instead — it stays readable until WP-M32-05
 * removes it.
 */
function assignTargetOf(config: Record<string, unknown>): EscalationTarget | null {
  const target = config.target as { kind?: string; id?: string } | undefined

  if (
    target !== undefined &&
    (target.kind === 'pool' || target.kind === 'group' || target.kind === 'user') &&
    typeof target.id === 'string'
  ) {
    return { kind: target.kind, id: target.id }
  }

  return null
}

/**
 * The environment of the installation for the fallback of a personal delivery
 * (§11.7): the scan of the escalation runs without one, so the action reads it
 * itself. An environment that does not load leaves the fallback out — the
 * task of the inbox is written anyway.
 */
function environmentOf(env: Env | undefined): Env | undefined {
  if (env !== undefined) {
    return env
  }

  try {
    return loadEnv()
  } catch {
    return undefined
  }
}

/**
 * The press of a stage (ADR-0087): the payload of the workflow event that
 * entered the stage carries the values of the fields, and the event carries the
 * office member who pressed the button — the author of the entry the values
 * become.
 *
 * A firing without a press — the minute scan of the escalation — carries no
 * values: the action writes nothing then.
 */
type Press = {
  values: StageFieldValue[]
  actorKind: 'user' | 'system'
  actorUserId: string | null
  locale: string
}

async function readPress(database: Db, eventId: string): Promise<Press> {
  const [event] = await database
    .select({
      payload: ticketEvents.payload,
      actorKind: ticketEvents.actorKind,
      actorUserId: ticketEvents.actorUserId,
    })
    .from(ticketEvents)
    .where(eq(ticketEvents.id, eventId))
    .limit(1)

  if (event === undefined) {
    return { values: [], actorKind: 'system', actorUserId: null, locale: 'de' }
  }

  const payload = (event.payload ?? {}) as { fields?: unknown }
  const values = stageFieldValuesSchema.safeParse(payload.fields)
  const actorUserId = event.actorUserId
  const locale = actorUserId === null ? 'de' : await localeOfUser(database, actorUserId)

  return {
    values: values.success ? values.data : [],
    actorKind: event.actorKind === 'user' ? 'user' : 'system',
    actorUserId,
    locale,
  }
}

/** The language of a user — the name of the field in the history follows it. */
async function localeOfUser(database: Db, userId: string): Promise<string> {
  const [user] = await database
    .select({ locale: users.locale })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)

  return user?.locale ?? 'de'
}

/**
 * Runs the actions of a fired rule. The actions are written in the same
 * transaction as the firing, so a rule either runs its actions or nothing.
 */
export async function dispatchEscalationActions(
  database: Db,
  firing: EscalationFiring,
  facts: EscalationFacts,
  _at: Date = new Date(),
  env?: Env,
): Promise<EscalationActionResult> {
  const result: EscalationActionResult = {
    notified: 0,
    webhooks: 0,
    notes: 0,
    statusChanged: 0,
    assigned: 0,
    locationRequests: 0,
  }

  const rows = await database
    .select()
    .from(escalationActions)
    .where(and(eq(escalationActions.ruleKey, firing.ruleKey), eq(escalationActions.active, true)))
    .orderBy(asc(escalationActions.position))

  if (rows.length === 0) {
    return result
  }

  const ticketRows = await database
    .select({
      ticketNo: tickets.ticketNo,
      status: tickets.status,
      priority: tickets.priority,
      objectName: objects.name,
      reporterEmail: tickets.reporterEmail,
      customerEmailNotifications: tickets.customerEmailNotifications,
    })
    .from(tickets)
    .innerJoin(objects, eq(objects.id, tickets.objectId))
    .where(eq(tickets.id, firing.ticketId))
    .limit(1)

  const ticket = ticketRows[0]

  // The first `assign` action that held in this firing (one target per firing).
  let distributed = false

  // The press of the stage (ADR-0087): read once, when an action needs it.
  let press: Press | null = null

  // The channels of the installation as the drain sends over them (§11.7):
  // the ntfy and the web push of the administration count like the keys of
  // the environment.
  const base = environmentOf(env)
  const installation = base === undefined ? undefined : await installationEnv(database, base)

  for (const row of rows) {
    const condition = row.condition as EscalationCondition

    if (!evaluateEscalationCondition(condition, facts)) {
      continue
    }

    const config = configOf(row)

    if (row.type === 'notify_reporter') {
      // §19.8 (ADR-0056): the report of the reporter. The opt-in of the
      // reporter decides whether the mail goes out — a ticket without it is
      // skipped, and a ticket without an address has nobody to write to.
      if (
        ticket === undefined ||
        ticket.reporterEmail === null ||
        ticket.reporterEmail === '' ||
        !ticket.customerEmailNotifications
      ) {
        continue
      }

      await database.insert(outbox).values({
        ticketId: firing.ticketId,
        eventType: 'ticket.reporter',
        channel: 'email',
        target: {
          ticketNo: ticket.ticketNo,
          priority: ticket.priority,
          objectName: ticket.objectName,
          escalationRule: firing.ruleKey,
          escalationStage: firing.stageKey,
          recipientTarget: ticket.reporterEmail,
          reporterMail: true,
        },
      })

      result.notified += 1
      continue
    }

    if (row.type === 'notify') {
      if (ticket === undefined) {
        continue
      }

      const priorityLevel =
        typeof config.priority === 'string' &&
        (ESCALATION_NOTIFY_PRIORITIES as readonly string[]).includes(config.priority)
          ? (config.priority as EscalationNotifyPriority)
          : undefined
      const ntfyPriority =
        priorityLevel === undefined ? undefined : NTFY_PRIORITY_NUMBERS[priorityLevel]
      // The status change of the rule (ADR-0068): a rule that moves the
      // ticket names where to, so the message says „von … zu …“ and not
      // only „eskaliert“. A rule without a `status_change` names none.
      const statusChange = rows.find(
        (candidate) => candidate.active && candidate.type === 'status_change',
      )
      const changeConfig = statusChange === undefined ? undefined : configOf(statusChange)
      const toStatus = changeConfig?.toStatus
      const target = {
        ticketNo: ticket.ticketNo,
        priority: ticket.priority,
        objectName: ticket.objectName,
        escalationRule: firing.ruleKey,
        escalationStage: firing.stageKey,
        fromStatus: ticket.status,
        ...(typeof toStatus === 'string' && toStatus !== '' ? { toStatus } : {}),
        ...(ntfyPriority === undefined ? {} : { ntfyPriority }),
      }
      const notifyTarget = escalationNotifyTargetSchema.safeParse(config.target)

      if (notifyTarget.success) {
        // The name of the configured target goes into the row target, so the
        // notification event of the drain can name the pool or the user the
        // rule was configured for (§11.8, WP-M14-152b).
        const targetName = await targetNameOf(database, notifyTarget.data)
        const rowTarget = {
          ...target,
          // The inbox names why the recipient got the message (ADR-0068).
          targetKind: notifyTarget.data.kind,
          ...('id' in notifyTarget.data ? { targetId: notifyTarget.data.id } : {}),
          ...(targetName === null ? {} : { targetName }),
        }

        // A readiness pool as the target reaches every member of the pool
        // (ADR-0067): the members of its user group, without a group every
        // holder of the `oncall` role. Whether somebody has a shift is a
        // condition of the rule or of the action (field `shift`, ADR-0030),
        // never a filter of the target. The target `assigned` reaches the
        // technicians of the ticket (ADR-0033).
        const userIds =
          notifyTarget.data.kind === 'user'
            ? [notifyTarget.data.id]
            : notifyTarget.data.kind === 'pool'
              ? await resolvePoolMemberIds(database, notifyTarget.data.id)
              : await resolveAssignmentTarget(database, firing.ticketId, notifyTarget.data.kind)
        // A recipient without a confirmed channel of his own is notified over
        // the chain of the installation — the fallback of §11.7, the same rule
        // as the readiness and the assignment.
        const recipients = await personalRecipients(database, userIds, installation)
        const title = ticket.ticketNo
        const body = [
          target.priority,
          target.objectName,
          target.escalationRule,
          target.escalationStage,
        ]
          .filter((value) => value !== '' && value !== undefined)
          .join(' · ')

        // The personal deliveries of the escalation (WP-M14-120b): each
        // notified user gets a message row next to the outbox row, so the inbox
        // shows the escalation and whether it arrived. The way is the one the
        // recipient chose for `ticket.escalated` (ADR-0037); only ntfy knows the
        // personal address of the recipient.
        await enqueuePersonalDeliveries(
          database,
          recipients.map((recipient) => ({
            userId: recipient.userId,
            channel: recipient.channel,
            eventType: 'ticket.escalated',
            title,
            body,
            ticketId: firing.ticketId,
            target: {
              ...rowTarget,
              ...(recipient.target === '' ? {} : { recipientTarget: recipient.target }),
              ...(recipient.channel === 'ntfy' && recipient.target !== ''
                ? { ntfyTopic: recipient.target }
                : {}),
            },
          })),
        )

        // The inbox of a recipient shows the escalation in any case (§11.18):
        // a user without a channel of his own on an installation without a
        // channel still finds the task under /notifications — a notification
        // never vanishes because no way carries it.
        const reached = new Set(recipients.map((recipient) => recipient.userId))
        const unreached = [...new Set(userIds)].filter((userId) => !reached.has(userId))

        await writeItems(
          database,
          unreached.map((userId) => ({
            userId,
            eventType: 'ticket.escalated',
            target: rowTarget,
          })),
        )

        result.notified += recipients.length + unreached.length
        continue
      }

      const channels = stringList(config.channels)

      if (channels.length === 0) {
        continue
      }

      await database.insert(outbox).values(
        channels.map((channel) => ({
          ticketId: firing.ticketId,
          eventType: 'ticket.escalated',
          channel,
          target,
        })),
      )

      result.notified += channels.length
      continue
    }

    if (row.type === 'webhook') {
      const endpointIds = stringList(config.endpointIds)

      if (endpointIds.length === 0) {
        continue
      }

      const endpoints = await database
        .select({ id: webhookEndpoints.id })
        .from(webhookEndpoints)
        .where(and(inArray(webhookEndpoints.id, endpointIds), eq(webhookEndpoints.active, true)))

      if (endpoints.length === 0) {
        continue
      }

      const inserted = await database
        .insert(webhookDeliveries)
        .values(
          endpoints.map((endpoint) => ({
            endpointId: endpoint.id,
            eventId: firing.eventId,
            eventType: 'ticket.escalated',
          })),
        )
        .onConflictDoNothing()
        .returning({ id: webhookDeliveries.id })

      result.webhooks += inserted.length
      continue
    }

    if (row.type === 'readiness_note') {
      // „Bereitschaftslage notieren“ (ADR-0079): the readiness of the moment —
      // the active shifts, their technicians, mobile numbers and whether they
      // are reachable — as an internal comment of the system. It carries
      // personal data, so it is never a normal comment.
      const text = await buildReadinessReport(database, _at)

      await database.insert(ticketEvents).values({
        ticketId: firing.ticketId,
        type: 'internal_comment',
        actorKind: 'system',
        payload: { text },
      })

      result.notes += 1
      continue
    }

    if (row.type === 'capture_text') {
      // „Text erfassen“ (ADR-0087): the action writes the value the office sent
      // with the press of the stage into the history — the name of the field,
      // a colon and the value („Auftragsnummer: 0815“). The entry belongs to
      // the office member who pressed the button, not to the system.
      press ??= await readPress(database, firing.eventId)
      const value = stageFieldValueOf(press.values, row.key)

      if (value === undefined) {
        // A firing without a press — the minute scan — has no value.
        continue
      }
      const names = stageFieldNamesSchema.safeParse(config.names)

      if (!names.success) {
        continue
      }

      const label = stageFieldName(names.data, press.locale)

      if (label === '') {
        continue
      }

      await database.insert(ticketEvents).values({
        ticketId: firing.ticketId,
        type: config.internal === true ? 'internal_comment' : 'comment',
        actorKind: press.actorKind,
        actorUserId: press.actorKind === 'user' ? press.actorUserId : null,
        // `field` names the action and the bare value: the pinned fields at
        // the top of the ticket view read the last value of the action.
        // `pressEventId` names the event of the press, so the history shows
        // the text inside the entry of the stage (WP-M77-02).
        payload: {
          text: `${label}: ${value}`,
          field: { ruleKey: row.ruleKey, key: row.key, value },
          pressEventId: firing.eventId,
        },
      })

      result.notes += 1
      continue
    }

    if (row.type === 'request_location') {
      // „Standort teilen“ (ADR-0089, §20.2, WP-M71-08): the colleague who
      // pressed the stage shares **his own** position — the action names no
      // target. It writes the **request**, never a position: he confirms and
      // the browser asks for the permission before anything is read. The
      // minute scan of the escalation knows no presser and opens nothing.
      press ??= await readPress(database, firing.eventId)

      if (press.actorKind !== 'user' || press.actorUserId === null) {
        continue
      }

      const request = await requestLocation(database, {
        ticketId: firing.ticketId,
        ruleKey: firing.ruleKey,
        actionKey: row.key,
        userId: press.actorUserId,
        mode: config.mode === 'track' ? 'track' : 'static',
        minutes:
          typeof config.minutes === 'number' && config.minutes >= 1 && config.minutes <= 1440
            ? Math.trunc(config.minutes)
            : LOCATION_VISIBILITY_MINUTES_DEFAULT,
      })

      result.locationRequests += request === null ? 0 : 1
      continue
    }

    if (row.type === 'history') {
      const text = typeof config.text === 'string' ? config.text.trim() : ''

      if (text === '') {
        continue
      }

      // The configured text is a ticket comment, not an escalation note: the
      // ticket history renders it like every other comment (WP-M14-93). An
      // internal note is the `internal_comment` the customer never sees
      // (WP-M52-02).
      await database.insert(ticketEvents).values({
        ticketId: firing.ticketId,
        type: config.internal === true ? 'internal_comment' : 'comment',
        actorKind: 'system',
        payload: { text },
      })

      result.notes += 1
      continue
    }

    if (row.type === 'status_change') {
      const toStatus = typeof config.toStatus === 'string' ? config.toStatus : undefined

      if (toStatus === undefined || ticket === undefined) {
        continue
      }

      const from = ticket.status

      // The stage sets the status directly (ADR-0027): no transition table and
      // no check of the previous status. The history documents the change; the
      // event of the stage that leads to the status marks that stage reached.
      const event = await stageEventOfStatus(database, toStatus)

      await database
        .update(tickets)
        .set({ status: toStatus, updatedAt: new Date() })
        .where(eq(tickets.id, firing.ticketId))

      await database.insert(ticketEvents).values({
        ticketId: firing.ticketId,
        type: event ?? 'escalation_note',
        actorKind: 'system',
        payload: {
          rule: firing.ruleKey,
          stage: firing.stageKey,
          from,
          to: toStatus,
        },
      })

      result.statusChanged += 1
      continue
    }

    if (row.type === 'assign' || row.type === 'offer') {
      // Several assignments that hold are a choice of the presser: only the
      // chosen one runs (owner 2026-12-18).
      if (firing.assignment !== undefined && row.key !== firing.assignment) {
        continue
      }

      // A ticket goes to one target per firing: without a choice (the scan,
      // the arrival of the ticket) the first assignment that holds runs —
      // a second one would only overwrite the offer of the first.
      if (firing.assignment === undefined && distributed) {
        continue
      }

      distributed = true

      // One action distributes the ticket (WP-M52-05, §7.14): every technician
      // of the target — one technician, a user group or a readiness pool — is
      // asked, and the first who accepts is the technician of the ticket. The
      // technician always has to accept.
      // A choosable action takes the target the presser chose (§7.14).
      const chosen = config.choosable === true ? firing.targets?.get(row.key) : undefined
      const target = chosen ?? assignTargetOf(config)

      if (target === null || ticket === undefined) {
        // A stored action of the former shape (ADR-0039, decision 3) carries
        // no target — the migration of WP-M32-05 removes those actions.
        continue
      }

      const outcome = await distributeTicket(database, {
        ticketId: firing.ticketId,
        target,
        ruleKey: firing.ruleKey,
        stageKey: firing.stageKey,
      })

      if (outcome.changed) {
        result.assigned += 1
      }

      continue
    }
  }

  return result
}
