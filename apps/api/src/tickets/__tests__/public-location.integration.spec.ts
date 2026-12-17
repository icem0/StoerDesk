import { randomUUID } from 'node:crypto'

import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { buildServer } from '../../index'
import { generateQrToken } from '../../objects/qr'

/**
 * The position of a colleague in the **public** answer of a ticket
 * (`specs/20-location-sharing.md` §20.7, ADR-0089, WP-M71-05): the reporter of
 * the fault over the QR code sees where the technician is — only while the
 * visibility lasts. After it the answer keeps the sentence of the public page
 * and loses the coordinates.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped public location integration: ${testDatabase.reason}\n`)
}

const { locations, objects, ticketEvents, tickets, users } = schema

type AnswerBody = {
  ticketNo?: string
  events?: { type: string; at: string }[]
  location?: {
    latitude?: number
    longitude?: number
    accuracyM?: number | null
    visibleUntil?: string
  } | null
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the position of a colleague in the public answer of a ticket (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let colleagueId = ''

    function onlyRow<T>(rows: (T | undefined)[], what: string): T {
      const [row] = rows

      if (!row) {
        throw new Error(`expected one ${what}`)
      }

      return row
    }

    /** The colleague who shared his position (§20.4). */
    async function createColleague(): Promise<string> {
      const inserted = await db
        .insert(users)
        .values({
          email: `public-location-${randomUUID()}@example.org`,
          passwordHash: 'no-login-for-this-test-user',
          givenName: 'Techniker',
          familyName: 'Beispiel',
        })
        .returning({ id: users.id })

      return onlyRow(inserted, 'colleague').id
    }

    /** The object with its QR code and the ticket with its status token. */
    async function createTicket() {
      const qrToken = generateQrToken()
      const statusToken = generateQrToken()

      const inserted = await db
        .insert(objects)
        .values({
          objectNo: `PUB-LOC-${randomUUID().slice(0, 6)}`,
          name: 'Melde-Objekt',
          city: 'Musterstadt',
          qrToken,
          active: true,
        })
        .returning({ id: objects.id })

      const objectId = onlyRow(inserted, 'object').id

      const ticketRows = await db
        .insert(tickets)
        .values({
          objectId,
          status: 'IN_REVIEW',
          reportedAt: new Date(),
          receivedAt: new Date(),
          deadlineAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
          statusToken,
        })
        .returning({ id: tickets.id, ticketNo: tickets.ticketNo })

      return {
        qrToken,
        statusToken,
        ticket: onlyRow(ticketRows, 'ticket'),
      }
    }

    /** The answer of the colleague: the event of the share and the position. */
    async function sharePosition(
      ticketId: string,
      visibleUntil: Date,
    ): Promise<void> {
      await db.insert(ticketEvents).values({
        ticketId,
        type: 'location_shared',
        actorKind: 'user',
        actorUserId: colleagueId,
        payload: { requestId: randomUUID(), visibilityMinutes: 30 },
      })

      // A position of the workflow answers a request (§20.4, WP-M71-08): a
      // course of 30 minutes.
      const [request] = await db
        .insert(schema.locationRequests)
        .values({
          ticketId,
          ruleKey: 'location',
          actionKey: 'action_1',
          userId: colleagueId,
          requestedByUserId: colleagueId,
          status: 'accepted',
          mode: 'track',
          minutes: 30,
          expiresAt: new Date(Date.now() + 15 * 60_000),
        })
        .returning({ id: schema.locationRequests.id })

      await db.insert(locations).values({
        ticketId,
        requestId: request?.id ?? null,
        userId: colleagueId,
        latitude: 52.520008,
        longitude: 13.404954,
        accuracyM: 12.5,
        visibleUntil,
        capturedAt: new Date(),
      })
    }

    const objectView = (qrToken: string, ticketNo: string) =>
      app.inject({
        method: 'GET',
        url: `/api/v1/public/objects/${qrToken}/tickets/${ticketNo}`,
      })

    const statusView = (statusToken: string) =>
      app.inject({ method: 'GET', url: `/api/v1/public/tickets/${statusToken}/status` })

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })

      process.env.DATABASE_URL = url
      process.env.NODE_ENV = 'test'
      process.env.API_LOG_LEVEL = 'silent'
      process.env.RATE_LIMIT_MAX = '10000'

      app = await buildServer()

      colleagueId = await createColleague()
    })

    afterAll(async () => {
      await app.close()
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('carries the position of the colleague while the visibility lasts', async () => {
      const { qrToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() + 30 * 60 * 1000))

      const response = await objectView(qrToken, ticket.ticketNo)
      const body = response.json<AnswerBody>()

      expect(response.statusCode).toBe(200)
      // The answer is addressed by a capability token and carries the position
      // of a colleague — no shared cache may store a copy of it.
      expect(response.headers['cache-control']).toBe('no-store')
      expect(body.location?.latitude).toBe(52.520008)
      expect(body.location?.longitude).toBe(13.404954)
      expect(body.location?.accuracyM).toBe(12.5)
      expect(typeof body.location?.visibleUntil).toBe('string')

      // The share is a public event of the ticket (§20.7).
      expect(body.events?.map((event) => event.type)).toContain('location_shared')
    })

    it('carries the position on the status page of the QR code too', async () => {
      const { statusToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() + 30 * 60 * 1000))

      const response = await statusView(statusToken)
      const body = response.json<AnswerBody>()

      expect(response.statusCode).toBe(200)
      expect(response.headers['cache-control']).toBe('no-store')
      expect(body.location?.latitude).toBe(52.520008)
      expect(body.location?.longitude).toBe(13.404954)
      expect(body.events?.map((event) => event.type)).toContain('location_shared')
    })

    it('loses the position after the visibility and keeps the sentence', async () => {
      const { qrToken, statusToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() - 60 * 1000))

      const objectResponse = await objectView(qrToken, ticket.ticketNo)
      const objectBody = objectResponse.json<AnswerBody>()

      expect(objectResponse.statusCode).toBe(200)
      expect(objectBody.location).toBeNull()
      // The sentence of the public page stays — the event is still there.
      expect(objectBody.events?.map((event) => event.type)).toContain('location_shared')

      const statusResponse = await statusView(statusToken)
      const statusBody = statusResponse.json<AnswerBody>()

      expect(statusResponse.statusCode).toBe(200)
      expect(statusBody.location).toBeNull()
      expect(statusBody.events?.map((event) => event.type)).toContain('location_shared')
    })

    it('never names the colleague in the public answer', async () => {
      const { qrToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() + 30 * 60 * 1000))

      const response = await objectView(qrToken, ticket.ticketNo)
      const serialized = JSON.stringify(response.json<AnswerBody>())

      expect(response.statusCode).toBe(200)
      // The position is personal data of the colleague (§20.10): the public
      // answer carries the numbers and nothing else.
      expect(serialized).not.toContain('Techniker')
      expect(serialized).not.toContain('Beispiel')
      expect(serialized).not.toContain(colleagueId)
    })

    it('answers no position for a ticket without a share', async () => {
      const { qrToken, ticket } = await createTicket()

      const response = await objectView(qrToken, ticket.ticketNo)
      const body = response.json<AnswerBody>()

      expect(response.statusCode).toBe(200)
      expect(body.location).toBeNull()
      expect(body.events?.map((event) => event.type)).not.toContain('location_shared')
    })
  },
)
