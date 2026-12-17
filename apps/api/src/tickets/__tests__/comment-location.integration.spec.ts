import { randomUUID } from 'node:crypto'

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
import { generateQrToken } from '../../objects/qr'

/**
 * The position as an attachment of a comment (`specs/20-location-sharing.md`
 * §20.8, ADR-0089, WP-M71-07): the comment carries text, a photo or a
 * position — one of them or all three.
 *
 * The switch „nur intern" (ADR-0034) applies to **everything** the comment
 * carries: the position of an internal comment stays in the house, the position
 * of a normal comment reaches everybody who may see the ticket — the reporter
 * of the fault over the QR code included.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped comment location integration: ${testDatabase.reason}\n`)
}

const { locations, objects, roles, ticketEvents, tickets, userRoles, users } = schema

const POSITION = {
  latitude: 52.520008,
  longitude: 13.404954,
  accuracy: 12.5,
  capturedAt: '2026-12-17T08:30:00.000Z',
}

type AnswerBody = {
  location?: {
    latitude?: number
    longitude?: number
    accuracyM?: number | null
  } | null
  events?: { type: string }[]
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the position as an attachment of a comment (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let cookie = ''
    let colleagueId = ''

    function onlyRow<T>(rows: (T | undefined)[], what: string): T {
      const [row] = rows
      if (row === undefined) {
        throw new Error(`expected one ${what}`)
      }

      return row
    }

    /** The colleague who writes the comment — the role `admin` carries every right. */
    async function createColleague(): Promise<string> {
      const inserted = await db
        .insert(users)
        .values({
          email: `comment-location-${randomUUID()}@example.org`,
          passwordHash: 'no-login-for-this-test-user',
          givenName: 'Tara',
          familyName: 'Techniker',
        })
        .returning({ id: users.id })

      const userId = onlyRow(inserted, 'colleague').id

      const [role] = await db
        .select({ id: roles.id })
        .from(roles)
        .where(eq(roles.key, 'admin'))
        .limit(1)

      await db.insert(userRoles).values({ userId, roleId: onlyRow([role?.id], 'role admin') })

      return userId
    }

    /** The object with its QR code and the ticket with its status token. */
    async function createTicket() {
      const qrToken = generateQrToken()
      const inserted = await db
        .insert(objects)
        .values({
          objectNo: `CMT-LOC-${randomUUID().slice(0, 6)}`,
          name: 'Melde-Objekt',
          city: 'Musterstadt',
          qrToken,
          active: true,
        })
        .returning({ id: objects.id })

      const statusToken = generateQrToken()

      const ticketRows = await db
        .insert(tickets)
        .values({
          objectId: onlyRow(inserted, 'object').id,
          status: 'IN_REVIEW',
          reportedAt: new Date(),
          receivedAt: new Date(),
          deadlineAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
          statusToken,
        })
        .returning({ id: tickets.id, ticketNo: tickets.ticketNo })

      return { ticket: onlyRow(ticketRows, 'ticket'), statusToken, qrToken }
    }

    async function postComment(
      ticketNo: string,
      path: 'comments' | 'comments/internal',
      payload: Record<string, unknown>,
    ) {
      return app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/${path}`,
        headers: { cookie },
        payload,
      })
    }

    async function eventsOf(ticketId: string) {
      return await db
        .select({ id: ticketEvents.id, type: ticketEvents.type, payload: ticketEvents.payload })
        .from(ticketEvents)
        .where(eq(ticketEvents.ticketId, ticketId))
    }

    async function positionsOf(ticketId: string) {
      return await db.select().from(locations).where(eq(locations.ticketId, ticketId))
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      process.env.DATABASE_URL = url
      process.env.NODE_ENV = 'test'
      process.env.API_LOG_LEVEL = 'silent'
      process.env.RATE_LIMIT_MAX = '10000'

      app = await buildServer()

      colleagueId = await createColleague()
      cookie = `session=${(await createSession(db, colleagueId, 1)).token}`
    })

    afterAll(async () => {
      await app.close()
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('writes the position of the comment into the positions of the ticket', async () => {
      const { ticket } = await createTicket()

      const response = await postComment(ticket.ticketNo, 'comments', {
        clientUuid: randomUUID(),
        text: 'Ich bin unterwegs',
        location: POSITION,
      })

      expect(response.statusCode).toBe(201)

      const rows = await positionsOf(ticket.id)

      expect(rows).toHaveLength(1)
      expect(rows[0]?.requestId).toBeNull()
      expect(rows[0]?.userId).toBe(colleagueId)
      expect(rows[0]?.latitude).toBe(POSITION.latitude)
      expect(rows[0]?.longitude).toBe(POSITION.longitude)
      expect(rows[0]?.accuracyM).toBe(POSITION.accuracy)

      // The comment names the position it carries (§20.8) — the position itself
      // lives in `locations`.
      const comment = (await eventsOf(ticket.id)).find((event) => event.type === 'comment')
      const payload = comment?.payload as { locationId?: string; text?: string }

      expect(payload.text).toBe('Ich bin unterwegs')
      expect(payload.locationId).toBe(rows[0]?.id)

      // The position of a comment is a fixed point (§20.8, WP-M71-08): no
      // course, no end of its visibility and no share of the workflow.
      expect(rows[0]?.visibleUntil).toBeNull()

      const shared = (await eventsOf(ticket.id)).find((event) => event.type === 'location_shared')

      expect(shared).toBeUndefined()
    })

    it('accepts a comment with a position and without a text', async () => {
      const { ticket } = await createTicket()

      const response = await postComment(ticket.ticketNo, 'comments', {
        clientUuid: randomUUID(),
        location: POSITION,
      })

      expect(response.statusCode).toBe(201)
      expect(await positionsOf(ticket.id)).toHaveLength(1)
    })

    it('refuses a comment without a text and without a position', async () => {
      const { ticket } = await createTicket()

      const response = await postComment(ticket.ticketNo, 'comments', {
        clientUuid: randomUUID(),
        text: '   ',
      })

      expect(response.statusCode).toBe(400)
      expect(response.json<{ code: string }>().code).toBe('invalid_request')
      expect(await positionsOf(ticket.id)).toHaveLength(0)
    })

    it('shows the fixed position of a normal comment to the reporter with the comment', async () => {
      const { ticket, statusToken, qrToken } = await createTicket()

      await postComment(ticket.ticketNo, 'comments', {
        clientUuid: randomUUID(),
        text: 'Ich bin unterwegs',
        location: POSITION,
      })

      // The position rides with the comment (§20.8, WP-M71-08) — it is not the
      // current position of the ticket.
      const status = await app.inject({
        method: 'GET',
        url: `/api/v1/public/tickets/${statusToken}/status`,
      })

      expect(status.statusCode).toBe(200)
      expect(status.json<AnswerBody>().location).toBeNull()

      const view = await app.inject({
        method: 'GET',
        url: `/api/v1/public/objects/${qrToken}/tickets/${ticket.ticketNo}`,
      })

      expect(view.statusCode).toBe(200)

      const body = view.json<{
        comments: { text: string; location?: { latitude: number; longitude: number } | null }[]
      }>()

      expect(body.comments[0]?.location).toEqual({
        latitude: POSITION.latitude,
        longitude: POSITION.longitude,
      })
    })

    it('keeps the position of an internal comment in the house', async () => {
      const { ticket, statusToken } = await createTicket()

      const response = await postComment(ticket.ticketNo, 'comments/internal', {
        clientUuid: randomUUID(),
        text: 'Nur für die Kollegen',
        location: POSITION,
      })

      expect(response.statusCode).toBe(201)

      // The position is written — the retention job deletes it with the
      // deadline of the positions (§20.9).
      const rows = await positionsOf(ticket.id)

      expect(rows).toHaveLength(1)
      expect(rows[0]?.requestId).toBeNull()

      // The switch „nur intern" applies to everything the comment carries
      // (§20.8, ADR-0034): no public event, no position for the customer.
      const events = await eventsOf(ticket.id)

      expect(events.map((event) => event.type)).not.toContain('location_shared')

      const publicResponse = await app.inject({
        method: 'GET',
        url: `/api/v1/public/tickets/${statusToken}/status`,
      })

      expect(publicResponse.statusCode).toBe(200)

      const body = publicResponse.json<AnswerBody>()

      expect(body.location).toBeNull()
      expect(body.events?.map((event) => event.type)).not.toContain('location_shared')
    })

    it('shows the position of the comment in the ticket view of the office', async () => {
      const { ticket } = await createTicket()

      await postComment(ticket.ticketNo, 'comments/internal', {
        clientUuid: randomUUID(),
        text: 'Nur für die Kollegen',
        location: POSITION,
      })

      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticket.ticketNo}`,
        headers: { cookie },
      })

      expect(response.statusCode).toBe(200)

      const body = response.json<{
        events?: { type: string; location?: { latitude?: number; longitude?: number } | null }[]
      }>()
      const comment = body.events?.find((event) => event.type === 'internal_comment')

      // The attachment rides with the comment (§20.8).
      expect(comment?.location?.latitude).toBe(POSITION.latitude)
      expect(comment?.location?.longitude).toBe(POSITION.longitude)
    })
  },
)
