import { randomUUID } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { buildServer } from '../../index'
import { generateQrToken } from '../../objects/qr'
import { mapTileOf, tileCapabilityFor } from '../tiles'

/**
 * The public tile route of the map (`specs/20-location-sharing.md` §20.9,
 * ADR-0089, WP-M71-05b): the public pages have no session, so they carry a
 * **short-lived capability** of the ticket — an HMAC over the ticket and the
 * deadline of the visibility of its position. The route serves only the tiles
 * around the visible position: a capability is no open tile proxy for the
 * internet.
 *
 * Every failure of the route answers the same code — a malformed, a forged
 * and an expired capability, a ticket without a visible position and a tile
 * outside the window answer `404 tile_capability_invalid`. The route never
 * tells a caller whether a ticket exists.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped the public map tiles integration: ${testDatabase.reason}\n`)
}

const { locations, objects, ticketEvents, tickets, users } = schema

/** The position of the colleague of the test. */
const LATITUDE = 52.520008
const LONGITUDE = 13.404954

/** The zoom level of the map of the component (§20.9). */
const ZOOM = 16

/** A PNG of one pixel — the bytes the source of the test answers with. */
const TILE_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
)

/** The attribution of the source of the test. */
const ATTRIBUTION = 'Test tiles'

/** The secret of the instance — the key of the capability (§20.9). */
const SECRET = 'public-tiles-test-secret-0123456789abcdef'

type AnswerBody = {
  location?: { latitude?: number; longitude?: number } | null
  tileCapability?: string | null
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the public tiles of the map of the instance (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let source: Server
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
          email: `public-tiles-${randomUUID()}@example.org`,
          passwordHash: 'no-login-for-this-test-user',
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
          objectNo: `PUB-TILES-${randomUUID().slice(0, 6)}`,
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
    async function sharePosition(ticketId: string, visibleUntil: Date): Promise<void> {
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
        latitude: LATITUDE,
        longitude: LONGITUDE,
        accuracyM: 12.5,
        visibleUntil,
        capturedAt: new Date(),
      })
    }

    /** The answer of the public status page — it carries the capability. */
    async function capabilityOf(statusToken: string): Promise<string> {
      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/public/tickets/${statusToken}/status`,
      })

      expect(response.statusCode).toBe(200)

      const capability = response.json<AnswerBody>().tileCapability

      if (typeof capability !== 'string') {
        throw new Error('expected a capability in the public answer')
      }

      return capability
    }

    beforeAll(async () => {
      // The source of the tiles: it answers every request with the same PNG.
      source = createServer((_request, response) => {
        response.writeHead(200, { 'content-type': 'image/png' })
        response.end(TILE_BYTES)
      })

      await new Promise<void>((resolve) => source.listen(0, '127.0.0.1', resolve))

      const port = (source.address() as AddressInfo).port

      process.env.MAP_TILE_URL = `http://127.0.0.1:${port}/tiles/{z}/{x}/{y}.png`
      process.env.MAP_TILE_ATTRIBUTION = ATTRIBUTION
      process.env.SESSION_SECRET = SECRET
      process.env.DATABASE_URL = url
      process.env.NODE_ENV = 'test'
      process.env.API_LOG_LEVEL = 'silent'
      process.env.RATE_LIMIT_MAX = '10000'

      await migrate(db, { migrationsFolder })

      app = await buildServer()

      colleagueId = await createColleague()
    })

    afterAll(async () => {
      await app.close()
      await new Promise<void>((resolve) => source.close(() => resolve()))
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('serves the tile of the position with the capability of the ticket', async () => {
      const { statusToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() + 30 * 60 * 1000))

      const capability = await capabilityOf(statusToken)
      const center = mapTileOf(LATITUDE, LONGITUDE, ZOOM)

      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/public/map-tiles/${capability}/${ZOOM}/${center.x}/${center.y}.png`,
      })

      expect(response.statusCode).toBe(200)
      expect(response.headers['content-type']).toBe('image/png')
      expect(response.headers['x-tile-attribution']).toBe(ATTRIBUTION)
      // The answer is addressed by a capability token — no shared cache may
      // store a copy of it.
      expect(response.headers['cache-control']).toBe('no-store')
      expect(response.rawPayload.equals(TILE_BYTES)).toBe(true)
    })

    it('serves the neighbours of the tile of the position', async () => {
      const { statusToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() + 30 * 60 * 1000))

      const capability = await capabilityOf(statusToken)
      const center = mapTileOf(LATITUDE, LONGITUDE, ZOOM)

      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/public/map-tiles/${capability}/${ZOOM}/${center.x + 1}/${center.y - 1}.png`,
      })

      expect(response.statusCode).toBe(200)
    })

    it('refuses a tile outside the window around the position', async () => {
      const { statusToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() + 30 * 60 * 1000))

      const capability = await capabilityOf(statusToken)
      const center = mapTileOf(LATITUDE, LONGITUDE, ZOOM)

      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/public/map-tiles/${capability}/${ZOOM}/${center.x + 5}/${center.y}.png`,
      })

      expect(response.statusCode).toBe(404)
      expect(response.json()).toStrictEqual({ code: 'tile_capability_invalid', params: {} })
    })

    it('answers a wrong capability and a wrong ticket the same way', async () => {
      const { statusToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() + 30 * 60 * 1000))

      const capability = await capabilityOf(statusToken)
      const center = mapTileOf(LATITUDE, LONGITUDE, ZOOM)

      // A forged capability: the signature of another secret. Flipping the
      // last character of the base64url signature is no forgery: its low bits
      // are padding, so a few flips decode to the same signature.
      const [capabilityTicketId = '', capabilityDeadline = '0'] = capability.split('.')
      const forged = tileCapabilityFor(
        capabilityTicketId,
        new Date(Number(capabilityDeadline)),
        `${SECRET}-other`,
      )

      const forgedAnswer = await app.inject({
        method: 'GET',
        url: `/api/v1/public/map-tiles/${forged}/${ZOOM}/${center.x}/${center.y}.png`,
      })

      // A valid capability of a ticket without a visible position.
      const empty = await createTicket()
      const unknown = tileCapabilityFor(
        empty.ticket.id,
        new Date(Date.now() + 30 * 60 * 1000),
        SECRET,
      )

      const unknownAnswer = await app.inject({
        method: 'GET',
        url: `/api/v1/public/map-tiles/${unknown}/${ZOOM}/${center.x}/${center.y}.png`,
      })

      expect(forgedAnswer.statusCode).toBe(404)
      expect(unknownAnswer.statusCode).toBe(404)
      // The route never tells a caller whether a ticket exists.
      expect(forgedAnswer.json()).toStrictEqual(unknownAnswer.json())
      expect(forgedAnswer.json()).toStrictEqual({
        code: 'tile_capability_invalid',
        params: {},
      })
    })

    it('refuses a capability after the deadline of the visibility', async () => {
      const { statusToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() + 30 * 60 * 1000))

      const capability = await capabilityOf(statusToken)
      const center = mapTileOf(LATITUDE, LONGITUDE, ZOOM)

      // The same ticket, but the capability of a deadline that has passed.
      const expired = tileCapabilityFor(ticket.id, new Date(Date.now() - 60 * 1000), SECRET)

      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/public/map-tiles/${expired}/${ZOOM}/${center.x}/${center.y}.png`,
      })

      expect(response.statusCode).toBe(404)
      expect(response.json()).toStrictEqual({ code: 'tile_capability_invalid', params: {} })
      expect(capability).not.toBe(expired)
    })

    it('writes no capability into the log of the instance', async () => {
      const { statusToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() + 30 * 60 * 1000))

      const capability = await capabilityOf(statusToken)
      const center = mapTileOf(LATITUDE, LONGITUDE, ZOOM)

      const written: string[] = []
      const spy = vi.spyOn(process.stdout, 'write').mockImplementation((chunk) => {
        written.push(String(chunk))

        return true
      })

      try {
        // A server that writes its log lines to the console.
        process.env.API_LOG_LEVEL = 'info'

        const loud = await buildServer()

        try {
          await loud.inject({
            method: 'GET',
            url: `/api/v1/public/map-tiles/${capability}/${ZOOM}/${center.x}/${center.y}.png`,
          })

          // Another request: the console writes its request line, so the
          // capture really sees the log of the instance.
          await loud.inject({ method: 'GET', url: '/api/v1/health' })
        } finally {
          await loud.close()
        }
      } finally {
        spy.mockRestore()
        process.env.API_LOG_LEVEL = 'silent'
      }

      // The capability is a secret of the ticket: it is in the path of the
      // request, so the log of the instance must not carry it (§20.9).
      expect(written.join('')).toContain('incoming request')
      expect(written.join('')).not.toContain(capability)
    })

    it('carries the capability only while the position is visible', async () => {
      const { statusToken, ticket } = await createTicket()

      await sharePosition(ticket.id, new Date(Date.now() - 60 * 1000))

      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/public/tickets/${statusToken}/status`,
      })

      const body = response.json<AnswerBody>()

      expect(response.statusCode).toBe(200)
      // The visibility is over: the answer keeps the sentence and loses the
      // position — and the capability with it.
      expect(body.location).toBeNull()
      expect(body.tileCapability).toBeNull()
    })
  },
)
