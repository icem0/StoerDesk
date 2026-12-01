import { eq } from 'drizzle-orm'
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
  process.stderr.write(`skipped audit log integration: ${testDatabase.reason}\n`)
}

const { roles, userRoles, users } = schema

type LogBody = { entries: { action: string; level: string; actorId: string | null; status: number | null; actorName: string | null }[] }

describe.skipIf(testDatabase.status === 'unavailable')('audit log API (integration)', () => {
  const url = testDatabase.status === 'available' ? testDatabase.url : ''
  const client = postgres(url, { max: 2 })
  const db = drizzle(client, { schema })

  let app: FastifyInstance
  let adminId = ''
  const cookies = { admin: '', office: '' }

  async function makeUser(email: string, roleKey: string): Promise<string> {
    const [user] = await db
      .insert(users)
      .values({ email, passwordHash: 'x', givenName: 'Test', familyName: roleKey })
      .returning({ id: users.id })
    const [role] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, roleKey))

    await db.insert(userRoles).values({ userId: user!.id, roleId: role!.id })

    return user!.id
  }

  const get = (cookie: string, path: string) =>
    app.inject({ method: 'GET', url: path, headers: { cookie } })

  beforeAll(async () => {
    await migrate(db, { migrationsFolder })
    await seedRbac(db)
    adminId = await makeUser('admin-logs@example.org', 'admin')
    const officeId = await makeUser('office-logs@example.org', 'office')
    cookies.admin = `session=${(await createSession(db, adminId, 1)).token}`
    cookies.office = `session=${(await createSession(db, officeId, 1)).token}`

    process.env.DATABASE_URL = url
    process.env.NODE_ENV = 'test'
    process.env.API_LOG_LEVEL = 'silent'
    process.env.RATE_LIMIT_MAX = '10000'
    app = await buildServer()
  })

  afterAll(async () => {
    await app.close()
    await client.end({ timeout: 5 })
    if (testDatabase.status === 'available') await testDatabase.close()
  })

  it('refuses everyone without log.read', async () => {
    expect((await get(cookies.office, '/api/v1/admin/logs')).statusCode).toBe(403)
    expect((await app.inject({ method: 'GET', url: '/api/v1/admin/logs' })).statusCode).toBe(401)
  })

  it('records who did what and filters it', async () => {
    await app.inject({ method: 'PUT', url: '/api/v1/admin/logs/settings', headers: { cookie: cookies.admin }, payload: { level: 'debug' } })
    await get(cookies.office, '/api/v1/admin/logs')

    const all = (await get(cookies.admin, '/api/v1/admin/logs?limit=100')).json<LogBody>()
    const denied = all.entries.find((entry) => entry.action === 'GET /api/v1/admin/logs' && entry.status === 403)

    expect(denied?.level).toBe('warn')
    expect(denied?.actorName).toContain('office')

    const warnOnly = (await get(cookies.admin, '/api/v1/admin/logs?onlyLevel=warn')).json<LogBody>()
    expect(warnOnly.entries.every((entry) => entry.level === 'warn')).toBe(true)

    const mine = (await get(cookies.admin, `/api/v1/admin/logs?actorId=${adminId}&method=PUT`)).json<LogBody>()
    expect(mine.entries.map((entry) => entry.action)).toContain('PUT /api/v1/admin/logs/settings')

    expect((await get(cookies.admin, '/api/v1/admin/logs?level=nonsense')).statusCode).toBe(400)
  })

  it('stops writing entries below the chosen level', async () => {
    await app.inject({ method: 'PUT', url: '/api/v1/admin/logs/settings', headers: { cookie: cookies.admin }, payload: { level: 'error' } })
    await get(cookies.admin, '/api/v1/admin/logs/actors')

    const rows = (await get(cookies.admin, '/api/v1/admin/logs?q=logs/actors')).json<LogBody>()
    expect(rows.entries).toHaveLength(0)

    const level = (await get(cookies.admin, '/api/v1/admin/logs/settings')).json<{ level: string }>()
    expect(level.level).toBe('error')
  })

  it('records the logins, the data changes and the log lines of the application', async () => {
    await app.inject({ method: 'PUT', url: '/api/v1/admin/logs/settings', headers: { cookie: cookies.admin }, payload: { level: 'debug' } })
    await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'nobody@example.org', password: 'wrong-password-1' } })
    await db.insert(schema.groups).values({ name: 'Log trigger group' })

    const bySource = async (source: string) =>
      (await get(cookies.admin, `/api/v1/admin/logs?source=${source}&limit=100`)).json<LogBody>().entries

    expect((await bySource('auth')).map((entry) => entry.action)).toContain('auth.login_failed')
    expect((await bySource('data')).map((entry) => entry.action)).toContain('data.groups.insert')
    expect((await get(cookies.admin, '/api/v1/admin/logs/sources')).json<{ sources: string[] }>().sources).toEqual(
      expect.arrayContaining(['request', 'auth', 'data']),
    )
  })
})
