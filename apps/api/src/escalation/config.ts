import { asc, notInArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import {
  ESCALATION_DEADLINE_ROOT,
  ESCALATION_REFERENCE_EVENTS,
  escalationActionKey,
  escalationConditionLeaves,
  escalationConfigSchema,
  escalationDuplicateStageRules,
  escalationFirstStageKey,
  escalationRuleConfigSchema,
  escalationRuleKey,
  escalationStageClockEvents,
  escalationStagesBodySchema,
  escalationTimerLeaves,
  validateEscalationStageChain,
  type EscalationActionConfig,
  type EscalationCondition,
  type EscalationConfig,
  type EscalationReferenceEvent,
} from '@stoerdesk/shared'

import type { Database } from '../db/client'
import {
  escalationActions,
  escalationRules,
  escalationStages,
  groups,
  oncallPools,
  ticketStatuses,
  users,
} from '../db/schema'
import { WORKFLOW_EVENT_STATUS } from '../tickets/workflow'

/**
 * The configuration of the escalation (`specs/07-escalation.md` §7.9,
 * ADR-0017, WP-M13-05).
 *
 * The stages, the rules and their actions live in the database; the `key` is
 * the identity of a row, not its UUID, so the administration sends the keys and
 * the server keeps the rows stable. The rules and their actions are replaced in
 * one transaction. The whole stage chain is replaced in one transaction as well
 * (ADR-0023): a submitted key is created or updated, a missing key is deleted.
 */

type Db = Database['database']

export class EscalationConfigError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'EscalationConfigError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

function fieldPaths(error: z.ZodError): string[] {
  return [...new Set(error.issues.map((issue) => issue.path.join('.')))]
}

/**
 * The body of `PUT /api/v1/escalation/config`: the rules with their actions
 * (§7.14, ADR-0057). The pool of the office is gone — the assignment names a
 * target of the installation.
 */
export const escalationRulesBodySchema = z.object({
  rules: z.array(escalationRuleConfigSchema).max(50),
})

function actionConfig(action: EscalationActionConfig): Record<string, unknown> {
  switch (action.type) {
    case 'notify':
      return {
        ...(action.channels === undefined ? {} : { channels: action.channels }),
        // The targets `assigned` and `assigner` carry no id: the dispatcher
        // reads them from the ticket when the rule fires (§7.14, ADR-0039).
        ...(action.target === undefined
          ? {}
          : action.target.kind === 'user' || action.target.kind === 'pool'
            ? { target: { kind: action.target.kind, id: action.target.id } }
            : { target: { kind: action.target.kind } }),
        ...(action.priority === undefined ? {} : { priority: action.priority }),
      }
    case 'webhook':
      return { endpointIds: action.endpointIds }
    case 'history':
      return {
        ...(action.text === undefined ? {} : { text: action.text }),
        ...(action.internal === true ? { internal: true } : {}),
      }
    case 'status_change':
      return {
        ...(action.toStatus === undefined ? {} : { toStatus: action.toStatus }),
      }
    case 'capture_text':
      // „Text erfassen“ (ADR-0087): the action names the field per language
      // and says whether the office has to fill it. The value itself never
      // lives in the configuration — the office sends it with the press.
      return {
        names: { de: action.names.de, en: action.names.en },
        required: action.required,
        ...(action.internal === true ? { internal: true } : {}),
        ...(action.pinned === true ? { pinned: true } : {}),
      }
    case 'assign':
      return { target: { kind: action.target.kind, id: action.target.id } }
    case 'request_location':
      // „Standort teilen“ (ADR-0089, §20.2): the action names the colleague
      // who is asked and the time his position is visible to the readers of
      // the ticket. The target `assigned` names the technician of the ticket
      // and carries no id — the dispatcher reads it when the rule fires.
      return {
        target:
          action.target.kind === 'assigned'
            ? { kind: action.target.kind }
            : { kind: action.target.kind, id: action.target.id },
        minutes: action.minutes,
      }
    default:
      return {}
  }
}

/** Reads the stage chain with its names, ordered by the positions. */
export async function readEscalationStages(database: Db): Promise<
  {
    key: string
    names: Record<string, string>
    position: number
    active: boolean
    predecessor: string | null
    reachedBy: string[]
    icon: string | null
  }[]
> {
  const rows = await database
    .select()
    .from(escalationStages)
    .orderBy(asc(escalationStages.position))

  return rows.map((row) => ({
    key: row.key,
    names: row.names as Record<string, string>,
    position: row.position,
    active: row.active,
    predecessor: row.predecessor,
    reachedBy: row.reachedBy,
    icon: row.icon,
  }))
}

/**
 * The workflow event keys an installation knows (`tickets/workflow.ts`). The
 * stages may name them and nothing else.
 */
function readTransitionEventKeys(): string[] {
  return Object.keys(WORKFLOW_EVENT_STATUS)
}

/**
 * The stages with the events that reach them. The ticket view offers them instead
 * of one button per workflow step (`specs/07-escalation.md` §7.10). There is no
 * status condition: a stage is reachable by its events (or by its own button when
 * it has none), the history documents the change (ADR-0027).
 */
export async function readReachableStages(
  database: Db,
): Promise<
  { key: string; names: Record<string, string>; event: string | null; icon: string | null }[]
> {
  const stages = await readEscalationStages(database)

  return stages.flatMap((stage) => {
    if (!stage.active) {
      return []
    }

    const event = stage.reachedBy.find((type) => type in WORKFLOW_EVENT_STATUS)

    // A stage no workflow event reaches has its own button — except the first
    // stage of the chain, the arrival of the ticket.
    if (event === undefined && (stage.reachedBy.length > 0 || stage.predecessor === null)) {
      return []
    }

    return [{ key: stage.key, names: stage.names, event: event ?? null, icon: stage.icon }]
  })
}

/**
 * The rows of an installation that was written before the current contract
 * (`specs/07-escalation.md` §7.9, ADR-0063): the read of the administration and
 * of the escalation scan brings them into the contract instead of losing the
 * whole configuration —
 *
 * - an empty condition of a rule or of an action (`{}`, `null` or a missing key)
 *   becomes the empty condition of §7.4 (`{ all: [] }`), the default of the rows
 *   of `escalation_rules` and `escalation_actions`;
 * - the `assign` action of the former shape names its mode and the technician of
 *   the pool of the office (ADR-0039, decision 3); the technician becomes a
 *   target of the kind `user`, an action that named the pool of the office is
 *   dropped — the rule of the migration of WP-M32-05;
 * - a `notify` action without a recipient (neither channels nor a target) is
 *   dropped — it can never deliver, the rule of `notify_needs_target_or_channel`;
 * - the flag `acceptance` of the former shape carried a text, the contract
 *   carries a boolean;
 * - a rule that still names the former clock fields `reference`, `minutes` or
 *   `percent` carries them as a `timer_expired` leaf of its condition, the rule
 *   of `escalationRuleTimerCondition` and the migration `0069` (ADR-0064); a
 *   rule with both clocks keeps the minutes of its stage;
 * - a stage without a name for a required locale takes the key of the stage, the
 *   fallback of `localizedName`; a stage with the position of `0` (the default of
 *   the row) takes its place in the order.
 *
 * A row that cannot be brought into the contract stays as it is and is answered
 * with the code `config_invalid` by the caller — never as a bare server error.
 */
export function normalizeEscalationRows(
  stages: Record<string, unknown>[],
  rules: Record<string, unknown>[],
): { stages: Record<string, unknown>[]; rules: Record<string, unknown>[] } {
  const normalizedStages: Record<string, unknown>[] = stages.map((stage, index) => {
    const names = { ...((stage.names ?? {}) as Record<string, string>) }

    for (const locale of ['de', 'en'] as const) {
      if ((names[locale] ?? '').trim() === '') {
        names[locale] = String(stage.key ?? '')
      }
    }

    const position = Number(stage.position ?? 0)
    // A stage reaches one event (WP-M52-06): an older stage keeps its first.
    const reachedBy = Array.isArray(stage.reachedBy) ? stage.reachedBy.slice(0, 1) : stage.reachedBy

    return {
      ...stage,
      ...(reachedBy === undefined ? {} : { reachedBy }),
      names,
      position: Number.isInteger(position) && position >= 1 ? position : index + 1,
    }
  })

  const clockRows: { key: string; predecessor: string | null; reachedBy: readonly string[] }[] =
    normalizedStages.map((stage) => ({
      key: String(stage.key ?? ''),
      predecessor:
        stage.predecessor === null || stage.predecessor === undefined
          ? null
          : String(stage.predecessor),
      reachedBy: (stage.reachedBy ?? []) as unknown as readonly string[],
    }))

  const normalizedRules = rules.map((rule) => {
    const stageKey =
      rule.stageKey === null || rule.stageKey === undefined ? null : String(rule.stageKey)
    const actions = ((rule.actions ?? []) as unknown as Record<string, unknown>[])
      .map(normalizeEscalationAction)
      .flatMap((action) => (action === undefined ? [] : [action]))
      .map((action) => statusChangeOfStage(action, clockRows))

    return {
      ...rule,
      actions,
      condition: escalationRuleTimerCondition(
        {
          stageKey,
          reference: typeof rule.reference === 'string' ? rule.reference : null,
          minutes: rule.minutes,
          percent: typeof rule.percent === 'number' ? rule.percent : null,
          condition: rule.condition,
        },
        clockRows,
      ),
    }
  })

  return { stages: normalizedStages, rules: normalizedRules }
}

/**
 * A `status_change` action of the former shape names a workflow stage
 * (`toStage`, WP-M52-02) instead of a status. Statuses live only in the status
 * administration (WP-M68-01), so the action takes the status that the event of
 * the stage sets — the rule of the migration `0102`. A stage that no workflow
 * event reaches leaves the action without a target.
 */
function statusChangeOfStage(
  action: Record<string, unknown>,
  stages: readonly { key: string; reachedBy: readonly string[] }[],
): Record<string, unknown> {
  if (action.type !== 'status_change' || !('toStage' in action)) {
    return action
  }

  const { toStage, ...rest } = action

  if (typeof rest.toStatus === 'string' && rest.toStatus !== '') {
    return rest
  }

  const event = stages
    .find((stage) => stage.key === toStage)
    ?.reachedBy.find((type) => type in WORKFLOW_EVENT_STATUS)

  return event === undefined
    ? rest
    : { ...rest, toStatus: WORKFLOW_EVENT_STATUS[event as keyof typeof WORKFLOW_EVENT_STATUS] }
}

/**
 * The condition of a rule with its former clock fields as a timer (ADR-0064,
 * decision 8): the `reference` and the `minutes` of a stage rule become a
 * `timer_expired` leaf `{ reference, minutes }`, the `percent` of a deadline
 * rule the leaf `{ percent }` — a rule with both keeps the minutes of its stage,
 * the rule of `normalizeEscalationRows`. A stage rule without an explicit `reference`
 * starts at the clock of its stage (§7.11) — the first of its clock events
 * that is a start value; a stage clock that names no start value leaves the
 * rule without a timer. The timer joins the old condition in one `all` group:
 * an `all` group takes the timer as its first child, any other condition
 * becomes the second child. A condition that already carries a timer stays as
 * it is, so the conversion is idempotent. The migration
 * `0069_escalation_rule_timer.sql` applies the same rule to the rows.
 */
export function escalationRuleTimerCondition(
  rule: {
    stageKey: string | null
    reference?: string | null
    minutes?: unknown
    percent?: number | null
    condition: unknown
  },
  stages: readonly { key: string; predecessor: string | null; reachedBy: readonly string[] }[],
): EscalationCondition {
  const condition = conditionOfRuleRow(rule.condition) as EscalationCondition

  if (escalationTimerLeaves(condition).length > 0) {
    return condition
  }

  const startValues: readonly string[] = ESCALATION_REFERENCE_EVENTS
  let value: Record<string, unknown> | null = null

  const hasMinutes = rule.minutes !== null && rule.minutes !== undefined

  if (rule.stageKey !== null && rule.stageKey !== undefined && hasMinutes) {
    const reference =
      typeof rule.reference === 'string' && startValues.includes(rule.reference)
        ? rule.reference
        : escalationStageClockEvents(rule.stageKey, stages).find((event) =>
            startValues.includes(event),
          )

    if (reference !== undefined) {
      value = { reference: reference as EscalationReferenceEvent, minutes: rule.minutes }
    }
  } else if (typeof rule.percent === 'number') {
    value = { percent: rule.percent }
  }

  if (value === null) {
    return condition
  }

  const timer = { field: 'timer_expired', operator: 'expired', value } as EscalationCondition

  if ('all' in condition) {
    return { all: [timer, ...condition.all] }
  }

  return { all: [timer, condition] }
}

/** An empty condition of a legacy row (`{}`, `null`, a missing key) is `{ all: [] }`. */
function conditionOfRuleRow(condition: unknown): unknown {
  if (condition === null || condition === undefined) {
    return { all: [] as unknown[] }
  }

  if (typeof condition !== 'object' || Array.isArray(condition)) {
    return { all: [] as unknown[] }
  }

  const tree = condition as Record<string, unknown>

  return 'all' in tree || 'any' in tree || 'field' in tree ? condition : { all: [] as unknown[] }
}

/**
 * One action of a legacy rule (ADR-0063): `undefined` means an action that is
 * dropped — it names no recipient or the pool of the office that no longer
 * exists.
 */
function normalizeEscalationAction(
  action: Record<string, unknown>,
): Record<string, unknown> | undefined {
  const type = action.type
  const normalized: Record<string, unknown> = {
    ...action,
    condition: conditionOfRuleRow(action.condition),
  }

  // The `offer` action is the `assign` action (WP-M52-05), and the flag
  // `acceptance` is gone: an assignment is always answered by the technician.
  delete normalized.acceptance

  if (type === 'assign' || type === 'offer') {
    normalized.type = 'assign'
    const target = normalized.target as { kind?: string; id?: string } | undefined
    const knownTarget =
      target !== undefined &&
      (target.kind === 'pool' || target.kind === 'group' || target.kind === 'user') &&
      typeof target.id === 'string'

    if (knownTarget) {
      return normalized
    }

    if (typeof normalized.user === 'string') {
      return { ...normalized, target: { kind: 'user', id: normalized.user } }
    }

    return undefined
  }

  if (type === 'notify') {
    const channels = normalized.channels
    const hasChannels = Array.isArray(channels) && channels.length > 0

    if (normalized.target === undefined && !hasChannels) {
      return undefined
    }
  }

  return normalized
}

/** Reads the whole configuration: the stages, the rules and their actions. */
export async function readEscalationConfig(database: Db): Promise<EscalationConfig> {
  const [stageRows, ruleRows, actionRows] = await Promise.all([
    database.select().from(escalationStages).orderBy(asc(escalationStages.position)),
    database.select().from(escalationRules).orderBy(asc(escalationRules.position)),
    database.select().from(escalationActions).orderBy(asc(escalationActions.position)),
  ])

  const actionsByRule = new Map<string, unknown[]>()

  for (const row of actionRows) {
    const config = (row.config ?? {}) as Record<string, unknown>
    const action = {
      key: row.key,
      type: row.type,
      condition: row.condition,
      ...config,
    }

    const list = actionsByRule.get(row.ruleKey) ?? []
    list.push(action)
    actionsByRule.set(row.ruleKey, list)
  }

  const stages = stageRows.map((row) => ({
    key: row.key,
    names: row.names,
    position: row.position,
    active: row.active,
    predecessor: row.predecessor,
    reachedBy: row.reachedBy,
    icon: row.icon,
  }))

  const rules = ruleRows.map((row) => ({
    key: row.key,
    stageKey: row.stageKey,
    condition: row.condition,
    actions: actionsByRule.get(row.key) ?? [],
    active: row.active,
  }))

  const normalized = normalizeEscalationRows(stages, rules)
  const parsed = escalationConfigSchema.safeParse({
    stages: normalized.stages,
    rules: normalized.rules,
  })

  if (!parsed.success) {
    throw new EscalationConfigError(500, 'config_invalid', { fields: fieldPaths(parsed.error) })
  }

  return parsed.data
}

/**
 * An old body that still sends the former clock fields of a rule (ADR-0064,
 * decision 8): every rule carries them as a `timer_expired` leaf of its
 * condition instead; the contract drops the fields. Anything that is not a list of
 * rule objects is handed to the contract unchanged, which answers it.
 */
function bodyWithTimers(
  body: unknown,
  stages: readonly { key: string; predecessor: string | null; reachedBy: readonly string[] }[],
): unknown {
  if (
    typeof body !== 'object' ||
    body === null ||
    !Array.isArray((body as { rules?: unknown }).rules)
  ) {
    return body
  }

  const rules = (body as { rules: unknown[] }).rules.map((rule) => {
    if (typeof rule !== 'object' || rule === null) {
      return rule
    }

    const entry = rule as Record<string, unknown>
    const stageKey = typeof entry.stageKey === 'string' ? entry.stageKey : null

    return {
      ...entry,
      condition: escalationRuleTimerCondition(
        {
          stageKey,
          reference: typeof entry.reference === 'string' ? entry.reference : null,
          minutes: entry.minutes,
          percent: typeof entry.percent === 'number' ? entry.percent : null,
          condition: entry.condition,
        },
        stages,
      ),
    }
  })

  return { ...body, rules }
}

/**
 * Replaces the rules and their actions in one transaction. The rules of a
 * stage that does not exist are rejected; the key of a rule is its identity,
 * so the firing log of the former rules stays readable.
 */
export async function writeEscalationConfig(
  database: Db,
  body: unknown,
): Promise<EscalationConfig> {
  return withEscalationConfigLock(database, (tx) => writeEscalationConfigLocked(tx, body))
}

/**
 * Runs one write of the escalation configuration under the shared
 * transaction-scoped advisory lock (WP-M46-01, §7.9). The stage write cascades
 * into the rules, so both writers take the **same** key: two writes run one
 * after the other, each reads what it validates inside its transaction, and
 * the last one wins as a whole — no `duplicate key` from two transactions that
 * delete and reinsert the same rule keys at once.
 */
async function withEscalationConfigLock<T>(
  database: Db,
  write: (tx: Db) => Promise<T>,
): Promise<T> {
  return database.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('stoerdesk.escalation_config'))`)

    return write(tx as unknown as Db)
  })
}

async function writeEscalationConfigLocked(database: Db, body: unknown): Promise<EscalationConfig> {
  const stageRows = await database
    .select({
      key: escalationStages.key,
      predecessor: escalationStages.predecessor,
      reachedBy: escalationStages.reachedBy,
    })
    .from(escalationStages)
  const parsed = escalationRulesBodySchema.safeParse(bodyWithTimers(body, stageRows))

  if (!parsed.success) {
    throw new EscalationConfigError(400, 'invalid_request', { fields: fieldPaths(parsed.error) })
  }

  const stageByKey = new Map(stageRows.map((row) => [row.key, row]))

  const invalidFields: string[] = escalationDuplicateStageRules(parsed.data.rules).map(
    (index) => `rules.${index}.stageKey`,
  )

  for (const [index, rule] of parsed.data.rules.entries()) {
    if (rule.stageKey === null) {
      continue
    }

    const stage = stageByKey.get(rule.stageKey)

    if (stage === undefined) {
      invalidFields.push(`rules.${index}.stageKey`)
    }
  }

  if (invalidFields.length > 0) {
    throw new EscalationConfigError(400, 'invalid_request', { fields: invalidFields })
  }

  // The target of a `status_change` action names a row of `ticket_statuses`
  // (WP-M14-40b, the service rule of WP-M14-39 on the escalation side): the jsonb
  // `config` of the action cannot carry a foreign key (WP-M14-40), so the service
  // checks it and answers `400 invalid_status_key` with the field path.
  const statusKeyRows = await database.select({ key: ticketStatuses.key }).from(ticketStatuses)
  const statusKeys = new Set(statusKeyRows.map((row) => row.key))
  const unknownStatusFields: string[] = []

  for (const [ruleIndex, rule] of parsed.data.rules.entries()) {
    for (const [actionIndex, action] of rule.actions.entries()) {
      if (
        action.type === 'status_change' &&
        action.toStatus !== undefined &&
        !statusKeys.has(action.toStatus)
      ) {
        unknownStatusFields.push(`rules.${ruleIndex}.actions.${actionIndex}.toStatus`)
      }
    }
  }

  if (unknownStatusFields.length > 0) {
    throw new EscalationConfigError(400, 'invalid_status_key', { fields: unknownStatusFields })
  }

  // The target of an `assign` action names a row of `oncall_pools`
  // (kind `pool`), of `groups` (kind `group`) or of `users` (kind `user`,
  // ADR-0033): the jsonb of the action carries no foreign key, so the service
  // checks it and answers `400 invalid_target` with the field path — the rule
  // of the `status_change` target above.
  const poolRows = await database.select({ id: oncallPools.id }).from(oncallPools)
  const groupRows = await database.select({ id: groups.id }).from(groups)
  const userRows = await database.select({ id: users.id }).from(users)
  const poolIds = new Set(poolRows.map((row) => row.id))
  const groupIds = new Set(groupRows.map((row) => row.id))
  const userIds = new Set(userRows.map((row) => row.id))
  const unknownTargetFields: string[] = []

  for (const [ruleIndex, rule] of parsed.data.rules.entries()) {
    for (const [actionIndex, action] of rule.actions.entries()) {
      if (action.type === 'notify' && action.target !== undefined) {
        // The targets `assigned` and `assigner` name no row: the dispatcher
        // reads them from the ticket (§7.14, ADR-0039).
        if (action.target.kind === 'assigned' || action.target.kind === 'assigner') {
          continue
        }

        const known = action.target.kind === 'pool' ? poolIds : userIds

        if (!known.has(action.target.id)) {
          unknownTargetFields.push(`rules.${ruleIndex}.actions.${actionIndex}.target.id`)
        }

        continue
      }

      if (action.type === 'assign') {
        // The target of the assignment names a row of `oncall_pools` (kind
        // `pool`), of `groups` (kind `group`) or of `users` (kind `user`,
        // ADR-0057) — the rule of the target of the `status_change` action above.
        const known =
          action.target.kind === 'pool'
            ? poolIds
            : action.target.kind === 'user'
              ? userIds
              : groupIds

        if (!known.has(action.target.id)) {
          unknownTargetFields.push(`rules.${ruleIndex}.actions.${actionIndex}.target.id`)
        }

        continue
      }

      if (action.type === 'request_location') {
        // The colleague who is asked for his position (§20.2): a readiness
        // pool, a user group or one technician. The target `assigned` names
        // the technician of the ticket and carries no id — the dispatcher
        // reads it when the rule fires (§7.14, ADR-0033).
        if (action.target.kind === 'assigned') {
          continue
        }

        const known =
          action.target.kind === 'pool'
            ? poolIds
            : action.target.kind === 'user'
              ? userIds
              : groupIds

        if (!known.has(action.target.id)) {
          unknownTargetFields.push(`rules.${ruleIndex}.actions.${actionIndex}.target.id`)
        }

        continue
      }
    }
  }

  if (unknownTargetFields.length > 0) {
    throw new EscalationConfigError(400, 'invalid_target', { fields: unknownTargetFields })
  }

  // The condition of a rule may ask for a readiness pool (§7.4, ADR-0030): the
  // jsonb of the condition carries no foreign key, so the service checks the
  // pool — the rule of the target of an action above.
  const unknownPoolFields: string[] = []

  for (const [ruleIndex, rule] of parsed.data.rules.entries()) {
    for (const leaf of escalationConditionLeaves(rule.condition)) {
      if (leaf.field === 'shift' && !poolIds.has(String(leaf.value))) {
        unknownPoolFields.push(`rules.${ruleIndex}.condition`)
      }
    }

    for (const [actionIndex, action] of rule.actions.entries()) {
      for (const leaf of escalationConditionLeaves(action.condition)) {
        if (leaf.field === 'shift' && !poolIds.has(String(leaf.value))) {
          unknownPoolFields.push(`rules.${ruleIndex}.actions.${actionIndex}.condition`)
        }
      }
    }
  }

  if (unknownPoolFields.length > 0) {
    throw new EscalationConfigError(400, 'invalid_target', { fields: unknownPoolFields })
  }

  await database.transaction(async (tx) => {
    await tx.delete(escalationRules)

    // The taxonomy of §7.5: the key of a rule is the key of its stage and its
    // number, the key of an action the key of its rule and its number. The
    // server writes both keys — the administration only numbers them.
    const ruleNumbers = new Map<string, number>()
    const derivedKeys = new Set<string>()

    for (const [position, rule] of parsed.data.rules.entries()) {
      const group = rule.stageKey ?? ESCALATION_DEADLINE_ROOT
      const number = (ruleNumbers.get(group) ?? 0) + 1

      ruleNumbers.set(group, number)

      const ruleKey = escalationRuleKey(rule.stageKey, number)

      if (derivedKeys.has(ruleKey)) {
        throw new EscalationConfigError(400, 'invalid_request', {
          fields: [`rules.${position}.key`],
        })
      }

      derivedKeys.add(ruleKey)

      await tx.insert(escalationRules).values({
        key: ruleKey,
        stageKey: rule.stageKey,
        condition: rule.condition,
        position,
        active: rule.active,
      })

      for (const [actionPosition, action] of rule.actions.entries()) {
        await tx.insert(escalationActions).values({
          key: escalationActionKey(ruleKey, actionPosition + 1),
          ruleKey,
          type: action.type,
          config: actionConfig(action),
          condition: action.condition,
          position: actionPosition,
          active: true,
        })
      }
    }

    await ensureStageRules(tx)
  })

  return readEscalationConfig(database)
}

/**
 * Gives every stage its one rule (WP-M52-04): a stage without a rule gets an
 * empty, inactive rule — no display condition, no actions — so a new stage can
 * be configured at once and the office never adds a rule by hand. A rule never
 * fires before the office has switched it on.
 */
export async function ensureStageRules(database: Pick<Db, 'select' | 'insert'>): Promise<void> {
  const stageRows = await database
    .select({ key: escalationStages.key })
    .from(escalationStages)
    .orderBy(asc(escalationStages.position))
  const ruleRows = await database
    .select({ stageKey: escalationRules.stageKey, position: escalationRules.position })
    .from(escalationRules)
  const withRule = new Set(ruleRows.map((row) => row.stageKey))
  let position = Math.max(-1, ...ruleRows.map((row) => row.position)) + 1

  for (const stage of stageRows) {
    if (withRule.has(stage.key)) {
      continue
    }

    await database.insert(escalationRules).values({
      key: escalationRuleKey(stage.key, 1),
      stageKey: stage.key,
      condition: { all: [] },
      position,
      active: false,
    })
    position += 1
  }
}

/**
 * Replaces the whole stage chain in one transaction. A submitted key is
 * created or updated; a stage that is missing from the body is deleted and
 * its rules follow through the `ON DELETE cascade` of §7.11. The chain is
 * validated against the workflow events before anything is written.
 */
export async function writeEscalationStages(
  database: Db,
  body: unknown,
): Promise<EscalationConfig> {
  return withEscalationConfigLock(database, (tx) => writeEscalationStagesLocked(tx, body))
}

async function writeEscalationStagesLocked(database: Db, body: unknown): Promise<EscalationConfig> {
  const parsed = escalationStagesBodySchema.safeParse(body)

  if (!parsed.success) {
    throw new EscalationConfigError(400, 'invalid_request', { fields: fieldPaths(parsed.error) })
  }

  const chainIssues = validateEscalationStageChain(parsed.data.stages, readTransitionEventKeys())

  if (chainIssues.length > 0) {
    throw new EscalationConfigError(400, 'invalid_request', { fields: chainIssues })
  }

  const keys = parsed.data.stages.map((stage) => stage.key)

  // The first stage is the anchor of the chain: it carries the clock of the
  // ticket and its rules fire at creation (WP-M14-91). It cannot be removed or
  // demoted to a later stage (WP-M14-92). A chain has exactly one such stage
  // (WP-M14-105) — a second stage without a predecessor may be removed.
  const existingStages = await database
    .select({
      key: escalationStages.key,
      position: escalationStages.position,
      predecessor: escalationStages.predecessor,
    })
    .from(escalationStages)
  const firstStageKey = escalationFirstStageKey(existingStages)

  if (firstStageKey !== null) {
    const submitted = parsed.data.stages.find((stage) => stage.key === firstStageKey)

    if (submitted === undefined || submitted.predecessor !== null) {
      throw new EscalationConfigError(400, 'invalid_request', { fields: ['stages'] })
    }
  }

  const updatedAt = new Date()

  await database.transaction(async (tx) => {
    for (const stage of parsed.data.stages) {
      await tx
        .insert(escalationStages)
        .values({
          key: stage.key,
          names: stage.names,
          position: stage.position,
          active: stage.active,
          predecessor: stage.predecessor,
          reachedBy: stage.reachedBy,
          icon: stage.icon ?? null,
        })
        .onConflictDoUpdate({
          target: escalationStages.key,
          set: {
            names: stage.names,
            position: stage.position,
            active: stage.active,
            predecessor: stage.predecessor,
            reachedBy: stage.reachedBy,
            icon: stage.icon ?? null,
            updatedAt,
          },
        })
    }

    if (keys.length === 0) {
      await tx.delete(escalationStages)
    } else {
      await tx.delete(escalationStages).where(notInArray(escalationStages.key, keys))
    }

    await ensureStageRules(tx)
  })

  return readEscalationConfig(database)
}
