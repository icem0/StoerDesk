import { eq, inArray } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../__tests__/helpers/testDatabase'
import * as schema from '../schema'
import { seedEscalation } from '../seed-escalation'

/**
 * The migration `0101_status_change_names_a_status.sql` (WP-M67-01): a
 * `status_change` action that named a workflow stage takes the status the event
 * of the stage sets, an action that names both keeps its status, and an action
 * whose stage reaches no workflow event is removed.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped status change migration: ${testDatabase.reason}\n`)
}

const { escalationActions, escalationRules } = schema

describe.skipIf(testDatabase.status === 'unavailable')(
  'the status change names a status migration (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedEscalation(db)
    })

    afterAll(async () => {
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('moves the stage target of a status change to the status of its stage', async () => {
      const [rule] = await db
        .select({ key: escalationRules.key })
        .from(escalationRules)
        .where(eq(escalationRules.stageKey, 'review'))
        .limit(1)

      expect(rule).toBeDefined()

      const keys = ['m101_stage', 'm101_both', 'm101_none']

      await db.insert(escalationActions).values([
        {
          key: 'm101_stage',
          ruleKey: rule!.key,
          type: 'status_change',
          config: { toStage: 'work_order' },
          condition: { all: [] },
          position: 90,
        },
        {
          key: 'm101_both',
          ruleKey: rule!.key,
          type: 'status_change',
          config: { toStatus: 'CLOSED', toStage: 'work_order' },
          condition: { all: [] },
          position: 91,
        },
        {
          key: 'm101_none',
          ruleKey: rule!.key,
          type: 'status_change',
          config: { toStage: 'gone' },
          condition: { all: [] },
          position: 92,
        },
      ])

      await runMigration(db, '0101_status_change_names_a_status.sql')

      const rows = await db
        .select({ key: escalationActions.key, config: escalationActions.config })
        .from(escalationActions)
        .where(inArray(escalationActions.key, keys))
      const configOf = new Map(rows.map((row) => [row.key, row.config]))

      expect(configOf.get('m101_stage')).toEqual({ toStatus: 'WORK_ORDER_CREATED' })
      expect(configOf.get('m101_both')).toEqual({ toStatus: 'CLOSED' })
      expect(configOf.has('m101_none')).toBe(false)

      await db.delete(escalationActions).where(inArray(escalationActions.key, keys))
    })
  },
)

/** Runs the statements of one migration file on the database. */
async function runMigration(db: ReturnType<typeof drizzle>, name: string): Promise<void> {
  const file = path.join(migrationsFolder, name)
  const sql = await readFile(file, 'utf8')

  for (const statement of sql.split('--> statement-breakpoint')) {
    const trimmed = statement.trim()

    if (trimmed !== '') {
      await db.execute(trimmed)
    }
  }
}
