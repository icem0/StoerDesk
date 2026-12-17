import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { oncallPools } from '../../db/schema'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped parallel shifts integration: ${testDatabase.reason}\n`)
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
  'parallel shifts can be planned and keep their place (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let adminId = ''
    let techId = ''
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

    let parallelPoolId = ''
    let otherPoolId = ''

    function generate(pool: string) {
      return app.inject({
        method: 'POST',
        url: '/api/v1/oncall/shifts/generate',
        headers: { cookie: cookies['admin'] },
        payload: { poolId: pool, from: '2031-06-02T00:00:00Z', to: '2031-06-09T00:00:00Z' },
      })
    }

    async function listDay() {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/shifts?from=2031-06-02T00:00:00Z&to=2031-06-03T00:00:00Z',
        headers: { cookie: cookies['admin'] },
      })

      return response.json<{ shifts: { id: string; poolId: string }[] }>().shifts
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      adminId = await userIdFor('admin-parallel@example.org')
      techId = await userIdFor('tech-parallel@example.org')

      await db.insert(userRoles).values([
        { userId: adminId, roleId: await roleIdFor('admin') },
        { userId: techId, roleId: await roleIdFor('oncall') },
      ])

      const block = { from_weekday: 1, to_weekday: 4, start: '07:00', end: '17:00' }
      const pools = await db
        .insert(oncallPools)
        .values([
          // Two technicians of the same hours in one pool.
          { name: 'Verwaltung parallel', weeklyWindows: [block, block] },
          { name: 'Elektro parallel', weeklyWindows: [block] },
        ])
        .returning({ id: oncallPools.id })

      parallelPoolId = pools[0]!.id
      otherPoolId = pools[1]!.id

      cookies['admin'] = await sessionCookieFor(adminId)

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

    it('creates one shift of two equal blocks and nothing on a second run', async () => {
      // The plan of a pool is one shift per week (ADR-0080); equal blocks are one.
      expect((await generate(parallelPoolId)).json()).toEqual({ created: 1, skipped: 0, overlapping: 0 })
      expect((await generate(parallelPoolId)).json()).toEqual({ created: 0, skipped: 1, overlapping: 0 })
      expect((await generate(otherPoolId)).json()).toEqual({ created: 1, skipped: 0, overlapping: 0 })
    })

    it('creates a single parallel shift beside an existing one', async () => {
      // The parallel shifts of the same hours are created by hand (WP-M53-09).
      for (const pool of [otherPoolId, parallelPoolId]) {
        const created = await app.inject({
          method: 'POST',
          url: '/api/v1/oncall/shifts',
          headers: { cookie: cookies['admin'] },
          payload: {
            poolId: pool,
            startsAt: '2031-06-02T05:00:00.000Z',
            endsAt: '2031-06-05T15:00:00.000Z',
          },
        })

        expect(created.statusCode).toBe(201)
      }
    })

    it('answers the parallel shifts in a fixed order: start, pool name, slot', async () => {
      const first = await listDay()

      // Elektro before Verwaltung; the order does not move after a write.
      expect(first.map((shift) => shift.poolId)).toEqual([
        otherPoolId,
        otherPoolId,
        parallelPoolId,
        parallelPoolId,
      ])

      await app.inject({
        method: 'PATCH',
        url: `/api/v1/oncall/shifts/${first[3]!.id}`,
        headers: { cookie: cookies['admin'] },
        payload: { userId: techId, publish: true },
      })

      expect((await listDay()).map((shift) => shift.id)).toEqual(first.map((shift) => shift.id))
    })

    it('never refuses the same technician in two pools at the same time (ADR-0078, WP-M74-01)', async () => {
      // The office staffs the administration, the security technology and the
      // electrical emergency service of the same hours side by side: a
      // technician holds the duty in two pools at once. The server must not
      // refuse it — the plan shows the parallel duty as a fact (WP-M74-01).
      const startsAt = '2031-06-08T05:00:00.000Z'
      const endsAt = '2031-06-12T15:00:00.000Z'

      for (const poolId of [parallelPoolId, otherPoolId]) {
        const created = await app.inject({
          method: 'POST',
          url: '/api/v1/oncall/shifts',
          headers: { cookie: cookies['admin'] },
          payload: { poolId, userId: techId, publish: true, startsAt, endsAt },
        })

        expect(created.statusCode).toBe(201)
      }

      // The assignment of a shift of the second pool to the same technician
      // works as well — the handover of a published shift.
      const second = await app.inject({
        method: 'POST',
        url: '/api/v1/oncall/shifts',
        headers: { cookie: cookies['admin'] },
        payload: { poolId: otherPoolId, startsAt, endsAt },
      })

      expect(second.statusCode).toBe(201)

      const assigned = await app.inject({
        method: 'PATCH',
        url: `/api/v1/oncall/shifts/${second.json<{ id: string }>().id}`,
        headers: { cookie: cookies['admin'] },
        payload: { userId: techId, publish: true },
      })

      expect(assigned.statusCode).toBe(200)
      expect(assigned.json<{ userId: string }>().userId).toBe(techId)
    })
  },
)
