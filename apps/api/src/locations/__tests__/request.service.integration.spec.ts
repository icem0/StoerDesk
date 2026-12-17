import { randomUUID } from 'node:crypto'

import { eq, inArray } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { seedEscalation } from '../../db/seed-escalation'
import { dispatchEscalationActions } from '../../escalation/actions'

/**
 * The share of a position (`specs/20-location-sharing.md` §20.2, ADR-0089,
 * WP-M71-08): the action `request_location` opens the share for the colleague
 * who **pressed** the stage — his own position, nobody else's. The request
 * carries the mode of the action; no message is sent, and the minute scan
 * (no presser) opens nothing.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped the location request integration: ${testDatabase.reason}\n`)
}

const { objects, tickets, ticketEvents, escalationActions, locationRequests } = schema
const { notificationItems, users } = schema

describe.skipIf(testDatabase.status === 'unavailable')(
  'the share of a position by the presser (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let objectId = ''
    let presserId = ''
    let otherId = ''

    async function colleague(givenName: string, familyName: string): Promise<string> {
      const [user] = await db
        .insert(users)
        .values({
          email: `location-${randomUUID().slice(0, 8)}@example.invalid`,
          passwordHash: 'not-a-real-hash',
          givenName,
          familyName,
        })
        .returning({ id: users.id })

      if (user === undefined) {
        throw new Error('user insert failed')
      }

      return user.id
    }

    async function newTicket(): Promise<string> {
      const [ticket] = await db
        .insert(tickets)
        .values({
          objectId,
          status: 'NEW',
          priority: 'normal',
          reportedAt: new Date(),
          receivedAt: new Date(),
          deadlineAt: new Date(Date.now() + 60 * 60 * 1000),
        })
        .returning({ id: tickets.id })

      return ticket?.id ?? ''
    }

    /** The press of the stage — or the minute scan when `userId` is empty. */
    async function pressEvent(ticketId: string, userId: string | null): Promise<string> {
      const [event] = await db
        .insert(ticketEvents)
        .values({
          ticketId,
          type: 'review_started',
          actorKind: userId === null ? 'system' : 'user',
          actorUserId: userId,
        })
        .returning({ id: ticketEvents.id })

      return event?.id ?? ''
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedEscalation(db)

      const [object] = await db
        .insert(objects)
        .values({ objectNo: `LOC-${randomUUID().slice(0, 6)}`, name: 'Location probe' })
        .returning({ id: objects.id })

      objectId = object?.id ?? ''
      presserId = await colleague('Nora', 'Location')
      otherId = await colleague('Tara', 'Position')
    })

    afterAll(async () => {
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    async function fire(
      ticket: string,
      eventId: string,
      config: Record<string, unknown>,
    ): Promise<number> {
      // Every case runs its own rule: the actions of a rule run together.
      const suffix = randomUUID().slice(0, 8)
      const ruleKey = `location_rule_${suffix}`

      await db.insert(schema.escalationRules).values({
        key: ruleKey,
        stageKey: null,
        condition: { all: [] },
        position: 0,
        active: false,
      })

      await db.insert(escalationActions).values({
        key: `location_${suffix}`,
        ruleKey,
        type: 'request_location',
        config,
        condition: { all: [] },
        position: 0,
        active: true,
      })

      const result = await dispatchEscalationActions(
        db,
        { ticketId: ticket, ruleKey, stageKey: null, eventId },
        { priority: 'normal' } as never,
        new Date(),
      )

      return result.locationRequests
    }

    it('opens the share for the presser only and sends no message', async () => {
      const ticketId = await newTicket()
      const written = await fire(ticketId, await pressEvent(ticketId, presserId), {
        mode: 'static',
      })

      expect(written).toBe(1)

      const requests = await db
        .select()
        .from(locationRequests)
        .where(eq(locationRequests.ticketId, ticketId))

      expect(requests).toHaveLength(1)
      expect(requests[0]?.userId).toBe(presserId)
      expect(requests[0]?.requestedByUserId).toBe(presserId)
      expect(requests[0]?.mode).toBe('static')
      expect(requests[0]?.minutes).toBeNull()
      expect(requests[0]?.status).toBe('pending')

      const items = await db
        .select()
        .from(notificationItems)
        .where(inArray(notificationItems.userId, [presserId, otherId]))

      expect(items).toHaveLength(0)
    })

    it('ignores the target of a stored action of the former shape', async () => {
      const ticketId = await newTicket()
      const written = await fire(ticketId, await pressEvent(ticketId, presserId), {
        target: { kind: 'user', id: otherId },
        minutes: 30,
      })

      expect(written).toBe(1)

      const requests = await db
        .select()
        .from(locationRequests)
        .where(eq(locationRequests.ticketId, ticketId))

      expect(requests.map((row) => row.userId)).toEqual([presserId])
    })

    it('carries the mode and the minutes of a course', async () => {
      const ticketId = await newTicket()

      await fire(ticketId, await pressEvent(ticketId, presserId), { mode: 'track', minutes: 25 })

      const [request] = await db
        .select()
        .from(locationRequests)
        .where(eq(locationRequests.ticketId, ticketId))

      expect(request?.mode).toBe('track')
      expect(request?.minutes).toBe(25)
    })

    it('writes no second request while the first one waits', async () => {
      const ticketId = await newTicket()
      const eventId = await pressEvent(ticketId, presserId)

      expect(await fire(ticketId, eventId, { mode: 'static' })).toBe(1)
      expect(await fire(ticketId, eventId, { mode: 'static' })).toBe(0)
    })

    it('opens nothing for the minute scan, which knows no presser', async () => {
      const ticketId = await newTicket()
      const written = await fire(ticketId, await pressEvent(ticketId, null), { mode: 'static' })

      expect(written).toBe(0)
    })
  },
)
