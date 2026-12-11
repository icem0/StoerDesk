import { eq, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { AuditListResponse } from '@stoerdesk/shared'

import { hashPassword } from '../../auth/password'
import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'
import { AUDIT_SNAPSHOT_HEADER } from '../recorder'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped audit integration: ${testDatabase.reason}\n`)
}

const { auditEvents, roles, userRoles, users } = schema

describe.skipIf(testDatabase.status === 'unavailable')(
  'the protocol of the instance — audit_events and GET /api/v1/audit (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let adminId = ''
    let adminCookie = ''
    let officeCookie = ''

    async function userFor(email: string, roleKey: string, password?: string) {
      const [row] = await db
        .insert(users)
        .values({
          email,
          givenName: 'Ada',
          familyName: roleKey,
          passwordHash: password === undefined ? 'no-login' : await hashPassword(password),
        })
        .returning({ id: users.id })
      const [role] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, roleKey))

      if (row === undefined || role === undefined) throw new Error('seed failed')

      await db.insert(userRoles).values({ userId: row.id, roleId: role.id })

      return row.id
    }

    async function protocol(query = '') {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/audit${query}`,
        headers: { cookie: adminCookie },
      })

      expect(response.statusCode).toBe(200)

      return response.json<AuditListResponse>()
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      adminId = await userFor('audit-admin@example.org', 'admin', 'Sehr-geheim-123')
      const officeId = await userFor('audit-office@example.org', 'office')

      adminCookie = `session=${(await createSession(db, adminId, 1)).token}`
      officeCookie = `session=${(await createSession(db, officeId, 1)).token}`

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

    it('refuses the protocol without audit.read', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/audit',
        headers: { cookie: officeCookie },
      })

      expect(response.statusCode).toBe(403)
    })

    it('records a change of a setting with the value before and after', async () => {
      const before = await app.inject({
        method: 'GET',
        url: '/api/v1/settings/ticket-defaults',
        headers: { cookie: adminCookie },
      })
      const previous = before.json<{ priority: string }>().priority
      const next = previous === 'high' ? 'low' : 'high'

      const write = await app.inject({
        method: 'PUT',
        url: '/api/v1/settings/ticket-defaults',
        headers: { cookie: adminCookie },
        payload: { priority: next },
      })
      expect(write.statusCode).toBeLessThan(300)

      const { entries } = await protocol('?area=settings')
      const entry = entries.find((row) => row.route === '/api/v1/settings/ticket-defaults')

      expect(entry).toMatchObject({
        source: 'audit',
        action: 'update',
        actorUserId: adminId,
        target: 'ticket-defaults',
        outcome: 'ok',
      })
      expect(entry?.actorLabel).toContain('audit-admin@example.org')
      expect(entry?.changes).toContainEqual({ field: 'priority', before: previous, after: next })
    })

    it('records the change of a role with its permissions before and after', async () => {
      const create = await app.inject({
        method: 'POST',
        url: '/api/v1/roles',
        headers: { cookie: adminCookie },
        payload: {
          key: 'audit_viewer',
          labelDe: 'Prüfer',
          labelEn: 'Auditor',
          permissionKeys: ['ticket.read'],
        },
      })
      expect(create.statusCode).toBe(201)

      const patch = await app.inject({
        method: 'PATCH',
        url: '/api/v1/roles/audit_viewer',
        headers: { cookie: adminCookie },
        payload: { permissionKeys: ['ticket.read', 'stats.read'] },
      })
      expect(patch.statusCode).toBe(200)

      const { entries } = await protocol('?area=roles')
      const created = entries.find((row) => row.action === 'create')
      const updated = entries.find((row) => row.action === 'update')

      expect(created?.changes).toContainEqual({ field: 'key', after: 'audit_viewer' })
      expect(updated?.target).toBe('audit_viewer')
      expect(updated?.changes).toContainEqual({
        field: 'permissionKeys',
        before: ['ticket.read'],
        after: ['stats.read', 'ticket.read'],
      })
    })

    it('reads the target once when the answer of the write is the target (WP-M60-09)', async () => {
      const snapshotReads = vi.spyOn(app, 'inject')

      const patch = await app.inject({
        method: 'PATCH',
        url: '/api/v1/roles/audit_viewer',
        headers: { cookie: adminCookie },
        payload: { permissionKeys: ['ticket.read'] },
      })
      expect(patch.statusCode).toBe(200)

      const calls = snapshotReads.mock.calls as unknown as [{ url: string; headers?: Record<string, string> }][]
      const reads = calls.filter(([options]) => options.headers?.[AUDIT_SNAPSHOT_HEADER] !== undefined)
      snapshotReads.mockRestore()

      // Only the reads before the write (the role has no single read, so its list
      // is searched); the answer of the PATCH is the state after it. Before
      // WP-M60-09 the same two reads ran once more after the write.
      expect(reads.map(([options]) => options.url)).toEqual([
        '/api/v1/roles/audit_viewer',
        '/api/v1/roles',
      ])

      const { entries } = await protocol('?area=roles')
      const updated = entries.find((row) => row.action === 'update')

      expect(updated?.changes).toContainEqual({
        field: 'permissionKeys',
        before: ['stats.read', 'ticket.read'],
        after: ['ticket.read'],
      })
    })

    it('records a failed and a successful sign-in with the address, never the password', async () => {
      const failed = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'audit-admin@example.org', password: 'falsch-falsch' },
        remoteAddress: '203.0.113.7',
      })
      const signedIn = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'audit-admin@example.org', password: 'Sehr-geheim-123' },
        remoteAddress: '203.0.113.8',
      })

      expect(failed.statusCode).toBe(401)
      expect(signedIn.statusCode).toBe(200)

      const { entries } = await protocol('?area=auth')
      const failure = entries.find((row) => row.action === 'login_failed')
      const success = entries.find((row) => row.action === 'login')

      expect(failure).toMatchObject({ outcome: 'denied', ip: '203.0.113.7', changes: [] })
      expect(failure?.actorLabel).toContain('audit-admin@example.org')
      expect(success).toMatchObject({ outcome: 'ok', ip: '203.0.113.8', actorUserId: adminId })

      const raw = await db.select().from(auditEvents)
      expect(JSON.stringify(raw)).not.toContain('Sehr-geheim-123')
      expect(JSON.stringify(raw)).not.toContain('falsch-falsch')
    })

    it('finds a row by the search and pages with the cursor', async () => {
      const found = await protocol('?q=audit_viewer')
      expect(found.entries.length).toBeGreaterThan(0)
      expect(found.users.some((user) => user.id === adminId)).toBe(true)

      const first = await protocol('?limit=1')
      expect(first.entries).toHaveLength(1)
      expect(first.hasMore).toBe(true)

      const cursor = first.entries[0]?.at ?? ''
      const second = await protocol(`?limit=1&before=${encodeURIComponent(cursor)}`)
      expect((second.entries[0]?.at ?? '') < cursor).toBe(true)
    })

    it('keeps the rows: no update, no delete inside the retention', async () => {
      await expect(db.execute(sql`UPDATE audit_events SET action = 'x'`)).rejects.toThrow()
      await expect(db.execute(sql`DELETE FROM audit_events`)).rejects.toThrow()
    })
  },
)
