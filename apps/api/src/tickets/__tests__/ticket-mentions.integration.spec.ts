import { eq } from 'drizzle-orm'
import type { IncomingHttpHeaders, OutgoingHttpHeaders } from 'node:http'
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

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped ticket mentions: ${testDatabase.reason}\n`)
}

const { notificationAccounts, objects, outbox, ticketEvents, tickets, users, userRoles, roles } =
  schema

function sessionOf(response: { headers: IncomingHttpHeaders | OutgoingHttpHeaders }): string {
  const raw = (response.headers as Record<string, unknown>)['set-cookie']
  const list = Array.isArray(raw) ? raw.map(String) : typeof raw === 'string' ? [raw] : []
  const pair = list.map((entry) => entry.split(';')[0]).find((entry) => entry?.startsWith('session='))

  if (pair === undefined) {
    throw new Error('login did not set a session cookie')
  }

  return pair
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'ticket comments mention colleagues with @ (integration, ADR-0085)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let authorCookie = ''
    let ticketNo = ''
    let ticketId = ''
    let readerId = ''
    let strangerId = ''
    let authorId = ''

    async function createUser(email: string, roleKey: string | null): Promise<string> {
      const [row] = await db
        .insert(users)
        .values({ email, passwordHash: await hashPassword('a-login-password-1234') })
        .returning({ id: users.id })

      if (row === undefined) throw new Error('user not created')

      if (roleKey !== null) {
        const [role] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, roleKey))

        if (role === undefined) throw new Error(`role ${roleKey} missing`)

        await db.insert(userRoles).values({ userId: row.id, roleId: role.id })
      }

      return row.id
    }

    const comment = (path: string, payload: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/${path}`,
        headers: { cookie: authorCookie },
        payload: { clientUuid: crypto.randomUUID(), ...payload },
      })

    async function mentionRows(userId: string) {
      const rows = await db.select().from(outbox).where(eq(outbox.eventType, 'ticket.mentioned'))
      const messages = await db.select().from(schema.notificationMessages)
      const mine = new Set(messages.filter((m) => m.userId === userId).map((m) => m.id))

      return rows.filter((row) => row.notificationMessageId !== null && mine.has(row.notificationMessageId))
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      authorId = await createUser('author@example.de', 'admin')
      readerId = await createUser('reader@example.de', 'office')
      // No role: cannot read tickets, so a mention would leak the ticket.
      strangerId = await createUser('stranger@example.de', null)

      for (const userId of [authorId, readerId, strangerId]) {
        await db.insert(notificationAccounts).values({
          userId,
          channel: 'ntfy',
          externalId: `topic-${userId.slice(0, 8)}`,
          target: `topic-${userId.slice(0, 8)}`,
          verifiedAt: new Date(),
        })
      }

      const [object] = await db
        .insert(objects)
        .values({ objectNo: '7301_01', name: 'Rathaus', city: 'Musterstadt' })
        .returning({ id: objects.id })
      const now = new Date('2026-10-31T09:00:00.000Z')
      const [ticket] = await db
        .insert(tickets)
        .values({
          objectId: object!.id,
          status: 'ACCEPTED',
          priority: 'normal',
          source: 'INTERNAL',
          reportedAt: now,
          receivedAt: now,
          deadlineAt: new Date(now.getTime() + 72 * 3600 * 1000),
        })
        .returning({ id: tickets.id, ticketNo: tickets.ticketNo })

      ticketNo = ticket!.ticketNo
      ticketId = ticket!.id

      process.env.DATABASE_URL = url
      process.env.API_LOG_LEVEL = 'silent'
      app = await buildServer()

      const login = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'author@example.de', password: 'a-login-password-1234' },
      })

      authorCookie = sessionOf(login)
    })

    afterAll(async () => {
      await app.close()
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('offers only users who read tickets after @', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/tickets/mentionable',
        headers: { cookie: authorCookie },
      })

      expect(response.statusCode).toBe(200)

      const ids = response.json<{ users: { id: string }[] }>().users.map((user) => user.id)

      expect(ids).toContain(readerId)
      expect(ids).not.toContain(strangerId)
    })

    it('notifies a mentioned colleague of a normal comment, never the author', async () => {
      const response = await comment('comments', {
        text: 'Bitte ansehen @Reader',
        mentions: [readerId, authorId],
      })

      expect(response.statusCode).toBe(201)
      expect(await mentionRows(readerId)).toHaveLength(1)
      expect(await mentionRows(authorId)).toHaveLength(0)

      const [event] = await db
        .select()
        .from(ticketEvents)
        .where(eq(ticketEvents.type, 'comment'))
      const payload = event!.payload as { mentions: { id: string }[] }

      expect(payload.mentions.map((m) => m.id)).toEqual([readerId])
    })

    it('notifies a mentioned colleague of an internal comment', async () => {
      const before = (await mentionRows(readerId)).length
      const response = await comment('comments/internal', {
        text: 'Intern @Reader',
        mentions: [readerId],
      })

      expect(response.statusCode).toBe(201)
      expect(await mentionRows(readerId)).toHaveLength(before + 1)

      const [event] = await db
        .select()
        .from(ticketEvents)
        .where(eq(ticketEvents.type, 'internal_comment'))

      expect(event!.ticketId).toBe(ticketId)
    })

    it('ignores users who cannot read tickets and notifies nobody without a mention', async () => {
      const before = (await db.select().from(outbox).where(eq(outbox.eventType, 'ticket.mentioned')))
        .length

      await comment('comments', { text: 'Nur ein Kommentar' })
      await comment('comments', { text: 'Fremder', mentions: [strangerId] })

      const after = (await db.select().from(outbox).where(eq(outbox.eventType, 'ticket.mentioned')))
        .length

      expect(after).toBe(before)
      expect(await mentionRows(strangerId)).toHaveLength(0)
    })

    it('does not notify again when the same write is replayed', async () => {
      const clientUuid = crypto.randomUUID()
      const send = () =>
        app.inject({
          method: 'POST',
          url: `/api/v1/tickets/${ticketNo}/comments`,
          headers: { cookie: authorCookie },
          payload: { clientUuid, text: 'Einmal @Reader', mentions: [readerId] },
        })
      const before = (await mentionRows(readerId)).length

      expect((await send()).statusCode).toBe(201)
      expect((await send()).statusCode).toBe(200)
      expect(await mentionRows(readerId)).toHaveLength(before + 1)
    })
  },
)
