import { getTableConfig, PgTable } from 'drizzle-orm/pg-core'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import * as schema from '../schema'
import { migrationsFolder, openTestDatabase } from './helpers/testDatabase'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped the time zones of the timestamps: ${testDatabase.reason}\n`)
}

/**
 * Every timestamp column of the database has the zone the schema reads it with
 * (WP-M60-05).
 *
 * Migration 0060 created `notification_accounts.verified_at` as `timestamp`
 * while `schema.ts` declared `timestamptz`. The API writes UTC instants, so in
 * a process that runs in Europe/Berlin the value came back one or two hours
 * early — and CI, which runs in UTC, never saw it. This guard compares each
 * timestamp column of the migrated database with the declaration of the schema,
 * so a raw migration can no longer drift from it unnoticed.
 */
describe.skipIf(testDatabase.status === 'unavailable')('the zones of the timestamps (integration)', () => {
  const url = testDatabase.status === 'available' ? testDatabase.url : ''
  const client = postgres(url, { max: 2 })
  const db = drizzle(client)

  beforeAll(async () => {
    await migrate(db, { migrationsFolder })
  })

  afterAll(async () => {
    await client.end({ timeout: 2 })

    if (testDatabase.status === 'available') {
      await testDatabase.close()
    }
  })

  it('stores every timestamp with the zone the schema declares', async () => {
    const rows = await client<{ table_name: string; column_name: string; data_type: string }[]>`
      select table_name, column_name, data_type from information_schema.columns
      where table_schema = 'public'
        and data_type in ('timestamp with time zone', 'timestamp without time zone')
    `
    const inDatabase = new Map(rows.map((row) => [`${row.table_name}.${row.column_name}`, row.data_type]))
    const drift: string[] = []

    for (const value of Object.values(schema)) {
      if (!(value instanceof PgTable)) continue

      const config = getTableConfig(value)

      for (const column of config.columns) {
        if (column.columnType !== 'PgTimestamp' && column.columnType !== 'PgTimestampString') continue

        const declared = (column as unknown as { withTimezone: boolean }).withTimezone
          ? 'timestamp with time zone'
          : 'timestamp without time zone'
        const actual = inDatabase.get(`${config.name}.${column.name}`)

        if (actual !== undefined && actual !== declared) {
          drift.push(`${config.name}.${column.name}: schema ${declared}, database ${actual}`)
        }
      }
    }

    expect(drift).toEqual([])
  })
})
