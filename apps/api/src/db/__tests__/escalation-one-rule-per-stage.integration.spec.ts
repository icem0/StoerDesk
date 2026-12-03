import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../__tests__/helpers/testDatabase'
import * as schema from '../schema'
import { seedEscalation } from '../seed-escalation'

/**
 * A stage has exactly one rule (WP-M52-04, `specs/07-escalation.md` §7.11): the
 * migration `0082_one_rule_per_stage.sql` merges the rules of a stage into the
 * first one, gives a stage without a rule its empty rule and puts a unique
 * index on `stage_key`. The test builds the state before the migration, runs
 * the statements of the migration and proves the result.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped one rule per stage migration integration: ${testDatabase.reason}\n`)
}

const { escalationActions, escalationRules } = schema

const priority = { field: 'priority', operator: 'eq', value: 'high' }
const paused = { field: 'paused', operator: 'eq', value: false }

describe.skipIf(testDatabase.status === 'unavailable')(
  'the migration of one rule per stage (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedEscalation(db)

      // The state before the migration: no unique index, several rules on one
      // stage, a stage without a rule.
      await client.unsafe('DROP INDEX "escalation_rules_stage_key_unique"')
      await db.delete(escalationRules).where(eq(escalationRules.stageKey, 'acknowledgement'))

      await db.insert(escalationRules).values([
        { key: 'review#2', stageKey: 'review', condition: { all: [priority] }, position: 90, active: true },
        { key: 'review#3', stageKey: 'review', condition: { all: [priority] }, position: 91, active: false },
        { key: 'review#4', stageKey: 'review', condition: { all: [] }, position: 92, active: true },
      ])
      await db.insert(escalationActions).values([
        { key: 'review#2#1', ruleKey: 'review#2', type: 'history', config: { text: 'a' }, condition: { all: [paused] }, position: 0 },
        { key: 'review#2#2', ruleKey: 'review#2', type: 'history', config: { text: 'b' }, condition: { all: [] }, position: 1 },
        { key: 'review#3#1', ruleKey: 'review#3', type: 'history', config: { text: 'inactive' }, condition: { all: [] }, position: 0 },
        { key: 'review#4#1', ruleKey: 'review#4', type: 'history', config: { text: 'c' }, condition: { all: [paused] }, position: 0 },
      ])

      const sql = await readFile(path.join(migrationsFolder, '0082_one_rule_per_stage.sql'), 'utf8')

      for (const statement of sql.split('--> statement-breakpoint')) {
        await client.unsafe(statement)
      }
    })

    afterAll(async () => {
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('keeps the first rule of the stage and moves the actions of the active ones into it', async () => {
      const rules = await db.select().from(escalationRules).where(eq(escalationRules.stageKey, 'review'))

      expect(rules.map((rule) => rule.key)).toEqual(['review#1'])

      const actions = await db
        .select()
        .from(escalationActions)
        .where(eq(escalationActions.ruleKey, 'review#1'))

      expect(actions.sort((a, b) => a.position - b.position).map((action) => (action.config as { text: string }).text)).toEqual(['a', 'b', 'c'])
      expect(new Set(actions.map((action) => action.key)).size).toBe(actions.length)
    })

    it('adds the condition of a moved rule to the condition of its action', async () => {
      const actions = await db
        .select()
        .from(escalationActions)
        .where(eq(escalationActions.ruleKey, 'review#1'))
      const byText = Object.fromEntries(
        actions.map((action) => [(action.config as { text: string }).text, action.condition]),
      )

      // rule condition (priority) + action condition (paused) joined in one list
      expect(byText['a']).toEqual({ all: [priority, paused] })
      // the rule condition alone when the action has none
      expect(byText['b']).toEqual({ all: [priority] })
      // an empty rule condition leaves the action condition as it is
      expect(byText['c']).toEqual({ all: [paused] })
    })

    it('drops an inactive further rule with its actions', async () => {
      const left = await db
        .select()
        .from(escalationActions)
        .where(and(eq(escalationActions.type, 'history'), eq(escalationActions.ruleKey, 'review#3')))

      expect(left).toEqual([])
    })

    it('gives a stage without a rule its empty inactive rule', async () => {
      const [rule] = await db
        .select()
        .from(escalationRules)
        .where(eq(escalationRules.stageKey, 'acknowledgement'))

      expect(rule).toMatchObject({ key: 'acknowledgement#1', condition: { all: [] }, active: false })
    })

    it('refuses a second rule of a stage afterwards, but not rules without a stage', async () => {
      await expect(
        db.insert(escalationRules).values({ key: 'review#9', stageKey: 'review', position: 99 }),
      ).rejects.toThrow()

      await expect(
        db.insert(escalationRules).values([
          { key: 'deadline#7', stageKey: null, position: 98 },
          { key: 'deadline#8', stageKey: null, position: 99 },
        ]),
      ).resolves.toBeDefined()
    })
  },
)
