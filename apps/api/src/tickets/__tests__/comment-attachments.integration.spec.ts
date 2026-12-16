import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { IncomingHttpHeaders, OutgoingHttpHeaders } from 'node:http'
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
import { hashPassword } from '../../auth/password'
import { cleanFileName, contentDisposition, detectAttachmentType } from '../attachments'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped comment attachments: ${testDatabase.reason}\n`)
}

const { objects, roles, ticketAttachments, tickets, userRoles, users } = schema

// Real 1×1 fixture: the magic bytes are what the server verifies.
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)
const PDF = Buffer.from('%PDF-1.4\n%probe\n', 'latin1')

const dataUrl = (mime: string, bytes: Buffer) => `data:${mime};base64,${bytes.toString('base64')}`

function cookiePair(response: { headers: IncomingHttpHeaders | OutgoingHttpHeaders }) {
  const raw = (response.headers as Record<string, unknown>)['set-cookie']
  const entries = Array.isArray(raw) ? raw.map(String) : typeof raw === 'string' ? [raw] : []

  for (const entry of entries) {
    const [pair] = entry.split(';')
    if (pair !== undefined && pair.startsWith('session=')) return pair
  }

  throw new Error('login did not set a session cookie')
}

describe('attachment type detection (WP-M73-01)', () => {
  it('types a file by its bytes and the Office containers by the extension', () => {
    expect(detectAttachmentType(PNG_1X1, 'x.pdf')?.mime).toBe('image/png')
    expect(detectAttachmentType(PDF, 'bericht.pdf')?.mime).toBe('application/pdf')
    const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0])
    expect(detectAttachmentType(zip, 'liste.xlsx')?.ext).toBe('xlsx')
    expect(detectAttachmentType(zip, 'virus.zip')).toBeNull()
    expect(detectAttachmentType(Buffer.from('a;b\n1;2\n'), 'werte.csv')?.mime).toBe('text/csv')
    expect(detectAttachmentType(Buffer.from('<svg/>'), 'bild.svg')).toBeNull()
    expect(detectAttachmentType(Buffer.from([0, 1, 2]), 'notiz.txt')).toBeNull()
  })

  it('keeps a clean name and an RFC 5987 download name', () => {
    expect(cleanFileName('C:\\fotos\\..\\Prüfbericht.pdf', 'pdf')).toBe('Prüfbericht.pdf')
    expect(cleanFileName('', 'jpg')).toBe('datei.jpg')
    expect(contentDisposition('attachment', 'Prüf "bericht".pdf')).toBe(
      `attachment; filename="Pr_f _bericht_.pdf"; filename*=UTF-8''Pr%C3%BCf%20%22bericht%22.pdf`,
    )
  })
})

describe.skipIf(testDatabase.status === 'unavailable')(
  'comment attachments (WP-M73-01, integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let uploadDir = ''
    let adminCookie = ''
    let noReadCookie = ''
    let ticketNo = ''

    async function login(email: string) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email, password: 'a-login-password-1234' },
      })

      return cookiePair(response)
    }

    async function userWithRole(email: string, roleKey: string) {
      const [user] = await db
        .insert(users)
        .values({ email, passwordHash: await hashPassword('a-login-password-1234') })
        .returning({ id: users.id })
      const [role] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, roleKey))

      if (user === undefined) throw new Error('seed failed')
      if (role !== undefined) await db.insert(userRoles).values({ userId: user.id, roleId: role.id })
    }

    beforeAll(async () => {
      uploadDir = await mkdtemp(join(tmpdir(), 'stoerdesk-comment-attachments-'))
      await migrate(db, { migrationsFolder })
      await seedRbac(db)
      await userWithRole('attach-admin@example.de', 'admin')
      await userWithRole('attach-noread@example.de', 'none')

      const [object] = await db
        .insert(objects)
        .values({ objectNo: `AT-${crypto.randomUUID().slice(0, 6)}`, name: 'Anhang-Probe' })
        .returning({ id: objects.id })
      const now = new Date()
      const [ticket] = await db
        .insert(tickets)
        .values({
          objectId: object?.id ?? '',
          status: 'ACCEPTED',
          priority: 'normal',
          source: 'INTERNAL',
          reportedAt: now,
          receivedAt: now,
          deadlineAt: new Date(now.getTime() + 3_600_000),
        })
        .returning({ ticketNo: tickets.ticketNo })
      ticketNo = ticket?.ticketNo ?? ''

      process.env.DATABASE_URL = url
      process.env.API_LOG_LEVEL = 'silent'
      process.env.UPLOAD_DIR = uploadDir
      app = await buildServer()

      adminCookie = await login('attach-admin@example.de')
      noReadCookie = await login('attach-noread@example.de')
    })

    afterAll(async () => {
      await app.close()
      await rm(uploadDir, { recursive: true, force: true })
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    const comment = (path: string, payload: Record<string, unknown>, cookie = adminCookie) =>
      app.inject({ method: 'POST', url: `/api/v1/tickets/${ticketNo}/${path}`, headers: { cookie }, payload })

    it('stores the files of a normal and of an internal comment, bound to their event', async () => {
      const clientUuid = crypto.randomUUID()
      const normal = await comment('comments', {
        clientUuid,
        text: '',
        attachments: [
          { name: 'zaehler.png', dataUrl: dataUrl('image/png', PNG_1X1) },
          { name: 'Prüfbericht.pdf', dataUrl: dataUrl('application/pdf', PDF) },
        ],
      })
      expect(normal.statusCode).toBe(201)

      // A replay of the same write stores no second copy.
      const replay = await comment('comments', {
        clientUuid,
        attachments: [{ name: 'zaehler.png', dataUrl: dataUrl('image/png', PNG_1X1) }],
      })
      expect(replay.statusCode).toBe(200)

      const internal = await comment('comments/internal', {
        clientUuid: crypto.randomUUID(),
        text: 'Nur für uns',
        attachments: [{ name: 'intern.png', dataUrl: dataUrl('image/png', PNG_1X1) }],
      })
      expect(internal.statusCode).toBe(201)

      const detail = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}`,
        headers: { cookie: adminCookie },
      })
      const body = detail.json<{
        events: { id: string; type: string }[]
        attachments: { id: string; eventId: string; fileName: string; mimeType: string }[]
      }>()
      expect(body.attachments.map((file) => file.fileName)).toEqual([
        'zaehler.png',
        'Prüfbericht.pdf',
        'intern.png',
      ])

      const typeOf = (eventId: string) => body.events.find((event) => event.id === eventId)?.type
      expect(body.attachments.map((file) => typeOf(file.eventId))).toEqual([
        'comment',
        'comment',
        'internal_comment',
      ])

      const files = await readdir(join(uploadDir, 'tickets'), { recursive: true })
      expect(files.filter((name) => name.includes('.')).length).toBe(3)

      const pdf = body.attachments[1]
      const download = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}/attachments/${pdf?.id ?? ''}`,
        headers: { cookie: adminCookie },
      })
      expect(download.statusCode).toBe(200)
      expect(download.headers['content-type']).toBe('application/pdf')
      expect(String(download.headers['content-disposition'])).toMatch(/^attachment;/)
      expect(download.rawPayload.equals(PDF)).toBe(true)

      const photo = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}/attachments/${body.attachments[0]?.id ?? ''}`,
        headers: { cookie: adminCookie },
      })
      expect(String(photo.headers['content-disposition'])).toMatch(/^inline;/)

      // Without `ticket.photo.read` (the customer holds none) the route stays closed.
      const asCustomer = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}/attachments/${body.attachments[2]?.id ?? ''}`,
        headers: { cookie: noReadCookie },
      })
      expect(asCustomer.statusCode).toBe(403)
    })

    it('refuses a wrong type, too many files and an empty comment without writing anything', async () => {
      const before = await db.select({ id: ticketAttachments.id }).from(ticketAttachments)

      const svg = await comment('comments', {
        clientUuid: crypto.randomUUID(),
        text: 'Bild',
        attachments: [{ name: 'bild.svg', dataUrl: dataUrl('image/svg+xml', Buffer.from('<svg/>')) }],
      })
      expect(svg.statusCode).toBe(422)
      expect(svg.json<{ code: string }>().code).toBe('attachment_type_unsupported')

      const many = await comment('comments', {
        clientUuid: crypto.randomUUID(),
        text: 'Viele',
        attachments: Array.from({ length: 6 }, (_, index) => ({
          name: `f${index}.png`,
          dataUrl: dataUrl('image/png', PNG_1X1),
        })),
      })
      expect(many.statusCode).toBe(422)
      expect(many.json<{ code: string }>().code).toBe('attachment_limit_exceeded')

      const empty = await comment('comments', { clientUuid: crypto.randomUUID(), text: '  ' })
      expect(empty.statusCode).toBe(400)

      const after = await db.select({ id: ticketAttachments.id }).from(ticketAttachments)
      expect(after.length).toBe(before.length)
    })
  },
)
