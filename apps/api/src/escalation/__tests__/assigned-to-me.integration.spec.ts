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
import { evaluateTicketEscalations } from '../../tickets/escalation'

/**
 * The condition that names the technician of the ticket (§20.3, ADR-0089):
 * the button of the stage stands for the technician of the ticket and for
 * nobody else, and the server refuses the press of everybody else with
 * `409 stage_not_available`. The minute scan of the escalation knows no
 * signed-in user — without the fact the leaf never matches, so the rule fires
 * through the press of the assigned technician and through nothing else.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped assigned to me integration: ${testDatabase.reason}\n`)
}

const {
  objects,
  tickets,
  ticketEvents,
  escalationStages,
  escalationRules,
  escalationActions,
} = schema

const STAGE_KEY = 'location_release'
const RULE_KEY = 'location_release#1'
const DEADLINE_RULE_KEY = 'deadline#3'
const NOTE = 'Der Techniker hat den Standort freigegeben.'

/** The display condition of the stage: the signed-in user is the technician. */
const CONDITION = { all: [{ field: 'assignedToMe', operator: 'eq', value: true }] }

type DetailBody = {
  availableStages: { key: string; names: Record<string, string>; event: string }[]
  events: { type: string; payload: Record<string, unknown> }[]
}

function onlyRow<T>(rows: T[], what: string): T {
  const [row] = rows

  if (!row) {
    throw new Error(`expected one ${what}`)
  }

  return row
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the condition that names the technician of the ticket (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let objectId = ''
    let technicianId = ''
    let technicianCookie = ''
    let colleagueCookie = ''
    let ticketNo = ''

    async function userIdFor(email: string): Promise<string> {
      const inserted = await db
        .insert(schema.users)
        .values({
          email,
          passwordHash: 'no-login-for-this-test-user',
          locale: 'de',
          givenName: 'Toni',
          familyName: 'Techniker',
        })
        .returning({ id: schema.users.id })

      return onlyRow(inserted === undefined ? [] : inserted, `user ${email}`).id
    }

    async function roleIdFor(key: string): Promise<string> {
      return onlyRow(
        await db
          .select({ id: schema.roles.id })
          .from(schema.roles)
          .where(eq(schema.roles.key, key)),
        key,
      ).id
    }

    async function sessionCookieFor(userId: string): Promise<string> {
      const session = await createSession(db, userId, 1)

      return `session=${session.token}`
    }

    function detail(cookie: string) {
      return app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}`,
        headers: { cookie },
      })
    }

    /** The press of the stage: the acceptance of the technician. */
    function accept(cookie: string) {
      return app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/accept`,
        headers: { cookie },
        payload: {},
      })
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      const [object] = await db
        .insert(objects)
        .values({ objectNo: `LOC-${randomUUID().slice(0, 6)}`, name: 'Location probe' })
        .returning({ id: objects.id })

      objectId = object?.id ?? ''

      // The chain of the test carries one stage: the stage „Standort freigeben“
      // that the event `accepted` reaches. It is the first stage of the chain —
      // the scan of the escalation knows it and fires its rules with the
      // ticket.
      await db.insert(escalationStages).values({
        key: STAGE_KEY,
        names: { de: 'Standort freigeben', en: 'Release location' },
        position: 1,
        active: true,
        predecessor: null,
        reachedBy: ['accepted'],
      })

      // The display condition of the stage: the signed-in user is the
      // technician of the ticket.
      await db.insert(escalationRules).values({
        key: RULE_KEY,
        stageKey: STAGE_KEY,
        condition: CONDITION,
        position: 0,
        active: true,
      })

      await db.insert(escalationActions).values({
        key: 'location_release#1#1',
        ruleKey: RULE_KEY,
        type: 'history',
        config: { text: NOTE },
        condition: { all: [] },
        position: 0,
        active: true,
      })

      // A rule without a stage: the scan of the escalation reads it every
      // minute — and it must fire nothing, because the scan knows no reader.
      await db.insert(escalationRules).values({
        key: DEADLINE_RULE_KEY,
        stageKey: null,
        condition: CONDITION,
        position: 1,
        active: true,
      })

      technicianId = await userIdFor('technician-assigned-to-me@example.org')
      const colleagueId = await userIdFor('colleague-assigned-to-me@example.org')
      const roleId = await roleIdFor('oncall')

      await db.insert(schema.userRoles).values([
        { userId: technicianId, roleId },
        { userId: colleagueId, roleId },
      ])

      technicianCookie = await sessionCookieFor(technicianId)
      colleagueCookie = await sessionCookieFor(colleagueId)

      const [ticket] = await db
        .insert(tickets)
        .values({
          objectId,
          status: 'OFFERED',
          priority: 'normal',
          reportedAt: new Date(),
          receivedAt: new Date(),
          deadlineAt: new Date(Date.now() + 30 * 60 * 1000),
          assignedUserId: technicianId,
          assignmentStatus: 'offered',
        })
        .returning({ id: tickets.id, ticketNo: tickets.ticketNo })

      ticketNo = onlyRow(ticket === undefined ? [] : [ticket], 'ticket').ticketNo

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

    it('offers the button of the stage to the technician of the ticket', async () => {
      const answer = await detail(technicianCookie)

      expect(answer.statusCode).toBe(200)

      const stage = answer
        .json<DetailBody>()
        .availableStages.find((entry) => entry.key === STAGE_KEY)

      expect(stage?.event).toBe('accepted')
    })

    it('offers the button to nobody else', async () => {
      const answer = await detail(colleagueCookie)

      expect(answer.statusCode).toBe(200)

      const stages = answer.json<DetailBody>().availableStages.map((entry) => entry.key)

      expect(stages).not.toContain(STAGE_KEY)
    })

    it('refuses the press of another reader with `stage_not_available`', async () => {
      const pressed = await accept(colleagueCookie)

      expect(pressed.statusCode).toBe(409)
      expect(pressed.json<{ code?: string }>().code).toBe('stage_not_available')

      // Nothing was written: the ticket keeps its status and its technician.
      const [row] = await db
        .select({ status: tickets.status, assignedUserId: tickets.assignedUserId })
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))
        .limit(1)

      expect(row?.status).toBe('OFFERED')
      expect(row?.assignedUserId).toBe(technicianId)
    })

    it('fires nothing in the scan of the escalation', async () => {
      const [ticket] = await db
        .select({ id: tickets.id })
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))
        .limit(1)

      const fired = await evaluateTicketEscalations(
        db,
        onlyRow(ticket === undefined ? [] : [ticket], 'ticket').id,
      )

      expect(fired.map((entry) => entry.rule)).not.toContain(RULE_KEY)
      expect(fired.map((entry) => entry.rule)).not.toContain(DEADLINE_RULE_KEY)
    })

    it('enters the stage through the press of the technician', async () => {
      const pressed = await accept(technicianCookie)

      expect(pressed.statusCode, pressed.body).toBe(200)

      const [row] = await db
        .select({ id: tickets.id, status: tickets.status })
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))
        .limit(1)

      expect(row?.status).toBe('ACCEPTED')

      // The rule of the stage ran: its action wrote the note into the history.
      const events = await db
        .select({ type: ticketEvents.type, payload: ticketEvents.payload })
        .from(ticketEvents)
        .where(eq(ticketEvents.ticketId, onlyRow(row === undefined ? [] : [row], 'ticket').id))

      const note = events.find(
        (event) =>
          event.type === 'comment' &&
          (event.payload as { text?: unknown }).text === NOTE,
      )

      expect(note).toBeTruthy()
    })
  },
)
