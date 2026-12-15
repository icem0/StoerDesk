import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { seedTicketStatuses } from '../../db/seed/statuses'
import { buildServer } from '../../index'
import { generateQrToken } from '../../objects/qr'

/**
 * The duplicate hint of the public report path (`specs/06-report-form.md` §7.8,
 * WP-M2-08): the open tickets of an object and the public comment on them.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped duplicate hint integration: ${testDatabase.reason}\n`)
}

const { objects, ticketEvents, ticketStatuses, tickets } = schema

type ErrorBody = { code?: string; params?: Record<string, unknown> }
type OpenTicketsBody = {
  tickets?: { ticketId: string; ticketNo: string; status: string; reportedAt: string }[]
}
type CommentBody = { ticketNo?: string; at?: string }

/** The spam counter counts per IP inside a 10-minute window (WP-M2-07). */
let nextTestIpIndex = 0
const nextTestIp = () => {
  nextTestIpIndex += 1

  return `10.77.${Math.floor(nextTestIpIndex / 256) % 256}.${nextTestIpIndex % 256}`
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'duplicate hint of the public report path (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance

    function onlyRow<T>(rows: (T | undefined)[], what: string): T {
      const [row] = rows

      if (!row) {
        throw new Error(`expected one ${what}`)
      }

      return row
    }

    const openTickets = (query: Record<string, string>) =>
      app.inject({
        method: 'GET',
        url: `/api/v1/public/tickets/open?${new URLSearchParams(query)}`,
      })

    const comment = (ticketNo: string, payload: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: `/api/v1/public/tickets/${ticketNo}/comments`,
        payload,
      })

    const report = (payload: Record<string, unknown>) =>
      app.inject({
        method: 'POST',
        url: '/api/v1/public/tickets',
        // §19.6: the report is only accepted with the confirmation of the
        // trained person.
        payload: { trainedPersonConfirmed: true, ...payload },
        remoteAddress: nextTestIp(),
      })

    async function createObject(objectNo: string) {
      const inserted = await db
        .insert(objects)
        .values({
          objectNo,
          name: `Melde-Objekt ${objectNo}`,
          city: 'Musterstadt',
          qrToken: generateQrToken(),
          active: true,
        })
        .returning()

      return onlyRow(inserted, `object ${objectNo}`)
    }

    async function createTicket(
      objectId: string,
      overrides: Partial<typeof tickets.$inferInsert> = {},
    ) {
      const reportedAt = overrides.reportedAt ?? new Date()

      const inserted = await db
        .insert(tickets)
        .values({
          objectId,
          status: 'NEW',
          reportedAt,
          receivedAt: reportedAt,
          deadlineAt: new Date(reportedAt.getTime() + 72 * 60 * 60 * 1000),
          ...overrides,
        })
        .returning()

      return onlyRow(inserted, 'ticket')
    }

    async function eventsOf(ticketId: string) {
      return db.select().from(ticketEvents).where(eq(ticketEvents.ticketId, ticketId))
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedTicketStatuses(db)
      await db.insert(ticketStatuses).values({
        key: 'DONE',
        names: { de: 'Erledigt', en: 'Done' },
        color: '#16a34a',
        position: 10,
        active: true,
        isTerminal: true,
      })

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

    it('lists the open tickets of the object, oldest first', async () => {
      const object = await createObject('7201_01')
      const other = await createObject('7202_01')

      const first = await createTicket(object.id, {
        status: 'NEW',
        reportedAt: new Date('2026-11-01T08:00:00.000Z'),
      })
      const second = await createTicket(object.id, {
        status: 'IN_REVIEW',
        reportedAt: new Date('2026-11-01T09:00:00.000Z'),
      })
      // A closed ticket, a configured final status and a suspected spam report
      // never appear in the hint.
      await createTicket(object.id, {
        status: 'CLOSED',
        reportedAt: new Date('2026-11-01T10:00:00.000Z'),
      })
      await createTicket(object.id, {
        status: 'DONE',
        reportedAt: new Date('2026-11-01T10:30:00.000Z'),
      })
      await createTicket(object.id, {
        status: 'NEW',
        suspectedSpam: true,
        reportedAt: new Date('2026-11-01T11:00:00.000Z'),
      })
      // A ticket of another object never appears either.
      await createTicket(other.id, { status: 'NEW' })

      const response = await openTickets({ qrToken: object.qrToken ?? '' })
      const body = response.json<OpenTicketsBody>()

      expect(response.statusCode).toBe(200)
      expect(body.tickets?.map((ticket) => ticket.ticketNo)).toEqual([
        first.ticketNo,
        second.ticketNo,
      ])
      expect(body.tickets?.[0]?.status).toBe('NEW')
      // The hint never carries a description, a contact or a status token.
      expect(Object.keys(body.tickets?.[0] ?? {}).sort()).toEqual([
        'reportedAt',
        'status',
        'ticketId',
        'ticketNo',
      ])
    })

    it('lists all open tickets of the object regardless of system', async () => {
      const object = await createObject('7203_01')

      const withTicket = await createTicket(object.id, { status: 'NEW' })
      const withoutTicket = await createTicket(object.id, {})

      const response = await openTickets({ qrToken: object.qrToken ?? '' })
      const body = response.json<OpenTicketsBody>()

      expect(body.tickets?.map((ticket) => ticket.ticketNo)).toEqual([
        withTicket.ticketNo,
        withoutTicket.ticketNo,
      ])
    })

    it('follows the final flag of the status administration (WP-M46-03)', async () => {
      await db
        .insert(schema.ticketStatuses)
        .values([
          { key: 'DONE', names: { de: 'Erledigt', en: 'Done' }, position: 20, isTerminal: true },
          { key: 'ON_HOLD', names: { de: 'Wartet', en: 'On hold' }, position: 21, isTerminal: false },
        ])
        .onConflictDoNothing()

      const object = await createObject('7204_01')
      const done = await createTicket(object.id, {
        status: 'DONE',
        reportedAt: new Date('2026-11-02T08:00:00.000Z'),
      })
      const onHold = await createTicket(object.id, {
        status: 'ON_HOLD',
        reportedAt: new Date('2026-11-02T09:00:00.000Z'),
      })

      const response = await openTickets({ qrToken: object.qrToken ?? '' })
      const body = response.json<OpenTicketsBody>()

      expect(body.tickets?.map((ticket) => ticket.ticketNo)).toEqual([onHold.ticketNo])

      const closedResponse = await comment(done.ticketNo, {
        qrToken: object.qrToken ?? '',
        clientUuid: crypto.randomUUID(),
        statusToken: object.qrToken ?? '',
        text: 'Text',
      })
      expect(closedResponse.statusCode).toBe(422)
      expect(closedResponse.json<ErrorBody>().code).toBe('ticket_closed')
    })

    it('answers 404 for an unknown token', async () => {
      const unknownToken = await openTickets({ qrToken: 'unknownTokenXXXXXXXXXX' })

      expect(unknownToken.statusCode).toBe(404)
      expect(unknownToken.json<ErrorBody>().code).toBe('qr_token_not_found')
    })

    it('writes one comment event on the open ticket', async () => {
      const object = await createObject('7206_01')
      const ticket = await createTicket(object.id, {
        status: 'ASSIGNED',
        statusToken: object.qrToken,
      })

      const response = await comment(ticket.ticketNo, {
        qrToken: object.qrToken ?? '',
        clientUuid: crypto.randomUUID(),
        statusToken: object.qrToken ?? '',
        text: 'Die Störung besteht weiterhin.',
        locale: 'de',
        contact: { phone: '030 123456' },
      })
      const body = response.json<CommentBody>()

      expect(response.statusCode).toBe(201)
      expect(body.ticketNo).toBe(ticket.ticketNo)
      expect(body.at).toBeDefined()

      const events = await eventsOf(ticket.id)
      const comment_ = events.find((event) => event.type === 'comment')

      expect(events).toHaveLength(1)
      expect(comment_?.actorKind).toBe('public')
      expect(comment_?.actorUserId).toBeNull()
      expect(comment_?.payload).toEqual({
        source: 'duplicate_hint',
        locale: 'de',
        text: 'Die Störung besteht weiterhin.',
        faultTemplateKeys: [],
        contact: { phone: '030 123456' },
      })
    })

    it('rejects a comment on an unknown, a foreign and a closed ticket', async () => {
      const object = await createObject('7207_01')
      const other = await createObject('7208_01')
      const foreign = await createTicket(other.id, { status: 'NEW' })
      const closed = await createTicket(object.id, { status: 'CLOSED' })
      const finalTicket = await createTicket(object.id, { status: 'DONE' })

      const unknown = await comment('ST-1970-0001', {
        qrToken: object.qrToken ?? '',
        clientUuid: crypto.randomUUID(),
        statusToken: object.qrToken ?? '',
        text: 'Text',
      })
      const foreignResponse = await comment(foreign.ticketNo, {
        qrToken: object.qrToken ?? '',
        clientUuid: crypto.randomUUID(),
        statusToken: object.qrToken ?? '',
        text: 'Text',
      })
      const closedResponse = await comment(closed.ticketNo, {
        qrToken: object.qrToken ?? '',
        clientUuid: crypto.randomUUID(),
        statusToken: object.qrToken ?? '',
        text: 'Text',
      })
      const finalResponse = await comment(finalTicket.ticketNo, {
        qrToken: object.qrToken ?? '',
        clientUuid: crypto.randomUUID(),
        statusToken: object.qrToken ?? '',
        text: 'Text',
      })
      const unknownToken = await comment(foreign.ticketNo, {
        qrToken: 'unknownTokenXXXXXXXXXX',
        clientUuid: crypto.randomUUID(),
        statusToken: object.qrToken ?? '',
        text: 'Text',
      })

      expect(unknown.statusCode).toBe(404)
      expect(unknown.json<ErrorBody>().code).toBe('ticket_not_found')
      expect(foreignResponse.statusCode).toBe(422)
      expect(foreignResponse.json<ErrorBody>().code).toBe('ticket_object_mismatch')
      expect(closedResponse.statusCode).toBe(422)
      expect(closedResponse.json<ErrorBody>().code).toBe('ticket_closed')
      expect(finalResponse.statusCode).toBe(422)
      expect(finalResponse.json<ErrorBody>().code).toBe('ticket_closed')
      expect(unknownToken.statusCode).toBe(404)
      expect(unknownToken.json<ErrorBody>().code).toBe('qr_token_not_found')
    })

    it('requires a text or a fault key for a comment', async () => {
      const object = await createObject('7209_01')
      const ticket = await createTicket(object.id, { status: 'NEW' })

      const response = await comment(ticket.ticketNo, {
        qrToken: object.qrToken ?? '',
        clientUuid: crypto.randomUUID(),
        statusToken: object.qrToken ?? '',
      })

      expect(response.statusCode).toBe(422)
      expect(response.json<ErrorBody>().code).toBe('comment_text_required')
      expect(await eventsOf(ticket.id)).toHaveLength(0)
    })

    it('stores the open ticket as the parent of a new report', async () => {
      const object = await createObject('7210_01')
      const parent = await createTicket(object.id, { status: 'NEW' })
      const clientUuid = crypto.randomUUID()

      const response = await report({
        qrToken: object.qrToken ?? '',
        clientUuid,
        text: 'Meldung trotzdem neu',
        contact: { phone: '030 123456' },
        parentTicketId: parent.id,
      })

      expect(response.statusCode).toBe(201)

      const [stored] = await db.select().from(tickets).where(eq(tickets.clientUuid, clientUuid))

      expect(stored?.parentTicketId).toBe(parent.id)
    })

    it('rejects a foreign parent and ignores a parent that was closed meanwhile', async () => {
      const object = await createObject('7211_01')
      const other = await createObject('7212_01')
      const foreign = await createTicket(other.id, { status: 'NEW' })
      const closed = await createTicket(object.id, { status: 'CLOSED' })
      const finalTicket = await createTicket(object.id, { status: 'DONE' })

      const foreignResponse = await report({
        qrToken: object.qrToken ?? '',
        clientUuid: crypto.randomUUID(),
        text: 'Meldung mit fremdem Bezug',
        contact: { phone: '030 123456' },
        parentTicketId: foreign.id,
      })

      expect(foreignResponse.statusCode).toBe(422)
      expect(foreignResponse.json<ErrorBody>().code).toBe('duplicate_parent_invalid')

      const clientUuid = crypto.randomUUID()
      const closedResponse = await report({
        qrToken: object.qrToken ?? '',
        clientUuid,
        text: 'Meldung mit geschlossenem Bezug',
        contact: { phone: '030 123456' },
        parentTicketId: closed.id,
      })

      expect(closedResponse.statusCode).toBe(201)

      const [stored] = await db.select().from(tickets).where(eq(tickets.clientUuid, clientUuid))

      expect(stored?.parentTicketId).toBeNull()

      const finalClientUuid = crypto.randomUUID()
      const finalResponse = await report({
        qrToken: object.qrToken ?? '',
        clientUuid: finalClientUuid,
        text: 'Meldung mit finalem Bezug',
        contact: { phone: '030 123456' },
        parentTicketId: finalTicket.id,
      })

      expect(finalResponse.statusCode).toBe(201)

      const [storedFinal] = await db.select().from(tickets).where(eq(tickets.clientUuid, finalClientUuid))

      expect(storedFinal?.parentTicketId).toBeNull()
    })

    it('lists the whole history of the object, newest first, without spam (WP-M51-01)', async () => {
      const object = await createObject('7290_01')

      await createTicket(object.id, {
        status: 'CLOSED',
        reportedAt: new Date('2026-10-01T08:00:00.000Z'),
        closedAt: new Date('2026-10-02T08:00:00.000Z'),
      })
      await createTicket(object.id, {
        status: 'NEW',
        reportedAt: new Date('2026-11-01T08:00:00.000Z'),
      })
      await createTicket(object.id, {
        status: 'NEW',
        suspectedSpam: true,
        reportedAt: new Date('2026-11-02T08:00:00.000Z'),
      })

      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/public/tickets/history?qrToken=${object.qrToken}`,
      })
      const body = response.json<{
        total: number
        tickets: { status: string; closedAt: string | null; description?: unknown }[]
      }>()

      expect(response.statusCode).toBe(200)
      expect(body.total).toBe(2)
      expect(body.tickets.map((ticket) => ticket.status)).toEqual(['NEW', 'CLOSED'])
      expect(body.tickets[1]?.closedAt).toBe('2026-10-02T08:00:00.000Z')
      expect(body.tickets[0]).not.toHaveProperty('description')
    })
  },
)
