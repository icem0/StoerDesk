import { z } from 'zod'

import { TICKET_PRIORITIES } from '../timeline.js'
import {
  TIME_OF_DAY_INTERVAL_PATTERN,
  minutesOfDay,
  timeOfDayIntervalMatches,
  wallClockMinutes,
} from '../escalation.js'
import { TICKET_STATUS_VALUES, ticketStatusKeySchema } from './ticket.js'
import { escalationTargetSchema } from './target.js'
import { locationShareModeSchema } from './location.js'

/**
 * Contracts of the escalation configuration (`specs/07-escalation.md`
 * §7.1–§7.5, ADR-0017).
 *
 * The escalation stages are the milestones of the ticket workflow: their keys
 * are free, their names, their predecessor and their reaching events are
 * maintained in the administration. A rule is a waiting deadline with a
 * condition and a list of actions; a condition is a typed tree over a closed
 * list of fields, never an expression. The evaluation is a pure function, so
 * the API and the administration form share it.
 *
 * The names carry the suffix `Config`, because the contracts of the former
 * manual stage catalogue (`EscalationStage`, `EscalationRule`) still exist
 * until WP-M13-11 removes them.
 */

/**
 * The keys of the default chain of §7.1; they are the seed only, never a
 * validation. An installation adds and removes stages of its own (ADR-0023).
 */
export const ESCALATION_STAGE_KEYS = [
  'new',
  'review',
  'work_order',
  'assignment',
  'acceptance',
  'acknowledgement',
  'decline',
] as const

export type EscalationStageKey = string

/** The events that start the waiting clock of a rule (§7.2). */
export const ESCALATION_REFERENCE_EVENTS = [
  'received_at',
  'review_started',
  'work_order_set',
  'offered',
  'assigned',
  'accepted',
] as const

export type EscalationReferenceEvent = (typeof ESCALATION_REFERENCE_EVENTS)[number]

/**
 * The actions of a rule (§7.5); only a `status_change` action moves the status
 * and sets it directly (§7.13, ADR-0027).
 * The `assign` action distributes a ticket — it carries the target of the
 * distribution (ADR-0026, §7.14). Since WP-M52-05 there is one such action:
 * the former `offer` action is the `assign` action (a stored or imported
 * `offer` action is read as `assign`).
 */
export const ESCALATION_ACTION_TYPES = [
  'notify',
  'webhook',
  'history',
  'status_change',
  'assign',
  /**
   * The report of the reporter (`specs/19-customer-portal.md` §19.8, ADR-0056):
   * the action writes the ticket to the address of the reporter — but only to a
   * ticket that carries his opt-in.
   */
  'notify_reporter',
  /**
   * The readiness note (ADR-0079): the action writes the readiness of the
   * moment — the active shifts, their technicians, mobile numbers and whether
   * they are reachable — as an internal comment into the ticket history.
   */
  'readiness_note',
  /**
   * The field of a stage (ADR-0087): the action asks the office for a text
   * when the stage is entered and writes the value into the history. The
   * administration offers it in the rule of **every** stage — the office adds
   * it where it is needed and removes it where it is not.
   */
  'capture_text',
  /**
   * The request for a position (§20.2, ADR-0089): the action asks a colleague
   * for his position — it writes the **request**, never a position. The
   * administration offers it in the rule of **every** stage like every other
   * action; the colleague alone decides whether he shares his position.
   */
  'request_location',
] as const

export type EscalationActionType = (typeof ESCALATION_ACTION_TYPES)[number]

/**
 * The target of an `assign` action (§7.14, ADR-0026, ADR-0033):
 * a readiness pool of the on-call calendar (`pool`), a user group of the
 * administration (`group`) or one technician of the installation (`user`). The
 * jsonb of the action carries no foreign key, so the configuration service
 * checks the id against those rows.
 *
 * The schema lives in `schemas/target.ts` — the contract of the ticket names
 * the target as well (`schemas/ticket.ts`).
 */
export { escalationTargetSchema } from './target.js'
export type { EscalationTarget } from './target.js'

/**
 * The target of a `notify` action: one user, a readiness pool whose
 * technicians receive the notification on their own ntfy topic, the technician
 * of the ticket (`assigned`) or the user who made the assignment (`assigner`).
 * The target replaces the channel broadcast of the action. The targets
 * `assigned` and `assigner` carry no id: the dispatcher reads them from the
 * ticket when the rule fires (§7.14, ADR-0039).
 */
export const escalationNotifyTargetSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('user'), id: z.uuid() }),
  z.object({ kind: z.literal('pool'), id: z.uuid() }),
  z.object({ kind: z.literal('assigned') }),
  z.object({ kind: z.literal('assigner') }),
])

export type EscalationNotifyTarget = z.infer<typeof escalationNotifyTargetSchema>


/** The ntfy priority levels selectable for a `notify` action. */
export const ESCALATION_NOTIFY_PRIORITIES = ['min', 'low', 'default', 'high', 'urgent'] as const

export type EscalationNotifyPriority = (typeof ESCALATION_NOTIFY_PRIORITIES)[number]

/** The numeric ntfy priority of a level (https://docs.ntfy.sh/publish/#message-priority). */
export const NTFY_PRIORITY_NUMBERS: Record<EscalationNotifyPriority, number> = {
  min: 1,
  low: 2,
  default: 3,
  high: 4,
  urgent: 5,
}

/** The sources of a ticket (`PLAN.md` §6). */
export const ESCALATION_SOURCES = ['QR', 'INTERNAL', 'API'] as const

/** The system types of an object (`PLAN.md` §6). */
export const ESCALATION_SYSTEM_TYPES = [
  'BMA',
  'LICHTRUF',
  'RWA',
  'EMA',
  'SPRACHALARM',
  'SONSTIGE',
] as const

const keyPattern = /^[a-z][a-z0-9_]{0,39}$/
const localePattern = /^[a-z]{2}(-[A-Z]{2})?$/
const minutes = z.number().int().min(1).max(10080)

/**
 * The key of a rule (§7.5): the key of its stage and its number — `review#1`.
 * A rule without a stage belongs to the root `deadline` — `deadline#1`. The
 * pattern also accepts the former free key of a rule, so an installation that
 * was written before the numbering keeps a readable configuration.
 */
export const escalationRuleKeyPattern = /^[a-z][a-z0-9_]{0,39}(#[1-9][0-9]{0,2})?$/

/**
 * The key of an action (§7.5): the key of its rule and its number —
 * `review#1#1`. The pattern also accepts the former free key of an action.
 */
export const escalationActionKeyPattern = /^[a-z][a-z0-9_]{0,39}(#[1-9][0-9]{0,2}){0,2}$/

/** The root of the rules without a stage: the deadline rules (§7.2). */
export const ESCALATION_DEADLINE_ROOT = 'deadline'

/**
 * The key of the rule with the number `number` of a stage (§7.5): the key of
 * the stage and the number, `review#1`. A rule without a stage belongs to the
 * root `deadline`, `deadline#1`.
 */
export function escalationRuleKey(stageKey: string | null, number: number): string {
  return `${stageKey ?? ESCALATION_DEADLINE_ROOT}#${number}`
}

/**
 * The indexes of the rules that name a stage another rule already names
 * (WP-M52-04): a stage has exactly one rule — its display condition and the
 * actions of its button. A rule without a stage (a deadline rule) is free.
 */
export function escalationDuplicateStageRules(
  rules: readonly { stageKey: string | null }[],
): number[] {
  const seen = new Set<string>()
  const duplicates: number[] = []

  rules.forEach((rule, index) => {
    if (rule.stageKey === null) {
      return
    }

    if (seen.has(rule.stageKey)) {
      duplicates.push(index)
    }

    seen.add(rule.stageKey)
  })

  return duplicates
}

/** The key of the action with the number `number` of a rule (§7.5). */
export function escalationActionKey(ruleKey: string, number: number): string {
  return `${ruleKey}#${number}`
}

/** The deadline of a stage per priority (§7.2). */
export const escalationMinutesSchema = z.object({
  low: minutes,
  normal: minutes,
  high: minutes,
  critical: minutes,
})

export type EscalationMinutes = z.infer<typeof escalationMinutesSchema>

/** The name of a stage symbol: a kebab-case Lucide icon name. */
export const stageIconPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const escalationStageConfigSchema = z.object({
  key: z.string().regex(keyPattern),
  /** One display name per locale; `de` and `en` are required. */
  names: z.record(z.string().regex(localePattern), z.string().trim().min(1).max(80)),
  position: z.number().int().min(1).max(20),
  active: z.boolean(),
  /** The stage whose completion starts this stage's clock; `null` is the report. */
  predecessor: z.string().regex(keyPattern).nullable().default(null),
  /** The workflow event that reaches this stage (at most one, WP-M52-06); empty means never reached. */
  reachedBy: z.array(z.string().regex(keyPattern)).max(1).default([]),
  /**
   * The symbol of the stage: the kebab-case name of a Lucide icon.
   * The buttons of the stage in the ticket view begin with it; `null` is none.
   */
  icon: z.string().max(64).regex(stageIconPattern).nullable().optional(),
  // The colour of the stage (WP-M54-05) was removed by WP-M66-01: colours
  // belong to the statuses. An older export that still carries `color` is
  // accepted; the unknown key is stripped.
})

export type EscalationStageConfig = z.infer<typeof escalationStageConfigSchema>

/**
 * The body of `PUT /api/v1/escalation/stages`: the whole stage set, replaced
 * in one transaction (§7.11).
 */
export const escalationStagesBodySchema = z.object({
  stages: z.array(escalationStageConfigSchema).max(20),
})

/**
 * The key of the first stage of a chain (§7.11): the stage without a
 * predecessor with the smallest position. A chain has exactly one such stage —
 * it opens the chain, its rules fire with the ticket and it cannot be deleted.
 */
export function escalationFirstStageKey(
  stages: readonly { key: string; position: number; predecessor: string | null }[],
): string | null {
  const roots = stages.filter((stage) => stage.predecessor === null)

  if (roots.length === 0) {
    return null
  }

  const first = roots.reduce((best, stage) =>
    stage.position < best.position || (stage.position === best.position && stage.key < best.key)
      ? stage
      : best,
  )

  return first.key
}

/**
 * The events that start the clock of a stage (§7.11): the events that reach
 * its predecessor. A predecessor that the workflow never reaches — an empty
 * `reachedBy` — hands its own clock down, so the clock of a chain starts at
 * the report. The stage without a predecessor waits from the report.
 */
export function escalationStageClockEvents(
  stageKey: string,
  stages: readonly { key: string; predecessor: string | null; reachedBy: readonly string[] }[],
): string[] {
  const byKey = new Map(stages.map((stage) => [stage.key, stage]))
  const seen = new Set<string>()
  let current = byKey.get(stageKey)

  while (current !== undefined && current.predecessor !== null && !seen.has(current.key)) {
    seen.add(current.key)

    const predecessor = byKey.get(current.predecessor)

    if (predecessor === undefined) {
      return ['received_at']
    }

    if (predecessor.reachedBy.length > 0) {
      return [...predecessor.reachedBy]
    }

    current = predecessor
  }

  return ['received_at']
}

/**
 * Checks the chain of §7.11 and returns the field paths of every violation:
 * duplicate keys, a missing or self-referencing predecessor, a second stage
 * without a predecessor, a cycle and an unknown `reachedBy` event. The
 * position orders the view only (WP-M52-03). `eventKeys` are the event
 * keys of the workflow (`tickets/workflow.ts`).
 */
export function validateEscalationStageChain(
  stages: readonly EscalationStageConfig[],
  eventKeys: readonly string[],
): string[] {
  const issues: string[] = []
  const allowedEvents = new Set(eventKeys)
  const byKey = new Map<string, EscalationStageConfig>()

  stages.forEach((stage, index) => {
    if (byKey.has(stage.key)) {
      issues.push(`stages.${index}.key`)
    } else {
      byKey.set(stage.key, stage)
    }
  })

  const firstStageKey = escalationFirstStageKey(stages)

  stages.forEach((stage, index) => {
    if (stage.predecessor !== null) {
      const predecessor = byKey.get(stage.predecessor)

      // The order of the stages is only the view of the administration
      // (WP-M52-03): a stage may stand before its predecessor.
      if (predecessor === undefined || stage.predecessor === stage.key) {
        issues.push(`stages.${index}.predecessor`)
      }
    } else if (stage.key !== firstStageKey) {
      // A chain has one stage without a predecessor — the first stage (§7.11).
      issues.push(`stages.${index}.predecessor`)
    }

    stage.reachedBy.forEach((event, eventIndex) => {
      if (!allowedEvents.has(event)) {
        issues.push(`stages.${index}.reachedBy.${eventIndex}`)
      }
    })

    const seen = new Set<string>()
    let current: string | null = stage.key

    while (current !== null) {
      if (seen.has(current)) {
        issues.push(`stages.${index}.predecessor`)
        break
      }

      seen.add(current)
      current = byKey.get(current)?.predecessor ?? null
    }
  })

  return [...new Set(issues)]
}

const enumOperators = ['eq', 'ne', 'in', 'notIn'] as const
const numberOperators = ['gt', 'gte', 'lt', 'lte', 'eq'] as const
const stringOperators = ['eq', 'ne', 'contains'] as const
const booleanOperators = ['eq'] as const

const listOperator = (operator: string): boolean => operator === 'in' || operator === 'notIn'

function leaf<F extends string, V extends z.ZodTypeAny>(
  field: F,
  operators: readonly string[],
  value: V,
) {
  return z.object({
    field: z.literal(field),
    operator: z.enum(operators as [string, ...string[]]),
    value,
  })
}

/**
 * The value of a `timer_expired` leaf (ADR-0064, §7.4): a start value with the
 * delay per priority — or a percentage of the timeline `received_at` →
 * `deadline_at` for the deadline rules.
 */
export const escalationTimerValueSchema = z.union([
  z.object({
    reference: z.enum(ESCALATION_REFERENCE_EVENTS),
    minutes: escalationMinutesSchema,
  }),
  z.object({ percent: z.number().int().min(1).max(100) }),
])

export type EscalationTimerValue = z.infer<typeof escalationTimerValueSchema>

/** One leaf of a condition: a field, an operator and a value (§7.4). */
export const escalationConditionLeafSchema = z.union([
  leaf(
    'priority',
    enumOperators,
    z.union([z.enum(TICKET_PRIORITIES), z.array(z.enum(TICKET_PRIORITIES)).min(1)]),
  ),
  leaf(
    'status',
    enumOperators,
    z.union([z.enum(TICKET_STATUS_VALUES), z.array(z.enum(TICKET_STATUS_VALUES)).min(1)]),
  ),
  leaf(
    'source',
    enumOperators,
    z.union([z.enum(ESCALATION_SOURCES), z.array(z.enum(ESCALATION_SOURCES)).min(1)]),
  ),
  leaf(
    'systemType',
    enumOperators,
    z.union([z.enum(ESCALATION_SYSTEM_TYPES), z.array(z.enum(ESCALATION_SYSTEM_TYPES)).min(1)]),
  ),
  leaf(
    'objectExternalType',
    stringOperators,
    z.union([z.string().trim().min(1).max(120), z.array(z.string().trim().min(1).max(120)).min(1)]),
  ),
  leaf('assigned', booleanOperators, z.boolean()),
  leaf('paused', booleanOperators, z.boolean()),
  /**
   * The technician of the ticket (§20.3, ADR-0089): the leaf matches when the
   * signed-in user is the technician the ticket is assigned to. The fact
   * `assignedUserId` of `EscalationFacts` carries the technician — without it
   * the leaf never matches: the minute scan of the escalation knows no
   * signed-in user and fires nothing.
   */
  leaf('assignedToMe', ['eq', 'ne'], z.boolean()),
  leaf('deadlinePercent', numberOperators, z.number().min(0).max(100)),
  leaf('elapsedMinutes', numberOperators, z.number().min(0).max(1000000)),
  leaf(
    'stageReached',
    enumOperators,
    z.union([z.string().regex(keyPattern), z.array(z.string().regex(keyPattern)).min(1)]),
  ),
  leaf(
    'time_of_day',
    ['in', 'notIn'],
    z.union([
      z.string().regex(TIME_OF_DAY_INTERVAL_PATTERN),
      z.array(z.string().regex(TIME_OF_DAY_INTERVAL_PATTERN)).min(1),
    ]),
  ),
  /**
   * The readiness shift of a pool (§7.4, ADR-0030): the value is the uuid of
   * a readiness pool, the leaf matches when the pool has a staffed shift.
   */
  leaf('shift', ['eq', 'ne'], z.uuid()),
  /**
   * The waiting clock as a condition (ADR-0064): the value names the start
   * value and the delay per priority — or the percentage of the timeline for
   * the deadline rules. `expired` matches once the clock has passed the delay.
   */
  leaf('timer_expired', ['expired', 'notExpired'], escalationTimerValueSchema),
])

export type EscalationConditionLeaf = z.infer<typeof escalationConditionLeafSchema>

/**
 * A condition is a tree of `all`/`any` groups over the leaves. The depth is
 * limited to two levels and a group holds at most 20 leaves (§7.4).
 */
export type EscalationCondition =
  | { all: readonly EscalationCondition[] }
  | { any: readonly EscalationCondition[] }
  | EscalationConditionLeaf

const conditionSchema: z.ZodTypeAny = z.lazy(() =>
  z.union([
    z.object({ all: z.array(conditionSchema).max(20) }),
    z.object({ any: z.array(conditionSchema).max(20) }),
    escalationConditionLeafSchema,
  ]),
)

export const escalationConditionSchema =
  conditionSchema as unknown as z.ZodType<EscalationCondition>

/**
 * The number of group levels of a condition tree; the limit of §7.4 is two.
 * A leaf has no group level.
 */
export function escalationConditionDepth(condition: EscalationCondition): number {
  if ('all' in condition) {
    return 1 + Math.max(0, ...condition.all.map(escalationConditionDepth))
  }

  if ('any' in condition) {
    return 1 + Math.max(0, ...condition.any.map(escalationConditionDepth))
  }

  return 0
}

/** The number of leaves of a condition tree; the limit of §7.4 is 20. */
export function escalationConditionLeafCount(condition: EscalationCondition): number {
  if ('all' in condition) {
    return condition.all.reduce((sum, child) => sum + escalationConditionLeafCount(child), 0)
  }

  if ('any' in condition) {
    return condition.any.reduce((sum, child) => sum + escalationConditionLeafCount(child), 0)
  }

  return 1
}

/** The leaves of a condition tree, in order. */
export function escalationConditionLeaves(
  condition: EscalationCondition,
): EscalationConditionLeaf[] {
  if ('all' in condition) {
    return condition.all.flatMap(escalationConditionLeaves)
  }

  if ('any' in condition) {
    return condition.any.flatMap(escalationConditionLeaves)
  }

  return [condition]
}

/**
 * The name of a field of a stage per language (ADR-0087): the action
 * `capture_text` („Text erfassen“) names the field the office fills when the
 * stage is entered. The office sees the name as the label of the input, the
 * history carries it with the value („Auftragsnummer: 0815“).
 *
 * The installation speaks German and English, so the name is a pair — the same
 * pair the names of a stage carry.
 */
export const stageFieldNamesSchema = z.object({
  de: z.string().trim().min(1).max(80),
  en: z.string().trim().min(1).max(80),
})

export type StageFieldNames = z.infer<typeof stageFieldNamesSchema>

/**
 * The name of the field in the language of the reader; `de` is the fallback —
 * a name is never missing.
 */
export function stageFieldName(names: StageFieldNames, locale: string): string {
  const name = locale.toLowerCase().startsWith('en') ? names.en : names.de

  return name.trim()
}

/** The value the office sends with the press of a stage (ADR-0087). */
export const stageFieldValueSchema = z.object({
  /** The key of the action that owns the field — the identity of the field. */
  key: z.string().min(1).max(60),
  value: z.string().trim().max(500),
})

export type StageFieldValue = z.infer<typeof stageFieldValueSchema>

/** The values of the press of a stage — at most ten fields. */
export const stageFieldValuesSchema = z.array(stageFieldValueSchema).max(10)

/**
 * The body of a press of a stage that asks fields (ADR-0087): the values of
 * the fields of the rule of the stage. Every workflow route takes it — the
 * events that reach no stage carry none.
 *
 * The body is strict: a press that carries something else is a mistake of the
 * client and answers `400 invalid_request` instead of entering the stage with
 * the values lost.
 */
/**
 * The target the presser chose for an `assign` action of the stage whose
 * target is choosable (`choosable`): the key of the action and the target.
 */
export const stageTargetChoiceSchema = z.object({
  key: z.string().regex(escalationActionKeyPattern),
  target: escalationTargetSchema,
})

export type StageTargetChoice = z.infer<typeof stageTargetChoiceSchema>

export const stageFieldsBodySchema = z
  .object({
    fields: stageFieldValuesSchema.optional(),
    /**
     * The targets the presser chose for the choosable `assign` actions of the
     * stage. An action without a choice keeps its configured target.
     */
    targets: z.array(stageTargetChoiceSchema).max(20).optional(),
    /**
     * The `assign` action the presser chose when several of them hold at once
     * (e.g. two shifts overlap): only this one runs. Required when more than
     * one `assign` action of the stage holds.
     */
    assignment: z.string().regex(escalationActionKeyPattern).optional(),
  })
  .strict()

/**
 * The value of the field with the key — `undefined` when the press carries
 * none or an empty text. An empty value is no value: a field that is not
 * required stays empty in the history.
 */
export function stageFieldValueOf(
  values: readonly StageFieldValue[],
  key: string,
): string | undefined {
  const value = values.find((entry) => entry.key === key)?.value?.trim()

  return value === undefined || value === '' ? undefined : value
}

const escalationActionUnion = z.discriminatedUnion('type', [
  z.object({
    key: z.string().regex(escalationActionKeyPattern),
    type: z.literal('notify'),
    /**
     * The channels of the installation that receive the notification; ignored
     * when `target` is set, because the target replaces the broadcast.
     */
    channels: z.array(z.string().min(1).max(40)).min(1).max(10).optional(),
    /** The user or readiness pool that receives the notification. */
    target: escalationNotifyTargetSchema.optional(),
    /** The ntfy priority of the notification. */
    priority: z.enum(ESCALATION_NOTIFY_PRIORITIES).optional(),
    condition: escalationConditionSchema,
  }),
  z.object({
    key: z.string().regex(escalationActionKeyPattern),
    type: z.literal('webhook'),
    /** The webhook endpoints of the administration that receive the event. */
    endpointIds: z.array(z.uuid()).min(1).max(20),
    condition: escalationConditionSchema,
  }),
  z.object({
    /** The key is assigned by the server when the client omits it (§7.5). */
    key: z.string().regex(escalationActionKeyPattern).optional(),
    type: z.literal('history'),
    /** The text of the ticket comment; the dispatcher writes it unchanged. */
    text: z.string().trim().min(1).max(500).optional(),
    /**
     * `true` — an internal note the customer never sees (`internal_comment`);
     * absent or `false` — a normal comment (WP-M52-02).
     */
    internal: z.boolean().optional(),
    condition: escalationConditionSchema,
  }),
  z.object({
    key: z.string().regex(escalationActionKeyPattern),
    type: z.literal('status_change'),
    /**
     * The target status of the action (§7.5, ADR-0027, WP-M68-01): the key of a
     * status of the status administration (`/admin/statuses`) — the one place
     * where statuses are defined. The dispatcher sets it directly.
     */
    toStatus: ticketStatusKeySchema.optional(),
    condition: escalationConditionSchema,
  }),
  z.object({
    key: z.string().regex(escalationActionKeyPattern),
    type: z.literal('notify_reporter'),
    /**
     * The action writes the ticket to the address of the reporter (§19.8). The
     * opt-in of the reporter decides whether it goes out — the action without
     * the opt-in of the ticket is skipped.
     */
    condition: escalationConditionSchema,
  }),
  z.object({
    key: z.string().regex(escalationActionKeyPattern),
    type: z.literal('readiness_note'),
    /**
     * „Bereitschaftslage notieren“ (ADR-0079): the action carries no
     * configuration — the dispatcher writes the readiness of the moment as an
     * internal comment of the system.
     */
    condition: escalationConditionSchema,
  }),
  z.object({
    key: z.string().regex(escalationActionKeyPattern),
    type: z.literal('capture_text'),
    /**
     * „Text erfassen“ (ADR-0087): the action names the field per language —
     * the office sees the name as the label of the input, the history carries
     * it with the value („Auftragsnummer: 0815“).
     */
    names: stageFieldNamesSchema,
    /**
     * `true` — the office has to fill the field before the stage is entered.
     * The default is `true`: an action that captures a text wants a text.
     */
    required: z.boolean().default(true),
    /**
     * `true` — the entry is an internal note the customer never sees
     * (`internal_comment`), like the note of a `history` action.
     */
    internal: z.boolean().optional(),
    /**
     * `true` — „Anpinnen“: the last captured value stands at the top of the
     * ticket view („Arbeitsauftragsnummer: 0815“) as long as the action is
     * pinned. A ticket without a value shows nothing for the field.
     */
    pinned: z.boolean().optional(),
    condition: escalationConditionSchema,
  }),
  z.object({
    key: z.string().regex(escalationActionKeyPattern),
    type: z.literal('assign'),
    /**
     * The target of the assignment (§7.14, ADR-0026, ADR-0057): one
     * technician, a user group or a readiness pool. Every technician of the
     * target is asked; the first who accepts is the technician of the ticket.
     * The technician always has to accept (WP-M52-05).
     */
    target: escalationTargetSchema,
    /**
     * „Ziel beim Auslösen wählbar“: `true` — the colleague who presses the
     * stage sees the target and may choose another readiness pool, user group
     * or technician; the configured target is the preselection. Absent or
     * `false` — the press shows the target and hands the ticket to it.
     */
    choosable: z.boolean().optional(),
    condition: escalationConditionSchema,
  }),
  z.object({
    key: z.string().regex(escalationActionKeyPattern),
    type: z.literal('request_location'),
    /**
     * The way the position is shared (§20.2, WP-M71-08): `static` once, as a
     * fixed point; `track` as a course for `minutes`. The colleague who
     * presses the stage shares his own position — the action names no target.
     */
    mode: locationShareModeSchema.default('static'),
    /**
     * The length of the course in minutes (§20.2): only for `track`,
     * 30 minutes by default, at most a day.
     */
    minutes: z.number().int().min(1).max(1440).default(30),
    condition: escalationConditionSchema,
  }),
])

/**
 * A `notify` action needs a recipient: either a target or at least one channel.
 * The union carries the common shape; this rule keeps the old channel-only
 * actions valid while a new action may name a user or a readiness pool instead.
 */
const escalationActionChecked = escalationActionUnion.superRefine((action, context) => {
  if (action.type === 'status_change' && action.toStatus === undefined) {
    context.addIssue({
      code: 'custom',
      path: ['toStatus'],
      message: 'status_change_needs_target',
    })
  }

  if (
    action.type === 'notify' &&
    action.target === undefined &&
    (action.channels?.length ?? 0) === 0
  ) {
    context.addIssue({
      code: 'custom',
      path: ['channels'],
      message: 'notify_needs_target_or_channel',
    })
  }
})

/**
 * Reads a stored or imported action of the former shape (WP-M52-05): the
 * `offer` action is the `assign` action, and the field `acceptance` of the
 * former `assign` action is gone — an assignment is always answered.
 */
function legacyAssignAction(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || !('type' in raw)) {
    return raw
  }

  if (raw.type !== 'offer' && raw.type !== 'assign') {
    return raw
  }

  const rest: Record<string, unknown> = { ...(raw as Record<string, unknown>), type: 'assign' }

  delete rest.acceptance

  return rest
}

export const escalationActionConfigSchema = z.preprocess(
  legacyAssignAction,
  escalationActionChecked,
)

export type EscalationActionConfig = z.infer<typeof escalationActionConfigSchema>

/**
 * A rule (§7.3): its stage, its condition and its actions. The waiting clock
 * is the `timer_expired` leaf of the condition (ADR-0064) — the former fields
 * `reference`, `minutes` and `percent` are gone; a body that still sends them
 * is answered by the configuration service, which stores them as the timer.
 */
export const escalationRuleConfigSchema = z.object({
  key: z.string().regex(escalationRuleKeyPattern),
  /** The stage of the rule; the deadline rules carry no stage. */
  stageKey: z.string().regex(keyPattern).nullable(),
  condition: escalationConditionSchema,
  actions: z.array(escalationActionConfigSchema).max(20),
  active: z.boolean(),
})

export type EscalationRuleConfig = z.infer<typeof escalationRuleConfigSchema>

export const escalationConfigSchema = z
  .object({
    stages: z.array(escalationStageConfigSchema).max(20),
    rules: z.array(escalationRuleConfigSchema).max(50),
  })
  .superRefine((config, context) => {
    const stageKeys = new Set<string>()

    config.stages.forEach((stage, index) => {
      if (stageKeys.has(stage.key)) {
        context.addIssue({
          code: 'custom',
          path: ['stages', index, 'key'],
          message: 'duplicate_stage_key',
        })
      }

      stageKeys.add(stage.key)

      for (const required of ['de', 'en'] as const) {
        if ((stage.names[required] ?? '').trim() === '') {
          context.addIssue({
            code: 'custom',
            path: ['stages', index, 'names', required],
            message: 'required_locale',
          })
        }
      }
    })

    const ruleKeys = new Set<string>()

    config.rules.forEach((rule, index) => {
      if (ruleKeys.has(rule.key)) {
        context.addIssue({
          code: 'custom',
          path: ['rules', index, 'key'],
          message: 'duplicate_rule_key',
        })
      }

      ruleKeys.add(rule.key)

      if (rule.stageKey !== null && !stageKeys.has(rule.stageKey)) {
        context.addIssue({
          code: 'custom',
          path: ['rules', index, 'stageKey'],
          message: 'unknown_stage_key',
        })
      }
    })

    for (const index of escalationDuplicateStageRules(config.rules)) {
      context.addIssue({
        code: 'custom',
        path: ['rules', index, 'stageKey'],
        message: 'one_rule_per_stage',
      })
    }

    const checkCondition = (condition: EscalationCondition, path: (string | number)[]) => {
      if (escalationConditionDepth(condition) > 2) {
        context.addIssue({ code: 'custom', path, message: 'condition_too_deep' })
      }

      if (escalationConditionLeafCount(condition) > 20) {
        context.addIssue({ code: 'custom', path, message: 'condition_too_many_leaves' })
      }

      for (const conditionLeaf of escalationConditionLeaves(condition)) {
        const isList = Array.isArray(conditionLeaf.value)

        if (listOperator(conditionLeaf.operator) !== isList) {
          context.addIssue({
            code: 'custom',
            path,
            message: 'operator_value_mismatch',
          })
        }
      }
    }

    config.rules.forEach((rule, index) => {
      checkCondition(rule.condition, ['rules', index, 'condition'])

      rule.actions.forEach((action, actionIndex) => {
        checkCondition(action.condition, ['rules', index, 'actions', actionIndex, 'condition'])
      })
    })
  })

export type EscalationConfig = z.infer<typeof escalationConfigSchema>

/**
 * The facts of a ticket that a condition is evaluated against. They are
 * collected by the API; the evaluation itself is pure.
 */
export type EscalationFacts = {
  priority: string
  status: string
  source: string
  systemType: string | null
  objectExternalType: string | null
  assigned: boolean
  /**
   * The technician of the ticket as the reader sees it (§20.3, ADR-0089): the
   * id of the user the ticket is assigned to — but only where the reader is
   * that user. `null` means that a reader is known and is another user, the
   * absent fact means that no reader is known at all (the minute scan of the
   * escalation). The leaf `assignedToMe` never matches without the fact, so a
   * rule with the leaf fires through the press of the assigned technician and
   * through nothing else.
   */
  assignedUserId?: string | null
  deadlinePercent: number
  elapsedMinutes: number
  paused: boolean
  stageReached: readonly string[]
  /**
   * The wall clock `HH:MM` a `time_of_day` leaf is matched against (§7.4, WP-M14-41);
   * when it is absent, the current `Europe/Berlin` time is used.
   */
  timeOfDay?: string | null
  /**
   * The readiness pools with a reachable duty at the moment of the evaluation
   * (§7.4, ADR-0079): a confirmed shift that covers now and a technician who
   * fulfils the channel rule of the administration. A `shift` leaf matches a
   * pool of this list. Without the fact the leaf never matches — a rule that
   * asks for a reachable pool needs the readiness of the scan.
   */
  staffedPools?: readonly string[]
  /**
   * The minutes elapsed from every event of the ticket to now, pauses excluded
   * (ADR-0064, §7.4): the keys are the reference events `received_at`,
   * `review_started`, `work_order_set`, `offered`, `assigned`, `accepted`. A
   * `timer_expired` leaf compares the delay of the priority of the ticket
   * against this fact; without the fact the leaf never matches with `expired`.
   */
  sinceEvent?: Record<string, number>
}

const listValue = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((entry) => String(entry)) : [String(value)]

function evaluateLeaf(leaf: EscalationConditionLeaf, facts: EscalationFacts): boolean {
  switch (leaf.field) {
    case 'priority':
    case 'status':
    case 'source':
    case 'systemType': {
      const actual = facts[leaf.field] ?? ''

      if (leaf.operator === 'in') {
        return listValue(leaf.value).includes(actual)
      }

      if (leaf.operator === 'notIn') {
        return !listValue(leaf.value).includes(actual)
      }

      const equals = actual === leaf.value

      return leaf.operator === 'ne' ? !equals : equals
    }

    case 'objectExternalType': {
      const actual = (facts.objectExternalType ?? '').toLowerCase()

      if (leaf.operator === 'contains') {
        return actual.includes(String(leaf.value).toLowerCase())
      }

      const equals = actual === String(leaf.value).toLowerCase()

      return leaf.operator === 'ne' ? !equals : equals
    }

    case 'assigned':
    case 'paused': {
      const actual = facts[leaf.field]

      return leaf.operator === 'eq' ? actual === leaf.value : actual !== leaf.value
    }

    case 'assignedToMe': {
      const assigned = facts.assignedUserId

      // Without the reader the leaf never matches (§20.3): the minute scan of
      // the escalation knows no signed-in user, so a rule with the leaf fires
      // nothing there.
      if (assigned === undefined) {
        return false
      }

      // The fact carries the technician of the ticket where the reader is that
      // technician and `null` where the reader is another user.
      const actual = assigned !== null

      return leaf.operator === 'eq' ? actual === leaf.value : actual !== leaf.value
    }

    case 'deadlinePercent':
    case 'elapsedMinutes': {
      const actual = facts[leaf.field]

      switch (leaf.operator) {
        case 'gt':
          return actual > leaf.value
        case 'gte':
          return actual >= leaf.value
        case 'lt':
          return actual < leaf.value
        case 'lte':
          return actual <= leaf.value
        default:
          return actual === leaf.value
      }
    }

    case 'stageReached': {
      const reached = facts.stageReached

      if (leaf.operator === 'in') {
        return listValue(leaf.value).some((stage) => reached.includes(stage))
      }

      if (leaf.operator === 'notIn') {
        return !listValue(leaf.value).some((stage) => reached.includes(stage))
      }

      const contains = reached.includes(String(leaf.value))

      return leaf.operator === 'ne' ? !contains : contains
    }

    case 'time_of_day': {
      const minutes =
        facts.timeOfDay === undefined || facts.timeOfDay === null
          ? minutesOfDay(new Date())
          : wallClockMinutes(facts.timeOfDay)

      if (minutes === null) {
        return false
      }

      const within = listValue(leaf.value).some((interval) =>
        timeOfDayIntervalMatches(interval, minutes),
      )

      return leaf.operator === 'notIn' ? !within : within
    }

    case 'shift': {
      const staffed = facts.staffedPools

      // Without the readiness of the scan the leaf never matches: a rule that
      // asks for a staffed pool must not fire because nobody answered.
      if (staffed === undefined) {
        return false
      }

      const equals = staffed.includes(String(leaf.value))

      return leaf.operator === 'ne' ? !equals : equals
    }

    case 'timer_expired': {
      const value = leaf.value as EscalationTimerValue

      const expired =
        'percent' in value
          ? facts.deadlinePercent >= value.percent
          : facts.sinceEvent !== undefined &&
            (facts.sinceEvent[value.reference] ?? -1) >=
              ((value.minutes as Record<string, number>)[facts.priority] ?? value.minutes.normal)

      return leaf.operator === 'notExpired' ? !expired : expired
    }

    default:
      return false
  }
}

/**
 * Evaluates a condition against the facts of a ticket. An empty condition
 * matches — the rule then depends only on its trigger.
 */
export function evaluateEscalationCondition(
  condition: EscalationCondition | null | undefined,
  facts: EscalationFacts,
): boolean {
  if (condition === null || condition === undefined) {
    return true
  }

  if ('all' in condition) {
    return condition.all.every((child) => evaluateEscalationCondition(child, facts))
  }

  if ('any' in condition) {
    return condition.any.some((child) => evaluateEscalationCondition(child, facts))
  }

  return evaluateLeaf(condition, facts)
}

/**
 * The `timer_expired` leaves of a condition tree, in order (ADR-0064): the
 * engine takes the threshold of a rule from the leaves with `expired` — the
 * largest one wins — and the start of the wait of the stage otherwise (§7.7).
 */
export function escalationTimerLeaves(
  condition: EscalationCondition | null | undefined,
): readonly { operator: 'expired' | 'notExpired'; value: EscalationTimerValue }[] {
  if (condition === null || condition === undefined) {
    return []
  }

  return escalationConditionLeaves(condition).flatMap((entry) =>
    entry.field === 'timer_expired'
      ? [
          {
            operator: entry.operator as 'expired' | 'notExpired',
            value: entry.value as EscalationTimerValue,
          },
        ]
      : [],
  )
}

/**
 * The default chain of an installation with its names (§7.1, §7.11). The
 * first stage `new` is the arrival of the ticket: the workflow never reaches
 * it, so it hands its clock down to the stage `review` — the report.
 */
export const DEFAULT_WORKFLOW_ESCALATION_STAGES: readonly EscalationStageConfig[] = [
  {
    key: 'new',
    names: { de: 'Neu', en: 'New' },
    position: 1,
    active: true,
    predecessor: null,
    reachedBy: [],
  },
  {
    key: 'review',
    names: { de: 'Prüfung', en: 'Review' },
    position: 2,
    active: true,
    predecessor: 'new',
    reachedBy: ['review_started'],
  },
  {
    key: 'work_order',
    // The name of a stage is the name of its button in the ticket view
    // (§7.10): the button names the action the office takes, so the stage of
    // the work order reads „Auftrag anlegen“ and not „Auftrag angelegt“
    // (WP-M63-01).
    names: { de: 'Auftrag anlegen', en: 'Create work order' },
    position: 3,
    active: true,
    predecessor: 'review',
    reachedBy: ['work_order_set'],
  },
  {
    key: 'assignment',
    names: { de: 'Zuweisen', en: 'Assign' },
    position: 4,
    active: true,
    predecessor: 'work_order',
    reachedBy: ['assigned'],
  },
  {
    key: 'acceptance',
    names: { de: 'Angenommen', en: 'Accepted' },
    position: 5,
    active: true,
    predecessor: 'assignment',
    reachedBy: ['accepted'],
  },
  {
    key: 'acknowledgement',
    names: { de: 'Quittiert', en: 'Acknowledged' },
    position: 6,
    active: true,
    predecessor: 'acceptance',
    reachedBy: ['acknowledged'],
  },
  {
    // The refusal of the ticket is a stage like every other one (WP-M65-01):
    // its button „Ablehnen“ stands in the ticket view only because the
    // workflow defines it — the office renames, switches off or removes it in
    // the administration. Its rule shows the button while the ticket is
    // offered or assigned.
    key: 'decline',
    names: { de: 'Ablehnen', en: 'Decline' },
    position: 7,
    active: true,
    predecessor: 'assignment',
    reachedBy: ['declined'],
  },
]

/**
 * The workflow events a stage can name as its action (WP-M65-01): the press of
 * the button of the stage writes the event. The administration offers them in
 * this order; the chain validation checks the events against the code map of
 * the workflow (`tickets/workflow.ts`).
 */
export const ESCALATION_STAGE_EVENTS = [
  'review_started',
  'work_order_set',
  'assigned',
  'accepted',
  'declined',
  'acknowledged',
] as const

export type EscalationStageEvent = (typeof ESCALATION_STAGE_EVENTS)[number]

const evenMinutes = (value: number) => ({
  low: value,
  normal: value,
  high: value,
  critical: value,
})

/** The waiting clock of a default rule: a `timer_expired` leaf (ADR-0064, §7.2). */
const timer = (value: EscalationTimerValue): EscalationCondition => ({
  all: [{ field: 'timer_expired', operator: 'expired', value }],
})

/** A default rule: its stage, its timer, no actions (§7.2). */
const defaultRule = (
  key: string,
  stageKey: string | null,
  value: EscalationTimerValue,
): EscalationRuleConfig => ({
  key,
  stageKey,
  condition: timer(value),
  actions: [],
  active: true,
})

/**
 * The rules of a fresh installation (§7.2). The deadlines of ADR-0008 are the
 * seed — each one a `timer_expired` leaf of the condition of its rule, the
 * deadline rules the percent timers of 80 % and 100 % (ADR-0064); the
 * installation changes them in the administration.
 */
export const DEFAULT_WORKFLOW_ESCALATION_RULES: readonly EscalationRuleConfig[] = [
  defaultRule('new#1', 'new', {
    reference: 'received_at',
    minutes: { low: 15, normal: 15, high: 15, critical: 5 },
  }),
  defaultRule('review#1', 'review', {
    reference: 'received_at',
    minutes: { low: 15, normal: 15, high: 15, critical: 5 },
  }),
  defaultRule('work_order#1', 'work_order', {
    reference: 'review_started',
    minutes: evenMinutes(30),
  }),
  defaultRule('assignment#1', 'assignment', {
    reference: 'work_order_set',
    minutes: evenMinutes(30),
  }),
  defaultRule('acceptance#1', 'acceptance', {
    reference: 'offered',
    minutes: { low: 20, normal: 20, high: 20, critical: 10 },
  }),
  defaultRule('acknowledgement#1', 'acknowledgement', {
    reference: 'accepted',
    minutes: evenMinutes(60),
  }),
  {
    // The button „Ablehnen“ stands while the ticket is offered or assigned —
    // the statuses of the former hard-coded button (WP-M65-01).
    key: 'decline#1',
    stageKey: 'decline',
    condition: { all: [{ field: 'status', operator: 'in', value: ['OFFERED', 'ASSIGNED'] }] },
    actions: [],
    active: true,
  },
  defaultRule('deadline#1', null, { percent: 80 }),
  defaultRule('deadline#2', null, { percent: 100 }),
]
