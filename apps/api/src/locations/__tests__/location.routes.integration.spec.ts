import { randomUUID } from 'node:crypto'

import { desc, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import * as schema from '../../db/schema'
import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import { seedEscalation } from '../../db/seed-escalation'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

/**
 * The answer of the colleague (`specs/20-location-sharing.md` §20.5–§20.7,
 * ADR-0089, WP-M71-03): the routes of the request, the share of the position
 * and the refusal. The colleague alone decides — only the colleague the request
 * names may answer it.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped the location routes integration: ${testDatabase.reason}\n`)
}

const { escalationActions, locationRequests, locations, objects, roles, ticketEvents, tickets, userRoles, users } =
  schema

function onlyRow<T>(rows: T[], what: string): T {
  const [row] = rows

  if (!row) {
    throw new Error(`expected one ${what}`)
  }

  return row
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the routes of the position of a colleague (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let officeCookie = ''
    let colleagueCookie = ''
    let foreignCookie = ''
    let officeUserId = ''
    let colleagueId = ''
    let foreignId = ''
    let objectId = ''

    async function userIdFor(email: string): Promise<string> {
      const inserted = await db
        .insert(users)
        .values({ email, passwordHash: 'no-login-for-this-test-user' })
        .returning({ id: users.id })

      return onlyRow(inserted, `user ${email}`).id
    }

    async function roleIdFor(key: string): Promise<string> {
      return onlyRow(await db.select({ id: roles.id }).from(roles).where(eq(roles.key, key)), key).id
    }

    async function newTicket(): Promise<string> {
      const now = new Date()
      const inserted = await db
        .insert(tickets)
        .values({
          objectId,
          status: 'ASSIGNED',
          reportedAt: now,
          receivedAt: now,
          deadlineAt: new Date(now.getTime() + 60 * 60 * 1000),
          assignedUserId: colleagueId,
        })
        .returning({ ticketNo: tickets.ticketNo })

      return onlyRow(inserted, 'ticket').ticketNo
    }

    /** A request of the workflow for the colleague of the ticket (§20.2). */
    async function newRequest(
      ticketNo: string,
      userId: string,
      minutes = 60,
      share: { mode: 'static' | 'track'; minutes?: number } = { mode: 'static' },
    ): Promise<string> {
      const [row] = await db
        .select({ id: tickets.id })
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))
        .limit(1)

      const inserted = await db
        .insert(locationRequests)
        .values({
          ticketId: row?.id ?? '',
          ruleKey: 'review#1',
          actionKey: 'ask-location',
          userId,
          requestedByUserId: officeUserId,
          status: 'pending',
          mode: share.mode,
          minutes: share.mode === 'track' ? (share.minutes ?? 30) : null,
          expiresAt: new Date(Date.now() + minutes * 60 * 1000),
        })
        .returning({ id: locationRequests.id })

      return onlyRow(inserted, 'location request').id
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)
      await seedEscalation(db)

      const [object] = await db
        .insert(objects)
        .values({ objectNo: `LOC-${randomUUID().slice(0, 6)}`, name: 'Standort' })
        .returning({ id: objects.id })

      objectId = object?.id ?? ''

      officeUserId = await userIdFor(`location-office-${randomUUID()}@example.org`)
      colleagueId = await userIdFor(`location-colleague-${randomUUID()}@example.org`)
      foreignId = await userIdFor(`location-foreign-${randomUUID()}@example.org`)

      // The colleagues carry the role `office`: it holds the permission
      // `ticket.location` — the right to share the **own** position (§20.5).
      await db.insert(userRoles).values([
        { userId: officeUserId, roleId: await roleIdFor('office') },
        { userId: colleagueId, roleId: await roleIdFor('office') },
        { userId: foreignId, roleId: await roleIdFor('office') },
      ])

      // The action that asked, with its visibility of 45 minutes (§20.2).
      await db.insert(escalationActions).values({
        ruleKey: 'review#1',
        key: 'ask-location',
        type: 'request_location',
        config: { mode: 'track', minutes: 45 },
        position: 9,
      })

      officeCookie = `session=${(await createSession(db, officeUserId, 1)).token}`
      colleagueCookie = `session=${(await createSession(db, colleagueId, 1)).token}`
      foreignCookie = `session=${(await createSession(db, foreignId, 1)).token}`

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

    it('answers the request of the ticket with its state', async () => {
      const ticketNo = await newTicket()
      await newRequest(ticketNo, colleagueId, 60, { mode: 'track', minutes: 45 })

      const response = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}/location`,
        headers: { cookie: officeCookie },
      })

      expect(response.statusCode).toBe(200)

      const body = response.json() as {
        requests: { status: string; userId: string; mode: string; visibilityMinutes: number }[]
        position: unknown
        lastSharedAt: string | null
      }

      expect(body.requests).toHaveLength(1)
      expect(body.requests[0]?.status).toBe('pending')
      expect(body.requests[0]?.userId).toBe(colleagueId)
      // The mode and the length of the course the request carries (§20.2).
      expect(body.requests[0]?.mode).toBe('track')
      expect(body.requests[0]?.visibilityMinutes).toBe(45)
      expect(body.position).toBeNull()
      expect(body.lastSharedAt).toBeNull()
    })

    it('shares the position and closes the request', async () => {
      const ticketNo = await newTicket()
      await newRequest(ticketNo, colleagueId)

      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/share`,
        headers: { cookie: colleagueCookie },
        payload: {
          latitude: 52.520008,
          longitude: 13.404954,
          accuracy: 12.5,
          capturedAt: new Date().toISOString(),
        },
      })

      expect(response.statusCode).toBe(200)

      const [ticket] = await db
        .select({ id: tickets.id })
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))
        .limit(1)

      const written = await db
        .select({ latitude: locations.latitude, visibleUntil: locations.visibleUntil })
        .from(locations)
        .where(eq(locations.ticketId, ticket?.id ?? ''))

      expect(written).toHaveLength(1)
      expect(written[0]?.latitude).toBeCloseTo(52.520008)

      const [request] = await db
        .select({ status: locationRequests.status, answeredAt: locationRequests.answeredAt })
        .from(locationRequests)
        .where(eq(locationRequests.userId, colleagueId))
        .orderBy(desc(locationRequests.createdAt))

      expect(request?.status).toBe('accepted')
      expect(request?.answeredAt).not.toBeNull()

      // The position is visible while the visibility lasts (§20.7).
      const read = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}/location`,
        headers: { cookie: officeCookie },
      })

      const body = read.json() as {
        position: { latitude: number; longitude: number; userId: string } | null
        lastSharedAt: string | null
      }

      expect(body.position?.latitude).toBeCloseTo(52.520008)
      expect(body.position?.longitude).toBeCloseTo(13.404954)
      expect(body.position?.userId).toBe(colleagueId)
      expect(body.lastSharedAt).not.toBeNull()
    })

    it('writes the share into the history of the ticket', async () => {
      const ticketNo = await newTicket()
      await newRequest(ticketNo, colleagueId)

      await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/share`,
        headers: { cookie: colleagueCookie },
        payload: {
          latitude: 48.137154,
          longitude: 11.576124,
          capturedAt: new Date().toISOString(),
        },
      })

      const [ticket] = await db
        .select({ id: tickets.id })
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))
        .limit(1)

      const events = await db
        .select({ type: ticketEvents.type, actorUserId: ticketEvents.actorUserId })
        .from(ticketEvents)
        .where(eq(ticketEvents.ticketId, ticket?.id ?? ''))

      const share = events.find((event) => event.type === 'location_shared')

      expect(share).toBeDefined()
      expect(share?.actorUserId).toBe(colleagueId)
    })

    it('refuses a colleague who is not the one the request names', async () => {
      const ticketNo = await newTicket()
      await newRequest(ticketNo, colleagueId)

      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/share`,
        headers: { cookie: foreignCookie },
        payload: {
          latitude: 52.520008,
          longitude: 13.404954,
          capturedAt: new Date().toISOString(),
        },
      })

      expect(response.statusCode).toBe(403)
      expect(response.json()).toStrictEqual({ code: 'forbidden', params: { ticketId: expect.any(String) } })
    })

    it('refuses a second answer of the same request', async () => {
      const ticketNo = await newTicket()
      await newRequest(ticketNo, colleagueId)

      const body = {
        latitude: 52.520008,
        longitude: 13.404954,
        capturedAt: new Date().toISOString(),
      }

      const first = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/share`,
        headers: { cookie: colleagueCookie },
        payload: body,
      })

      expect(first.statusCode).toBe(200)

      const second = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/share`,
        headers: { cookie: colleagueCookie },
        payload: body,
      })

      expect(second.statusCode).toBe(409)
      expect((second.json() as { code: string }).code).toBe('location_request_closed')
    })

    it('writes the refusal into the history of the ticket', async () => {
      const ticketNo = await newTicket()
      await newRequest(ticketNo, colleagueId)

      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/decline`,
        headers: { cookie: colleagueCookie },
        payload: {},
      })

      expect(response.statusCode).toBe(200)

      const [ticket] = await db
        .select({ id: tickets.id })
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))
        .limit(1)

      const events = await db
        .select({ type: ticketEvents.type })
        .from(ticketEvents)
        .where(eq(ticketEvents.ticketId, ticket?.id ?? ''))

      expect(events.some((event) => event.type === 'location_declined')).toBe(true)

      // No position of a colleague who refused (§20.6).
      const position = await db
        .select({ id: locations.id })
        .from(locations)
        .where(eq(locations.ticketId, ticket?.id ?? ''))

      expect(position).toHaveLength(0)
    })

    it('answers a ticket without a request with 404', async () => {
      const ticketNo = await newTicket()

      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/share`,
        headers: { cookie: colleagueCookie },
        payload: {
          latitude: 52.520008,
          longitude: 13.404954,
          capturedAt: new Date().toISOString(),
        },
      })

      expect(response.statusCode).toBe(404)
      expect((response.json() as { code: string }).code).toBe('location_request_not_found')
    })

    it('expires a request whose deadline is past', async () => {
      const ticketNo = await newTicket()
      await newRequest(ticketNo, colleagueId, -1)

      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/share`,
        headers: { cookie: colleagueCookie },
        payload: {
          latitude: 52.520008,
          longitude: 13.404954,
          capturedAt: new Date().toISOString(),
        },
      })

      expect(response.statusCode).toBe(409)
      expect((response.json() as { code: string }).code).toBe('location_request_closed')

      // The read derives the state `expired` and writes it (§20.5).
      const read = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}/location`,
        headers: { cookie: officeCookie },
      })

      const body = read.json() as { requests: { status: string }[] }

      expect(body.requests[0]?.status).toBe('expired')
    })

    it('refuses numbers that are no position', async () => {
      const ticketNo = await newTicket()
      await newRequest(ticketNo, colleagueId)

      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/share`,
        headers: { cookie: colleagueCookie },
        payload: { latitude: 95, longitude: 13.404954, capturedAt: new Date().toISOString() },
      })

      expect(response.statusCode).toBe(400)
      expect((response.json() as { code: string }).code).toBe('invalid_request')
    })

    const point = (latitude: number) => ({
      latitude,
      longitude: 13.404954,
      accuracy: 8,
      capturedAt: new Date().toISOString(),
    })

    it('shares a fixed point that stays visible (WP-M71-08)', async () => {
      const ticketNo = await newTicket()
      await newRequest(ticketNo, colleagueId)

      const shared = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/share`,
        headers: { cookie: colleagueCookie },
        payload: point(52.5),
      })

      expect(shared.statusCode).toBe(200)
      expect(shared.json()).toMatchObject({ mode: 'static', visibleUntil: null })

      const read = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}/location`,
        headers: { cookie: officeCookie },
      })
      const body = read.json() as {
        position: { mode: string; visibleUntil: string | null } | null
        trail: unknown[]
      }

      expect(body.position?.mode).toBe('static')
      expect(body.position?.visibleUntil).toBeNull()
      expect(body.trail).toEqual([])

      // A fixed point runs no course: a further point is refused.
      const tracked = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/track`,
        headers: { cookie: colleagueCookie },
        payload: point(52.6),
      })

      expect(tracked.statusCode).toBe(409)
      expect((tracked.json() as { code: string }).code).toBe('location_track_closed')
    })

    it('adds the points of a course and ends it early (WP-M71-08)', async () => {
      const ticketNo = await newTicket()
      await newRequest(ticketNo, colleagueId, 60, { mode: 'track', minutes: 20 })

      const shared = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/share`,
        headers: { cookie: colleagueCookie },
        payload: point(52.5),
      })

      expect(shared.statusCode).toBe(200)
      expect((shared.json() as { mode: string }).mode).toBe('track')

      // Another colleague runs no course on the ticket.
      const foreign = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/track`,
        headers: { cookie: foreignCookie },
        payload: point(52.7),
      })

      expect(foreign.statusCode).toBe(409)

      const tracked = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/track`,
        headers: { cookie: colleagueCookie },
        payload: point(52.51),
      })

      expect(tracked.statusCode).toBe(200)
      // The end of the course never moves.
      expect((tracked.json() as { visibleUntil: string }).visibleUntil).toBe(
        (shared.json() as { visibleUntil: string }).visibleUntil,
      )

      const read = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}/location`,
        headers: { cookie: officeCookie },
      })
      const body = read.json() as {
        position: { latitude: number; mode: string } | null
        trail: { latitude: number }[]
      }

      expect(body.position?.mode).toBe('track')
      expect(body.position?.latitude).toBeCloseTo(52.51)
      expect(body.trail.map((entry) => entry.latitude)).toEqual([52.5, 52.51])

      const stopped = await app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/location/stop`,
        headers: { cookie: colleagueCookie },
      })

      expect(stopped.statusCode).toBe(200)

      const after = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}/location`,
        headers: { cookie: officeCookie },
      })

      expect((after.json() as { position: unknown }).position).toBeNull()
    })
  },
)
