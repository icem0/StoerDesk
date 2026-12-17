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
 * The request for a position (`specs/20-location-sharing.md` §20.2, ADR-0089,
 * WP-M71-01): the action `request_location` asks the colleagues of its target
 * for their position. The dispatcher writes **one request per colleague** and
 * the task of the colleague in his inbox — a rule that fires twice writes no
 * second request.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped the location request integration: ${testDatabase.reason}\n`)
}

const { objects, tickets, ticketEvents, escalationActions, locationRequests } = schema
const { notificationItems, users, groups, userGroups } = schema

describe.skipIf(testDatabase.status === 'unavailable')(
  'the request for a position (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let objectId = ''
    let ticketId = ''
    let assignedTicketId = ''
    let pressEventId = ''
    let groupId = ''
    const colleagueIds: string[] = []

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

      colleagueIds.push(user.id)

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

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedEscalation(db)

      const [object] = await db
        .insert(objects)
        .values({ objectNo: `LOC-${randomUUID().slice(0, 6)}`, name: 'Location probe' })
        .returning({ id: objects.id })

      objectId = object?.id ?? ''

      const [group] = await db
        .insert(groups)
        .values({ name: `Location group ${randomUUID().slice(0, 6)}` })
        .returning({ id: groups.id })

      groupId = group?.id ?? ''

      const first = await colleague('Nora', 'Location')
      const second = await colleague('Tara', 'Position')

      await db.insert(userGroups).values([
        { groupId, userId: first },
        { groupId, userId: second },
      ])

      ticketId = await newTicket()
      assignedTicketId = await newTicket()

      // The press of the stage: the office member who asked for the position
      // (§20.4).
      const [event] = await db
        .insert(ticketEvents)
        .values({
          ticketId,
          type: 'review_started',
          actorKind: 'user',
          actorUserId: first,
        })
        .returning({ id: ticketEvents.id })

      pressEventId = event?.id ?? ''
    })

    afterAll(async () => {
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    async function fire(
      ticket: string,
      target: Record<string, unknown>,
    ): Promise<number> {
      // Every case runs its own rule: the actions of a rule run together, and
      // the cases would otherwise ask each other.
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
        config: { target, minutes: 30 },
        condition: { all: [] },
        position: 0,
        active: true,
      })

      const result = await dispatchEscalationActions(
        db,
        { ticketId: ticket, ruleKey, stageKey: null, eventId: pressEventId },
        { priority: 'normal' } as never,
        new Date(),
      )

      return result.locationRequests
    }

    it('writes one request per colleague and one task per colleague', async () => {
      const written = await fire(ticketId, {
        kind: 'group',
        id: groupId,
      })

      expect(written).toBe(2)

      const requests = await db
        .select()
        .from(locationRequests)
        .where(eq(locationRequests.ticketId, ticketId))

      expect(requests).toHaveLength(2)
      expect(requests.map((row) => row.userId).sort()).toEqual([...colleagueIds].sort())

      for (const request of requests) {
        expect(request.status).toBe('pending')
        expect(request.ruleKey).toMatch(/^location_rule_/)
        expect(request.actionKey).toMatch(/^location_/)
        // The colleague of the office who pressed the stage (§20.4).
        expect(request.requestedByUserId).toBe(colleagueIds[0])
        expect(request.expiresAt.getTime()).toBeGreaterThan(Date.now())
      }

      const items = await db
        .select()
        .from(notificationItems)
        .where(inArray(notificationItems.userId, colleagueIds))

      expect(items).toHaveLength(2)

      for (const item of items) {
        expect(item.eventType).toBe('ticket.location_requested')
        // The deep link of the task opens the ticket of the request.
        expect(item.ticketNo).not.toBeNull()
        expect(item.subjectKey).toBe(`ticket:${item.ticketNo}`)
      }
    })

    it('writes no second request when the rule fires again', async () => {
      const before = await db
        .select()
        .from(locationRequests)
        .where(eq(locationRequests.ticketId, ticketId))

      const written = await fire(ticketId, {
        kind: 'group',
        id: groupId,
      })

      expect(written).toBe(0)

      const after = await db
        .select()
        .from(locationRequests)
        .where(eq(locationRequests.ticketId, ticketId))

      expect(after).toHaveLength(before.length)
      // The deadline of the open request stays.
      expect(after.map((row) => row.expiresAt.getTime())).toEqual(
        before.map((row) => row.expiresAt.getTime()),
      )

      const items = await db
        .select()
        .from(notificationItems)
        .where(inArray(notificationItems.userId, colleagueIds))

      // One task per colleague and ticket — the second firing updates it.
      expect(items).toHaveLength(2)
    })

    it('asks the technician of the ticket with the target assigned', async () => {
      const technician = colleagueIds[0] ?? ''

      await db
        .update(tickets)
        .set({ assignedUserId: technician })
        .where(eq(tickets.id, assignedTicketId))

      const written = await fire(assignedTicketId, { kind: 'assigned' })

      expect(written).toBe(1)

      const requests = await db
        .select()
        .from(locationRequests)
        .where(eq(locationRequests.ticketId, assignedTicketId))

      expect(requests).toHaveLength(1)
      expect(requests[0]?.userId).toBe(technician)
    })

    it('asks nobody when the ticket has no technician', async () => {
      await db
        .update(tickets)
        .set({ assignedUserId: null })
        .where(eq(tickets.id, assignedTicketId))

      const written = await fire(assignedTicketId, { kind: 'assigned' })

      expect(written).toBe(0)
    })
  },
)
