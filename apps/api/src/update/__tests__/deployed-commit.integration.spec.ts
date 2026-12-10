import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { readDeployedCommit, writeDeployedCommit } from '../deployed-commit'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped deployed commit integration: ${testDatabase.reason}\n`)
}

const SHA = 'a'.repeat(40)

describe.skipIf(testDatabase.status === 'unavailable')('deployed commit (integration)', () => {
  const url = testDatabase.status === 'available' ? testDatabase.url : ''
  const client = postgres(url, { max: 2 })
  const db = drizzle(client, { schema })

  beforeAll(async () => {
    await migrate(db, { migrationsFolder })
  })

  afterAll(async () => {
    await client.end()
  })

  it('names the ordered commit for a process that started after the order', async () => {
    const orderedAt = new Date('2026-12-10T08:00:00.000Z')
    await writeDeployedCommit(db, SHA, orderedAt)

    expect(await readDeployedCommit(db, orderedAt.getTime() + 1000)).toBe(SHA)
  })

  it('does not trust the order for a process that started before it (failed deployment)', async () => {
    const orderedAt = new Date('2026-12-10T08:00:00.000Z')
    await writeDeployedCommit(db, SHA, orderedAt)

    expect(await readDeployedCommit(db, orderedAt.getTime() - 1000)).toBeNull()
  })
})
