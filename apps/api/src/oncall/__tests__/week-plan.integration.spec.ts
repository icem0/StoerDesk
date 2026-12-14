import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { oncallPools, oncallShifts } from '../../db/schema'
import { generateShifts } from '../service'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped week plan integration: ${testDatabase.reason}\n`)
}

/**
 * The plan of a pool is one shift per week (ADR-0080, WP-M53-13): the office
 * plan — Monday to Thursday 07:00–17:00 and Friday 07:00–12:00 — is one shift
 * from Monday 07:00 to Friday 12:00.
 */
describe.skipIf(testDatabase.status === 'unavailable')(
  'the plan of a pool is one shift per week (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })
    const from = new Date('2031-02-02T23:00:00.000Z')
    const to = new Date('2031-02-23T23:00:00.000Z')

    let poolId = ''

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })

      const [pool] = await db
        .insert(oncallPools)
        .values({
          name: 'Wochenplan',
          weeklyWindows: [
            { from_weekday: 1, to_weekday: 4, start: '07:00', end: '17:00' },
            { from_weekday: 5, to_weekday: 5, start: '07:00', end: '12:00' },
          ],
        })
        .returning({ id: oncallPools.id })

      poolId = pool!.id
    })

    afterAll(async () => {
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('creates one shift per week and nothing on a second run', async () => {
      const first = await generateShifts(db, { poolId, from, to })
      const second = await generateShifts(db, { poolId, from, to })

      expect(first).toEqual({ created: 3, skipped: 0, overlapping: 0 })
      expect(second).toEqual({ created: 0, skipped: 3, overlapping: 0 })

      const shifts = await db
        .select({ startsAt: oncallShifts.startsAt, endsAt: oncallShifts.endsAt })
        .from(oncallShifts)
        .where(eq(oncallShifts.poolId, poolId))

      expect(shifts).toHaveLength(3)
      // Monday 07:00 to Friday 12:00 in Berlin (winter time).
      expect(
        shifts.map((shift) => shift.startsAt.toISOString()).sort(),
      ).toEqual(['2031-02-03T06:00:00.000Z', '2031-02-10T06:00:00.000Z', '2031-02-17T06:00:00.000Z'])
      expect(shifts.every((shift) => shift.endsAt.getTime() - shift.startsAt.getTime() === (4 * 24 + 5) * 3600 * 1000)).toBe(true)
    })

    it('leaves a shift of the older plan as it is and adds the weekly shift next to it', async () => {
      const [old] = await db
        .insert(oncallShifts)
        .values({
          poolId,
          state: 'UNFILLED',
          startsAt: new Date('2031-03-03T06:00:00.000Z'),
          endsAt: new Date('2031-03-06T16:00:00.000Z'),
          weekdays: '1,2,3,4',
          dailyStart: '07:00',
          dailyEnd: '17:00',
        })
        .returning({ id: oncallShifts.id })

      const result = await generateShifts(db, {
        poolId,
        from: new Date('2031-03-02T23:00:00.000Z'),
        to: new Date('2031-03-09T23:00:00.000Z'),
      })

      expect(result.created).toBe(1)

      const [kept] = await db
        .select({ patternBlocks: oncallShifts.patternBlocks, weekdays: oncallShifts.weekdays })
        .from(oncallShifts)
        .where(eq(oncallShifts.id, old!.id))

      expect(kept).toEqual({ patternBlocks: null, weekdays: '1,2,3,4' })
    })
  },
)
