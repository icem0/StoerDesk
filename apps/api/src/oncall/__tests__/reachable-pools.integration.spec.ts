import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { notificationAccounts, oncallPools, oncallShifts, users } from '../../db/schema'
import { storeChannelPolicy } from '../../settings/notifications'
import { resolveReachablePoolIds } from '../coupling'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped reachable pools integration: ${testDatabase.reason}\n`)
}

const HOUR = 60 * 60 * 1000

/**
 * The condition „Bereitschafts-Schicht“ means a reachable duty (ADR-0079): a
 * confirmed shift that covers the moment and a technician who fulfils the
 * channel rule of the administration and has a confirmed channel.
 */
describe.skipIf(testDatabase.status === 'unavailable')(
  'the readiness shift condition means a reachable duty (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })
    // A Wednesday 10:00 in Berlin (09:00 UTC in winter).
    const at = new Date('2031-01-15T09:00:00.000Z')

    let withChannel = ''
    let withoutChannel = ''
    let mailOnly = ''

    async function user(email: string): Promise<string> {
      const [row] = await db
        .insert(users)
        .values({ email, passwordHash: 'no-login-for-route-user' })
        .returning({ id: users.id })

      return row!.id
    }

    async function pool(name: string): Promise<string> {
      const [row] = await db.insert(oncallPools).values({ name }).returning({ id: oncallPools.id })

      return row!.id
    }

    async function shift(
      poolId: string,
      userId: string | null,
      state: string,
      pattern: { weekdays: string; dailyStart: string; dailyEnd: string } | null = null,
    ) {
      await db.insert(oncallShifts).values({
        poolId,
        userId,
        state,
        startsAt: new Date(at.getTime() - 48 * HOUR),
        endsAt: new Date(at.getTime() + 48 * HOUR),
        ...(pattern ?? {}),
      })
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })

      withChannel = await user('reach-telegram@example.org')
      withoutChannel = await user('reach-none@example.org')
      mailOnly = await user('reach-mail@example.org')

      await db.insert(notificationAccounts).values([
        { userId: withChannel, channel: 'telegram', externalId: '-555000901', verifiedAt: new Date() },
        { userId: mailOnly, channel: 'email', externalId: 'reach-mail@example.org', verifiedAt: new Date() },
      ])
    })

    beforeEach(async () => {
      await storeChannelPolicy(db, { requiredChannels: [], minimumChannelCount: 0 })
    })

    afterAll(async () => {
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('counts a confirmed shift of now with a technician who has a channel', async () => {
      const id = await pool('Erreichbar bestätigt')

      await shift(id, withChannel, 'CONFIRMED')

      expect(await resolveReachablePoolIds(db, at)).toContain(id)
    })

    it('does not count a planned, a swapped or an unstaffed shift', async () => {
      const planned = await pool('Erreichbar geplant')
      const swapped = await pool('Erreichbar Tausch')
      const unstaffed = await pool('Erreichbar unbesetzt')

      await shift(planned, withChannel, 'PLANNED')
      await shift(swapped, withChannel, 'SWAP_REQUESTED')
      await shift(unstaffed, null, 'UNFILLED')

      const reachable = await resolveReachablePoolIds(db, at)

      expect(reachable).not.toContain(planned)
      expect(reachable).not.toContain(swapped)
      expect(reachable).not.toContain(unstaffed)
    })

    it('does not count a confirmed shift outside its daily window', async () => {
      const id = await pool('Erreichbar Fenster')

      // Monday to Friday 13:00–17:00: Wednesday 10:00 lies outside.
      await shift(id, withChannel, 'CONFIRMED', {
        weekdays: '1,2,3,4,5',
        dailyStart: '13:00',
        dailyEnd: '17:00',
      })

      expect(await resolveReachablePoolIds(db, at)).not.toContain(id)
    })

    it('does not count a technician without any confirmed channel', async () => {
      const id = await pool('Erreichbar ohne Kanal')

      await shift(id, withoutChannel, 'CONFIRMED')

      expect(await resolveReachablePoolIds(db, at)).not.toContain(id)
    })

    it('follows the rule of the administration: a required channel that is missing', async () => {
      const id = await pool('Erreichbar Pflichtkanal')

      await shift(id, mailOnly, 'CONFIRMED')

      expect(await resolveReachablePoolIds(db, at)).toContain(id)

      await storeChannelPolicy(db, { requiredChannels: ['telegram'], minimumChannelCount: 1 })

      expect(await resolveReachablePoolIds(db, at)).not.toContain(id)
    })

    it('counts the Friday block of a weekly shift and not the time between the blocks (ADR-0080)', async () => {
      const id = await pool('Erreichbar Wochenschicht')
      // Monday to Thursday 07:00–17:00 and Friday 07:00–12:00 as one shift.
      const monday = new Date('2031-01-13T06:00:00.000Z')

      await db.insert(oncallShifts).values({
        poolId: id,
        userId: withChannel,
        state: 'CONFIRMED',
        startsAt: monday,
        endsAt: new Date('2031-01-17T11:00:00.000Z'),
        patternBlocks: [
          { weekdays: [1, 2, 3, 4], dailyStart: '07:00', dailyEnd: '17:00' },
          { weekdays: [5], dailyStart: '07:00', dailyEnd: '12:00' },
        ],
      })

      const wednesdayNight = new Date('2031-01-15T20:00:00.000Z')
      const fridayMorning = new Date('2031-01-17T09:00:00.000Z')
      const fridayAfternoon = new Date('2031-01-17T11:30:00.000Z')

      expect(await resolveReachablePoolIds(db, fridayMorning)).toContain(id)
      expect(await resolveReachablePoolIds(db, wednesdayNight)).not.toContain(id)
      expect(await resolveReachablePoolIds(db, fridayAfternoon)).not.toContain(id)
    })

    it('is enough with one reachable technician of two parallel shifts', async () => {
      const id = await pool('Erreichbar parallel')

      await shift(id, withoutChannel, 'CONFIRMED')
      await db.insert(oncallShifts).values({
        poolId: id,
        userId: withChannel,
        state: 'CONFIRMED',
        startsAt: new Date(at.getTime() - 48 * HOUR),
        endsAt: new Date(at.getTime() + 48 * HOUR),
        slot: 1,
      })

      expect(await resolveReachablePoolIds(db, at)).toContain(id)
    })
  },
)
