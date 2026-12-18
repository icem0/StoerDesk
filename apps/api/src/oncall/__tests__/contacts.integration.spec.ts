import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { oncallPools, oncallShifts } from '../../db/schema'
import {
  denyPermission,
} from '../../db/__tests__/helpers/customRole'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped on-call contacts integration: ${testDatabase.reason}\n`)
}

const { roles, userRoles, users } = schema

function onlyRow<T>(rows: T[], what: string): T {
  const [row] = rows

  if (!row) {
    throw new Error(`expected one ${what}`)
  }

  return row
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the shift names its contacts (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let adminId = ''
    let techId = ''
    let otherId = ''
    let strangerId = ''
    let poolId = ''
    let electricPoolId = ''
    const cookies: Record<'admin' | 'tech' | 'other' | 'stranger', string> = {
      admin: '',
      tech: '',
      other: '',
      stranger: '',
    }

    async function userIdFor(email: string): Promise<string> {
      const inserted = await db
        .insert(users)
        .values({ email, passwordHash: 'no-login-for-route-user' })
        .returning({ id: users.id })

      return onlyRow(inserted, `user ${email}`).id
    }

    async function roleIdFor(key: string): Promise<string> {
      return onlyRow(await db.select({ id: roles.id }).from(roles).where(eq(roles.key, key)), key)
        .id
    }

    async function sessionCookieFor(userId: string): Promise<string> {
      const session = await createSession(db, userId, 1)

      return `session=${session.token}`
    }

    const HOUR = 60 * 60 * 1000
    const base = Date.now() + 10 * 24 * HOUR

    async function shift(pool: string, fromH: number, toH: number, userId: string | null, state: string) {
      const [row] = await db
        .insert(oncallShifts)
        .values({
          poolId: pool,
          userId,
          state,
          startsAt: new Date(base + fromH * HOUR),
          endsAt: new Date(base + toH * HOUR),
        })
        .returning({ id: oncallShifts.id })

      return row!.id
    }

    function contactsOf(cookie: string, shiftId: string) {
      return app.inject({
        method: 'GET',
        url: `/api/v1/oncall/shifts/${shiftId}/contacts`,
        headers: { cookie },
      })
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      adminId = await userIdFor('admin-contacts@example.org')
      techId = await userIdFor('tech-contacts@example.org')
      otherId = await userIdFor('other-contacts@example.org')
      strangerId = await userIdFor('office-contacts@example.org')

      await db
        .update(users)
        .set({ givenName: 'Erika', familyName: 'Verwaltung', mobilePhone: '+49 30 23125 001' })
        .where(eq(users.id, techId))
      await db
        .update(users)
        .set({ givenName: 'Max', familyName: 'Elektro', mobilePhone: '+49 30 23125 002' })
        .where(eq(users.id, otherId))

      await db.insert(userRoles).values([
        { userId: adminId, roleId: await roleIdFor('admin') },
        { userId: techId, roleId: await roleIdFor('oncall') },
        { userId: otherId, roleId: await roleIdFor('oncall') },
        { userId: strangerId, roleId: await roleIdFor('office') },
      ])

      // The distribution reads the names by default; this colleague is denied them.
      await denyPermission(db, strangerId, 'oncall.read_names')

      const pools = await db
        .insert(oncallPools)
        .values([{ name: 'Verwaltung Kontakte' }, { name: 'Elektro Kontakte' }])
        .returning({ id: oncallPools.id })

      poolId = pools[0]!.id
      electricPoolId = pools[1]!.id

      cookies['admin'] = await sessionCookieFor(adminId)
      cookies['stranger'] = await sessionCookieFor(strangerId)

      process.env.DATABASE_URL = url
      process.env.NODE_ENV = 'test'
      process.env.API_LOG_LEVEL = 'silent'
      process.env.RATE_LIMIT_MAX = '10000'

      app = await buildServer()
    })

    afterAll(async () => {
      await app.close()
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('names the technician and the overlapping shifts with their numbers', async () => {
      const own = await shift(poolId, 0, 10, techId, 'CONFIRMED')
      const overlapping = await shift(electricPoolId, 8, 20, otherId, 'PLANNED')
      // touches the end only: no overlap
      await shift(electricPoolId, 10, 12, otherId, 'CONFIRMED')
      // overlaps, but the technician declined
      await shift(electricPoolId, 2, 4, otherId, 'DECLINED')

      const response = await contactsOf(cookies['admin'], own)

      expect(response.statusCode).toBe(200)

      const body = response.json<{
        technician: { mobilePhone: string | null; familyName: string } | null
        overlapping: { id: string; poolName: string; technician: { mobilePhone: string | null } }[]
      }>()

      expect(body.technician).toMatchObject({ familyName: 'Verwaltung', mobilePhone: '+49 30 23125 001' })
      expect(body.overlapping.map((entry) => entry.id)).toEqual([overlapping])
      expect(body.overlapping[0]).toMatchObject({
        poolName: 'Elektro Kontakte',
        technician: { mobilePhone: '+49 30 23125 002' },
      })
    })

    it('names nobody for a shift without a technician', async () => {
      const open = await shift(poolId, 100, 110, null, 'UNFILLED')

      const body = (await contactsOf(cookies['admin'], open)).json<{ technician: unknown }>()

      expect(body.technician).toBeNull()
    })

    it('refuses a role without the right to the names', async () => {
      const own = await shift(poolId, 200, 210, techId, 'CONFIRMED')

      const refused = await contactsOf(cookies['stranger'], own)

      expect(refused.statusCode).toBe(403)
    })
  },
)
