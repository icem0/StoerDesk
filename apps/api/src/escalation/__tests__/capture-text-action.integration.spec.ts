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
 * The text of a stage (ADR-0087, WP-M63-03): the action `capture_text` names
 * the field of a stage, the button of the stage asks it and the press carries
 * the value. The dispatcher writes the value into the history as the entry of
 * the office member who pressed the button.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped capture text integration: ${testDatabase.reason}\n`)
}

const { objects, tickets, ticketEvents, escalationActions } = schema

type DetailBody = {
  availableStages: {
    key: string
    names: Record<string, string>
    event: string
    fields: { key: string; names: { de: string; en: string }; required: boolean }[]
  }[]
  pinnedFields: { key: string; names: { de: string; en: string }; value: string }[]
  events: {
    id: string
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
  'the text of a stage (integration)',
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

    function pressStage(payload: Record<string, unknown>) {
      return app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/work-order`,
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
        .values({ objectNo: `TEXT-${randomUUID().slice(0, 6)}`, name: 'Text probe' })
        .returning({ id: objects.id })

      objectId = object?.id ?? ''

      adminId = await userIdFor('admin-capture-text@example.org')

      await db.insert(schema.userRoles).values({
        userId: adminId,
        roleId: await roleIdFor('admin'),
      })

      adminCookie = await sessionCookieFor(adminId)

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

    it('offers the field of the stage in the ticket view', async () => {
      const detail = await getDetail()

      expect(detail.statusCode).toBe(200)

      const body = detail.json<DetailBody>()
      const stage = body.availableStages.find((entry) => entry.key === 'work_order')

      expect(stage?.event).toBe('work_order_set')
      expect(stage?.fields).toEqual([
        {
          key: FIELD_KEY,
          names: { de: 'Auftragsnummer', en: 'Work order number' },
          required: true,
        },
      ])
      // A pinned field the ticket never captured stands nowhere.
      expect(body.pinnedFields).toEqual([])
    })

    it('refuses the press while the required field is empty', async () => {
      const pressed = await pressStage({})

      expect(pressed.statusCode).toBe(400)
      expect(pressed.json<{ code?: string }>().code).toBe('field_required')

      // Nothing was written: the ticket keeps its status.
      const ticket = await db
        .select({ status: tickets.status })
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))
        .limit(1)

      expect(ticket[0]?.status).toBe('IN_REVIEW')
    })

    it('writes the value of the field into the history of the office member', async () => {
      const pressed = await pressStage({ fields: [{ key: FIELD_KEY, value: '0815' }] })

      expect(pressed.statusCode, pressed.body).toBe(200)

      const detail = await getDetail()
      const body = detail.json<DetailBody>()
      const entry = body.events.find(
        (event) => event.type === 'comment' && event.payload.text === 'Auftragsnummer: 0815',
      )

      expect(entry).toBeTruthy()
      // The entry belongs to the office member who pressed the button.
      expect(entry?.actorKind).toBe('user')
      expect(entry?.actorName).toContain('Capture')
      // The entry names the press, so the history shows it inside the stage
      // entry (WP-M77-02).
      const press = body.events.find((event) => event.type === 'work_order_set')
      expect(press).toBeTruthy()
      expect(entry?.payload.pressEventId).toBe(press?.id)
    })

    it('pins the captured value at the top of the ticket view', async () => {
      const body = (await getDetail()).json<DetailBody>()

      expect(body.pinnedFields).toMatchObject([
        {
          key: `work_order#1.${FIELD_KEY}`,
          names: { de: 'Auftragsnummer', en: 'Work order number' },
          value: '0815',
        },
      ])
    })

    it('hides the field again once the action is no longer pinned', async () => {
      await db
        .update(escalationActions)
        .set({
          config: { names: { de: 'Auftragsnummer', en: 'Work order number' }, required: true },
        })
        .where(eq(escalationActions.key, FIELD_KEY))

      const body = (await getDetail()).json<DetailBody>()

      expect(body.pinnedFields).toEqual([])
    })
  },
)
