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
  process.stderr.write(`skipped history show internal integration: ${testDatabase.reason}\n`)
}

const { users } = schema

/**
 * The switch „Intern“ above the history of the ticket view (WP-M64-01): the
 * choice lives in the own profile and is answered by `/me`.
 */
describe.skipIf(testDatabase.status === 'unavailable')(
  'the user stores the switch „Intern“ of the history (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let cookie = ''

    function patchMe(payload: Record<string, unknown>) {
      return app.inject({ method: 'PATCH', url: '/api/v1/users/me', headers: { cookie }, payload })
    }

    async function readMe() {
      const response = await app.inject({ method: 'GET', url: '/api/v1/me', headers: { cookie } })

      return response.json<{ user: { historyShowInternal: boolean } }>().user.historyShowInternal
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      const [user] = await db
        .insert(users)
        .values({ email: 'history-internal-me@example.org', passwordHash: 'no-login-for-route-user' })
        .returning({ id: users.id })

      cookie = `session=${(await createSession(db, user!.id, 1)).token}`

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

    it('shows the internal entries by default', async () => {
      expect(await readMe()).toBe(true)
    })

    it('stores the switch and keeps it when the update does not name it', async () => {
      expect((await patchMe({ historyShowInternal: false })).statusCode).toBe(200)
      expect(await readMe()).toBe(false)

      await patchMe({ theme: 'dark' })
      expect(await readMe()).toBe(false)

      await patchMe({ historyShowInternal: true })
      expect(await readMe()).toBe(true)
    })

    it('refuses a value that is no boolean', async () => {
      const refused = await patchMe({ historyShowInternal: 'yes' })

      expect(refused.statusCode).toBe(400)
    })
  },
)
