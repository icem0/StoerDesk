import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { notificationItems, notificationMessages, users } from '../../db/schema'
import { countUnreadItems, highestUnreadPriority, markAllItemsRead, readItems, subjectKeyOf, writeItems } from '../items'
import { enqueuePersonalDeliveries } from '../outbox'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped notification subject integration: ${testDatabase.reason}\n`)
}

describe('the subject of a task (ADR-0068)', () => {
  it('names the ticket, the shift, the broken channel or nothing', () => {
    expect(subjectKeyOf({ userId: 'u', eventType: 'ticket.escalated', target: { ticketNo: 'S-1' } })).toBe(
      'ticket:S-1',
    )
    expect(
      subjectKeyOf({ userId: 'u', eventType: 'oncall.assigned', target: {}, shiftId: 'abc' }),
    ).toBe('shift:abc')
    expect(
      subjectKeyOf({
        userId: 'u',
        eventType: 'notification.delivery_failed',
        target: { channel: 'email', code: 'send_failed', ticketNo: 'S-1' },
      }),
    ).toBe('channel:email:send_failed')
    expect(subjectKeyOf({ userId: 'u', eventType: 'x', target: {} })).toBe('none')
  })
})

describe.skipIf(testDatabase.status === 'unavailable')(
  'one notification per user, event and subject (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let userId = ''
    let ticketId = ''
    let ticketNo = ''

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })

      const [object] = await db
        .insert(schema.objects)
        .values({ objectNo: '9800_47', name: 'subject probe object' })
        .returning({ id: schema.objects.id })

      const [ticket] = await db
        .insert(schema.tickets)
        .values({
          objectId: object!.id,
          reportedAt: new Date(),
          deadlineAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        })
        .returning({ id: schema.tickets.id, ticketNo: schema.tickets.ticketNo })

      ticketId = ticket!.id
      ticketNo = ticket!.ticketNo

      const [user] = await db
        .insert(users)
        .values({ email: 'subject-tech@example.org', passwordHash: 'no-login' })
        .returning({ id: users.id })

      userId = user!.id
    })

    afterAll(async () => {
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    const itemsOfUser = () =>
      db.select().from(notificationItems).where(eq(notificationItems.userId, userId))

    it('three channels and three actions of one firing write one task, counted once', async () => {
      const delivery = (channel: string, stage: string) => ({
        userId,
        channel,
        eventType: 'ticket.escalated',
        title: ticketNo,
        body: 'high',
        ticketId,
        target: { ticketNo, priority: 'high', escalationStage: stage },
      })

      await db.transaction(async (tx) => {
        // Three actions of the same firing — a pool, a user and the assignee.
        await enqueuePersonalDeliveries(tx, [delivery('email', 's1'), delivery('ntfy', 's1')])
        await enqueuePersonalDeliveries(tx, [delivery('telegram', 's1')])
        await writeItems(tx, [{ userId, eventType: 'ticket.escalated', target: { ticketNo } }])
      })

      const items = await itemsOfUser()

      expect(items).toHaveLength(1)
      expect(items[0]?.occurrences).toBe(1)

      const attempts = await db
        .select()
        .from(notificationMessages)
        .where(eq(notificationMessages.userId, userId))

      expect(attempts).toHaveLength(3)
      expect(attempts.every((attempt) => attempt.notificationItemId === items[0]?.id)).toBe(true)
    })

    it('a later message of the same ticket updates the task and makes it unread again', async () => {
      const [first] = await itemsOfUser()

      await db.update(notificationItems).set({ readAt: new Date() }).where(eq(notificationItems.id, first!.id))

      await writeItems(db, [
        { userId, eventType: 'ticket.escalated', target: { ticketNo, escalationStage: 's2' } },
      ])

      const items = await itemsOfUser()

      expect(items).toHaveLength(1)
      expect(items[0]?.id).toBe(first!.id)
      expect(items[0]?.occurrences).toBe(2)
      expect(items[0]?.readAt).toBeNull()
      expect(items[0]?.params).toMatchObject({ escalationStage: 's2' })
      expect(items[0]!.lastAt.getTime()).toBeGreaterThanOrEqual(first!.lastAt.getTime())
    })

    it('another event of the same ticket is a task of its own, and the newest comes first', async () => {
      await writeItems(db, [{ userId, eventType: 'ticket.assigned', target: { ticketNo } }])

      const { items: list } = await readItems(db, { userId, limit: 10, offset: 0 })

      expect(list.map((item) => item.eventType)).toEqual(['ticket.assigned', 'ticket.escalated'])
      expect(list[1]?.occurrences).toBe(2)
    })

    it('a task carries the ticket as it stands now, its stage, its group and its way', async () => {
      await db
        .insert(schema.ticketStatuses)
        .values([
          { key: 'NEW', names: { de: 'Neu', en: 'New' }, color: '#0ea5e9' },
          { key: 'CLOSED', names: { de: 'Abgeschlossen', en: 'Closed' }, isTerminal: true },
        ])
        .onConflictDoNothing()

      const [group] = await db
        .insert(schema.groups)
        .values({ name: 'Verwaltung' })
        .returning({ id: schema.groups.id })
      const [pool] = await db
        .insert(schema.oncallPools)
        .values({ name: 'Pool Verwaltung', groupId: group!.id })
        .returning({ id: schema.oncallPools.id })

      await writeItems(db, [
        {
          userId,
          eventType: 'ticket.escalated',
          target: { ticketNo, escalationStage: 's2', targetKind: 'pool', targetId: pool!.id },
        },
      ])

      const page = await readItems(db, { userId, limit: 1, offset: 0 })
      const [item] = page.items

      expect(page.hasMore).toBe(true)
      expect(page.groups).toEqual([{ id: group!.id, name: 'Verwaltung' }])
      expect(item?.ticket).toMatchObject({
        status: 'NEW',
        statusNames: { de: 'Neu', en: 'New' },
        terminal: false,
        objectName: 'subject probe object',
      })
      expect(item?.group).toEqual({ id: group!.id, name: 'Verwaltung' })
      expect(item?.deliveries.map((delivery) => delivery.channel).sort()).toEqual([
        'email',
        'ntfy',
        'telegram',
      ])

      const byGroup = await readItems(db, { userId, groupId: group!.id, limit: 10, offset: 0 })

      expect(byGroup.items.map((entry) => entry.eventType)).toEqual(['ticket.escalated'])

      const oncall = await readItems(db, { userId, category: 'oncall', limit: 10, offset: 0 })

      expect(oncall.items).toHaveLength(0)
    })

    it('names the highest priority of the unhandled tickets for the alarm band', async () => {
      expect(await highestUnreadPriority(db, userId)).toBe('normal')
    })

    it('counts the alarm of a failed delivery as a task of the system, not of a ticket (ADR-0070)', async () => {
      await writeItems(db, [
        {
          userId,
          eventType: 'notification.delivery_failed',
          target: { ticketNo, channel: 'email', code: 'send_failed' },
        },
      ])

      const system = await readItems(db, { userId, category: 'system', limit: 10, offset: 0 })
      const ticketsOnly = await readItems(db, { userId, category: 'ticket', limit: 10, offset: 0 })

      expect(system.items.map((entry) => entry.eventType)).toEqual(['notification.delivery_failed'])
      expect(ticketsOnly.items.map((entry) => entry.eventType)).not.toContain(
        'notification.delivery_failed',
      )

      // The later tests of the file count the unread tasks of the user.
      await db
        .delete(schema.notificationItems)
        .where(eq(schema.notificationItems.eventType, 'notification.delivery_failed'))
    })

    it('the tasks of a finished ticket are done and no longer count', async () => {
      expect(await countUnreadItems(db, userId)).toBe(2)

      await db.update(schema.tickets).set({ status: 'CLOSED' }).where(eq(schema.tickets.id, ticketId))

      expect(await countUnreadItems(db, userId)).toBe(0)

      const open = await readItems(db, { userId, unread: true, limit: 10, offset: 0 })

      expect(open.items).toHaveLength(0)

      const all = await readItems(db, { userId, limit: 10, offset: 0 })

      expect(all.items.every((entry) => entry.ticket?.terminal === true)).toBe(true)
    })

    it('„mark everything read“ marks every unread task of the user', async () => {
      expect(await markAllItemsRead(db, userId)).toBe(2)
      expect(await markAllItemsRead(db, userId)).toBe(0)
    })
  },
)
