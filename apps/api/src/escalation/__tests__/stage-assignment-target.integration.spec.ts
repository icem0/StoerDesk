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
import { seedEscalation } from '../../db/seed-escalation'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'
import { evaluateTicketEscalations } from '../../tickets/escalation'

/**
 * The target of the assignment of a stage (owner 2026-12-17): the ticket view
 * names the target the press reaches — the `assign` action whose condition
 * holds now (e.g. the shift of the office is not staffed) — and a choosable
 * action lets the presser choose another pool, group or technician.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped stage assignment target integration: ${testDatabase.reason}\n`)
}

const { objects, tickets, ticketEvents, escalationActions } = schema

type Assignment = {
  key: string
  target: { kind: string; id: string; name: string }
  onCallName: string | null
  choosable: boolean
}

type DetailBody = {
  availableStages: { key: string; assignments?: Assignment[] }[]
}

function onlyRow<T>(rows: T[], what: string): T {
  const [row] = rows

  if (!row) {
    throw new Error(`expected one ${what}`)
  }

  return row
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the target of the assignment of a stage (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let adminCookie = ''
    let readerCookie = ''
    let poolId = ''
    let officePoolId = ''
    let groupId = ''
    let technicianId = ''
    let otherTechnicianId = ''
    const POOL_ACTION = 'assignment#1#1'
    const GROUP_ACTION = 'assignment#1#2'

    async function userIdFor(email: string, givenName: string): Promise<string> {
      const inserted = await db
        .insert(schema.users)
        .values({
          email,
          passwordHash: 'no-login-for-this-test-user',
          locale: 'de',
          givenName,
          familyName: 'Test',
        })
        .returning({ id: schema.users.id })

      return onlyRow(inserted, `user ${email}`).id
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

    async function newTicket(): Promise<{ id: string; ticketNo: string }> {
      const [object] = await db
        .insert(objects)
        .values({ objectNo: `SAT-${randomUUID().slice(0, 6)}`, name: 'Assign probe' })
        .returning({ id: objects.id })

      const ticket = onlyRow(
        await db
          .insert(tickets)
          .values({
            objectId: object?.id ?? '',
            status: 'IN_REVIEW',
            priority: 'normal',
            reportedAt: new Date(),
            receivedAt: new Date(),
            deadlineAt: new Date(Date.now() + 30 * 60 * 1000),
          })
          .returning({ id: tickets.id, ticketNo: tickets.ticketNo }),
        'ticket',
      )

      await db.insert(ticketEvents).values({
        ticketId: ticket.id,
        type: 'review_started',
        actorKind: 'system',
      })

      return ticket
    }

    function getDetail(ticketNo: string) {
      return app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}`,
        headers: { cookie: adminCookie },
      })
    }

    function pressStage(ticketNo: string, payload: Record<string, unknown>, cookie = adminCookie) {
      return app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/stages/assignment/enter`,
        headers: { cookie },
        payload,
      })
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)
      await seedEscalation(db)

      const adminId = await userIdFor('admin-stage-assign@example.org', 'Ada')

      await db.insert(schema.userRoles).values({ userId: adminId, roleId: await roleIdFor('admin') })
      adminCookie = await sessionCookieFor(adminId)

      // A reader may press the stage, but not choose the target of it.
      const readerId = await userIdFor('reader-stage-assign@example.org', 'Rita')

      await db
        .insert(schema.userRoles)
        .values({ userId: readerId, roleId: await roleIdFor('oncall') })
      readerCookie = await sessionCookieFor(readerId)

      technicianId = await userIdFor('tech-stage-assign@example.org', 'Tom')
      otherTechnicianId = await userIdFor('other-stage-assign@example.org', 'Olga')

      const [group] = await db
        .insert(schema.groups)
        .values({ name: `Werkstatt ${randomUUID().slice(0, 4)}` })
        .returning({ id: schema.groups.id })

      groupId = group?.id ?? ''
      await db.insert(schema.userGroups).values({ userId: technicianId, groupId })

      const [pool] = await db
        .insert(schema.oncallPools)
        .values({ name: 'Bereitschaft Nord' })
        .returning({ id: schema.oncallPools.id })

      poolId = pool?.id ?? ''

      const [office] = await db
        .insert(schema.oncallPools)
        .values({ name: 'Verwaltung' })
        .returning({ id: schema.oncallPools.id })

      officePoolId = office?.id ?? ''

      // The stage of the assignment has no workflow event: its button alone
      // reaches it, while the ticket is in review.
      await db
        .update(schema.escalationStages)
        .set({ reachedBy: [] })
        .where(eq(schema.escalationStages.key, 'assignment'))
      await db
        .update(schema.escalationRules)
        .set({ condition: { all: [{ field: 'status', operator: 'eq', value: 'IN_REVIEW' }] } })
        .where(eq(schema.escalationRules.key, 'assignment#1'))

      // The office staffed: the group gets the offer; the office not staffed:
      // the readiness pool. The office has no shift in this test.
      await db.insert(escalationActions).values([
        {
          key: POOL_ACTION,
          ruleKey: 'assignment#1',
          type: 'assign',
          config: { target: { kind: 'pool', id: poolId } },
          condition: { all: [{ field: 'shift', operator: 'ne', value: officePoolId }] },
          position: 0,
          active: true,
        },
        {
          key: GROUP_ACTION,
          ruleKey: 'assignment#1',
          type: 'assign',
          config: { target: { kind: 'group', id: groupId }, choosable: true },
          condition: { all: [{ field: 'shift', operator: 'eq', value: officePoolId }] },
          position: 1,
          active: true,
        },
      ])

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

    it('names the target whose condition holds now, with its name and shift', async () => {
      const { ticketNo } = await newTicket()
      const body = (await getDetail(ticketNo)).json<DetailBody>()
      const stage = body.availableStages.find((entry) => entry.key === 'assignment')

      expect(stage?.assignments).toEqual([
        {
          key: POOL_ACTION,
          target: { kind: 'pool', id: poolId, name: 'Bereitschaft Nord' },
          onCallName: null,
          choosable: false,
        },
      ])
    })

    it('names the other target once the condition turns', async () => {
      // The group action now holds as well — its condition reads the office.
      await db
        .update(escalationActions)
        .set({ condition: { all: [] } })
        .where(eq(escalationActions.key, GROUP_ACTION))

      const { ticketNo } = await newTicket()
      const stage = (await getDetail(ticketNo))
        .json<DetailBody>()
        .availableStages.find((entry) => entry.key === 'assignment')

      expect(stage?.assignments?.map((entry) => [entry.key, entry.choosable])).toEqual([
        [POOL_ACTION, false],
        [GROUP_ACTION, true],
      ])

      // Both hold: the press without a choice is refused, a press with a
      // choice hands the ticket to the chosen target alone (owner 2026-12-18).
      const both = await newTicket()
      const unchosen = await pressStage(both.ticketNo, {})

      expect(unchosen.statusCode).toBe(400)
      expect(unchosen.json<{ code?: string }>().code).toBe('assignment_required')

      const chosen = await pressStage(both.ticketNo, { assignment: POOL_ACTION })

      expect(chosen.statusCode, chosen.body).toBe(200)

      const notes = (
        await db
          .select({ type: ticketEvents.type, payload: ticketEvents.payload })
          .from(ticketEvents)
          .where(eq(ticketEvents.ticketId, both.id))
      ).filter((event) => event.type === 'escalation_note')

      expect(notes.map((event) => (event.payload as { target?: unknown }).target)).toEqual([
        { kind: 'pool', id: poolId },
      ])

      // The pool action no longer runs here; only the group one.
      await db
        .update(escalationActions)
        .set({ active: false })
        .where(eq(escalationActions.key, POOL_ACTION))
    })

    it('hands the ticket to the chosen target of a choosable action', async () => {
      const ticket = await newTicket()
      const pressed = await pressStage(ticket.ticketNo, {
        targets: [{ key: GROUP_ACTION, target: { kind: 'user', id: otherTechnicianId } }],
      })

      expect(pressed.statusCode, pressed.body).toBe(200)

      const notes = await db
        .select({ type: ticketEvents.type, payload: ticketEvents.payload })
        .from(ticketEvents)
        .where(eq(ticketEvents.ticketId, ticket.id))
      const note = notes.find((event) => event.type === 'escalation_note')

      expect((note?.payload as { target?: unknown } | undefined)?.target).toEqual({
        kind: 'user',
        id: otherTechnicianId,
      })

      const [row] = await db
        .select({ status: tickets.status })
        .from(tickets)
        .where(eq(tickets.id, ticket.id))

      expect(row?.status).toBe('OFFERED')
    })

    it('keeps the configured target without a choice', async () => {
      const ticket = await newTicket()
      const pressed = await pressStage(ticket.ticketNo, {})

      expect(pressed.statusCode, pressed.body).toBe(200)

      const notes = await db
        .select({ type: ticketEvents.type, payload: ticketEvents.payload })
        .from(ticketEvents)
        .where(eq(ticketEvents.ticketId, ticket.id))

      expect(
        (notes.find((event) => event.type === 'escalation_note')?.payload as { target?: unknown })
          ?.target,
      ).toEqual({ kind: 'group', id: groupId })
    })

    it('refuses a choice for an action that is not choosable or a target that is gone', async () => {
      const { ticketNo } = await newTicket()
      const notChoosable = await pressStage(ticketNo, {
        targets: [{ key: POOL_ACTION, target: { kind: 'user', id: technicianId } }],
      })

      expect(notChoosable.statusCode).toBe(400)
      expect(notChoosable.json<{ code?: string }>().code).toBe('invalid_target')

      const gone = await pressStage(ticketNo, {
        targets: [{ key: GROUP_ACTION, target: { kind: 'user', id: randomUUID() } }],
      })

      expect(gone.statusCode).toBe(400)
      expect(gone.json<{ code?: string }>().code).toBe('invalid_target')
    })

    it('refuses a chosen assignment that does not hold', async () => {
      const { ticketNo } = await newTicket()
      const pressed = await pressStage(ticketNo, { assignment: POOL_ACTION })

      expect(pressed.statusCode).toBe(409)
      expect(pressed.json<{ code?: string }>().code).toBe('assignment_not_available')
    })

    it('hands a new ticket to one target only when two assignments hold at arrival', async () => {
      await db
        .update(schema.escalationRules)
        .set({ condition: { all: [] }, active: true })
        .where(eq(schema.escalationRules.key, 'new#1'))
      await db.insert(escalationActions).values([
        {
          key: 'new#1#8',
          ruleKey: 'new#1',
          type: 'assign',
          config: { target: { kind: 'pool', id: poolId } },
          condition: { all: [] },
          position: 8,
          active: true,
        },
        {
          key: 'new#1#9',
          ruleKey: 'new#1',
          type: 'assign',
          config: { target: { kind: 'group', id: groupId } },
          condition: { all: [] },
          position: 9,
          active: true,
        },
      ])

      const ticket = await newTicket()

      await evaluateTicketEscalations(db, ticket.id)

      const notes = (
        await db
          .select({ type: ticketEvents.type, payload: ticketEvents.payload })
          .from(ticketEvents)
          .where(eq(ticketEvents.ticketId, ticket.id))
      ).filter((event) => event.type === 'escalation_note' && (event.payload as { target?: unknown }).target !== undefined)

      expect(notes.map((event) => (event.payload as { target?: unknown }).target)).toEqual([
        { kind: 'pool', id: poolId },
      ])

      await db
        .update(escalationActions)
        .set({ active: false })
        .where(eq(escalationActions.ruleKey, 'new#1'))
    })

    it('lets only a user with the right to assign choose the target', async () => {
      const { ticketNo } = await newTicket()
      const pressed = await pressStage(
        ticketNo,
        { targets: [{ key: GROUP_ACTION, target: { kind: 'user', id: technicianId } }] },
        readerCookie,
      )

      expect(pressed.statusCode).toBe(403)
    })
  },
)
