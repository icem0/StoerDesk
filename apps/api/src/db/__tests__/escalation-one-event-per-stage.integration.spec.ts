import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../__tests__/helpers/testDatabase'
import * as schema from '../schema'
import { seedEscalation } from '../seed-escalation'

/**
 * A stage reaches one event (WP-M52-06): the migration
 * `0086_one_event_per_stage.sql` keeps the first event of a stage that still
 * names several and changes nothing else.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped one event per stage migration integration: ${testDatabase.reason}\n`)
}

const { escalationStages } = schema

describe.skipIf(testDatabase.status === 'unavailable')(
  'the migration of one event per stage (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedEscalation(db)

      await db
        .update(escalationStages)
        .set({ reachedBy: ['assigned', 'offered'] })
        .where(eq(escalationStages.key, 'assignment'))

      const sql = await readFile(path.join(migrationsFolder, '0086_one_event_per_stage.sql'), 'utf8')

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

    it('keeps the first event of a stage with two events', async () => {
      const [stage] = await db.select().from(escalationStages).where(eq(escalationStages.key, 'assignment'))

      expect(stage?.reachedBy).toEqual(['assigned'])
    })

    it('leaves the stages with one event or none as they are', async () => {
      const [review] = await db.select().from(escalationStages).where(eq(escalationStages.key, 'review'))

      expect(review?.reachedBy).toEqual(['review_started'])
    })
  },
)
