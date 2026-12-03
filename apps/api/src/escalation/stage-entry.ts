import { and, desc, eq, inArray } from 'drizzle-orm'

import {
  evaluateEscalationCondition,
  type EscalationCondition,
  type EscalationFacts,
} from '@stoerdesk/shared'

import type { Database } from '../db/client'
import {
  escalationFirings,
  escalationRules,
  objects,
  ticketEvents,
  ticketPauses,
  tickets,
} from '../db/schema'
import { resolveReachablePoolIds } from '../oncall/coupling'
import { factsFor, readEscalationStageChain, type StageRow } from '../tickets/escalation'
import { TicketTransitionError } from '../tickets/workflow'
import { dispatchEscalationActions } from './actions'

/**
 * The entry into a workflow stage (`specs/07-escalation.md` §7.3, ADR-0073).
 *
 * A stage is entered through its button in the ticket view — the workflow
 * event of its `reached_by`. The condition of a rule of the stage is its
 * display condition: the button stands in the ticket view when the stage has no
 * rule or one of its rules matches the ticket as it stands before the press,
 * and the server refuses the press otherwise (`stage_not_available`). After the
 * press the actions of every matching rule run at once — a status change, a
 * notification, any action of the catalogue, several or none.
 */

type Db = Database['database']

type StageRule = { key: string; condition: EscalationCondition }

export type StageEntry = { stageKey: string; rules: StageRule[] }

/**
 * A timer has no place in a display condition: an `expired` leaf counts as
 * met, a `notExpired` one as not met — the rule of the first stage (§7.11).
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

/** The stages with a button: active, reached by at least one workflow event. */
function buttonStages(stages: readonly StageRow[]): StageRow[] {
  return stages.filter((stage) => stage.reachedBy.length > 0)
}

async function readStageRules(database: Db, stageKeys: readonly string[]) {
  if (stageKeys.length === 0) {
    return []
  }

  const rows = await database
    .select({
      key: escalationRules.key,
      stageKey: escalationRules.stageKey,
      condition: escalationRules.condition,
    })
    .from(escalationRules)
    .where(and(eq(escalationRules.active, true), inArray(escalationRules.stageKey, [...stageKeys])))

  return rows.map((row) => ({
    key: row.key,
    stageKey: row.stageKey ?? '',
    condition: (row.condition ?? { all: [] }) as EscalationCondition,
  }))
}

/** The facts of one ticket as it stands now — the facts of the escalation scan. */
async function readFacts(
  database: Db,
  ticketId: string,
  now: Date,
): Promise<EscalationFacts | null> {
  const [ticket] = await database.select().from(tickets).where(eq(tickets.id, ticketId)).limit(1)

  if (ticket === undefined) {
    return null
  }

  const [events, pauses, objectRows, stages, staffedPools] = await Promise.all([
    database.select().from(ticketEvents).where(eq(ticketEvents.ticketId, ticketId)),
    database.select().from(ticketPauses).where(eq(ticketPauses.ticketId, ticketId)),
    database
      .select({ externalType: objects.externalType })
      .from(objects)
      .where(eq(objects.id, ticket.objectId))
      .limit(1),
    readEscalationStageChain(database),
    resolveReachablePoolIds(database, now),
  ])

  return factsFor(
    ticket,
    events,
    pauses,
    stages,
    objectRows[0]?.externalType ?? null,
    now.getTime(),
    staffedPools,
  )
}

function matching(rules: readonly StageRule[], facts: EscalationFacts): StageRule[] {
  return rules.filter((rule) => evaluateEscalationCondition(withoutTimers(rule.condition), facts))
}

/**
 * The keys of the stages whose button stands in the ticket view of a ticket:
 * a stage without a rule always, a stage with rules when one of them matches.
 */
export async function visibleStageKeys(
  database: Db,
  ticketId: string,
  now: Date = new Date(),
): Promise<Set<string>> {
  const stages = buttonStages(await readEscalationStageChain(database))
  const [rules, facts] = await Promise.all([
    readStageRules(
      database,
      stages.map((stage) => stage.key),
    ),
    readFacts(database, ticketId, now),
  ])
  const visible = new Set<string>()

  if (facts === null) {
    return visible
  }

  for (const stage of stages) {
    const own = rules.filter((rule) => rule.stageKey === stage.key)

    if (own.length === 0 || matching(own, facts).length > 0) {
      visible.add(stage.key)
    }
  }

  return visible
}

/**
 * Checks the press of a workflow event before it is written: the stages the
 * events enter, each with its matching rules — empty when the events enter no
 * stage. Throws `stage_not_available` (409) when every entered stage has rules
 * and none of them matches: no button of the press stands in the ticket view.
 */
export async function prepareStageEntry(
  database: Db,
  ticketId: string,
  events: readonly string[],
  now: Date = new Date(),
): Promise<StageEntry[]> {
  const stages = buttonStages(await readEscalationStageChain(database)).filter((stage) =>
    stage.reachedBy.some((type) => events.includes(type)),
  )

  if (stages.length === 0) {
    return []
  }

  const [rules, facts] = await Promise.all([
    readStageRules(
      database,
      stages.map((stage) => stage.key),
    ),
    readFacts(database, ticketId, now),
  ])
  const entries: StageEntry[] = []

  for (const stage of stages) {
    const own = rules.filter((rule) => rule.stageKey === stage.key)
    const matched = facts === null ? [] : matching(own, facts)

    if (own.length === 0 || matched.length > 0) {
      entries.push({ stageKey: stage.key, rules: matched })
    }
  }

  if (entries.length === 0) {
    throw new TicketTransitionError(409, 'stage_not_available', {
      stages: stages.map((stage) => stage.key),
    })
  }

  return entries
}

/**
 * Runs the actions of the rules of an entered stage. The workflow event of the
 * press is the reference of the firing: one firing per press and rule, so a
 * second entry of the same stage later runs the actions again.
 */
export async function fireStageEntry(
  database: Db,
  ticketId: string,
  entry: StageEntry,
  now: Date = new Date(),
): Promise<string[]> {
  if (entry.rules.length === 0) {
    return []
  }

  const stages = await readEscalationStageChain(database)
  const reachedBy = stages.find((stage) => stage.key === entry.stageKey)?.reachedBy ?? []

  if (reachedBy.length === 0) {
    return []
  }

  const [event] = await database
    .select({ id: ticketEvents.id, createdAt: ticketEvents.createdAt })
    .from(ticketEvents)
    .where(and(eq(ticketEvents.ticketId, ticketId), inArray(ticketEvents.type, [...reachedBy])))
    .orderBy(desc(ticketEvents.createdAt))
    .limit(1)

  if (event === undefined) {
    return []
  }

  // The facts after the press: a notification names the status the press set.
  const facts = await readFacts(database, ticketId, now)

  if (facts === null) {
    return []
  }

  const fired: string[] = []

  for (const rule of entry.rules) {
    const inserted = await database
      .insert(escalationFirings)
      .values({
        ticketId,
        ruleKey: rule.key,
        stageKey: entry.stageKey,
        thresholdAt: event.createdAt,
      })
      .onConflictDoNothing()
      .returning({ id: escalationFirings.id })

    if (inserted.length === 0) {
      continue
    }

    await dispatchEscalationActions(
      database,
      { ticketId, ruleKey: rule.key, stageKey: entry.stageKey, eventId: event.id },
      facts,
      now,
    )

    fired.push(rule.key)
  }

  return fired
}

/**
 * Wraps a workflow write: checks the display condition of the stage the
 * events enter, runs the write, then the actions of the stage.
 */
export async function withStageEntry<T>(
  database: Db,
  ticketId: string,
  events: readonly string[],
  write: () => Promise<T>,
): Promise<T> {
  const entries = await prepareStageEntry(database, ticketId, events)
  const result = await write()

  for (const entry of entries) {
    await fireStageEntry(database, ticketId, entry)
  }

  return result
}
