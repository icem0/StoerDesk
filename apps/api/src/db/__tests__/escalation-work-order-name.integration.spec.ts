import { eq } from 'drizzle-orm'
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
 * The name of the stage of the work order (WP-M63-01,
 * `specs/07-escalation.md` §7.10): the button of the stage in the ticket view
 * carries the name of the stage, so the name reads as the action the office
 * takes. The test seeds a chain, puts the former default name into the stage
 * and runs the statements of the migration `0097_escalation_work_order_name.sql`.
 * A name the office chose stays as it is.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped work order name migration integration: ${testDatabase.reason}\n`)
}

const { escalationStages } = schema

describe.skipIf(testDatabase.status === 'unavailable')(
  'the name of the work order stage (integration)',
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

    async function nameOfStage(): Promise<unknown> {
      const [stage] = await db
        .select({ names: escalationStages.names })
        .from(escalationStages)
        .where(eq(escalationStages.key, 'work_order'))
        .limit(1)

      return stage?.names
    }

    it('names the stage of the work order as the action', async () => {
      await db
        .update(escalationStages)
        .set({ names: { de: 'Auftrag angelegt', en: 'Work order created' } })
        .where(eq(escalationStages.key, 'work_order'))

      await runMigration(db, '0097_escalation_work_order_name.sql')

      expect(await nameOfStage()).toEqual({ de: 'Auftrag anlegen', en: 'Create work order' })
    })

    it('keeps a name the office chose', async () => {
      await db
        .update(escalationStages)
        .set({ names: { de: 'Reparatur', en: 'Repair' } })
        .where(eq(escalationStages.key, 'work_order'))

      await runMigration(db, '0097_escalation_work_order_name.sql')

      expect(await nameOfStage()).toEqual({ de: 'Reparatur', en: 'Repair' })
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
