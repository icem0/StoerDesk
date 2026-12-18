import { eq } from 'drizzle-orm'
import { denyPermission } from '../../db/__tests__/helpers/customRole'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped shift list phone integration: ${testDatabase.reason}\n`)
}

const { oncallPools, oncallShifts, roles, userRoles, users } = schema

/**
 * The calendar names the mobile number (ADR-0079, WP-M53-12): the shift list
 * answers it only to a role with `oncall.read_names`.
 */
describe.skipIf(testDatabase.status === 'unavailable')(
  'the shift list answers the mobile number with the right to the names (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let adminCookie = ''
    let officeCookie = ''
    const from = '2033-03-01T00:00:00.000Z'
    const to = '2033-03-08T00:00:00.000Z'

    async function user(email: string, role: string, mobilePhone: string | null = null) {
      const [row] = await db
        .insert(users)
        .values({ email, passwordHash: 'no-login-for-route-user', mobilePhone })
        .returning({ id: users.id })
      const [roleRow] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, role))

      await db.insert(userRoles).values({ userId: row!.id, roleId: roleRow!.id })

      return row!.id
    }

    function list(cookie: string) {
      return app
        .inject({
          method: 'GET',
          url: `/api/v1/oncall/shifts?from=${from}&to=${to}`,
          headers: { cookie },
        })
        .then((response) => response.json<{ shifts: { technician: Record<string, unknown> | null }[] }>())
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      const admin = await user('phone-list-admin@example.org', 'admin')
      const office = await user('phone-list-office@example.org', 'office')
      const tech = await user('phone-list-tech@example.org', 'oncall', '+49 30 23125 021')

      const [pool] = await db.insert(oncallPools).values({ name: 'Telefonliste' }).returning({ id: oncallPools.id })

      await db.insert(oncallShifts).values({
        poolId: pool!.id,
        userId: tech,
        state: 'CONFIRMED',
        startsAt: new Date('2033-03-02T06:00:00.000Z'),
        endsAt: new Date('2033-03-02T16:00:00.000Z'),
      })

      adminCookie = `session=${(await createSession(db, admin, 1)).token}`
      // The distribution reads the names by default; this colleague is denied them.
      await denyPermission(db, office, 'oncall.read_names')
      officeCookie = `session=${(await createSession(db, office, 1)).token}`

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

    it('answers the number to a role with the right to the names', async () => {
      const body = await list(adminCookie)

      expect(body.shifts[0]?.technician?.['mobilePhone']).toBe('+49 30 23125 021')
    })

    it('leaves the number out for a role without it', async () => {
      const body = await list(officeCookie)

      expect(body.shifts[0]?.technician).not.toBeNull()
      expect(body.shifts[0]?.technician?.['mobilePhone']).toBeUndefined()
    })
  },
)
