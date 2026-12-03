import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'
import { createSession } from '../session'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped mobile phone me integration: ${testDatabase.reason}\n`)
}

const { users } = schema

// A number of the reserved drama range — no real contact (ADR-0077).
const NUMBER = '+49 30 23125 000'

describe.skipIf(testDatabase.status === 'unavailable')(
  'the user stores his mobile number (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let userId = ''
    let cookie = ''

    function patchMe(payload: Record<string, unknown>) {
      return app.inject({ method: 'PATCH', url: '/api/v1/users/me', headers: { cookie }, payload })
    }

    async function readMe() {
      const response = await app.inject({ method: 'GET', url: '/api/v1/me', headers: { cookie } })

      return response.json<{ user: { mobilePhone: string | null } }>().user.mobilePhone
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      const [user] = await db
        .insert(users)
        .values({ email: 'mobile-me@example.org', passwordHash: 'no-login-for-route-user' })
        .returning({ id: users.id })

      userId = user!.id
      cookie = `session=${(await createSession(db, userId, 1)).token}`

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

    it('answers no number before one is written', async () => {
      expect(await readMe()).toBeNull()
    })

    it('writes the number and answers it in /me', async () => {
      const written = await patchMe({ mobilePhone: ` ${NUMBER} ` })

      expect(written.statusCode).toBe(200)
      expect(await readMe()).toBe(NUMBER)
    })

    it('keeps the number when the update does not name it', async () => {
      await patchMe({ mobilePhone: NUMBER })
      await patchMe({ theme: 'dark' })

      expect(await readMe()).toBe(NUMBER)
    })

    it('clears the number with an empty string', async () => {
      await patchMe({ mobilePhone: NUMBER })

      const cleared = await patchMe({ mobilePhone: '' })

      expect(cleared.statusCode).toBe(200)

      const [row] = await db
        .select({ mobilePhone: users.mobilePhone })
        .from(users)
        .where(eq(users.id, userId))

      expect(row!.mobilePhone).toBeNull()
    })

    it('refuses a value that is no number', async () => {
      const refused = await patchMe({ mobilePhone: 'call me maybe' })

      expect(refused.statusCode).toBe(400)
      expect(refused.json<{ params: { fields: string[] } }>().params.fields).toContain(
        'mobilePhone',
      )
    })
  },
)
