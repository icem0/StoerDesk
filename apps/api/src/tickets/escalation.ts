import { and, asc, eq, inArray, ne } from 'drizzle-orm'

import {
  ESCALATION_REFERENCE_EVENTS,
  computeTicketTimeline,
  escalationRuleConfigSchema,
  escalationTimerThreshold,
  evaluateEscalationCondition,
  externalTypeCategory,
  type EscalationCondition,
  type EscalationFacts,
  type EscalationRuleConfig,
} from '@stoerdesk/shared'

import type { Database } from '../db/client'
import { dispatchEscalationActions } from '../escalation/actions'
import { escalateOnCallOffers, resolveReachablePoolIds } from '../oncall/coupling'
import {
  escalationFirings,
  escalationRules,
  escalationStages,
  objects,
  ticketEvents,
  ticketPauses,
  tickets,
} from '../db/schema'
import { openStatusCondition } from './status-service'

/**
 * Escalation scan (`specs/07-escalation.md` §7.2, §7.3, §7.7, ADR-0017,
 * WP-M13-06, ADR-0073).
 *
 * The scan fires the rules without a stage (the timers and the deadlines) and,
 * at the creation of a ticket, the rules of the first stage. The rules of
 * every other stage run when the stage is entered (`escalation/stage-entry`).
 *
 * The scan reads the rules of the database and fires the rules that are due.
 * The waiting clock of a rule is the `timer_expired` leaf of its condition
 * (ADR-0064): the threshold is the start value plus the delay of the priority
 * of the ticket (a percent timer the share of the timeline) plus the pauses
 * inside; a stage rule without a timer is due from the start of its wait
 * (§7.11). The condition of a rule — its timers included — decides whether it
 * fires at all.
 *
 * A rule fires exactly once per ticket, rule and threshold: the unique key of
 * `escalation_firings` carries that guarantee in the database, so a second
 * scan of the same minute writes no second event.
 */

type Db = Database['database']
type TicketRow = typeof tickets.$inferSelect
type EventRow = typeof ticketEvents.$inferSelect
type PauseRow = typeof ticketPauses.$inferSelect
export type StageRow = Pick<typeof escalationStages.$inferSelect, 'key' | 'predecessor' | 'reachedBy'>

/** Reads the active stage chain of the installation (ADR-0023). */
export async function readEscalationStageChain(database: Db): Promise<StageRow[]> {
  return await database
    .select({
      key: escalationStages.key,
      predecessor: escalationStages.predecessor,
      reachedBy: escalationStages.reachedBy,
    })
    .from(escalationStages)
    .where(eq(escalationStages.active, true))
}

export class EscalationError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(statusCode: number, code: string) {
    super(code)
    this.name = 'EscalationError'
    this.statusCode = statusCode
    this.code = code
  }
}

export type EscalationFired = {
  rule: string
  stage: string | null
  thresholdAt: string
  deadlineAt: string
}

export type EscalationScanResult = {
  scanned: number
  fired: number
  skipped: number
  offerScanned: number
  offerEscalated: number
}

function toMs(value: Date | string | null | undefined): number | undefined {
  if (value === null || value === undefined) {
    return undefined
  }

  const millis = value instanceof Date ? value.getTime() : Date.parse(value)

  return Number.isFinite(millis) ? millis : undefined
}

function pauseMillis(pauses: readonly PauseRow[], from: number, to: number): number {
  let total = 0

  for (const pause of pauses) {
    const start = Math.max(toMs(pause.startedAt) ?? from, from)
    const end = Math.min(toMs(pause.endedAt) ?? to, to)

    if (end > start) {
      total += end - start
    }
  }

  return total
}

/**
 * Reads the active rules of the installation. The waiting clock of a rule is
 * the `timer_expired` leaf of its condition (ADR-0064); the former columns
 * fell with the migration `0069`.
 */
export async function readEscalationRules(database: Db): Promise<EscalationRuleConfig[]> {
  // A fixed order: a table without ORDER BY answers its rows in any order, and
  // the order of the firing decides which rule of a ticket fires first.
  const rows = await database
    .select()
    .from(escalationRules)
    .where(eq(escalationRules.active, true))
    .orderBy(asc(escalationRules.key))

  return escalationRuleConfigSchema.array().parse(
    rows.map((row) => ({
      key: row.key,
      stageKey: row.stageKey,
      condition: row.condition,
      actions: [],
      active: row.active,
    })),
  )
}

function latestEventTime(
  events: readonly EventRow[],
  types: readonly string[],
): number | undefined {
  let latest: number | undefined

  for (const event of events) {
    if (!types.includes(event.type)) {
      continue
    }

    const at = toMs(event.createdAt)

    if (at !== undefined && (latest === undefined || at > latest)) {
      latest = at
    }
  }

  return latest
}

/** The stages the ticket has reached, read from its events and the chain. */
function reachedStages(events: readonly EventRow[], stages: readonly StageRow[]): string[] {
  return stages
    .filter((stage) => stage.reachedBy.some((type) => events.some((event) => event.type === type)))
    .map((stage) => stage.key)
}

/**
 * The instants of the start values of the timers (ADR-0064): `received_at` of
 * the ticket and the latest event of every other start value that happened.
 */
function startInstants(ticket: TicketRow, events: readonly EventRow[]): Record<string, number> {
  const instants: Record<string, number> = {}
  const received = toMs(ticket.receivedAt)

  if (received !== undefined) {
    instants.received_at = received
  }

  for (const reference of ESCALATION_REFERENCE_EVENTS) {
    if (reference === 'received_at') {
      continue
    }

    const latest = latestEventTime(events, [reference])

    if (latest !== undefined) {
      instants[reference] = latest
    }
  }

  return instants
}

/**
 * The condition of a rule of the first stage (§7.11): the stage opens with the
 * ticket, so its rules are due independent of their timer — an `expired`
 * timer counts as expired, a `notExpired` one as not. The rest of the
 * condition still decides.
 */
function withoutTimers(condition: EscalationCondition): EscalationCondition {
  if ('all' in condition) {
    return { all: condition.all.map(withoutTimers) }
  }

  if ('any' in condition) {
    return { any: condition.any.map(withoutTimers) }
  }

  if (condition.field !== 'timer_expired') {
    return condition
  }

  return condition.operator === 'expired' ? { all: [] } : { any: [] }
}

/**
 * Computes the threshold of a rule: the moment the ticket waited longer than
 * the timers of the rule (ADR-0064, §7.7). `null` means the rule is not due;
 * a due rule answers the condition it is evaluated against. An open pause
 * suppresses the firing.
 */
function decisionFor(
  ticket: TicketRow,
  rule: EscalationRuleConfig,
  events: readonly EventRow[],
  pauses: readonly PauseRow[],
  stages: readonly StageRow[],
  now: number,
): { thresholdAt: Date; condition: EscalationCondition } | null {
  const stage =
    rule.stageKey === null ? undefined : stages.find((entry) => entry.key === rule.stageKey)

  if (pauses.some((pause) => pause.endedAt === null)) {
    return null
  }

  if (rule.stageKey !== null) {
    // A stage is entered, not awaited (ADR-0073): the rules of a stage run
    // when its button in the ticket view reaches it (`escalation/stage-entry`).
    // Only the first stage — the arrival of the ticket, it has no button —
    // runs here, once at the creation of the ticket; its condition decides.
    if (stage === undefined || stage.predecessor !== null) {
      return null
    }

    const received = toMs(ticket.receivedAt)

    return received === undefined
      ? null
      : { thresholdAt: new Date(received), condition: withoutTimers(rule.condition) }
  }

  const threshold = escalationTimerThreshold(rule.condition, {
    priority: ticket.priority,
    startAt: startInstants(ticket, events),
    timeline: { from: ticket.reportedAt.getTime(), to: ticket.deadlineAt.getTime() },
    pausedBetween: (from, to) => pauseMillis(pauses, from, to),
  })

  if (threshold !== null) {
    return threshold > now ? null : { thresholdAt: new Date(threshold), condition: rule.condition }
  }

  // A rule without a stage and without a timer waits from the report
  // (ADR-0064, decision 4).
  const start = toMs(ticket.receivedAt)

  if (start === undefined || start > now) {
    return null
  }

  return { thresholdAt: new Date(start), condition: rule.condition }
}

/**
 * The minutes elapsed from every start value that happened to now, pauses
 * excluded (ADR-0064, §7.4) — the facts of the `timer_expired` leaf.
 */
function sinceEvent(
  ticket: TicketRow,
  events: readonly EventRow[],
  pauses: readonly PauseRow[],
  now: number,
): Record<string, number> {
  const elapsed: Record<string, number> = {}

  for (const [reference, start] of Object.entries(startInstants(ticket, events))) {
    elapsed[reference] = Math.max(0, now - start - pauseMillis(pauses, start, now)) / 60000
  }

  return elapsed
}

/**
 * The facts of a ticket that the conditions of the rules are evaluated against.
 *
 * The reader is part of the input, not of the facts (§20.3, ADR-0089): the
 * facts carry the ticket, the press of a stage knows the signed-in user and
 * the minute scan does not. `userId` is therefore `null` (or absent) where no
 * reader is known — the leaf `assignedToMe` never matches there.
 */
export type EscalationFactsInput = {
  ticket: TicketRow
  events: readonly EventRow[]
  pauses: readonly PauseRow[]
  stages: readonly StageRow[]
  externalType: string | null
  now: number
  staffedPools: readonly string[]
  /** The signed-in reader of the facts; `null` means that no reader is known. */
  userId?: string | null
}

/**
 * The technician of the ticket as the reader sees it (§20.3, ADR-0089): the
 * id of the user the ticket is assigned to — but only where the reader is that
 * user. `null` means that a reader is known and is another user, `undefined`
 * means that no reader is known at all (the minute scan of the escalation).
 */
function assignedUserIdOf(
  ticket: TicketRow,
  userId: string | null | undefined,
): string | null | undefined {
  if (userId === null || userId === undefined) {
    return undefined
  }

  return ticket.assignedUserId === userId ? ticket.assignedUserId : null
}

/** The facts of a ticket that the conditions of the rules are evaluated against. */
export function factsFor(input: EscalationFactsInput): EscalationFacts {
  const { ticket, events, pauses, stages, externalType, now, staffedPools, userId } = input
  const timeline = computeTicketTimeline({
    reportedAt: ticket.reportedAt,
    deadlineAt: ticket.deadlineAt,
    now: new Date(now),
    pauses,
  })

  const reported = ticket.reportedAt.getTime()

  return {
    priority: ticket.priority,
    status: ticket.status,
    source: ticket.source,
    systemType: externalTypeCategory(externalType),
    objectExternalType: externalType,
    assigned: ticket.assignedUserId !== null,
    assignedUserId: assignedUserIdOf(ticket, userId),
    deadlinePercent: timeline.percent,
    elapsedMinutes: Math.max(0, Math.round((now - reported) / 60000)),
    paused: pauses.some((pause) => pause.endedAt === null),
    stageReached: reachedStages(events, stages),
    staffedPools,
    sinceEvent: sinceEvent(ticket, events, pauses, now),
  }
}

/**
 * Fires the rules of one ticket. The firing row is the lock: the unique key
 * over the ticket, the rule and the threshold lets exactly one scan write the
 * event.
 */
async function evaluateOne(
  database: Db,
  ticket: TicketRow,
  events: readonly EventRow[],
  pauses: readonly PauseRow[],
  rules: readonly EscalationRuleConfig[],
  stages: readonly StageRow[],
  externalType: string | null,
  now: number,
  staffedPools: readonly string[],
): Promise<EscalationFired[]> {
  const fired: EscalationFired[] = []
  // The scan knows no reader (§20.3): the leaf `assignedToMe` never matches
  // here, so a rule with the leaf fires through the press of the technician
  // and through nothing else.
  const facts = factsFor({
    ticket,
    events,
    pauses,
    stages,
    externalType,
    now,
    staffedPools,
  })

  for (const rule of rules) {
    const decision = decisionFor(ticket, rule, events, pauses, stages, now)

    if (decision === null) {
      continue
    }

    if (!evaluateEscalationCondition(decision.condition, facts)) {
      continue
    }

    const inserted = await database
      .insert(escalationFirings)
      .values({
        ticketId: ticket.id,
        ruleKey: rule.key,
        stageKey: rule.stageKey,
        thresholdAt: decision.thresholdAt,
      })
      .onConflictDoNothing()
      .returning({ id: escalationFirings.id })

    if (inserted.length === 0) {
      continue
    }

    const payload = {
      rule: rule.key,
      stage: rule.stageKey,
      thresholdAt: decision.thresholdAt.toISOString(),
      deadlineAt: ticket.deadlineAt.toISOString(),
    }

    const [event] = await database
      .insert(ticketEvents)
      .values({
        ticketId: ticket.id,
        type: 'escalated',
        actorKind: 'system',
        payload,
      })
      .returning({ id: ticketEvents.id })

    if (event !== undefined) {
      await dispatchEscalationActions(
        database,
        {
          ticketId: ticket.id,
          ruleKey: rule.key,
          stageKey: rule.stageKey,
          eventId: event.id,
        },
        facts,
        new Date(now),
      )
    }

    fired.push({
      rule: rule.key,
      stage: rule.stageKey,
      thresholdAt: payload.thresholdAt,
      deadlineAt: payload.deadlineAt,
    })
  }

  return fired
}

/** Scans all open tickets once; the job of WP-M6-09 calls this every minute. */
export async function evaluateEscalations(
  database: Db,
  now: Date = new Date(),
): Promise<EscalationScanResult> {
  // The on-call offer timeout (`specs/04-oncall.md` §4a.6) is a part of the
  // scan: it hands a ticket that nobody took back to the group.
  const offers = await escalateOnCallOffers(database, now)
  const [rules, stages] = await Promise.all([
    readEscalationRules(database),
    readEscalationStageChain(database),
  ])

  if (rules.length === 0) {
    return {
      scanned: 0,
      fired: 0,
      skipped: 0,
      offerScanned: offers.scanned,
      offerEscalated: offers.escalated,
    }
  }

  const candidates = await database
    .select()
    .from(tickets)
    .where(
      and(
        // The response deadline is met at the acknowledgement (§7.2); a closed
        // or cancelled ticket left the workflow (WP-M68-02).
        ne(tickets.status, 'ACKNOWLEDGED'),
        openStatusCondition(tickets.status),
        eq(tickets.suspectedSpam, false),
      ),
    )

  if (candidates.length === 0) {
    return {
      scanned: 0,
      fired: 0,
      skipped: 0,
      offerScanned: offers.scanned,
      offerEscalated: offers.escalated,
    }
  }

  const ids = candidates.map((ticket) => ticket.id)
  const objectIds = [...new Set(candidates.map((ticket) => ticket.objectId))]
  const [events, pauses, objectRows] = await Promise.all([
    database.select().from(ticketEvents).where(inArray(ticketEvents.ticketId, ids)),
    database.select().from(ticketPauses).where(inArray(ticketPauses.ticketId, ids)),
    database
      .select({ id: objects.id, externalType: objects.externalType })
      .from(objects)
      .where(inArray(objects.id, objectIds)),
  ])

  const externalTypeByObject = new Map(objectRows.map((row) => [row.id, row.externalType]))
  const nowMs = now.getTime()
  // The readiness of the scan (§7.4, ADR-0079): the pools with a reachable
  // duty at this moment — a confirmed shift that covers it and a technician
  // with the required channels. One read for the whole scan, not per ticket.
  const staffedPools = await resolveReachablePoolIds(database, now)
  let fired = 0

  for (const ticket of candidates) {
    const ticketFired = await evaluateOne(
      database,
      ticket,
      events.filter((event) => event.ticketId === ticket.id),
      pauses.filter((pause) => pause.ticketId === ticket.id),
      rules,
      stages,
      externalTypeByObject.get(ticket.objectId) ?? null,
      nowMs,
      staffedPools,
    )

    fired += ticketFired.length
  }

  return {
    scanned: candidates.length,
    fired,
    skipped: candidates.length - fired,
    offerScanned: offers.scanned,
    offerEscalated: offers.escalated,
  }
}

/** Evaluates one ticket; useful for a targeted scan and the exit-criterion test. */
export async function evaluateTicketEscalations(
  database: Db,
  ticketId: string,
  now: Date = new Date(),
): Promise<EscalationFired[]> {
  const [ticket] = await database.select().from(tickets).where(eq(tickets.id, ticketId)).limit(1)

  if (ticket === undefined) {
    throw new EscalationError(404, 'ticket_not_found')
  }

  const [events, pauses, objectRows] = await Promise.all([
    database.select().from(ticketEvents).where(eq(ticketEvents.ticketId, ticket.id)),
    database.select().from(ticketPauses).where(eq(ticketPauses.ticketId, ticket.id)),
    database
      .select({ externalType: objects.externalType })
      .from(objects)
      .where(eq(objects.id, ticket.objectId))
      .limit(1),
  ])

  const [rules, stages] = await Promise.all([
    readEscalationRules(database),
    readEscalationStageChain(database),
  ])

  const staffedPools = await resolveReachablePoolIds(database, now)

  return await evaluateOne(
    database,
    ticket,
    events,
    pauses,
    rules,
    stages,
    objectRows[0]?.externalType ?? null,
    now.getTime(),
    staffedPools,
  )
}
