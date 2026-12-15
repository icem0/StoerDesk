import { randomUUID } from 'node:crypto'

import { and, eq } from 'drizzle-orm'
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

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped stage chain exit integration: ${testDatabase.reason}\n`)
}

const {
  objects,
  tickets,
  ticketEvents,
  escalationActions,
  escalationFirings,
  escalationRules,
  escalationStages,
} = schema

type StageBody = {
  key: string
  names: Record<string, string>
  position: number
  active: boolean
  predecessor: string | null
  reachedBy: string[]
}

type ConfigBody = {
  stages: StageBody[]
  rules: {
    key: string
    stageKey: string | null
    reference: string | null
    minutes: Record<string, number> | null
    percent: number | null
    condition: unknown
    actions: { key: string; type: string }[]
    active: boolean
  }[]
}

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

const MINUTE = 60 * 1000
const NOW = new Date('2026-11-05T12:00:00.000Z')

describe.skipIf(testDatabase.status === 'unavailable')(
  'the exit criterion of the configurable stage chain (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let objectId = ''
    let adminCookie = ''
    let defaultStages: StageBody[] = []
    let ticketId = ''
    let ticketNo = ''

    async function userIdFor(email: string): Promise<string> {
      const inserted = await db
        .insert(schema.users)
        .values({ email, passwordHash: 'no-login-for-this-test-user' })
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

    function getConfig() {
      return app.inject({
        method: 'GET',
        url: '/api/v1/escalation/config',
        headers: { cookie: adminCookie },
      })
    }

    function putStages(payload: unknown) {
      return app.inject({
        method: 'PUT',
        url: '/api/v1/escalation/stages',
        headers: { cookie: adminCookie },
        payload: payload as Record<string, unknown>,
      })
    }

    function pressStage(
      path: string,
      payload: Record<string, unknown> = {},
      no: string = ticketNo,
    ) {
      return app.inject({
        method: 'POST',
        url: `/api/v1/tickets/${no}/${path}`,
        headers: { cookie: adminCookie },
        payload,
      })
    }

    function putRules(payload: unknown) {
      return app.inject({
        method: 'PUT',
        url: '/api/v1/escalation/config',
        headers: { cookie: adminCookie },
        payload: payload as Record<string, unknown>,
      })
    }

    function chainWithNightReview(): StageBody[] {
      const workOrderIndex = defaultStages.findIndex((stage) => stage.key === 'work_order')

      return [
        ...defaultStages.slice(0, workOrderIndex),
        {
          key: 'night_review',
          names: { de: 'Nachtsichtung', en: 'Night review' },
          position: defaultStages[workOrderIndex]!.position,
          active: true,
          predecessor: 'review',
          reachedBy: ['work_order_set'],
        },
        ...defaultStages.slice(workOrderIndex).map((stage) => ({
          ...stage,
          position: stage.position + 1,
          predecessor: stage.key === 'work_order' ? 'night_review' : stage.predecessor,
        })),
      ]
    }

    async function createReviewTicket() {
      const [ticket] = await db
        .insert(tickets)
        .values({
          objectId,
          status: 'IN_REVIEW',
          priority: 'normal',
          reportedAt: new Date(NOW.getTime() - 30 * MINUTE),
          receivedAt: new Date(NOW.getTime() - 30 * MINUTE),
          deadlineAt: new Date(NOW.getTime() + 30 * MINUTE),
        })
        .returning({ id: tickets.id, ticketNo: tickets.ticketNo })

      const row = onlyRow(ticket === undefined ? [] : [ticket], 'ticket')

      await db.insert(ticketEvents).values({
        ticketId: row.id,
        type: 'review_started',
        actorKind: 'system',
        createdAt: new Date(NOW.getTime() - 20 * MINUTE),
      })

      ticketId = row.id
      ticketNo = row.ticketNo
    }

    function getDetail(no: string = ticketNo) {
      return app.inject({
        method: 'GET',
        url: `/api/v1/tickets/${no}`,
        headers: { cookie: adminCookie },
      })
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)
      await seedEscalation(db)

      const [object] = await db
        .insert(objects)
        .values({ objectNo: `CHAIN-${randomUUID().slice(0, 6)}`, name: 'Chain probe' })
        .returning({ id: objects.id })

      objectId = object?.id ?? ''

      const adminId = await userIdFor('admin-stage-chain@example.org')

      await db.insert(schema.userRoles).values({
        userId: adminId,
        roleId: await roleIdFor('admin'),
      })

      adminCookie = await sessionCookieFor(adminId)

      process.env.DATABASE_URL = url
      process.env.NODE_ENV = 'test'
      process.env.API_LOG_LEVEL = 'silent'
      process.env.RATE_LIMIT_MAX = '10000'

      app = await buildServer()

      const initial = await getConfig()

      expect(initial.statusCode).toBe(200)
      defaultStages = initial.json<ConfigBody>().stages
    })

    afterAll(async () => {
      await app.close()
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('adds night_review between review and work_order in one write', async () => {
      const response = await putStages({ stages: chainWithNightReview() })

      expect(response.statusCode, response.body).toBe(200)

      const body = response.json<ConfigBody>()
      const byKey = new Map(body.stages.map((stage) => [stage.key, stage]))

      expect(body.stages.map((stage) => stage.key)).toEqual(
        chainWithNightReview().map((stage) => stage.key),
      )
      expect(body.stages.map((stage) => stage.position)).toEqual(
        chainWithNightReview().map((stage) => stage.position),
      )
      expect(byKey.get('night_review')?.predecessor).toBe('review')
      expect(byKey.get('work_order')?.predecessor).toBe('night_review')
      // The timer of a rule names its own start value (ADR-0064): a new
      // predecessor leaves it untouched, the former reference repair is gone.
      const workOrder = body.rules.find((rule) => rule.key === 'work_order#1')

      expect(workOrder).not.toHaveProperty('reference')
      expect(JSON.stringify(workOrder?.condition)).toContain('review_started')
    })

    it('creates the one empty inactive rule of a new stage (WP-M52-04)', async () => {
      const response = await getConfig()
      const body = response.json<ConfigBody>()
      const rules = body.rules.filter((rule) => rule.stageKey === 'night_review')

      expect(rules).toHaveLength(1)
      expect(rules[0]).toMatchObject({
        key: 'night_review#1',
        condition: { all: [] },
        actions: [],
        active: false,
      })
      // Every stage has exactly one rule.
      for (const stage of body.stages) {
        expect(body.rules.filter((rule) => rule.stageKey === stage.key)).toHaveLength(1)
      }
    })

    it('writes the rule of the new stage', async () => {
      const response = await putRules({
        rules: [
          {
            key: 'night_review',
            stageKey: 'night_review',
            reference: null,
            minutes: { low: 10, normal: 10, high: 10, critical: 5 },
            percent: null,
            condition: { all: [] },
            actions: [],
            active: true,
          },
        ],
      })

      expect(response.statusCode).toBe(200)

      const body = response.json<ConfigBody>()

      // The stage keeps its one rule; every other stage has its empty rule (WP-M52-04).
      expect(body.rules.filter((rule) => rule.stageKey === 'night_review')).toHaveLength(1)
      expect(body.rules.map((rule) => rule.key)).toContain('night_review#1')
    })

    it('runs the rule of the stage once on the press of its button and offers the stages of the chain (ADR-0073)', async () => {
      await createReviewTicket()

      // The scan never runs the rule of a stage with a button: the press does.
      const scanned = await evaluateTicketEscalations(db, ticketId, NOW)

      expect(scanned.filter((entry) => entry.rule === 'night_review#1')).toHaveLength(0)

      await db.insert(escalationActions).values({
        key: 'night_review_note',
        ruleKey: 'night_review#1',
        type: 'history',
        config: { text: 'Die Nachtprüfung wurde gesetzt.' },
        condition: { all: [] },
        position: 0,
        active: true,
      })

      const before = (await getDetail()).json<DetailBody>()
      const byKey = new Map(before.availableStages.map((stage) => [stage.key, stage]))

      expect(byKey.get('night_review')?.event).toBe('work_order_set')
      expect(byKey.get('work_order')?.event).toBe('work_order_set')

      // The press carries the values of the fields of the stage (ADR-0087); the
      // rule of this stage asks none.
      const pressed = await pressStage('work-order')

      expect(pressed.statusCode).toBe(200)

      const rows = await db
        .select()
        .from(escalationFirings)
        .where(
          and(
            eq(escalationFirings.ticketId, ticketId),
            eq(escalationFirings.ruleKey, 'night_review#1'),
          ),
        )

      expect(rows).toHaveLength(1)
      expect(rows[0]?.stageKey).toBe('night_review')

      const after = (await getDetail()).json<DetailBody>()

      expect(
        after.events.filter(
          (event) =>
            event.type === 'comment' && event.payload.text === 'Die Nachtprüfung wurde gesetzt.',
        ),
      ).toHaveLength(1)
    })

    it('shows the button of a stage only where its display condition holds and refuses the press otherwise (ADR-0073)', async () => {
      const [ticket] = await db
        .insert(tickets)
        .values({
          objectId,
          status: 'NEW',
          priority: 'normal',
          reportedAt: NOW,
          receivedAt: NOW,
          deadlineAt: new Date(NOW.getTime() + 60 * MINUTE),
        })
        .returning({ id: tickets.id, ticketNo: tickets.ticketNo })
      const row = onlyRow(ticket === undefined ? [] : [ticket], 'ticket')

      // The condition of the configuration of the report: „Status gleich In
      // Prüfung“ on the stage „Prüfung“ — it can never hold before the press.
      await db.delete(escalationRules).where(eq(escalationRules.stageKey, 'review'))
      await db.insert(escalationRules).values({
        key: 'review#9',
        stageKey: 'review',
        condition: { all: [{ field: 'status', operator: 'eq', value: 'IN_REVIEW' }] },
        position: 90,
        active: true,
      })

      const hidden = (await getDetail(row.ticketNo)).json<DetailBody>()

      expect(hidden.availableStages.map((stage) => stage.key)).not.toContain('review')

      const refused = await pressStage('review', {}, row.ticketNo)

      expect(refused.statusCode).toBe(409)
      expect(refused.json()).toMatchObject({ code: 'stage_not_available' })

      // „Status gleich Neu“ offers the button, the press runs the action.
      await db
        .update(escalationRules)
        .set({ condition: { all: [{ field: 'status', operator: 'eq', value: 'NEW' }] } })
        .where(eq(escalationRules.stageKey, 'review'))

      const ruleKey = 'review#9'

      await db.insert(escalationActions).values({
        key: 'review_note',
        ruleKey,
        type: 'history',
        config: { text: 'Die Prüfung hat begonnen.' },
        condition: { all: [] },
        position: 0,
        active: true,
      })

      const shown = (await getDetail(row.ticketNo)).json<DetailBody>()

      expect(shown.availableStages.map((stage) => stage.key)).toContain('review')

      const pressed = await pressStage('review', {}, row.ticketNo)

      expect(pressed.statusCode).toBe(200)
      expect(pressed.json()).toMatchObject({ status: 'IN_REVIEW' })

      const after = (await getDetail(row.ticketNo)).json<DetailBody>()

      expect(
        after.events.filter(
          (event) => event.type === 'comment' && event.payload.text === 'Die Prüfung hat begonnen.',
        ),
      ).toHaveLength(1)
      // The ticket is in review now: the button of the stage is gone.
      expect(after.availableStages.map((stage) => stage.key)).not.toContain('review')
    })

    it('refuses a second stage without a predecessor and removes it', async () => {
      const extra: StageBody = {
        key: 'extra_root',
        names: { de: 'Zweite Wurzel', en: 'Second root' },
        position: 7,
        active: true,
        predecessor: null,
        reachedBy: [],
      }

      const rejected = await putStages({ stages: [...defaultStages, extra] })

      expect(rejected.statusCode).toBe(400)
      expect(rejected.json()).toMatchObject({ code: 'invalid_request' })

      // A stage without a predecessor that an earlier version of the service
      // wrote is removed; the first stage stays.
      await db.insert(escalationStages).values({
        key: extra.key,
        names: extra.names,
        position: extra.position,
        active: extra.active,
        predecessor: extra.predecessor,
        reachedBy: extra.reachedBy,
      })

      const removed = await putStages({ stages: defaultStages })

      expect(removed.statusCode).toBe(200)
      expect(removed.json<ConfigBody>().stages.map((stage) => stage.key)).not.toContain(
        'extra_root',
      )
    })

    it('refuses to delete or demote the first stage', async () => {
      const firstStage = defaultStages.find((stage) => stage.predecessor === null)

      if (firstStage === undefined) {
        throw new Error('expected a first stage without a predecessor')
      }

      const replacement = defaultStages.map((stage) =>
        stage.key === firstStage.key
          ? { ...stage, key: 'new_root' }
          : stage.predecessor === firstStage.key
            ? { ...stage, predecessor: 'new_root' }
            : stage,
      )

      const response = await putStages({ stages: replacement })

      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ code: 'invalid_request' })
    })

    it('saves a new arrangement in which a stage stands before its predecessor (WP-M52-03)', async () => {
      const current = (await getConfig()).json<ConfigBody>().stages
      const [first, ...rest] = current

      if (first === undefined || rest.length < 2) {
        throw new Error('expected a start stage and at least two further stages')
      }

      // The view order: the start stage on top, the other stages reversed.
      const arranged = [first, ...rest.reverse()].map((stage, index) => ({
        ...stage,
        position: index + 1,
      }))
      const response = await putStages({ stages: arranged })

      expect(response.statusCode).toBe(200)
      expect(response.json<ConfigBody>().stages.map((stage) => stage.key)).toEqual(
        arranged.map((stage) => stage.key),
      )
      // The predecessors are untouched: the order is only the view.
      expect(
        Object.fromEntries(
          response.json<ConfigBody>().stages.map((stage) => [stage.key, stage.predecessor]),
        ),
      ).toEqual(Object.fromEntries(current.map((stage) => [stage.key, stage.predecessor])))
    })

    it('removes the stage and its rule but keeps the firing and the event', async () => {
      const response = await putStages({ stages: defaultStages })

      expect(response.statusCode).toBe(200)

      const body = response.json<ConfigBody>()

      expect(body.stages.map((stage) => stage.key)).not.toContain('night_review')
      expect(body.rules.map((rule) => rule.key)).not.toContain('night_review#1')

      const rows = await db
        .select()
        .from(escalationFirings)
        .where(
          and(
            eq(escalationFirings.ticketId, ticketId),
            eq(escalationFirings.ruleKey, 'night_review#1'),
          ),
        )

      expect(rows).toHaveLength(1)
      expect(rows[0]?.stageKey).toBe('night_review')

      const detail = await getDetail()

      expect(detail.statusCode).toBe(200)

      const detailBody = detail.json<DetailBody>()

      expect(detailBody.availableStages.map((stage) => stage.key)).not.toContain('night_review')
      expect(detailBody.availableStages.map((stage) => stage.key)).toContain('work_order')
    })
  },
)
