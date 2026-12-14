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

/** The consent register and the banner read (ADR-0084, WP-M58-01). */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped consent integration: ${testDatabase.reason}\n`)
}

const { roles, settings, userRoles, users } = schema

const service = {
  id: 'matomo',
  name: 'Matomo',
  category: 'statistics',
  provider: 'Muster Betrieb GmbH',
  purpose: { de: 'Reichweitenmessung.', en: 'Audience measurement.' },
  storage: '_pk_id, _pk_ses',
  retention: '13 Monate',
  privacyUrl: 'https://example.org/datenschutz',
  thirdCountry: false,
  scriptUrl: 'https://stats.example.org/matomo.js',
  enabled: true,
}
const register = { forceBanner: false, renewalMonths: 12, services: [service] }

describe.skipIf(testDatabase.status === 'unavailable')('consent API (integration)', () => {
  const url = testDatabase.status === 'available' ? testDatabase.url : ''
  const client = postgres(url, { max: 2 })
  const db = drizzle(client, { schema })
  let app: FastifyInstance
  const cookies = { admin: '', office: '' }

  async function cookieFor(email: string, role: string): Promise<string> {
    const [user] = await db
      .insert(users)
      .values({ email, passwordHash: 'no-login-for-this-test-user' })
      .returning({ id: users.id })
    const [r] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, role))
    await db.insert(userRoles).values({ userId: user!.id, roleId: r!.id })
    const session = await createSession(db, user!.id, 1)
    return `session=${session.token}`
  }

  const put = (payload: object, cookie = cookies.admin) =>
    app.inject({ method: 'PUT', url: '/api/v1/admin/consent', headers: { cookie }, payload })

  beforeAll(async () => {
    await migrate(db, { migrationsFolder })
    await seedRbac(db)
    await db.delete(settings).where(eq(settings.key, 'consent'))
    cookies.admin = await cookieFor('admin-consent@example.org', 'admin')
    cookies.office = await cookieFor('office-consent@example.org', 'office')
    process.env.DATABASE_URL = url
    process.env.NODE_ENV = 'test'
    process.env.API_LOG_LEVEL = 'silent'
    process.env.RATE_LIMIT_MAX = '10000'
    app = await buildServer()
  })

  afterAll(async () => {
    await app.close()
    await client.end({ timeout: 2 })
    if (testDatabase.status === 'available') await testDatabase.close()
  })

  it('guards the admin routes', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/v1/admin/consent' })).statusCode).toBe(401)
    expect((await put(register, cookies.office)).statusCode).toBe(403)
  })

  it('starts without a banner and with the necessary inventory', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/public/consent?lang=en' })
    const body = res.json()
    expect(res.statusCode).toBe(200)
    expect(body.required).toBe(false)
    expect(body.services).toEqual([])
    expect(body.necessary.map((n: { id: string }) => n.id)).toContain('consent')
  })

  it('rejects a script over http and a duplicate id', async () => {
    const http = await put({
      ...register,
      services: [{ ...service, scriptUrl: 'http://x.example.org/a.js' }],
    })
    expect(http.statusCode).toBe(400)
    expect(http.json().params.fields).toContain('services.0.scriptUrl')
    expect((await put({ ...register, services: [service, service] })).statusCode).toBe(400)
  })

  it('stores the register, raises the version and requires the banner', async () => {
    const first = await put(register)
    expect(first.statusCode).toBe(200)
    expect(first.json()).toMatchObject({ version: 1, required: true })
    expect((await put(register)).json().version).toBe(2)
    const pub = (await app.inject({ method: 'GET', url: '/api/v1/public/consent?lang=de' })).json()
    expect(pub).toMatchObject({ version: 2, required: true, renewalMonths: 12 })
    expect(pub.services[0]).toMatchObject({ id: 'matomo', purpose: 'Reichweitenmessung.' })
  })

  it('never publishes a disabled service and lists the enabled ones in the privacy notice', async () => {
    await put({
      ...register,
      services: [service, { ...service, id: 'hidden', name: 'Hidden', enabled: false }],
    })
    const pub = (await app.inject({ method: 'GET', url: '/api/v1/public/consent' })).json()
    expect(pub.services.map((s: { id: string }) => s.id)).toEqual(['matomo'])
    const legal = (await app.inject({ method: 'GET', url: '/api/v1/public/legal?lang=en' })).json()
    const storage = legal.privacy.sections.find((s: { id: string }) => s.id === 'storage')
    expect(storage.items.join(' ')).toContain('Matomo')
    expect(storage.items.join(' ')).not.toContain('Hidden')
  })

  it('records an anonymous proof of a choice and refuses a stale version', async () => {
    await put(register)
    const { version } = (
      await app.inject({ method: 'GET', url: '/api/v1/public/consent' })
    ).json() as { version: number }
    const post = (body: object) =>
      app.inject({ method: 'POST', url: '/api/v1/public/consent-events', payload: body })

    const ok = await post({ version, lang: 'de', choices: { matomo: true, unknown: true } })
    expect(ok.statusCode).toBe(204)
    expect((await post({ version: version - 1, lang: 'de', choices: {} })).statusCode).toBe(409)
    expect((await post({ version, lang: 'fr', choices: {} })).statusCode).toBe(400)

    const rows = await db.select().from(schema.consentEvents)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.choices).toEqual({ matomo: true })
    // Nothing that identifies the visitor is stored.
    expect(Object.keys(rows[0]!).sort()).toEqual([
      'choices',
      'createdAt',
      'id',
      'lang',
      'registerVersion',
    ])
  })
})
