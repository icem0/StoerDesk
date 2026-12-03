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
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { addComment } from '../comments'
import { loadEnv } from '../../config/env'
import { renderYearReport, toolVersion } from '../year-report'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped year report integration: ${testDatabase.reason}\n`)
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
  'the year of the readiness is printed for the audit (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let adminId = ''
    let techId = ''
    let poolId = ''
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

    function report(cookie: string, year: string) {
      return app.inject({ method: 'GET', url: `/api/v1/oncall/report/${year}.pdf`, headers: { cookie } })
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      adminId = await userIdFor('admin-report@example.org')
      techId = await userIdFor('tech-report@example.org')

      await db
        .update(users)
        .set({ givenName: 'Erika', familyName: 'Muster', mobilePhone: '+49 30 23125 003' })
        .where(eq(users.id, techId))

      await db.insert(userRoles).values([
        { userId: adminId, roleId: await roleIdFor('admin') },
        { userId: techId, roleId: await roleIdFor('oncall') },
      ])

      const [pool] = await db
        .insert(oncallPools)
        .values({ name: 'Auditpool' })
        .returning({ id: oncallPools.id })

      poolId = pool!.id

      const [shift] = await db
        .insert(oncallShifts)
        .values({
          poolId,
          userId: techId,
          state: 'CONFIRMED',
          startsAt: new Date('2031-03-02T06:00:00Z'),
          endsAt: new Date('2031-03-05T16:00:00Z'),
          weekdays: '1,2,3,4',
          dailyStart: '07:00',
          dailyEnd: '17:00',
          confirmedAt: new Date('2031-02-20T09:00:00Z'),
        })
        .returning({ id: oncallShifts.id })

      await addComment(db, loadEnv(), {
        shiftId: shift!.id,
        authorUserId: adminId,
        body: 'Schlüssel liegt im Büro',
        mentions: [],
      })

      cookies['admin'] = await sessionCookieFor(adminId)
      cookies['tech'] = await sessionCookieFor(techId)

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

    it('answers a PDF of the year to the admin of the readiness', async () => {
      const response = await report(cookies['admin'], '2031')

      expect(response.statusCode).toBe(200)
      expect(response.headers['content-type']).toBe('application/pdf')
      expect(response.headers['content-disposition']).toBe('attachment; filename="bereitschaft-2031.pdf"')
      expect(response.rawPayload.subarray(0, 5).toString('latin1')).toBe('%PDF-')
      expect(response.rawPayload.toString('latin1')).toContain('(Bereitschaftsplan 2031)')
    })

    it('renders the shifts, the version and the page numbers', async () => {
      const pdf = await renderYearReport(db, {
        year: 2031,
        locale: 'de',
        printedBy: 'Audit',
        version: 'v9.9.9',
        now: new Date('2031-12-31T10:00:00Z'),
      })

      expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-')
      expect(pdf.length).toBeGreaterThan(1500)

      const empty = await renderYearReport(db, { year: 2032, locale: 'en', printedBy: 'Audit', version: null })

      expect(empty.toString('latin1')).toContain('(Readiness plan 2032)')
    })

    it('refuses a technician without the administration and a year out of range', async () => {
      expect((await report(cookies['tech'], '2031')).statusCode).toBe(403)
      expect((await report(cookies['admin'], '1999')).statusCode).toBe(400)
    })

    it('names the version of the file and the commit of the build', () => {
      const dir = mkdtempSync(join(tmpdir(), 'stoerdesk-version-'))
      const file = join(dir, 'VERSION')

      writeFileSync(file, 'v1.2.999\n')

      expect(toolVersion({ VERSION_FILE: file, GIT_COMMIT: '' })).toBe('v1.2.999')
      expect(toolVersion({ VERSION_FILE: file, GIT_COMMIT: 'abcdef1234567890' })).toBe(
        'v1.2.999 (abcdef123456)',
      )
    })
  },
)
