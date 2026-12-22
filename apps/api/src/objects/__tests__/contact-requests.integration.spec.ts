import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import {
  createCustomRole,
  OBJECT_OFFICE_PERMISSIONS,
} from '../../db/__tests__/helpers/customRole'
import { seedRbac } from '../../db/seed-rbac'
import type { BmaAnlage, BmaCloudClient, BmaContactPatch } from '../../integrations/bmacloud/client'
import { bmaContactsOf, pullBmaContacts } from '../../integrations/bmacloud/contacts-sync'
import { generateQrToken } from '../qr'
import { buildServer } from '../../index'
import { approveContactRequest, contactMatchState, proposeContactChange } from '../contact-requests'
import { COMPLETE_LEGAL } from '../../settings/__tests__/helpers/legal-fixture'
import { verifyMailbox } from '../../notifications/__tests__/verify-mailbox'
import { loadEnv } from '../../config/env'

/** „Ich bin der neue Ansprechpartner“ (ADR-0082 §4–§6, WP-M57-03). */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped contact requests integration: ${testDatabase.reason}\n`)
}

const { contactChangeRequests, notificationChannels, objectContacts, objects, roles, settings, userRoles, users } =
  schema

/** A BMAcloud that keeps one Anlage in memory and applies the contact patches. */
function fakeBma(anlage: Record<string, unknown>) {
  const writes: BmaContactPatch[] = []
  const client: BmaCloudClient = {
    listAnlagen: async () => [anlage as unknown as BmaAnlage],
    anlage: async () => ({ ...anlage }) as unknown as BmaAnlage,
    anlagentypen: async () => [],
    updateAnlageContacts: async (_aid, patch) => {
      writes.push(patch)
      Object.assign(anlage, patch)
    },
  }
  return { client, writes, anlage }
}

describe.skipIf(testDatabase.status === 'unavailable')('the new Ansprechpartner (integration)', () => {
  const url = testDatabase.status === 'available' ? testDatabase.url : ''
  const client = postgres(url, { max: 2 })
  const db = drizzle(client, { schema })
  let app: FastifyInstance
  const cookies = { office: '', oncall: '' }
  let adminId = ''
  const bmaAnlage = {
    aid: '4711',
    nr: 'A-4711',
    firma: 'Werk',
    ansprechpVN: 'Max',
    ansprechpNN: 'Alt',
    mail: 'max.alt@example.org',
    tel: '0171 1111111',
  }
  let bmaObject = { id: '', qrToken: '' }
  let localObject = { id: '', qrToken: '' }

  async function cookieFor(email: string, role: string) {
    const [user] = await db.insert(users).values({ email, passwordHash: 'x' }).returning({ id: users.id })
    const [r] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, role))
    await db.insert(userRoles).values({ userId: user!.id, roleId: r!.id })
    return { id: user!.id, cookie: `session=${(await createSession(db, user!.id, 1)).token}` }
  }

  async function newObject(externalId: string | null) {
    const [row] = await db
      .insert(objects)
      .values({ objectNo: `C${Math.random().toString().slice(2, 8)}`, name: 'Halle', qrToken: generateQrToken(), externalId })
      .returning({ id: objects.id, qrToken: objects.qrToken })
    return { id: row!.id, qrToken: row!.qrToken ?? '' }
  }

  beforeAll(async () => {
    await migrate(db, { migrationsFolder })
    await seedRbac(db)
    await createCustomRole(db, 'object_office', OBJECT_OFFICE_PERMISSIONS)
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
    const office = await cookieFor('office-cr@example.org', 'object_office')
    adminId = office.id
    cookies.office = office.cookie
    cookies.oncall = (await cookieFor('oncall-cr@example.org', 'oncall')).cookie
    process.env.DATABASE_URL = url
    process.env.NODE_ENV = 'test'
    process.env.API_LOG_LEVEL = 'silent'
    process.env.RATE_LIMIT_MAX = '10000'
    app = await buildServer()

    bmaObject = await newObject('4711')
    localObject = await newObject(null)
    const parsed = (await import('@stoerdesk/shared')).bmaAnlageSchema.parse(bmaAnlage)
    await pullBmaContacts(db, bmaObject.id, '4711', bmaContactsOf(parsed))
  })

  afterAll(async () => {
    await app.close()
    await client.end({ timeout: 2 })
    if (testDatabase.status === 'available') await testDatabase.close()
  })

  it('tells match, other and none, without naming the stored person', async () => {
    expect(await contactMatchState(db, bmaObject.id, { email: 'MAX.ALT@example.org' })).toBe('match')
    expect(await contactMatchState(db, bmaObject.id, { phone: '+49 171 1111111' })).toBe('match')
    expect(await contactMatchState(db, bmaObject.id, { givenName: 'Erika', familyName: 'Neu', email: 'e@example.org' })).toBe('other')
    expect(await contactMatchState(db, localObject.id, { familyName: 'Neu', email: 'e@example.org' })).toBe('none')

    const answer = await app.inject({
      method: 'POST',
      url: `/api/v1/public/m/${bmaObject.qrToken}/register`,
      headers: { 'content-type': 'application/json' },
      payload: { givenName: 'Erika', familyName: 'Neu', email: 'erika.neu@example.org', password: 'ein-langes-passwort', privacyAccepted: true },
    })
    expect(answer.statusCode).toBe(202)
    expect(answer.json()).toEqual({ status: 'accepted', ansprechpartner: 'other' })
    expect(answer.body).not.toContain('Alt')
  })

  it('stores a proposal once and lists it for the office with the current contact', async () => {
    const propose = () =>
      app.inject({
        method: 'POST',
        url: `/api/v1/public/m/${bmaObject.qrToken}/contact-request`,
        headers: { 'content-type': 'application/json' },
        payload: { givenName: 'Erika', familyName: 'Neu', email: 'erika.neu@example.org', phone: '0172 2222222' },
      })
    expect((await propose()).statusCode).toBe(202)
    expect((await propose()).statusCode).toBe(202)

    const list = await app.inject({ method: 'GET', url: '/api/v1/contact-requests', headers: { cookie: cookies.office } })
    const requests = list.json().requests as { familyName: string; current: { name: string }; bma: boolean }[]
    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatchObject({ familyName: 'Neu', bma: true, current: { name: 'Max Alt' } })
  })

  it('refuses the decision without object.write', async () => {
    const [row] = await db.select().from(contactChangeRequests)
    const answer = await app.inject({
      method: 'POST',
      url: `/api/v1/contact-requests/${row!.id}/approve`,
      headers: { cookie: cookies.oncall },
    })
    expect(answer.statusCode).toBe(403)
  })

  it('writes the approval into BMAcloud, pulls again and keeps what BMAcloud answers', async () => {
    const [row] = await db.select().from(contactChangeRequests)
    const bma = fakeBma({ ...bmaAnlage })
    await approveContactRequest(db, row!.id, adminId, async () => bma.client)

    expect(bma.writes).toEqual([
      { ansprechpVN: 'Erika', ansprechpNN: 'Neu', mail: 'erika.neu@example.org', tel: '0172 2222222' },
    ])
    const contacts = await db.select().from(objectContacts).where(eq(objectContacts.externalId, '4711:ansprechp'))
    expect(contacts[0]).toMatchObject({ givenName: 'Erika', familyName: 'Neu', email: 'erika.neu@example.org' })
    const [decided] = await db.select().from(contactChangeRequests).where(eq(contactChangeRequests.id, row!.id))
    expect(decided?.status).toBe('approved')
    expect(await contactMatchState(db, bmaObject.id, { email: 'erika.neu@example.org' })).toBe('match')
  })

  it('lets BMAcloud win: a pull that already holds the proposal closes it', async () => {
    await proposeContactChange(db, bmaObject.id, { givenName: 'Paul', familyName: 'Pull', email: 'paul@example.org', phone: null })
    const parsed = (await import('@stoerdesk/shared')).bmaAnlageSchema.parse({
      ...bmaAnlage,
      ansprechpVN: 'Paul',
      ansprechpNN: 'Pull',
      mail: 'paul@example.org',
    })
    await pullBmaContacts(db, bmaObject.id, '4711', bmaContactsOf(parsed))
    const rows = await db.select().from(contactChangeRequests).where(eq(contactChangeRequests.familyName, 'Pull'))
    expect(rows[0]?.status).toBe('superseded')
  })

  it('makes the approval a staff contact for an object without BMAcloud, and rejects', async () => {
    await proposeContactChange(db, localObject.id, { givenName: 'Lea', familyName: 'Lokal', email: 'lea@example.org', phone: null })
    await proposeContactChange(db, localObject.id, { givenName: 'Nein', familyName: 'Danke', email: 'nein@example.org', phone: null })
    const pending = await db.select().from(contactChangeRequests).where(eq(contactChangeRequests.objectId, localObject.id))
    const lea = pending.find((row) => row.familyName === 'Lokal')!
    const nein = pending.find((row) => row.familyName === 'Danke')!

    const approve = await app.inject({ method: 'POST', url: `/api/v1/contact-requests/${lea.id}/approve`, headers: { cookie: cookies.office } })
    expect(approve.statusCode).toBe(204)
    const reject = await app.inject({ method: 'POST', url: `/api/v1/contact-requests/${nein.id}/reject`, headers: { cookie: cookies.office } })
    expect(reject.statusCode).toBe(204)
    const again = await app.inject({ method: 'POST', url: `/api/v1/contact-requests/${nein.id}/approve`, headers: { cookie: cookies.office } })
    expect(again.statusCode).toBe(409)

    const contacts = await db.select().from(objectContacts).where(eq(objectContacts.objectId, localObject.id))
    expect(contacts).toHaveLength(1)
    expect(contacts[0]).toMatchObject({ familyName: 'Lokal', source: 'staff' })
  })
})
