import { randomUUID } from 'node:crypto'

import { eq, inArray } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DEFAULT_WORKFLOW_ESCALATION_RULES } from '@stoerdesk/shared'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { seedEscalation } from '../../db/seed-escalation'
import { loadEnv } from '../../config/env'
import { channelFingerprint } from '../../notifications/config'
import { messageOf } from '../../notifications/outbox'
import { fireStageEntry } from '../stage-entry'
import { evaluateTicketEscalations } from '../../tickets/escalation'
import { dispatchEscalationActions } from '../actions'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped escalation actions integration: ${testDatabase.reason}\n`)
}

const { objects, tickets, ticketEvents, outbox, webhookEndpoints, webhookDeliveries } = schema
const { notificationAccounts, notificationItems, users } = schema
const MINUTE = 60 * 1000

/** The key of the seeded rule of a stage; the numbering is the identity (§7.5). */
function seededRuleKey(stageKey: string): string {
  const rule = DEFAULT_WORKFLOW_ESCALATION_RULES.find((entry) => entry.stageKey === stageKey)

  if (rule === undefined) {
    throw new Error(`expected the seeded rule of the stage ${stageKey}`)
  }

  return rule.key
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the actions of a fired rule (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let objectId = ''
    let endpointId = ''
    const now = new Date('2026-11-05T12:00:00.000Z')

    async function createTicket(priority = 'normal') {
      const [ticket] = await db
        .insert(tickets)
        .values({
          objectId,
          status: 'NEW',
          priority,
          reportedAt: new Date(now.getTime() - 30 * MINUTE),
          receivedAt: new Date(now.getTime() - 30 * MINUTE),
          deadlineAt: new Date(now.getTime() + 42 * 60 * MINUTE),
        })
        .returning({ id: tickets.id })

      if (ticket === undefined) {
        throw new Error('ticket insert failed')
      }

      return ticket
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedEscalation(db)

      const [object] = await db
        .insert(objects)
        .values({ objectNo: `ACT-${randomUUID().slice(0, 6)}`, name: 'Action probe' })
        .returning({ id: objects.id })

      objectId = object?.id ?? ''

      const [endpoint] = await db
        .insert(webhookEndpoints)
        .values({
          url: 'https://hook.e2e.invalid/escalation',
          secret: `whsec_${'a'.repeat(43)}`,
          events: ['ticket.created'],
          active: true,
        })
        .returning({ id: webhookEndpoints.id })

      endpointId = endpoint?.id ?? ''
    })

    afterAll(async () => {
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('runs the three actions of a rule', async () => {
      await db.insert(schema.escalationActions).values([
        {
          key: 'office_ntfy',
          ruleKey: seededRuleKey('new'),
          type: 'notify',
          config: { channels: ['ntfy'] },
          condition: { all: [] },
          position: 0,
          active: true,
        },
        {
          key: 'office_webhook',
          ruleKey: seededRuleKey('new'),
          type: 'webhook',
          config: { endpointIds: [endpointId] },
          condition: { all: [] },
          position: 1,
          active: true,
        },
        {
          key: 'office_note',
          ruleKey: seededRuleKey('new'),
          type: 'history',
          config: { text: 'Das Büro wurde informiert.' },
          condition: { all: [] },
          position: 2,
          active: true,
        },
      ])

      const ticket = await createTicket('critical')

      const fired = await evaluateTicketEscalations(db, ticket.id, now)

      expect(fired.map((entry) => entry.rule)).toContain(seededRuleKey('new'))

      const outboxRows = await db.select().from(outbox).where(eq(outbox.ticketId, ticket.id))

      expect(outboxRows).toHaveLength(1)
      expect(outboxRows[0]?.channel).toBe('ntfy')

      const deliveries = await db.select().from(webhookDeliveries)

      expect(deliveries).toHaveLength(1)
      expect(deliveries[0]?.eventType).toBe('ticket.escalated')
      expect(deliveries[0]?.endpointId).toBe(endpointId)

      const notes = await db.select().from(ticketEvents).where(eq(ticketEvents.ticketId, ticket.id))

      const comment = notes.find((event) => event.type === 'comment')

      expect(comment?.actorKind).toBe('system')
      expect(comment?.payload).toEqual({ text: 'Das Büro wurde informiert.' })
      expect(notes.some((event) => event.type === 'escalation_note')).toBe(false)
    })

    it('skips an action whose condition does not match', async () => {
      await db
        .update(schema.escalationActions)
        .set({ condition: { all: [{ field: 'priority', operator: 'eq', value: 'critical' }] } })
        .where(eq(schema.escalationActions.key, 'office_ntfy'))

      const ticket = await createTicket('normal')

      await evaluateTicketEscalations(db, ticket.id, now)

      const outboxRows = await db.select().from(outbox).where(eq(outbox.ticketId, ticket.id))

      expect(outboxRows).toHaveLength(0)
    })

    it('moves the status of a ticket with a status_change action and reaches the stage of the status', async () => {
      await db.insert(schema.escalationActions).values({
        key: 'status_to_review',
        ruleKey: seededRuleKey('new'),
        type: 'status_change',
        config: { toStatus: 'IN_REVIEW' },
        condition: { all: [] },
        position: 3,
        active: true,
      })

      const ticket = await createTicket('critical')

      const fired = await evaluateTicketEscalations(db, ticket.id, now)

      expect(fired.map((entry) => entry.rule)).toContain(seededRuleKey('new'))

      const [moved] = await db
        .select({ status: tickets.status })
        .from(tickets)
        .where(eq(tickets.id, ticket.id))
        .limit(1)

      expect(moved?.status).toBe('IN_REVIEW')

      const events = await db
        .select()
        .from(ticketEvents)
        .where(eq(ticketEvents.ticketId, ticket.id))

      // The stage `review` leads to `IN_REVIEW`: its event marks it reached (WP-M68-01).
      const note = events.find((event) => {
        if (event.type !== 'review_started' || event.actorKind !== 'system') {
          return false
        }

        const payload = event.payload as Record<string, unknown>

        return payload.to === 'IN_REVIEW'
      })

      expect(note?.payload).toMatchObject({
        rule: seededRuleKey('new'),
        stage: 'new',
        from: 'NEW',
        to: 'IN_REVIEW',
      })

      const again = await evaluateTicketEscalations(db, ticket.id, now)

      expect(again).toHaveLength(0)

      const [stillInReview] = await db
        .select({ status: tickets.status })
        .from(tickets)
        .where(eq(tickets.id, ticket.id))
        .limit(1)

      expect(stillInReview?.status).toBe('IN_REVIEW')
    })

    it('sets the status of the status administration, reaches its stage and writes an internal note (WP-M68-01)', async () => {
      await db
        .delete(schema.escalationActions)
        .where(eq(schema.escalationActions.key, 'status_to_review'))
      await db.insert(schema.escalationActions).values([
        {
          key: 'stage_to_work_order',
          ruleKey: seededRuleKey('review'),
          type: 'status_change',
          config: { toStatus: 'WORK_ORDER_CREATED' },
          condition: { all: [] },
          position: 4,
          active: true,
        },
        {
          key: 'internal_note',
          ruleKey: seededRuleKey('review'),
          type: 'history',
          config: { text: 'Nur für das Büro.', internal: true },
          condition: { all: [] },
          position: 5,
          active: true,
        },
      ])

      const ticket = await createTicket('critical')

      // ADR-0073: the press of the stage enters it — the actions run after the
      // workflow event of the press, the minute scan does not run them.
      await db.insert(ticketEvents).values({
        ticketId: ticket.id,
        type: 'review_started',
        actorKind: 'user',
        payload: {},
      })
      await fireStageEntry(
        db,
        ticket.id,
        { stageKey: 'review', rules: [{ key: seededRuleKey('review'), condition: { all: [] } }] },
        now,
      )

      const [moved] = await db
        .select({ status: tickets.status })
        .from(tickets)
        .where(eq(tickets.id, ticket.id))
        .limit(1)

      expect(moved?.status).toBe('WORK_ORDER_CREATED')

      const events = await db
        .select()
        .from(ticketEvents)
        .where(eq(ticketEvents.ticketId, ticket.id))
      const reached = events.find((event) => event.type === 'work_order_set')

      expect(reached?.actorKind).toBe('system')
      expect(reached?.payload).toMatchObject({
        from: 'NEW',
        to: 'WORK_ORDER_CREATED',
      })

      const internal = events.find((event) => event.type === 'internal_comment')

      expect(internal?.payload).toEqual({ text: 'Nur für das Büro.' })

      await db
        .delete(schema.escalationActions)
        .where(inArray(schema.escalationActions.key, ['stage_to_work_order', 'internal_note']))
    })

    it('notifies the selected user on the own ntfy topic with the selected priority', async () => {
      const email = `notify-${randomUUID().slice(0, 8)}@example.invalid`
      const topic = `stoerdesk-${randomUUID().slice(0, 8)}`
      const [user] = await db
        .insert(users)
        .values({ email, passwordHash: 'not-a-real-hash', givenName: 'Nora', familyName: 'Notify' })
        .returning({ id: users.id })

      if (user === undefined) {
        throw new Error('user insert failed')
      }

      await db.insert(notificationAccounts).values({
        userId: user.id,
        channel: 'ntfy',
        externalId: topic,
        verifiedAt: new Date(),
      })
      await db.insert(schema.escalationActions).values({
        key: 'user_notify',
        ruleKey: seededRuleKey('new'),
        type: 'notify',
        config: { target: { kind: 'user', id: user.id }, priority: 'urgent' },
        condition: { all: [{ field: 'priority', operator: 'eq', value: 'critical' }] },
        position: 4,
        active: true,
      })

      const ticket = await createTicket('critical')

      await evaluateTicketEscalations(db, ticket.id, now)

      const rows = await db.select().from(outbox).where(eq(outbox.ticketId, ticket.id))
      const targeted = rows.filter(
        (row) => (row.target as Record<string, unknown>).ntfyTopic === topic,
      )

      expect(targeted).toHaveLength(1)
      expect(targeted[0]?.channel).toBe('ntfy')
      expect(targeted[0]?.eventType).toBe('ticket.escalated')
      expect(targeted[0]?.target).toMatchObject({ ntfyPriority: 5, targetName: 'Nora Notify' })
      expect(messageOf((targeted[0]?.target ?? {}) as Record<string, unknown>).ntfyPriority).toBe(5)
    })

    it('delivers the escalation over the channel the recipient chose (ADR-0037)', async () => {
      const email = `telegram-${randomUUID().slice(0, 8)}@example.invalid`
      const topic = `stoerdesk-${randomUUID().slice(0, 8)}`
      const [user] = await db
        .insert(users)
        .values({
          email,
          passwordHash: 'not-a-real-hash',
          givenName: 'Tara',
          familyName: 'Telegram',
        })
        .returning({ id: users.id })

      if (user === undefined) {
        throw new Error('user insert failed')
      }

      // The ntfy account exists but was never confirmed; the confirmed telegram
      // account is the way of the recipient (ADR-0037, ADR-0045).
      await db.insert(notificationAccounts).values([
        { userId: user.id, channel: 'ntfy', externalId: topic },
        {
          userId: user.id,
          channel: 'telegram',
          externalId: '-555111222333',
          verifiedAt: new Date(),
        },
      ])
      await db.insert(schema.escalationActions).values({
        key: 'telegram_notify',
        ruleKey: seededRuleKey('new'),
        type: 'notify',
        config: { target: { kind: 'user', id: user.id } },
        condition: { all: [{ field: 'priority', operator: 'eq', value: 'critical' }] },
        position: 7,
        active: true,
      })

      const ticket = await createTicket('critical')

      await evaluateTicketEscalations(db, ticket.id, now)

      const rows = await db.select().from(outbox).where(eq(outbox.ticketId, ticket.id))
      const personal = rows.filter(
        (row) => (row.target as Record<string, unknown>).targetName === 'Tara Telegram',
      )

      expect(personal).toHaveLength(1)
      expect(personal[0]?.channel).toBe('telegram')
      expect((personal[0]?.target as Record<string, unknown>).ntfyTopic).toBeUndefined()
    })

    it('delivers the escalation on the own ntfy topic without a selection (ADR-0037)', async () => {
      const email = `fallback-${randomUUID().slice(0, 8)}@example.invalid`
      const topic = `stoerdesk-${randomUUID().slice(0, 8)}`
      const [user] = await db
        .insert(users)
        .values({
          email,
          passwordHash: 'not-a-real-hash',
          givenName: 'Frieda',
          familyName: 'Fallback',
        })
        .returning({ id: users.id })

      if (user === undefined) {
        throw new Error('user insert failed')
      }

      // The confirmed ntfy account of the recipient is his way (ADR-0045).
      await db.insert(notificationAccounts).values({
        userId: user.id,
        channel: 'ntfy',
        externalId: topic,
        verifiedAt: new Date(),
      })
      await db.insert(schema.escalationActions).values({
        key: 'fallback_notify',
        ruleKey: seededRuleKey('new'),
        type: 'notify',
        config: { target: { kind: 'user', id: user.id } },
        condition: { all: [{ field: 'priority', operator: 'eq', value: 'critical' }] },
        position: 8,
        active: true,
      })

      const ticket = await createTicket('critical')

      await evaluateTicketEscalations(db, ticket.id, now)

      const rows = await db.select().from(outbox).where(eq(outbox.ticketId, ticket.id))
      const personal = rows.filter(
        (row) => (row.target as Record<string, unknown>).targetName === 'Frieda Fallback',
      )

      expect(personal).toHaveLength(1)
      expect(personal[0]?.channel).toBe('ntfy')
      expect((personal[0]?.target as Record<string, unknown>).ntfyTopic).toBe(topic)
    })

    it('reaches nobody without a selection and without an ntfy account', async () => {
      const email = `nobody-${randomUUID().slice(0, 8)}@example.invalid`
      const [user] = await db
        .insert(users)
        .values({ email, passwordHash: 'not-a-real-hash', givenName: 'Nele', familyName: 'Nobody' })
        .returning({ id: users.id })

      if (user === undefined) {
        throw new Error('user insert failed')
      }

      await db.insert(schema.escalationActions).values({
        key: 'nobody_notify',
        ruleKey: seededRuleKey('new'),
        type: 'notify',
        config: { target: { kind: 'user', id: user.id } },
        condition: { all: [{ field: 'priority', operator: 'eq', value: 'critical' }] },
        position: 9,
        active: true,
      })

      const ticket = await createTicket('critical')

      await evaluateTicketEscalations(db, ticket.id, now)

      const rows = await db.select().from(outbox).where(eq(outbox.ticketId, ticket.id))
      const personal = rows.filter(
        (row) => (row.target as Record<string, unknown>).targetName === 'Nele Nobody',
      )

      expect(personal).toHaveLength(0)
    })

    it('writes the escalation into the inbox of a recipient without a channel', async () => {
      const [user] = await db
        .insert(users)
        .values({
          email: `inbox-${randomUUID().slice(0, 8)}@example.invalid`,
          passwordHash: 'not-a-real-hash',
          givenName: 'Ina',
          familyName: 'Inbox',
        })
        .returning({ id: users.id })

      if (user === undefined) {
        throw new Error('user insert failed')
      }

      await db.insert(schema.escalationActions).values({
        key: 'inbox_notify',
        ruleKey: seededRuleKey('new'),
        type: 'notify',
        config: { target: { kind: 'user', id: user.id } },
        condition: { all: [{ field: 'priority', operator: 'eq', value: 'critical' }] },
        position: 10,
        active: true,
      })

      const ticket = await createTicket('critical')

      await evaluateTicketEscalations(db, ticket.id, now)

      const items = await db
        .select()
        .from(notificationItems)
        .where(eq(notificationItems.userId, user.id))

      expect(items).toHaveLength(1)
      expect(items[0]?.eventType).toBe('ticket.escalated')
      expect(items[0]?.params).toMatchObject({ targetName: 'Ina Inbox' })
    })

    it('notifies a recipient without a channel over the channels the administration set up (§11.7)', async () => {
      const [user] = await db
        .insert(users)
        .values({
          email: `chain-${randomUUID().slice(0, 8)}@example.invalid`,
          passwordHash: 'not-a-real-hash',
          givenName: 'Kai',
          familyName: 'Chain',
        })
        .returning({ id: users.id })

      if (user === undefined) {
        throw new Error('user insert failed')
      }

      const ruleKey = `chain_rule_${randomUUID().slice(0, 6)}`

      await db.insert(schema.escalationRules).values({
        key: ruleKey,
        stageKey: null,
        condition: { all: [] },
        position: 96,
        active: false,
      })
      await db.insert(schema.escalationActions).values({
        key: `${ruleKey}_notify`,
        ruleKey,
        type: 'notify',
        config: { target: { kind: 'user', id: user.id } },
        condition: { all: [] },
        position: 0,
        active: true,
      })

      // The ntfy and the web push live in the administration only — the
      // environment of the test carries neither (ADR-0022, WP-M14-158).
      const ntfyConfig = { url: 'https://ntfy.e2e.invalid', topic: 'stoerdesk-office' }

      await db.insert(schema.notificationChannels).values([
        { name: 'ntfy', kind: 'ntfy', enabled: true, config: ntfyConfig },
        {
          name: 'webpush',
          kind: 'webpush',
          enabled: true,
          config: {
            publicKey: 'BPublicKeyOfTheAdministration',
            subject: 'mailto:office@example.invalid',
          },
          secret: 'private-key-of-the-administration',
        },
      ])
      await db.insert(schema.notificationChannelVerifications).values({
        kind: 'ntfy',
        fingerprint: channelFingerprint('ntfy', ntfyConfig),
        verifiedAt: new Date(),
      })

      try {
        const ticket = await createTicket('critical')
        const env = {
          ...loadEnv(),
          NTFY_URL: '',
          NTFY_TOPIC: '',
          VAPID_PUBLIC_KEY: '',
          VAPID_PRIVATE_KEY: '',
          VAPID_SUBJECT: '',
        }

        const result = await dispatchEscalationActions(
          db,
          { ticketId: ticket.id, ruleKey, stageKey: null, eventId: randomUUID() },
          { priority: 'critical' } as never,
          now,
          env,
        )

        const rows = await db.select().from(outbox).where(eq(outbox.ticketId, ticket.id))
        const personal = rows.filter(
          (row) => (row.target as Record<string, unknown>).targetName === 'Kai Chain',
        )
        const channels = personal.map((row) => row.channel)

        expect(channels).toContain('ntfy')
        expect(channels).toContain('webpush')
        expect(personal.every((row) => row.notificationMessageId !== null)).toBe(true)
        expect(result.notified).toBe(personal.length)

        const items = await db
          .select()
          .from(notificationItems)
          .where(eq(notificationItems.userId, user.id))

        expect(items).toHaveLength(1)
      } finally {
        await db
          .delete(schema.notificationChannels)
          .where(inArray(schema.notificationChannels.kind, ['ntfy', 'webpush']))
        await db
          .delete(schema.notificationChannelVerifications)
          .where(eq(schema.notificationChannelVerifications.kind, 'ntfy'))
      }
    })

    it('notifies the technician of the ticket with the target assigned', async () => {
      const email = `assigned-${randomUUID().slice(0, 8)}@example.invalid`
      const topic = `stoerdesk-${randomUUID().slice(0, 8)}`
      const [user] = await db
        .insert(users)
        .values({
          email,
          passwordHash: 'not-a-real-hash',
          givenName: 'Nils',
          familyName: 'Assigned',
        })
        .returning({ id: users.id })

      if (user === undefined) {
        throw new Error('user insert failed')
      }

      await db.insert(notificationAccounts).values({
        userId: user.id,
        channel: 'ntfy',
        externalId: topic,
        verifiedAt: new Date(),
      })

      const ticket = await createTicket('critical')

      // The technician of the ticket is the one the assignment named
      // (§7.14, ADR-0039).
      await db
        .update(schema.tickets)
        .set({ assignedUserId: user.id })
        .where(eq(schema.tickets.id, ticket.id))

      await db.insert(schema.escalationActions).values({
        key: 'assigned_notify',
        ruleKey: seededRuleKey('new'),
        type: 'notify',
        config: { target: { kind: 'assigned' } },
        condition: { all: [{ field: 'priority', operator: 'eq', value: 'critical' }] },
        position: 5,
        active: true,
      })

      await evaluateTicketEscalations(db, ticket.id, now)

      const rows = await db.select().from(outbox).where(eq(outbox.ticketId, ticket.id))
      const targeted = rows.filter(
        (row) => (row.target as Record<string, unknown>).ntfyTopic === topic,
      )

      expect(targeted).toHaveLength(1)
      expect(targeted[0]?.channel).toBe('ntfy')
      expect(targeted[0]?.eventType).toBe('ticket.escalated')
    })

    it('reaches nobody with the target assigned when the ticket has no technician', async () => {
      // Only the action with the target `assigned` may write a row with a
      // topic here: the fixed recipient of the other action would otherwise
      // hide the answer. Every action that names a recipient is switched off.
      await db
        .update(schema.escalationActions)
        .set({ active: false })
        .where(
          inArray(schema.escalationActions.key, [
            'user_notify',
            'telegram_notify',
            'fallback_notify',
          ]),
        )

      const ticket = await createTicket('critical')

      await db.insert(schema.escalationActions).values({
        key: 'assigned_notify_empty',
        ruleKey: seededRuleKey('new'),
        type: 'notify',
        config: { target: { kind: 'assigned' } },
        condition: { all: [{ field: 'priority', operator: 'eq', value: 'critical' }] },
        position: 6,
        active: true,
      })

      await evaluateTicketEscalations(db, ticket.id, now)

      const rows = await db.select().from(outbox).where(eq(outbox.ticketId, ticket.id))
      const targeted = rows.filter(
        (row) => typeof (row.target as Record<string, unknown>).ntfyTopic === 'string',
      )

      expect(targeted).toHaveLength(0)
    })
  },
)
