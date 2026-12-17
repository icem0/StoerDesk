import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import * as schema from '../../db/schema'
import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

/**
 * The proxy of the tiles of the map (`specs/20-location-sharing.md` §20.9,
 * ADR-0089, WP-M71-04): the server fetches the tile from the configured
 * source, hands it to the browser as its own answer and keeps it in the memory
 * of the process for a short time.
 *
 * The source of the test is a small HTTP server of the test itself: the
 * instance never talks to a foreign host in the test, and the counter of the
 * requests shows whether the tile came from the source or from the cache.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped the map tiles integration: ${testDatabase.reason}\n`)
}

/** A PNG of one pixel — the bytes the source of the test answers with. */
const TILE_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
)

/** The attribution of the source of the test. */
const ATTRIBUTION = 'Test tiles'

/** The name of the instance in the request of the source of the test. */
const USER_AGENT = 'StoerDesk-Test'

describe.skipIf(testDatabase.status === 'unavailable')(
  'the tiles of the map of the instance (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let source: Server
    let tileTemplate = ''
    let officeCookie = ''
    let customerCookie = ''

    /** The requests the source of the test has seen. */
    const sourceRequests: { url: string; userAgent: string | undefined }[] = []

    async function userIdFor(email: string): Promise<string> {
      const inserted = await db
        .insert(schema.users)
        .values({ email, passwordHash: 'no-login-for-this-test-user' })
        .returning({ id: schema.users.id })

      return inserted[0]?.id ?? ''
    }

    async function roleIdFor(key: string): Promise<string> {
      const rows = await db
        .select({ id: schema.roles.id })
        .from(schema.roles)
        .where(eq(schema.roles.key, key))
        .limit(1)

      return rows[0]?.id ?? ''
    }

    beforeAll(async () => {
      // The source of the tiles: it answers every request with the same PNG.
      source = createServer((request, response) => {
        sourceRequests.push({
          url: request.url ?? '',
          userAgent: request.headers['user-agent'],
        })

        response.writeHead(200, { 'content-type': 'image/png' })
        response.end(TILE_BYTES)
      })

      await new Promise<void>((resolve) => source.listen(0, '127.0.0.1', resolve))

      const port = (source.address() as AddressInfo).port
      tileTemplate = `http://127.0.0.1:${port}/tiles/{z}/{x}/{y}.png`

      process.env.MAP_TILE_URL = tileTemplate
      process.env.MAP_TILE_ATTRIBUTION = ATTRIBUTION
      process.env.MAP_TILE_USER_AGENT = USER_AGENT

      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      const officeUserId = await userIdFor(`map-office-${Date.now()}@example.invalid`)
      const customerUserId = await userIdFor(`map-customer-${Date.now()}@example.invalid`)

      // The office reads tickets (`ticket.read`), the customer never does.
      await db.insert(schema.userRoles).values([
        { userId: officeUserId, roleId: await roleIdFor('office') },
        { userId: customerUserId, roleId: await roleIdFor('customer') },
      ])

      officeCookie = `session=${(await createSession(db, officeUserId, 1)).token}`
      customerCookie = `session=${(await createSession(db, customerUserId, 1)).token}`

      process.env.DATABASE_URL = url
      process.env.NODE_ENV = 'test'
      process.env.API_LOG_LEVEL = 'silent'
      process.env.RATE_LIMIT_MAX = '10000'

      app = await buildServer()
    })

    afterAll(async () => {
      await app.close()
      await new Promise<void>((resolve) => source.close(() => resolve()))
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('serves the tile of the source with the attribution of the source', async () => {
      sourceRequests.length = 0

      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/maps/tiles/2/1/1.png',
        headers: { cookie: officeCookie },
      })

      expect(response.statusCode).toBe(200)
      expect(response.headers['content-type']).toBe('image/png')
      expect(response.headers['x-tile-attribution']).toBe(ATTRIBUTION)
      expect(response.rawPayload.equals(TILE_BYTES)).toBe(true)

      // The source got the tile of the request and the name of the instance.
      expect(sourceRequests).toHaveLength(1)
      expect(sourceRequests[0]?.url).toBe('/tiles/2/1/1.png')
      expect(sourceRequests[0]?.userAgent).toBe(USER_AGENT)
    })

    it('keeps the tile in the memory of the process', async () => {
      sourceRequests.length = 0

      const first = await app.inject({
        method: 'GET',
        url: '/api/v1/maps/tiles/5/10/12.png',
        headers: { cookie: officeCookie },
      })

      expect(first.statusCode).toBe(200)
      expect(sourceRequests).toHaveLength(1)

      const second = await app.inject({
        method: 'GET',
        url: '/api/v1/maps/tiles/5/10/12.png',
        headers: { cookie: officeCookie },
      })

      expect(second.statusCode).toBe(200)
      // The second answer comes from the memory of the process — the source is
      // asked once (§20.9).
      expect(sourceRequests).toHaveLength(1)
    })

    it('refuses numbers that are no tile of the world', async () => {
      const zoomTooHigh = await app.inject({
        method: 'GET',
        url: '/api/v1/maps/tiles/25/1/1.png',
        headers: { cookie: officeCookie },
      })

      expect(zoomTooHigh.statusCode).toBe(400)
      expect((zoomTooHigh.json() as { code: string }).code).toBe('invalid_request')

      // The zoom level 2 has four columns and four rows.
      const columnOutOfRange = await app.inject({
        method: 'GET',
        url: '/api/v1/maps/tiles/2/4/1.png',
        headers: { cookie: officeCookie },
      })

      expect(columnOutOfRange.statusCode).toBe(400)

      const rowOutOfRange = await app.inject({
        method: 'GET',
        url: '/api/v1/maps/tiles/2/1/9.png',
        headers: { cookie: officeCookie },
      })

      expect(rowOutOfRange.statusCode).toBe(400)

      const notANumber = await app.inject({
        method: 'GET',
        url: '/api/v1/maps/tiles/2/abc/1.png',
        headers: { cookie: officeCookie },
      })

      expect(notANumber.statusCode).toBe(400)
    })

    it('refuses the reader without the permission', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/maps/tiles/2/1/1.png',
        headers: { cookie: customerCookie },
      })

      expect(response.statusCode).toBe(403)
      expect((response.json() as { code: string }).code).toBe('forbidden')
    })

    it('answers map_disabled without a source', async () => {
      delete process.env.MAP_TILE_URL

      const plain = await buildServer()

      try {
        const response = await plain.inject({
          method: 'GET',
          url: '/api/v1/maps/tiles/2/1/1.png',
          headers: { cookie: officeCookie },
        })

        expect(response.statusCode).toBe(404)
        expect(response.json()).toStrictEqual({ code: 'map_disabled', params: {} })
      } finally {
        await plain.close()
        process.env.MAP_TILE_URL = tileTemplate
      }
    })
  },
)
