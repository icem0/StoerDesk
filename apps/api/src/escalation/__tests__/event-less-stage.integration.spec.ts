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

/**
 * A stage no workflow event reaches (owner 2026-12-17): it has a button of its
 * own while one of its rules matches; the press runs the actions of the rules,
 * writes the stage into the history and leaves the status as it is.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped event-less stage integration: ${testDatabase.reason}\n`)
}

const { objects, tickets, ticketEvents, escalationActions } = schema

type DetailBody = {
  availableStages: {
    key: string
    names: Record<string, string>
    event: string | null
    fields: { key: string; names: { de: string; en: string }; required: boolean }[]
  }[]
  pinnedFields: { key: string; names: { de: string; en: string }; value: string }[]
  events: {
    type: string
    actorKind: string
    actorName: string | null
    payload: Record<string, unknown>
  }[]
}

function onlyRow<T>(rows: T[], what: string): T {
  const [row] = rows

  if (!row) {
    throw new Error(`expected one ${what}`)
  }

  return row
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'a stage without a workflow event (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let objectId = ''
    let adminCookie = ''
    let adminId = ''
    let ticketNo = ''
    const FIELD_KEY = 'work_order#1#1'

    async function userIdFor(email: string): Promise<string> {
      const inserted = await db
        .insert(schema.users)
        .values({
          email,
          passwordHash: 'no-login-for-this-test-user',
          locale: 'de',
          givenName: 'Nora',
          familyName: 'Capture',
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

    function getDetail() {
      return app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}`,
        headers: { cookie: adminCookie },
      })
    }

    function pressStage(payload: Record<string, unknown>, stage = 'work_order') {
      return app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/stages/${stage}/enter`,
        headers: { cookie: adminCookie },
        payload,
      })
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)
      await seedEscalation(db)

      const [object] = await db
        .insert(objects)
        .values({ objectNo: `EVST-${randomUUID().slice(0, 6)}`, name: 'Text probe' })
        .returning({ id: objects.id })

      objectId = object?.id ?? ''

      adminId = await userIdFor('admin-eventless-stage@example.org')

      await db.insert(schema.userRoles).values({
        userId: adminId,
        roleId: await roleIdFor('admin'),
      })

      adminCookie = await sessionCookieFor(adminId)

      // The stage has no workflow event: only its own button reaches it.
      await db
        .update(schema.escalationStages)
        .set({ reachedBy: [] })
        .where(eq(schema.escalationStages.key, 'work_order'))

      // The stage of the work order asks for the number of the order (ADR-0087).
      await db.insert(escalationActions).values({
        key: FIELD_KEY,
        ruleKey: 'work_order#1',
        type: 'capture_text',
        config: {
          names: { de: 'Auftragsnummer', en: 'Work order number' },
          required: true,
          pinned: true,
        },
        condition: { all: [] },
        position: 0,
        active: true,
      })

      const [ticket] = await db
        .insert(tickets)
        .values({
          objectId,
          status: 'IN_REVIEW',
          priority: 'normal',
          reportedAt: new Date(),
          receivedAt: new Date(),
          deadlineAt: new Date(Date.now() + 30 * 60 * 1000),
        })
        .returning({ id: tickets.id, ticketNo: tickets.ticketNo })

      const row = onlyRow(ticket === undefined ? [] : [ticket], 'ticket')

      ticketNo = row.ticketNo

      await db.insert(ticketEvents).values({
        ticketId: row.id,
        type: 'review_started',
        actorKind: 'system',
        createdAt: new Date(),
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

    it('offers the stage with its field and without an event', async () => {
      const body = (await getDetail()).json<DetailBody>()
      const stage = body.availableStages.find((entry) => entry.key === 'work_order')

      expect(stage?.event).toBeNull()
      expect(stage?.fields.map((field) => field.key)).toEqual([FIELD_KEY])
      // The arrival stage of the chain never has a button.
      expect(body.availableStages.map((entry) => entry.key)).not.toContain('new')
    })

    it('refuses the press while the required field is empty', async () => {
      const pressed = await pressStage({})

      expect(pressed.statusCode).toBe(400)
      expect(pressed.json<{ code?: string }>().code).toBe('field_required')
    })

    it('knows no button for a stage a workflow event reaches', async () => {
      const pressed = await pressStage({}, 'review')

      expect(pressed.statusCode).toBe(404)
      expect(pressed.json<{ code?: string }>().code).toBe('stage_not_found')
    })

    it('runs the actions, writes the stage into the history and keeps the status', async () => {
      const pressed = await pressStage({ fields: [{ key: FIELD_KEY, value: '0815' }] })

      expect(pressed.statusCode, pressed.body).toBe(200)

      const body = (await getDetail()).json<DetailBody>()

      expect(
        body.events.find(
          (event) => event.type === 'comment' && event.payload.text === 'Auftragsnummer: 0815',
        ),
      ).toBeTruthy()
      expect(
        body.events.find(
          (event) => event.type === 'escalated' && event.payload.stage === 'work_order',
        )?.actorKind,
      ).toBe('user')

      const ticket = await db
        .select({ status: tickets.status })
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))
        .limit(1)

      expect(ticket[0]?.status).toBe('IN_REVIEW')
    })
  },
)
