import { describe, expect, it } from 'vitest'
import type { EscalationConfig, EscalationRuleConfig } from '@stoerdesk/shared'

import {
  buildExport,
  parseImport,
  planImport,
  type TransferReferences,
} from '../escalation-transfer'

const condition = {
  field: 'status',
  operator: 'eq',
  value: 'NEW',
} as unknown as EscalationRuleConfig['condition']
const WEBHOOK = '11111111-1111-4111-8111-111111111111'

function stage(key: string, position: number, predecessor: string | null) {
  return { key, names: { de: key, en: key }, position, active: true, predecessor, reachedBy: [] }
}

function rule(key: string, stageKey: string | null, text: string): EscalationRuleConfig {
  return {
    key,
    stageKey,
    condition,
    active: true,
    actions: [{ key: `${key}#1`, type: 'history', text, condition }],
  } as EscalationRuleConfig
}

const refs: TransferReferences = {
  webhooks: new Set([WEBHOOK]),
  pools: new Set(),
  groups: new Set(),
  users: new Set(),
  statuses: new Set(['open']),
}

const current: EscalationConfig = {
  stages: [stage('new', 1, null), stage('review', 2, 'new')],
  rules: [rule('new#1', 'new', 'a')],
}

describe('escalation export and import', () => {
  it('round-trips an export', () => {
    expect(parseImport(buildExport(current))).toEqual(current)
  })

  it('rejects a file of another format', () => {
    expect(parseImport('{"stages":[],"rules":[]}')).toBeNull()
    expect(parseImport('not json')).toBeNull()
  })

  it('merges: keeps existing stages, adds new ones and appends new rules', () => {
    const plan = planImport(
      current,
      {
        stages: [stage('review', 9, 'new'), stage('night', 1, 'review')],
        rules: [rule('new#1', 'new', 'a'), rule('x#1', 'review', 'b'), rule('x#2', 'night', 'c')],
      },
      refs,
    )

    expect(plan.problems).toEqual([])
    expect(plan.stagesKept).toEqual(['review'])
    expect(plan.stagesAdded).toEqual(['night'])
    expect(plan.config.stages.map((entry) => [entry.key, entry.position])).toEqual([
      ['new', 1],
      ['review', 2],
      ['night', 3],
    ])
    // `review` has no rule yet, `new` has its one rule already (WP-M52-04).
    expect(plan.rulesSkipped).toBe(1)
    expect(plan.rulesAdded).toBe(2)
    expect(plan.config.rules.map((entry) => entry.key)).toEqual(['new#1', 'review#1', 'night#1'])
  })

  it('skips the second rule of a stage — a stage has exactly one rule (WP-M52-04)', () => {
    const plan = planImport(
      current,
      {
        stages: [],
        rules: [rule('x#1', 'new', 'b'), rule('y#1', 'review', 'c'), rule('y#2', 'review', 'd')],
      },
      refs,
    )

    expect(plan.rulesAdded).toBe(1)
    expect(plan.rulesSkipped).toBe(2)
    expect(plan.config.rules.map((entry) => entry.key)).toEqual(['new#1', 'review#1'])
  })

  it('blocks a rule that names a stage the instance does not have', () => {
    const plan = planImport(current, { stages: [], rules: [rule('g#1', 'ghost', 'z')] }, refs)

    expect(plan.problems).toContainEqual({ code: 'unknown_stage', subject: 'ghost' })
  })

  it('blocks a webhook that does not exist and an unreadable reference list', () => {
    const webhookRule = {
      ...rule('r#1', 'new', 'w'),
      actions: [
        {
          key: 'r#1#1',
          type: 'webhook',
          endpointIds: ['22222222-2222-4222-8222-222222222222'],
          condition,
        },
      ],
    } as EscalationRuleConfig

    // The rule of the stage `review` — the stage `new` has its one rule already.
    const reviewRule = { ...webhookRule, stageKey: 'review' } as EscalationRuleConfig

    expect(planImport(current, { stages: [], rules: [reviewRule] }, refs).problems).toEqual([
      { code: 'unknown_webhook', subject: '22222222-2222-4222-8222-222222222222' },
    ])
    expect(
      planImport(current, { stages: [], rules: [reviewRule] }, { ...refs, webhooks: null })
        .problems,
    ).toEqual([{ code: 'unverifiable', subject: 'webhook' }])
  })
})
