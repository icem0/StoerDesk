import { and, asc, desc, eq, inArray } from 'drizzle-orm'

import {
  evaluateEscalationCondition,
  stageFieldValueOf,
  type EscalationCondition,
  type EscalationFacts,
  type EscalationTarget,
  type StageFieldValue,
  type StageTargetChoice,
} from '@stoerdesk/shared'

import type { Database } from '../db/client'
import {
  escalationActions,
  escalationFirings,
  escalationRules,
  groups,
  objects,
  oncallPools,
  ticketEvents,
  ticketPauses,
  tickets,
  users,
} from '../db/schema'
import { resolveOnCallPerson, resolveReachablePoolIds } from '../oncall/coupling'
import { targetExists } from '../tickets/assignment'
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
 *
 * The conditions are read for the **reader** — the signed-in user who opens
 * the ticket view and presses the button (§20.3, ADR-0089): the leaf
 * `assignedToMe` stands for the technician of the ticket alone, and the press
 * of everybody else is refused.
 */

type Db = Database['database']

type StageRule = { key: string; condition: EscalationCondition }

/**
 * A stage the press enters: its matching rules and the targets the presser
 * chose for the choosable `assign` actions of those rules (key of the action
 * to the target).
 */
export type StageEntry = {
  stageKey: string
  rules: StageRule[]
  targets?: ReadonlyMap<string, EscalationTarget>
  /**
   * The `assign` action the presser chose among the ones that hold; the other
   * `assign` actions of the stage do not run.
   */
  assignment?: string
}

/**
 * A field of a stage (ADR-0087): the action `capture_text` („Text erfassen“)
 * of the rule of the stage. The office fills the field when it enters the
 * stage; the press carries the value.
 */
export type StageField = {
  /** The key of the action that owns the field — the identity of the field. */
  key: string
  names: { de: string; en: string }
  /** `true` — the office has to fill the field before the stage is entered. */
  required: boolean
}

/**
 * An assignment of a stage: an `assign` action of a matching rule whose own
 * condition holds now — the press hands the ticket to its target. The ticket
 * view shows the target by name before the press, so the office knows whom it
 * assigns; a `choosable` action lets the presser choose another target.
 */
export type StageAssignment = {
  /** The key of the action — the key of the choice of the press. */
  key: string
  target: EscalationTarget & { name: string }
  /** The technician of the shift of a staffed pool, `null` otherwise. */
  onCallName: string | null
  /** `true` — the presser may choose another target. */
  choosable: boolean
}

/** What the button of a stage asks and does: its fields and its assignments. */
export type StageView = { fields: StageField[]; assignments: StageAssignment[] }

type AssignRow = {
  key: string
  ruleKey: string
  target: EscalationTarget
  choosable: boolean
  condition: EscalationCondition
}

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

/**
 * The stages with a button: active stages that a workflow event reaches and the
 * stages without an event — a stage of its own, entered by its button alone.
 * The first stage of the chain is the arrival of the ticket, it has no button.
 */
function buttonStages(stages: readonly StageRow[]): StageRow[] {
  return stages.filter((stage) => stage.reachedBy.length > 0 || stage.predecessor !== null)
}

/**
 * A stage without a workflow event changes nothing by itself: its button stands
 * only while one of its rules matches — otherwise it would do nothing.
 */
function stands(stage: StageRow, own: readonly unknown[], matched: readonly unknown[]): boolean {
  return stage.reachedBy.length === 0 ? matched.length > 0 : own.length === 0 || matched.length > 0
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

/**
 * The fields of the rules (ADR-0087): the actions `capture_text` of the rules
 * — the name of the field per language and the flag _Pflichtfeld_. A rule
 * without such an action asks nothing.
 */
async function readRuleFields(database: Db, ruleKeys: readonly string[]) {
  if (ruleKeys.length === 0) {
    return new Map<string, StageField[]>()
  }

  const rows = await database
    .select({
      key: escalationActions.key,
      ruleKey: escalationActions.ruleKey,
      config: escalationActions.config,
    })
    .from(escalationActions)
    .where(
      and(
        eq(escalationActions.type, 'capture_text'),
        eq(escalationActions.active, true),
        inArray(escalationActions.ruleKey, [...ruleKeys]),
      ),
    )

  const fields = new Map<string, StageField[]>()

  for (const row of rows) {
    const config =
      typeof row.config === 'object' && row.config !== null
        ? (row.config as Record<string, unknown>)
        : {}
    const names = (config.names ?? {}) as { de?: unknown; en?: unknown }
    const de = typeof names.de === 'string' ? names.de.trim() : ''
    const en = typeof names.en === 'string' ? names.en.trim() : ''

    // A field without a name in a language is no field — the action was never
    // completed by the office.
    if (de === '' || en === '') {
      continue
    }

    const field: StageField = {
      key: row.key,
      names: { de, en },
      required: config.required !== false,
    }
    const list = fields.get(row.ruleKey) ?? []

    list.push(field)
    fields.set(row.ruleKey, list)
  }

  return fields
}

/**
 * The `assign` actions of the rules (§7.14): their target, the flag
 * `choosable` and their own condition, in the order of the dispatcher.
 */
async function readAssignActions(
  database: Db,
  ruleKeys: readonly string[],
): Promise<AssignRow[]> {
  if (ruleKeys.length === 0) {
    return []
  }

  const rows = await database
    .select({
      key: escalationActions.key,
      ruleKey: escalationActions.ruleKey,
      type: escalationActions.type,
      config: escalationActions.config,
      condition: escalationActions.condition,
    })
    .from(escalationActions)
    .where(
      and(
        inArray(escalationActions.type, ['assign', 'offer']),
        eq(escalationActions.active, true),
        inArray(escalationActions.ruleKey, [...ruleKeys]),
      ),
    )
    .orderBy(asc(escalationActions.ruleKey), asc(escalationActions.position))

  const actions: AssignRow[] = []

  for (const row of rows) {
    const config =
      typeof row.config === 'object' && row.config !== null
        ? (row.config as Record<string, unknown>)
        : {}
    const target = config.target as { kind?: unknown; id?: unknown } | undefined

    if (
      target === undefined ||
      (target.kind !== 'pool' && target.kind !== 'group' && target.kind !== 'user') ||
      typeof target.id !== 'string'
    ) {
      continue
    }

    actions.push({
      key: row.key,
      ruleKey: row.ruleKey,
      target: { kind: target.kind, id: target.id },
      choosable: config.choosable === true,
      condition: (row.condition ?? { all: [] }) as EscalationCondition,
    })
  }

  return actions
}

/** The display name of a user: given and family name, the e-mail without them. */
function personName(row: {
  givenName: string | null
  familyName: string | null
  email: string
}): string {
  const name = `${row.givenName ?? ''} ${row.familyName ?? ''}`.trim()

  return name === '' ? row.email : name
}

/** The name of a target — the pool, the group or the technician; `''` when it is gone. */
async function targetName(database: Db, target: EscalationTarget): Promise<string> {
  if (target.kind === 'pool') {
    const [row] = await database
      .select({ name: oncallPools.name })
      .from(oncallPools)
      .where(eq(oncallPools.id, target.id))
      .limit(1)

    return row?.name ?? ''
  }

  if (target.kind === 'group') {
    const [row] = await database
      .select({ name: groups.name })
      .from(groups)
      .where(eq(groups.id, target.id))
      .limit(1)

    return row?.name ?? ''
  }

  const [row] = await database
    .select({ givenName: users.givenName, familyName: users.familyName, email: users.email })
    .from(users)
    .where(eq(users.id, target.id))
    .limit(1)

  return row === undefined ? '' : personName(row)
}

/** The technician of the shift of a staffed pool at the moment, `null` otherwise. */
async function onCallNameOf(
  database: Db,
  target: EscalationTarget,
  now: Date,
): Promise<string | null> {
  if (target.kind !== 'pool') {
    return null
  }

  const resolution = await resolveOnCallPerson(database, { at: now, poolId: target.id })

  if (resolution.kind === 'unstaffed' || resolution.userId === undefined) {
    return null
  }

  const [row] = await database
    .select({ givenName: users.givenName, familyName: users.familyName, email: users.email })
    .from(users)
    .where(eq(users.id, resolution.userId))
    .limit(1)

  return row === undefined ? null : personName(row)
}

/**
 * The assignments a press makes now: the `assign` actions of the matched
 * rules whose own condition holds — the condition decides which target is
 * meant (a shift of the office, a pool without a shift …), so the ticket view
 * names exactly the target the press would reach.
 */
async function stageAssignments(
  database: Db,
  actions: readonly AssignRow[],
  ruleKeys: readonly string[],
  facts: EscalationFacts,
  now: Date,
): Promise<StageAssignment[]> {
  const assignments: StageAssignment[] = []

  for (const action of actions) {
    if (!ruleKeys.includes(action.ruleKey)) {
      continue
    }

    if (!evaluateEscalationCondition(withoutTimers(action.condition), facts)) {
      continue
    }

    assignments.push({
      key: action.key,
      target: { ...action.target, name: await targetName(database, action.target) },
      onCallName: await onCallNameOf(database, action.target, now),
      choosable: action.choosable,
    })
  }

  return assignments
}

/**
 * The facts of one ticket as it stands now — the facts of the escalation scan.
 * The reader is the signed-in user the press belongs to (§20.3, ADR-0089):
 * without him the leaf `assignedToMe` never matches.
 */
async function readFacts(
  database: Db,
  ticketId: string,
  now: Date,
  userId: string | null = null,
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

  return factsFor({
    ticket,
    events,
    pauses,
    stages,
    externalType: objectRows[0]?.externalType ?? null,
    now: now.getTime(),
    staffedPools,
    userId,
  })
}

function matching(rules: readonly StageRule[], facts: EscalationFacts): StageRule[] {
  return rules.filter((rule) => evaluateEscalationCondition(withoutTimers(rule.condition), facts))
}

/**
 * The stages whose button stands in the ticket view of a ticket, the fields
 * they ask (ADR-0087) and the assignments they make: a stage without a rule
 * always, a stage with rules when one of them matches. The fields are the
 * actions `capture_text` of the matching rules — the office fills them when it
 * enters the stage; the assignments are the `assign` actions of the matching
 * rules whose own condition holds now, each with the name of its target.
 *
 * The buttons are the buttons of the reader (§20.3, ADR-0089): the conditions
 * are read for the signed-in user, so a stage whose condition names him stands
 * for him alone.
 */
export async function visibleStages(
  database: Db,
  ticketId: string,
  now: Date = new Date(),
  userId: string | null = null,
): Promise<Map<string, StageView>> {
  const stages = buttonStages(await readEscalationStageChain(database))
  const [rules, facts] = await Promise.all([
    readStageRules(
      database,
      stages.map((stage) => stage.key),
    ),
    readFacts(database, ticketId, now, userId),
  ])
  const ruleKeys = rules.map((rule) => rule.key)
  const [fields, assignActions] = await Promise.all([
    readRuleFields(database, ruleKeys),
    readAssignActions(database, ruleKeys),
  ])
  const visible = new Map<string, StageView>()

  if (facts === null) {
    return visible
  }

  for (const stage of stages) {
    const own = rules.filter((rule) => rule.stageKey === stage.key)
    const matched = matching(own, facts)

    if (stands(stage, own, matched)) {
      visible.set(stage.key, {
        fields: matched.flatMap((rule) => fields.get(rule.key) ?? []),
        assignments: await stageAssignments(
          database,
          assignActions,
          matched.map((rule) => rule.key),
          facts,
          now,
        ),
      })
    }
  }

  return visible
}

/**
 * The keys of the stages whose button stands in the ticket view of a ticket:
 * a stage without a rule always, a stage with rules when one of them matches.
 * The buttons are the buttons of the reader (§20.3).
 */
export async function visibleStageKeys(
  database: Db,
  ticketId: string,
  now: Date = new Date(),
  userId: string | null = null,
): Promise<Set<string>> {
  return new Set((await visibleStages(database, ticketId, now, userId)).keys())
}

/**
 * Checks the press of a workflow event before it is written: the stages the
 * events enter, each with its matching rules — empty when the events enter no
 * stage. Throws `stage_not_available` (409) when every entered stage has rules
 * and none of them matches: no button of the press stands in the ticket view.
 *
 * The check belongs to the reader (§20.3, ADR-0089): the conditions are read
 * for the signed-in user, so the press of everybody but the technician of the
 * ticket is refused.
 *
 * A field of the stage that is required and empty refuses the press
 * (`400 field_required`, ADR-0087): the office has to fill the field before the
 * stage is entered.
 */
export async function prepareStageEntry(
  database: Db,
  ticketId: string,
  events: readonly string[],
  now: Date = new Date(),
  values: readonly StageFieldValue[] = [],
  userId: string | null = null,
  targets: readonly StageTargetChoice[] = [],
  assignment: string | null = null,
): Promise<StageEntry[]> {
  const stages = buttonStages(await readEscalationStageChain(database)).filter((stage) =>
    stage.reachedBy.some((type) => events.includes(type)),
  )

  return prepareStages(database, ticketId, stages, now, values, userId, targets, assignment)
}

/**
 * The targets the presser chose (key of the action to the target): every
 * choice names a choosable `assign` action of a matched rule and a target of
 * the installation — anything else refuses the press with `400 invalid_target`.
 */
async function chosenTargets(
  database: Db,
  entries: readonly StageEntry[],
  targets: readonly StageTargetChoice[],
): Promise<Map<string, EscalationTarget>> {
  const chosen = new Map<string, EscalationTarget>()

  if (targets.length === 0) {
    return chosen
  }

  const choosable = (
    await readAssignActions(
      database,
      entries.flatMap((entry) => entry.rules.map((rule) => rule.key)),
    )
  ).filter((action) => action.choosable)

  for (const [index, choice] of targets.entries()) {
    if (!choosable.some((action) => action.key === choice.key)) {
      throw new TicketTransitionError(400, 'invalid_target', { fields: [`targets.${index}.key`] })
    }

    if (!(await targetExists(database, choice.target))) {
      throw new TicketTransitionError(400, 'invalid_target', {
        fields: [`targets.${index}.target.id`],
      })
    }

    chosen.set(choice.key, choice.target)
  }

  return chosen
}

async function prepareStages(
  database: Db,
  ticketId: string,
  stages: StageRow[],
  now: Date,
  values: readonly StageFieldValue[],
  userId: string | null,
  targets: readonly StageTargetChoice[] = [],
  assignment: string | null = null,
): Promise<StageEntry[]> {
  if (stages.length === 0) {
    return []
  }

  const [rules, facts] = await Promise.all([
    readStageRules(
      database,
      stages.map((stage) => stage.key),
    ),
    readFacts(database, ticketId, now, userId),
  ])
  const entries: StageEntry[] = []

  for (const stage of stages) {
    const own = rules.filter((rule) => rule.stageKey === stage.key)
    const matched = facts === null ? [] : matching(own, facts)

    if (stands(stage, own, matched)) {
      entries.push({ stageKey: stage.key, rules: matched })
    }
  }

  if (entries.length === 0) {
    throw new TicketTransitionError(409, 'stage_not_available', {
      stages: stages.map((stage) => stage.key),
    })
  }

  const asked = await readRuleFields(
    database,
    entries.flatMap((entry) => entry.rules.map((rule) => rule.key)),
  )
  const missing = entries
    .flatMap((entry) => entry.rules)
    .flatMap((rule) => asked.get(rule.key) ?? [])
    .filter((field) => field.required && stageFieldValueOf(values, field.key) === undefined)

  if (missing.length > 0) {
    throw new TicketTransitionError(400, 'field_required', {
      fields: missing.map((field) => field.key),
    })
  }

  const chosen = await chosenTargets(database, entries, targets)
  const picked =
    facts === null ? null : await chosenAssignment(database, entries, facts, assignment)

  return entries.map((entry) => ({
    ...entry,
    ...(chosen.size === 0 ? {} : { targets: chosen }),
    ...(picked === null ? {} : { assignment: picked }),
  }))
}

/**
 * The assignment of the press (owner 2026-12-18): several `assign` actions of
 * a stage may hold at once — two shifts overlap, two conditions match. The
 * ticket view offers them as a choice and only the chosen one runs. The press
 * names it (`assignment`); without a name it is refused while more than one
 * holds (`400 assignment_required`), a name that does not hold is refused with
 * `409 assignment_not_available`. One that holds alone needs no name.
 */
async function chosenAssignment(
  database: Db,
  entries: readonly StageEntry[],
  facts: EscalationFacts,
  assignment: string | null,
): Promise<string | null> {
  const ruleKeys = entries.flatMap((entry) => entry.rules.map((rule) => rule.key))
  const holding = (await readAssignActions(database, ruleKeys)).filter((action) =>
    evaluateEscalationCondition(withoutTimers(action.condition), facts),
  )

  if (assignment !== null) {
    if (!holding.some((action) => action.key === assignment)) {
      throw new TicketTransitionError(409, 'assignment_not_available', {
        assignment,
      })
    }

    return assignment
  }

  if (holding.length > 1) {
    throw new TicketTransitionError(400, 'assignment_required', {
      assignments: holding.map((action) => action.key),
    })
  }

  return null
}

/**
 * Runs the actions of the rules of an entered stage. The workflow event of the
 * press is the reference of the firing: one firing per press and rule, so a
 * second entry of the same stage later runs the actions again.
 *
 * The reader is the signed-in user who pressed the button (§20.3): the
 * conditions of the actions are read for him.
 */
export async function fireStageEntry(
  database: Db,
  ticketId: string,
  entry: StageEntry,
  now: Date = new Date(),
  userId: string | null = null,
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
  const facts = await readFacts(database, ticketId, now, userId)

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
      {
        ticketId,
        ruleKey: rule.key,
        stageKey: entry.stageKey,
        eventId: event.id,
        ...(entry.targets === undefined ? {} : { targets: entry.targets }),
        ...(entry.assignment === undefined ? {} : { assignment: entry.assignment }),
      },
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
 *
 * The values of the fields of the stage (ADR-0087) travel with the press: they
 * are checked before the write and they reach the dispatcher in the payload of
 * the workflow event. The reader of the press (§20.3, ADR-0089) travels with
 * them: the conditions of the stage and of its actions are read for him.
 */
export async function withStageEntry<T>(
  database: Db,
  ticketId: string,
  events: readonly string[],
  write: () => Promise<T>,
  values: readonly StageFieldValue[] = [],
  userId: string | null = null,
  targets: readonly StageTargetChoice[] = [],
  assignment: string | null = null,
): Promise<T> {
  const entries = await prepareStageEntry(
    database,
    ticketId,
    events,
    new Date(),
    values,
    userId,
    targets,
    assignment,
  )
  const result = await write()

  for (const entry of entries) {
    await fireStageEntry(database, ticketId, entry, new Date(), userId)
  }

  return result
}

/**
 * The press of a stage that no workflow event reaches: the stage has its own
 * button and the actions of its matching rules run at once. The press is
 * written as an `escalated` event of the stage (the history shows it as the
 * stage), carries the values of the fields and is the reference of the firing.
 * Throws `stage_not_found` (404) for a stage without such a button and
 * `stage_not_available` (409) when no rule of the stage matches the reader.
 */
export async function enterStage(
  database: Db,
  ticketId: string,
  stageKey: string,
  values: readonly StageFieldValue[] = [],
  userId: string | null = null,
  targets: readonly StageTargetChoice[] = [],
  assignment: string | null = null,
): Promise<string[]> {
  const stage = buttonStages(await readEscalationStageChain(database)).find(
    (candidate) => candidate.key === stageKey && candidate.reachedBy.length === 0,
  )

  if (stage === undefined) {
    throw new TicketTransitionError(404, 'stage_not_found', { stage: stageKey })
  }

  const now = new Date()
  const [entry] = await prepareStages(
    database,
    ticketId,
    [stage],
    now,
    values,
    userId,
    targets,
    assignment,
  )

  if (entry === undefined) {
    return []
  }

  const [event] = await database
    .insert(ticketEvents)
    .values({
      ticketId,
      type: 'escalated',
      actorKind: 'user',
      actorUserId: userId,
      payload: { stage: stageKey, manual: true, ...(values.length === 0 ? {} : { fields: values }) },
    })
    .returning({ id: ticketEvents.id, createdAt: ticketEvents.createdAt })

  const facts = await readFacts(database, ticketId, now, userId)

  if (event === undefined || facts === null) {
    return []
  }

  const fired: string[] = []

  for (const rule of entry.rules) {
    const inserted = await database
      .insert(escalationFirings)
      .values({ ticketId, ruleKey: rule.key, stageKey, thresholdAt: event.createdAt })
      .onConflictDoNothing()
      .returning({ id: escalationFirings.id })

    if (inserted.length === 0) {
      continue
    }

    await dispatchEscalationActions(
      database,
      {
        ticketId,
        ruleKey: rule.key,
        stageKey,
        eventId: event.id,
        ...(entry.targets === undefined ? {} : { targets: entry.targets }),
        ...(entry.assignment === undefined ? {} : { assignment: entry.assignment }),
      },
      facts,
      now,
    )
    fired.push(rule.key)
  }

  return fired
}

/** A pinned field of a ticket: the name of the field and its last value. */
export type PinnedField = {
  ruleKey: string
  key: string
  names: { de: string; en: string }
  value: string
  setAt: string
}

/**
 * The pinned fields of a ticket („Anpinnen“): the active actions
 * `capture_text` marked `pinned`, each with the last value the ticket captured
 * for it. An action the ticket never captured stands nowhere; a new capture
 * replaces the value (the history keeps every entry). The order is the order
 * of the workflow — rule, then action.
 */
export function pinnedFieldsOf(
  actions: readonly {
    ruleKey: string
    key: string
    config: unknown
  }[],
  events: readonly { payload: unknown; createdAt: Date }[],
): PinnedField[] {
  const latest = new Map<string, { value: string; at: Date }>()

  for (const event of events) {
    const payload =
      typeof event.payload === 'object' && event.payload !== null
        ? (event.payload as Record<string, unknown>)
        : {}
    const field =
      typeof payload.field === 'object' && payload.field !== null
        ? (payload.field as Record<string, unknown>)
        : null

    if (
      field === null ||
      typeof field.ruleKey !== 'string' ||
      typeof field.key !== 'string' ||
      typeof field.value !== 'string'
    ) {
      continue
    }

    const id = `${field.ruleKey}\u0000${field.key}`
    const known = latest.get(id)

    if (known === undefined || known.at.getTime() <= event.createdAt.getTime()) {
      latest.set(id, { value: field.value, at: event.createdAt })
    }
  }

  const pinned: PinnedField[] = []

  for (const action of actions) {
    const config =
      typeof action.config === 'object' && action.config !== null
        ? (action.config as Record<string, unknown>)
        : {}

    if (config.pinned !== true) {
      continue
    }

    const names = (config.names ?? {}) as { de?: unknown; en?: unknown }
    const de = typeof names.de === 'string' ? names.de.trim() : ''
    const en = typeof names.en === 'string' ? names.en.trim() : ''
    const entry = latest.get(`${action.ruleKey}\u0000${action.key}`)

    if (entry === undefined || entry.value.trim() === '' || (de === '' && en === '')) {
      continue
    }

    pinned.push({
      ruleKey: action.ruleKey,
      key: action.key,
      names: { de: de === '' ? en : de, en: en === '' ? de : en },
      value: entry.value,
      setAt: entry.at.toISOString(),
    })
  }

  return pinned
}

/** The active pinnable actions of the workflow, in the order of the workflow. */
export async function readPinnedActions(database: Db) {
  return database
    .select({
      ruleKey: escalationActions.ruleKey,
      key: escalationActions.key,
      config: escalationActions.config,
    })
    .from(escalationActions)
    .innerJoin(escalationRules, eq(escalationRules.key, escalationActions.ruleKey))
    .where(
      and(
        eq(escalationActions.type, 'capture_text'),
        eq(escalationActions.active, true),
        eq(escalationRules.active, true),
      ),
    )
    .orderBy(asc(escalationRules.position), asc(escalationRules.key), asc(escalationActions.position))
}
