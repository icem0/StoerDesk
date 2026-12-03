import {
  escalationActionKey,
  escalationConfigSchema,
  escalationRuleConfigSchema,
  escalationRuleKey,
  escalationStageConfigSchema,
  ESCALATION_DEADLINE_ROOT,
  type EscalationConfig,
  type EscalationRuleConfig,
  type EscalationStageConfig,
} from '@stoerdesk/shared'
import { z } from 'zod'

/**
 * Export and import of the escalation configuration (`/admin/workflow`).
 *
 * The file carries the stages and the rules of the instance. An import
 * **merges** into the configuration — it never replaces it: a stage whose key
 * exists stays as it is, a new stage is added; a rule that the instance holds
 * already (same stage, condition, actions and flag) is skipped, any other rule
 * is appended to the end of its stage. The keys of rules and actions are
 * numbered by the server on save, so the merge only needs keys that are
 * unique. A reference to something the instance does not have (a stage, a
 * webhook, a pool, a group, a user, a status) is a problem that blocks the
 * import — the preview names it, nothing is saved.
 */

export const ESCALATION_EXPORT_FORMAT = 'stoerdesk-escalation'
export const ESCALATION_EXPORT_VERSION = 1

const exportFileSchema = z.object({
  format: z.literal(ESCALATION_EXPORT_FORMAT),
  version: z.literal(ESCALATION_EXPORT_VERSION),
  stages: z.array(escalationStageConfigSchema).max(20),
  rules: z.array(escalationRuleConfigSchema).max(50),
})

/** The ids the instance knows; `null` means the list could not be read. */
export type TransferReferences = {
  webhooks: ReadonlySet<string> | null
  pools: ReadonlySet<string> | null
  groups: ReadonlySet<string> | null
  users: ReadonlySet<string> | null
  statuses: ReadonlySet<string> | null
}

export type TransferProblem = {
  code:
    | 'unknown_stage'
    | 'unknown_webhook'
    | 'unknown_pool'
    | 'unknown_group'
    | 'unknown_user'
    | 'unknown_status'
    | 'unverifiable'
    | 'too_many_stages'
    | 'too_many_rules'
    | 'invalid_result'
  /** The thing that is missing — a key or an id; empty for a general problem. */
  subject: string
}

export type TransferPlan = {
  config: EscalationConfig
  stagesAdded: string[]
  stagesKept: string[]
  rulesAdded: number
  rulesSkipped: number
  problems: TransferProblem[]
}

export function buildExport(config: EscalationConfig): string {
  return `${JSON.stringify(
    {
      format: ESCALATION_EXPORT_FORMAT,
      version: ESCALATION_EXPORT_VERSION,
      stages: config.stages,
      rules: config.rules,
    },
    null,
    2,
  )}\n`
}

/** Reads the file; `null` when it is not a valid export of this format. */
export function parseImport(
  text: string,
): { stages: EscalationStageConfig[]; rules: EscalationRuleConfig[] } | null {
  let raw: unknown

  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }

  const parsed = exportFileSchema.safeParse(raw)

  return parsed.success ? { stages: parsed.data.stages, rules: parsed.data.rules } : null
}

/** The content of a rule without the keys the server numbers. */
function fingerprint(rule: EscalationRuleConfig): string {
  return JSON.stringify({
    stageKey: rule.stageKey,
    condition: rule.condition,
    active: rule.active,
    actions: rule.actions.map((action) => {
      const copy: Record<string, unknown> = { ...action }

      delete copy['key']

      return copy
    }),
  })
}

function referencesOf(rule: EscalationRuleConfig) {
  const found: { kind: 'webhook' | 'pool' | 'group' | 'user' | 'status'; id: string }[] = []

  for (const action of rule.actions) {
    if (action.type === 'webhook') {
      for (const id of action.endpointIds) found.push({ kind: 'webhook', id })
    }

    if (action.type === 'status_change' && action.toStatus !== undefined) {
      found.push({ kind: 'status', id: action.toStatus })
    }

    if (action.type === 'offer' || action.type === 'assign') {
      found.push({ kind: action.target.kind, id: action.target.id })
    }

    if (action.type === 'notify' && action.target !== undefined && 'id' in action.target) {
      found.push({ kind: action.target.kind, id: action.target.id })
    }
  }

  return found
}

export function planImport(
  current: EscalationConfig,
  imported: { stages: EscalationStageConfig[]; rules: EscalationRuleConfig[] },
  references: TransferReferences,
): TransferPlan {
  const problems: TransferProblem[] = []
  const known = new Set(current.stages.map((stage) => stage.key))
  const stagesAdded: string[] = []
  const stagesKept: string[] = []
  const stages = [...current.stages]
  let position = Math.max(0, ...current.stages.map((stage) => stage.position))

  for (const stage of imported.stages) {
    if (known.has(stage.key)) {
      stagesKept.push(stage.key)
      continue
    }

    position += 1
    known.add(stage.key)
    stagesAdded.push(stage.key)
    stages.push({ ...stage, position })
  }

  if (stages.length > 20 || position > 20) {
    problems.push({ code: 'too_many_stages', subject: '' })
  }

  for (const stage of stages) {
    if (stage.predecessor !== null && !known.has(stage.predecessor)) {
      problems.push({ code: 'unknown_stage', subject: stage.predecessor })
    }
  }

  const rules = [...current.rules]
  const existing = new Set(current.rules.map(fingerprint))
  const counters = new Map<string, number>()

  for (const rule of current.rules) {
    const group = rule.stageKey ?? ESCALATION_DEADLINE_ROOT

    counters.set(group, (counters.get(group) ?? 0) + 1)
  }

  let rulesAdded = 0
  let rulesSkipped = 0

  // A stage has exactly one rule (WP-M52-04): the rule of a stage that already
  // has one is skipped, the first rule of a new stage becomes its rule.
  const stagesWithRule = new Set(
    current.rules.flatMap((rule) => (rule.stageKey === null ? [] : [rule.stageKey])),
  )

  for (const rule of imported.rules) {
    if (
      existing.has(fingerprint(rule)) ||
      (rule.stageKey !== null && stagesWithRule.has(rule.stageKey))
    ) {
      rulesSkipped += 1
      continue
    }

    if (rule.stageKey !== null) {
      stagesWithRule.add(rule.stageKey)
    }

    if (rule.stageKey !== null && !known.has(rule.stageKey)) {
      problems.push({ code: 'unknown_stage', subject: rule.stageKey })
    }

    for (const reference of referencesOf(rule)) {
      const list =
        reference.kind === 'webhook'
          ? references.webhooks
          : reference.kind === 'pool'
            ? references.pools
            : reference.kind === 'group'
              ? references.groups
              : reference.kind === 'user'
                ? references.users
                : references.statuses

      if (list === null) {
        problems.push({ code: 'unverifiable', subject: reference.kind })
      } else if (!list.has(reference.id)) {
        problems.push({
          code: `unknown_${reference.kind}` as TransferProblem['code'],
          subject: reference.id,
        })
      }
    }

    const group = rule.stageKey ?? ESCALATION_DEADLINE_ROOT
    const number = (counters.get(group) ?? 0) + 1

    counters.set(group, number)

    const key = escalationRuleKey(rule.stageKey, number)

    rules.push({
      ...rule,
      key,
      actions: rule.actions.map((action, index) => ({
        ...action,
        key: escalationActionKey(key, index + 1),
      })) as EscalationRuleConfig['actions'],
    })
    existing.add(fingerprint(rule))
    rulesAdded += 1
  }

  if (rules.length > 50) {
    problems.push({ code: 'too_many_rules', subject: '' })
  }

  const config = { stages, rules }

  if (problems.length === 0 && !escalationConfigSchema.safeParse(config).success) {
    problems.push({ code: 'invalid_result', subject: '' })
  }

  const unique = new Map(problems.map((problem) => [`${problem.code}:${problem.subject}`, problem]))

  return {
    config,
    stagesAdded,
    stagesKept,
    rulesAdded,
    rulesSkipped,
    problems: [...unique.values()],
  }
}
