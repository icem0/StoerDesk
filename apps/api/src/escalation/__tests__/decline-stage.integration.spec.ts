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
 * The refusal is a stage of the workflow (WP-M65-01): the default chain
 * carries the stage `decline`, its button „Ablehnen“ stands in the ticket view
 * while the ticket is offered or assigned, and the press writes the event
 * `declined`. The ticket view has no hard-coded button for it any more.
 */

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped decline stage integration: ${testDatabase.reason}\n`)
}

const { objects, tickets, escalationStages } = schema

type DetailBody = {
  availableStages: { key: string; names: Record<string, string>; event: string }[]
}

function onlyRow<T>(rows: T[], what: string): T {
  const [row] = rows

  if (!row) {
    throw new Error(`expected one ${what}`)
  }

  return row
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the stage of the refusal (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let objectId = ''
    let adminCookie = ''

    async function newTicket(status: string): Promise<string> {
      const [ticket] = await db
        .insert(tickets)
        .values({
          objectId,
          status,
          priority: 'normal',
          reportedAt: new Date(),
          receivedAt: new Date(),
          deadlineAt: new Date(Date.now() + 30 * 60 * 1000),
        })
        .returning({ ticketNo: tickets.ticketNo })

      return onlyRow(ticket === undefined ? [] : [ticket], 'ticket').ticketNo
    }

    async function stageKeysOf(ticketNo: string): Promise<string[]> {
      const detail = await app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${ticketNo}`,
        headers: { cookie: adminCookie },
      })

      expect(detail.statusCode).toBe(200)

      return detail.json<DetailBody>().availableStages.map((stage) => stage.key)
    }

    function decline(ticketNo: string) {
      return app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${ticketNo}/decline`,
        headers: { cookie: adminCookie },
        payload: { reason: 'Kein Material vor Ort' },
      })
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)
      await seedEscalation(db)

      const [object] = await db
        .insert(objects)
        .values({ objectNo: `DECL-${randomUUID().slice(0, 6)}`, name: 'Decline probe' })
        .returning({ id: objects.id })

      objectId = object?.id ?? ''

      const inserted = await db
        .insert(schema.users)
        .values({
          email: 'admin-decline-stage@example.org',
          passwordHash: 'no-login-for-this-test-user',
          locale: 'de',
          givenName: 'Dora',
          familyName: 'Decline',
        })
        .returning({ id: schema.users.id })
      const adminId = onlyRow(inserted, 'admin').id
      const role = onlyRow(
        await db
          .select({ id: schema.roles.id })
          .from(schema.roles)
          .where(eq(schema.roles.key, 'admin')),
        'admin role',
      )

      await db.insert(schema.userRoles).values({ userId: adminId, roleId: role.id })

      const session = await createSession(db, adminId, 1)

      adminCookie = `session=${session.token}`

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

    it('seeds the stage „Ablehnen“ that the event `declined` reaches', async () => {
      const stage = onlyRow(
        await db.select().from(escalationStages).where(eq(escalationStages.key, 'decline')),
        'decline stage',
      )

      expect(stage.names).toEqual({ de: 'Ablehnen', en: 'Decline' })
      expect(stage.reachedBy).toEqual(['declined'])
      expect(stage.active).toBe(true)
    })

    it('offers the button only while the ticket is offered or assigned', async () => {
      expect(await stageKeysOf(await newTicket('OFFERED'))).toContain('decline')
      expect(await stageKeysOf(await newTicket('ASSIGNED'))).toContain('decline')
      expect(await stageKeysOf(await newTicket('NEW'))).not.toContain('decline')
    })

    it('declines an offered ticket through the press of the stage', async () => {
      const ticketNo = await newTicket('OFFERED')
      const pressed = await decline(ticketNo)

      expect(pressed.statusCode, pressed.body).toBe(200)

      const [row] = await db
        .select({ status: tickets.status })
        .from(tickets)
        .where(eq(tickets.ticketNo, ticketNo))

      expect(row?.status).toBe('WORK_ORDER_CREATED')
    })

    it('shows no button once the stage of the refusal is switched off', async () => {
      await db
        .update(escalationStages)
        .set({ active: false })
        .where(eq(escalationStages.key, 'decline'))

      try {
        expect(await stageKeysOf(await newTicket('OFFERED'))).not.toContain('decline')
      } finally {
        await db
          .update(escalationStages)
          .set({ active: true })
          .where(eq(escalationStages.key, 'decline'))
      }
    })
  },
)
