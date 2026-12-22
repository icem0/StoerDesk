import { and, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { verifyPassword } from '../../auth/password'
import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { seedRbac } from '../../db/seed-rbac'
import { generateQrToken } from '../../objects/qr'
import { buildServer } from '../../index'
import { createPendingCustomer } from '../registration'
import { COMPLETE_LEGAL } from '../../settings/__tests__/helpers/legal-fixture'
import { verifyMailbox } from '../../notifications/__tests__/verify-mailbox'
import { loadEnv } from '../../config/env'

/** The registration that starts at the QR code (ADR-0082 §1, §2, WP-M57-01). */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped qr register route integration: ${testDatabase.reason}\n`)
}

const { objectAssignments, objects, settings, notificationChannels, users } = schema

describe.skipIf(testDatabase.status === 'unavailable')(
  'the registration at the QR code links the object (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })
    let app: FastifyInstance
    let qrToken = ''
    let otherQrToken = ''
    let objectId = ''
    let otherObjectId = ''

    async function newObject(name: string) {
      const [object] = await db
        .insert(objects)
        .values({ objectNo: `R${Math.random().toString().slice(2, 8)}`, name, qrToken: generateQrToken() })
        .returning({ id: objects.id, qrToken: objects.qrToken })
      return { id: object!.id, qrToken: object!.qrToken ?? '' }
    }

    function register(token: string, payload: Record<string, unknown>) {
      return app.inject({
        method: 'POST',
        url: `/api/v1/public/m/${token}/register`,
        headers: { 'content-type': 'application/json' },
        payload: { givenName: 'Erika', familyName: 'Muster', password: 'ein-langes-passwort', privacyAccepted: true, ...payload },
      })
    }

    async function assignments(userId: string) {
      return db.select().from(objectAssignments).where(eq(objectAssignments.userId, userId))
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await db.insert(notificationChannels).values({
        name: 'E-Mail',
        kind: 'email',
        enabled: true,
        label: 'SMTP',
        config: { host: '127.0.0.1', port: '1', from: 'stoerdesk@example.org' },
      })
      // The gate (ADR-0077): only a tested mailbox sends.
      await verifyMailbox(db, loadEnv({}))
      await db.insert(settings).values([
        { key: 'customer.portal_enabled', value: true },
        { key: 'customer.registration_enabled', value: true },
        { key: 'legal', value: COMPLETE_LEGAL },
      ])
      await seedRbac(db)
      process.env.DATABASE_URL = url
      process.env.NODE_ENV = 'test'
      process.env.API_LOG_LEVEL = 'silent'
      process.env.RATE_LIMIT_MAX = '10000'
      app = await buildServer()
      const first = await newObject('Melder EG')
      const second = await newObject('Melder OG')
      qrToken = first.qrToken
      objectId = first.id
      otherQrToken = second.qrToken
      otherObjectId = second.id
    })

    afterAll(async () => {
      await app.close()
      await client.end({ timeout: 2 })
      if (testDatabase.status === 'available') await testDatabase.close()
    })

    it('creates the pending account with the chosen password and links the object', async () => {
      const answer = await register(qrToken, { email: 'erika@example.org' })
      expect(answer.statusCode).toBe(202)

      const [user] = await db.select().from(users).where(eq(users.email, 'erika@example.org'))
      expect(user?.active).toBe(false)
      expect(user?.createdVia).toBe('qr_registration')
      expect(await verifyPassword(user!.passwordHash, 'ein-langes-passwort')).toBe(true)
      expect((await assignments(user!.id)).map((row) => row.objectId)).toEqual([objectId])
    })

    it('answers the same for a taken address and links nothing', async () => {
      const answer = await register(otherQrToken, { email: 'erika@example.org' })
      expect(answer.statusCode).toBe(202)
      const [user] = await db.select().from(users).where(eq(users.email, 'erika@example.org'))
      expect((await assignments(user!.id)).map((row) => row.objectId)).toEqual([objectId])
    })

    it('refuses an unknown QR code and a short password', async () => {
      expect((await register('x'.repeat(10), { email: 'a@example.org' })).statusCode).toBe(404)
      const short = await register(qrToken, { email: 'b@example.org', password: 'kurz' })
      expect(short.statusCode).toBe(400)
      expect(short.json().params.fields).toContain('password')
    })

    it('requires the privacy notice and stores the version taken note of', async () => {
      const without = await register(qrToken, { email: 'ohne-hinweis@example.org', privacyAccepted: false })
      expect(without.statusCode).toBe(400)

      const [user] = await db.select().from(users).where(eq(users.email, 'erika@example.org'))
      expect(user?.privacyAcceptedVersion).toBe(1)
      expect(user?.privacyAcceptedAt).not.toBeNull()
    })

    it('answers 409 legal_incomplete while the legal data is missing', async () => {
      await db.delete(settings).where(eq(settings.key, 'legal'))
      const answer = await app.inject({
        method: 'POST',
        url: `/api/v1/public/m/${qrToken}/register`,
        remoteAddress: '10.77.0.9',
        headers: { 'content-type': 'application/json' },
        payload: { givenName: 'Erika', familyName: 'Muster', email: 'spaet@example.org', password: 'ein-langes-passwort', privacyAccepted: true },
      })
      expect(answer.statusCode).toBe(409)
      expect(answer.json().code).toBe('legal_incomplete')
      await db.insert(settings).values({ key: 'legal', value: COMPLETE_LEGAL })
    })

    it('makes the account usable over the link of the mail', async () => {
      const pending = await createPendingCustomer(db, { email: 'max@example.org', createdVia: 'qr_registration' })
      const answer = await app.inject({ method: 'GET', url: `/api/v1/public/auth/confirm/${pending.token}` })
      expect(answer.statusCode).toBe(302)
      expect(answer.headers.location).toContain('/portal/auth?tab=login&confirmed=1')
      const [user] = await db.select().from(users).where(eq(users.id, pending.userId))
      expect(user?.active).toBe(true)

      const again = await app.inject({ method: 'GET', url: `/api/v1/public/auth/confirm/${pending.token}` })
      expect(again.headers.location).toContain('confirmed=0')
    })

    it('links the object of the QR code at the sign-in of a customer', async () => {
      const [user] = await db.select().from(users).where(eq(users.email, 'max@example.org'))
      const session = await createSession(db, user!.id, 1)
      const cookie = `session=${session.token}`

      expect((await app.inject({ method: 'POST', url: `/api/v1/public/m/${otherQrToken}/link` })).statusCode).toBe(401)
      const linked = await app.inject({
        method: 'POST',
        url: `/api/v1/public/m/${otherQrToken}/link`,
        headers: { cookie },
      })
      expect(linked.statusCode).toBe(204)
      const rows = await db
        .select()
        .from(objectAssignments)
        .where(and(eq(objectAssignments.userId, user!.id), eq(objectAssignments.objectId, otherObjectId)))
      expect(rows).toHaveLength(1)
    })
  },
)
