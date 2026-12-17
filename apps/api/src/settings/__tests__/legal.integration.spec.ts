import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DEFAULT_LEGAL_DATA } from '@stoerdesk/shared'
import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

/** The legal data of the instance (ADR-0081, WP-M56-01). */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped legal integration: ${testDatabase.reason}\n`)
}

const { roles, settings, userRoles, users } = schema

const complete = {
  ...DEFAULT_LEGAL_DATA,
  provider: {
    ...DEFAULT_LEGAL_DATA.provider,
    name: 'Muster Betrieb GmbH',
    street: 'Hauptstraße 1',
    postalCode: '1010',
    city: 'Wien',
    country: 'Österreich',
    email: 'kontakt@example.org',
    phone: '+43 1 000000',
    vatId: 'ATU00000000',
  },
  authority: { name: 'Datenschutzbehörde', url: 'https://www.dsb.gv.at' },
  extra: [{ label: 'Kammer', value: 'Wirtschaftskammer' }],
}

describe.skipIf(testDatabase.status === 'unavailable')('legal API (integration)', () => {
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

  beforeAll(async () => {
    await migrate(db, { migrationsFolder })
    await seedRbac(db)
    await db.delete(settings).where(eq(settings.key, 'legal'))
    cookies.admin = await cookieFor('admin-legal@example.org', 'admin')
    cookies.office = await cookieFor('office-legal@example.org', 'office')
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
    expect((await app.inject({ method: 'GET', url: '/api/v1/admin/legal' })).statusCode).toBe(401)
    const put = await app.inject({
      method: 'PUT',
      url: '/api/v1/admin/legal',
      headers: { cookie: cookies.office },
      payload: complete,
    })
    expect(put.statusCode).toBe(403)
  })

  it('starts empty and incomplete', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/legal',
      headers: { cookie: cookies.admin },
    })
    const body = res.json()
    expect(body.version).toBe(0)
    expect(body.complete).toBe(false)
    expect(body.missing).toContain('provider.name')
    const pub = await app.inject({ method: 'GET', url: '/api/v1/public/legal?lang=en' })
    expect(pub.statusCode).toBe(200)
    expect(pub.json().complete).toBe(false)
  })

  it('rejects an invalid body', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/v1/admin/legal',
      headers: { cookie: cookies.admin },
      payload: { ...complete, provider: { ...complete.provider, email: 'nope' } },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().code).toBe('invalid_request')
  })

  it('stores the data and renders both pages from it', async () => {
    const put = await app.inject({
      method: 'PUT',
      url: '/api/v1/admin/legal',
      headers: { cookie: cookies.admin },
      payload: complete,
    })
    expect(put.statusCode).toBe(200)
    expect(put.json().complete).toBe(true)
    expect(put.json().version).toBe(1)

    const de = (await app.inject({ method: 'GET', url: '/api/v1/public/legal?lang=de' })).json()
    expect(de.complete).toBe(true)
    expect(de.imprint.title).toBe('Impressum')
    const rows = de.imprint.sections.flatMap((s: { rows: { value: string }[] }) => s.rows)
    expect(rows.map((r: { value: string }) => r.value)).toContain('Muster Betrieb GmbH')
    expect(rows.map((r: { value: string }) => r.value)).toContain('Wirtschaftskammer')
    expect(JSON.stringify(de.privacy)).toContain('Datenschutzbehörde')

    const en = (await app.inject({ method: 'GET', url: '/api/v1/public/legal?lang=en' })).json()
    expect(en.privacy.title).toBe('Privacy notice')
  })

  it('lets a full override replace the page', async () => {
    const payload = {
      ...complete,
      imprint: { ...complete.imprint, de: { addition: '', override: 'Eigener Text\n\nZweiter Absatz' } },
    }
    await app.inject({ method: 'PUT', url: '/api/v1/admin/legal', headers: { cookie: cookies.admin }, payload })
    const de = (await app.inject({ method: 'GET', url: '/api/v1/public/legal?lang=de' })).json()
    expect(de.imprint.sections).toHaveLength(1)
    expect(de.imprint.sections[0].paragraphs).toEqual(['Eigener Text', 'Zweiter Absatz'])
  })

  it('answers the effective window of the positions', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/settings/location-retention',
      headers: { cookie: cookies.office },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ locationMonths: 3 })
  })

  it('stores the window of the positions and names it in the notice', async () => {
    const put = await app.inject({
      method: 'PUT',
      url: '/api/v1/admin/legal',
      headers: { cookie: cookies.admin },
      payload: { ...complete, retention: { locationMonths: 6 } },
    })
    expect(put.statusCode).toBe(200)

    const effective = await app.inject({
      method: 'GET',
      url: '/api/v1/settings/location-retention',
      headers: { cookie: cookies.admin },
    })
    expect(effective.json()).toEqual({ locationMonths: 6 })

    const de = (await app.inject({ method: 'GET', url: '/api/v1/public/legal?lang=de' })).json()
    expect(JSON.stringify(de.privacy)).toContain('Standorte von Kollegen werden 6 Monate')

    // The legal data itself is untouched by the window.
    expect(de.complete).toBe(true)
  })

  it('rejects a malformed window', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/v1/admin/legal',
      headers: { cookie: cookies.admin },
      payload: { ...complete, retention: { locationMonths: 0 } },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().code).toBe('invalid_request')
  })
})
