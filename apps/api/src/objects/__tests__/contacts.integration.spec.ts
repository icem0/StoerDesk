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
import { generateQrToken } from '../qr'
import { COMPLETE_LEGAL } from '../../settings/__tests__/helpers/legal-fixture'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped assignments integration: ${testDatabase.reason}\n`)
}

const { objects, roles, userRoles, users } = schema

type ContactBody = {
  id: string
  name: string
  email: string | null
  phone: string | null
  source: string
}

function onlyRow<T>(rows: T[], what: string): T {
  const [row] = rows

  if (!row) {
    throw new Error(`expected one ${what}`)
  }

  return row
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the contacts of an object (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let adminCookie = ''
    let customerCookie = ''
    let customerId = ''
    let objectNo = ''

    async function roleIdFor(key: string): Promise<string> {
      return onlyRow(await db.select({ id: roles.id }).from(roles).where(eq(roles.key, key)), key)
        .id
    }

    async function userWithRole(email: string, roleKey: string): Promise<string> {
      const [user] = await db
        .insert(users)
        .values({ email, passwordHash: 'no-login-for-this-contact-test' })
        .returning({ id: users.id })

      const id = onlyRow(user ? [user] : [], `user ${email}`).id

      await db.insert(userRoles).values({ userId: id, roleId: await roleIdFor(roleKey) })

      return id
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)
      await db.insert(schema.settings).values({ key: 'legal', value: COMPLETE_LEGAL })

      process.env.DATABASE_URL = url
      process.env.NODE_ENV = 'test'
      process.env.API_LOG_LEVEL = 'silent'
      process.env.RATE_LIMIT_MAX = '10000'

      app = await buildServer()

      const adminId = await userWithRole('contact-admin@example.org', 'admin')
      customerId = await userWithRole('contact-customer@example.org', 'customer')

      const adminSession = await createSession(db, adminId, 1)
      const customerSession = await createSession(db, customerId, 1)

      adminCookie = `session=${adminSession.token}`
      customerCookie = `session=${customerSession.token}`

      const [object] = await db
        .insert(objects)
        .values({ objectNo: `K${Date.now().toString().slice(-6)}`, name: 'Melder EG' })
        .returning({ objectNo: objects.objectNo })

      objectNo = onlyRow(object ? [object] : [], 'object').objectNo
    })

    afterAll(async () => {
      await app.close()
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    const json = { 'content-type': 'application/json' }

    it('adds, merges, edits and deletes the contacts of an object', async () => {
      const first = await app.inject({
        method: 'POST',
        url: `/api/v1/objects/${objectNo}/contacts`,
        headers: { cookie: adminCookie, ...json },
        payload: { name: 'Erika Muster', email: 'Erika@example.org' },
      })

      expect(first.statusCode).toBe(201)

      const merged = await app.inject({
        method: 'POST',
        url: `/api/v1/objects/${objectNo}/contacts`,
        headers: { cookie: adminCookie, ...json },
        payload: { name: 'Erika Mustermann', email: 'erika@example.org', phone: '0301234' },
      })
      const contact = (merged.json() as { contact: ContactBody }).contact

      expect(contact.name).toBe('Erika Mustermann')
      expect(contact.phone).toBe('0301234')
      expect(contact.source).toBe('staff')

      const listed = await app.inject({
        method: 'GET',
        url: `/api/v1/objects/${objectNo}/contacts`,
        headers: { cookie: adminCookie },
      })

      expect((listed.json() as { contacts: ContactBody[] }).contacts).toHaveLength(1)

      const edited = await app.inject({
        method: 'PATCH',
        url: `/api/v1/object-contacts/${contact.id}`,
        headers: { cookie: adminCookie, ...json },
        payload: { name: 'E. Mustermann', email: null, phone: '0301234' },
      })

      expect(edited.statusCode).toBe(200)
      expect((edited.json() as { contact: ContactBody }).contact.email).toBeNull()

      const searched = await app.inject({
        method: 'GET',
        url: '/api/v1/object-contacts?search=mustermann',
        headers: { cookie: adminCookie },
      })

      expect((searched.json() as { contacts: ContactBody[] }).contacts.map((c) => c.id)).toContain(
        contact.id,
      )

      const deleted = await app.inject({
        method: 'DELETE',
        url: `/api/v1/object-contacts/${contact.id}`,
        headers: { cookie: adminCookie },
      })

      expect(deleted.statusCode).toBe(204)
    })

    it('rejects a contact without e-mail and phone', async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/objects/${objectNo}/contacts`,
        headers: { cookie: adminCookie, ...json },
        payload: { name: 'Nur Name' },
      })

      expect(response.statusCode).toBe(400)
    })

    it('keeps the contacts away from a customer', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/object-contacts',
        headers: { cookie: customerCookie },
      })

      expect(response.statusCode).toBe(403)
      expect(customerId).not.toBe('')
    })

    it('keeps the contact of a public report only with the opt-in and offers it by the code (WP-M51-03)', async () => {
      const qrToken = generateQrToken()
      const [object] = await db
        .insert(objects)
        .values({ objectNo: `Q${Date.now().toString().slice(-6)}`, name: 'QR EG', qrToken })
        .returning({ id: objects.id })
      const report = (saveContact: boolean, email: string, address: string) =>
        app.inject({
          method: 'POST',
          url: '/api/v1/public/tickets',
          remoteAddress: address,
          payload: {
            qrToken,
            clientUuid: crypto.randomUUID(),
            text: 'Anlage piept',
            trainedPersonConfirmed: true,
            contact: { name: 'Max Melder', email },
            saveContact,
          },
        })

      expect((await report(false, 'ohne@example.org', '10.88.0.1')).statusCode).toBe(201)
      expect((await report(true, 'mit@example.org', '10.88.0.2')).statusCode).toBe(201)

      const stored = await db
        .select()
        .from(schema.objectContacts)
        .where(eq(schema.objectContacts.objectId, object?.id ?? ''))

      expect(stored.map((row) => row.email)).toEqual(['mit@example.org'])
      expect(stored[0]?.source).toBe('report')

      const anonymous = await app.inject({
        method: 'GET',
        url: `/api/v1/object-contacts/by-qr/${qrToken}`,
      })

      expect(anonymous.statusCode).toBe(401)

      const foreignCustomer = await app.inject({
        method: 'GET',
        url: `/api/v1/object-contacts/by-qr/${qrToken}`,
        headers: { cookie: customerCookie },
      })

      expect(foreignCustomer.statusCode).toBe(403)

      await db
        .insert(schema.objectAssignments)
        .values({ objectId: object?.id ?? '', userId: customerId })

      const assigned = await app.inject({
        method: 'GET',
        url: `/api/v1/object-contacts/by-qr/${qrToken}`,
        headers: { cookie: customerCookie },
      })

      expect((assigned.json() as { contacts: ContactBody[] }).contacts).toHaveLength(1)
    })

    it('keeps a contact of BMAcloud unchanged without the push switch (WP-M51-04)', async () => {
      const [object] = await db
        .insert(objects)
        .values({ objectNo: `B${Date.now().toString().slice(-6)}`, name: 'BMA EG' })
        .returning({ id: objects.id })
      const [row] = await db
        .insert(schema.objectContacts)
        .values({
          objectId: object?.id ?? '',
          name: 'Aus BMA',
          email: 'bma@example.org',
          source: 'bma',
          externalId: '42:ansprechp',
        })
        .returning({ id: schema.objectContacts.id })

      const edited = await app.inject({
        method: 'PATCH',
        url: `/api/v1/object-contacts/${row?.id ?? ''}`,
        headers: { cookie: adminCookie, ...json },
        payload: { name: 'Neu', email: 'bma@example.org' },
      })
      const deleted = await app.inject({
        method: 'DELETE',
        url: `/api/v1/object-contacts/${row?.id ?? ''}`,
        headers: { cookie: adminCookie },
      })

      expect(edited.statusCode).toBe(409)
      expect((edited.json() as { code: string }).code).toBe('object_contact_managed_by_bma')
      expect(deleted.statusCode).toBe(409)

      // WP-M51-04b: with the switch on, the edit goes to BMAcloud first — here
      // without a key, so nothing changes and the answer names the reason.
      const switched = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/bma-sync/contacts-push',
        headers: { cookie: adminCookie, ...json },
        payload: { enabled: true },
      })

      expect(switched.json()).toEqual({ enabled: true })

      const pushed = await app.inject({
        method: 'PATCH',
        url: `/api/v1/object-contacts/${row?.id ?? ''}`,
        headers: { cookie: adminCookie, ...json },
        payload: { name: 'Neu', email: 'bma@example.org' },
      })

      expect(pushed.statusCode).toBe(502)
      expect((pushed.json() as { code: string }).code).toBe('bma_not_configured')

      await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/bma-sync/contacts-push',
        headers: { cookie: adminCookie, ...json },
        payload: { enabled: false },
      })
    })
  },
)
