import { randomUUID } from 'node:crypto'

import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import * as schema from '../../db/schema'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import { seedTicketStatuses } from '../../db/seed/statuses'
import { listTickets } from '../list'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped ticket list integration: ${testDatabase.reason}\n`)
}

const { objects, ticketStatuses, tickets } = schema

describe.skipIf(testDatabase.status === 'unavailable')('ticket list (integration)', () => {
  const url = testDatabase.status === 'available' ? testDatabase.url : ''
  const client = postgres(url, { max: 2 })
  const db = drizzle(client, { schema })

  let objectId = ''

  beforeAll(async () => {
    await migrate(db, { migrationsFolder })
    await seedTicketStatuses(db)
    await db.insert(ticketStatuses).values([
      {
        key: 'DONE',
        names: { de: 'Erledigt', en: 'Done' },
        color: '#16a34a',
        position: 10,
        active: true,
        isTerminal: true,
      },
      {
        key: 'IN_PROGRESS',
        names: { de: 'In Arbeit', en: 'In progress' },
        color: '#d97706',
        position: 11,
        active: true,
        isTerminal: false,
      },
    ])

    const [object] = await db
      .insert(objects)
      .values({ objectNo: `TL-${randomUUID().slice(0, 6)}`, name: 'List probe' })
      .returning({ id: objects.id })

    objectId = object?.id ?? ''
  })

  afterAll(async () => {
    await client.end({ timeout: 2 })

    if (testDatabase.status === 'available') {
      await testDatabase.close()
    }
  })

  async function insertTicket(input: {
    status: string
    priority: string
    reportedAt: Date
    deadlineAt: Date
    acknowledgedAt?: Date | null
  }) {
    const inserted = await db
      .insert(tickets)
      .values({
        objectId,
        ...input,
        receivedAt: input.reportedAt,
        faultTemplateKeys: [],
      })
      .returning({ ticketNo: tickets.ticketNo, status: tickets.status })

    const ticket = inserted[0]

    if (ticket === undefined) {
      throw new Error('the ticket was not inserted')
    }

    return ticket
  }

  /** A status of the office: `DONE` is final, `ON_HOLD` is not (WP-M46-03). */
  async function ensureCustomStatuses() {
    await db
      .insert(schema.ticketStatuses)
      .values([
        { key: 'DONE', names: { de: 'Erledigt', en: 'Done' }, position: 20, isTerminal: true },
        { key: 'ON_HOLD', names: { de: 'Wartet', en: 'On hold' }, position: 21, isTerminal: false },
      ])
      .onConflictDoNothing()
  }

  it('adds timelineState, percent and remainingMs to every list item', async () => {
    const reportedAt = new Date('2026-11-05T08:00:00.000Z')

    await insertTicket({
      status: 'NEW',
      priority: 'normal',
      reportedAt,
      deadlineAt: new Date('2026-11-08T08:00:00.000Z'),
    })

    await insertTicket({
      status: 'ACKNOWLEDGED',
      priority: 'critical',
      reportedAt: new Date('2026-11-05T07:00:00.000Z'),
      deadlineAt: new Date('2026-11-05T10:00:00.000Z'),
      acknowledgedAt: new Date('2026-11-05T07:30:00.000Z'),
    })

    const result = await listTickets(db, {
      open: undefined,
      overdue: undefined,
      order: 'reportedAt',
      direction: 'desc',
      limit: 25,
      offset: 0,
    })

    expect(result.tickets).toHaveLength(2)

    for (const item of result.tickets) {
      expect(item.timelineState).toMatch(/^(green|yellow|orange|red|stopped)$/)
      expect(item.percent).toBeGreaterThanOrEqual(0)
      expect(item.percent).toBeLessThanOrEqual(100)
      expect(item.remainingMs).toBeGreaterThanOrEqual(0)
    }

    const stopped = result.tickets.find((item) => item.status === 'ACKNOWLEDGED')
    expect(stopped?.timelineState).toBe('stopped')
  })

  it('orders the deadline list with the open tickets first and the nearest deadline on top', async () => {
    const far = await insertTicket({
      status: 'NEW',
      priority: 'normal',
      reportedAt: new Date('2026-11-05T08:00:00.000Z'),
      deadlineAt: new Date('2026-11-20T08:00:00.000Z'),
    })

    const near = await insertTicket({
      status: 'IN_REVIEW',
      priority: 'normal',
      reportedAt: new Date('2026-11-09T08:00:00.000Z'),
      deadlineAt: new Date('2026-11-10T08:00:00.000Z'),
    })

    const closed = await insertTicket({
      status: 'CLOSED',
      priority: 'normal',
      reportedAt: new Date('2026-10-01T08:00:00.000Z'),
      deadlineAt: new Date('2026-10-04T08:00:00.000Z'),
    })

    const result = await listTickets(db, {
      open: undefined,
      overdue: undefined,
      order: 'deadlineAt',
      direction: 'asc',
      limit: 25,
      offset: 0,
    })

    const numbers = result.tickets.map((item) => item.ticketNo)

    expect(numbers.indexOf(near.ticketNo)).toBeGreaterThanOrEqual(0)
    expect(numbers.indexOf(near.ticketNo)).toBeLessThan(numbers.indexOf(far.ticketNo))
    expect(numbers.indexOf(far.ticketNo)).toBeLessThan(numbers.indexOf(closed.ticketNo))
  })

  it('orders the list of the office with the open tickets first and the highest urgency on top', async () => {
    const critical = await insertTicket({
      status: 'NEW',
      priority: 'critical',
      reportedAt: new Date('2026-11-10T08:00:00.000Z'),
      deadlineAt: new Date('2026-11-21T08:00:00.000Z'),
    })

    const normal = await insertTicket({
      status: 'NEW',
      priority: 'normal',
      reportedAt: new Date('2026-11-10T09:00:00.000Z'),
      deadlineAt: new Date('2026-11-22T08:00:00.000Z'),
    })

    const low = await insertTicket({
      status: 'NEW',
      priority: 'low',
      reportedAt: new Date('2026-11-10T10:00:00.000Z'),
      deadlineAt: new Date('2026-11-23T08:00:00.000Z'),
    })

    const nearer = await insertTicket({
      status: 'NEW',
      priority: 'normal',
      reportedAt: new Date('2026-11-10T11:00:00.000Z'),
      deadlineAt: new Date('2026-11-21T20:00:00.000Z'),
    })

    const closed = await insertTicket({
      status: 'CLOSED',
      priority: 'critical',
      reportedAt: new Date('2026-09-01T08:00:00.000Z'),
      deadlineAt: new Date('2026-09-02T08:00:00.000Z'),
    })

    const result = await listTickets(db, {
      open: undefined,
      overdue: undefined,
      order: 'priority',
      direction: 'desc',
      limit: 25,
      offset: 0,
    })

    const numbers = result.tickets.map((item) => item.ticketNo)
    const position = (ticketNo: string) => numbers.indexOf(ticketNo)

    expect(position(critical.ticketNo)).toBeGreaterThanOrEqual(0)
    expect(position(critical.ticketNo)).toBeLessThan(position(normal.ticketNo))
    expect(position(normal.ticketNo)).toBeLessThan(position(low.ticketNo))
    expect(position(nearer.ticketNo)).toBeLessThan(position(normal.ticketNo))
    expect(position(closed.ticketNo)).toBeGreaterThan(position(low.ticketNo))
  })

  it('uses the terminal flag of the status for the open, closed and overdue filters', async () => {
    const finalTicket = await insertTicket({
      status: 'DONE',
      priority: 'normal',
      reportedAt: new Date('2026-12-01T08:00:00.000Z'),
      deadlineAt: new Date('2026-12-02T08:00:00.000Z'),
    })
    const openTicket = await insertTicket({
      status: 'IN_PROGRESS',
      priority: 'critical',
      reportedAt: new Date('2026-12-01T09:00:00.000Z'),
      deadlineAt: new Date('2026-12-02T09:00:00.000Z'),
    })
    const closed = await insertTicket({
      status: 'CLOSED',
      priority: 'normal',
      reportedAt: new Date('2026-12-01T10:00:00.000Z'),
      deadlineAt: new Date('2026-12-02T10:00:00.000Z'),
    })
    const cancelled = await insertTicket({
      status: 'CANCELLED',
      priority: 'normal',
      reportedAt: new Date('2026-12-01T11:00:00.000Z'),
      deadlineAt: new Date('2026-12-02T11:00:00.000Z'),
    })

    const open = await listTickets(db, {
      open: true,
      overdue: undefined,
      order: 'priority',
      direction: 'desc',
      limit: 100,
      offset: 0,
    })
    const openNumbers = open.tickets.map((item) => item.ticketNo)

    expect(openNumbers).toContain(openTicket.ticketNo)
    expect(openNumbers).not.toContain(finalTicket.ticketNo)
    expect(openNumbers).not.toContain(closed.ticketNo)
    expect(openNumbers).not.toContain(cancelled.ticketNo)

    const completed = await listTickets(db, {
      open: false,
      overdue: undefined,
      order: 'priority',
      direction: 'desc',
      limit: 100,
      offset: 0,
    })
    const completedNumbers = completed.tickets.map((item) => item.ticketNo)

    expect(completedNumbers).toContain(finalTicket.ticketNo)
    expect(completedNumbers).toContain(closed.ticketNo)
    expect(completedNumbers).toContain(cancelled.ticketNo)
    expect(completedNumbers).not.toContain(openTicket.ticketNo)

    const overdue = await listTickets(db, {
      open: true,
      overdue: true,
      order: 'reportedAt',
      direction: 'desc',
      limit: 100,
      offset: 0,
    })
    const overdueNumbers = overdue.tickets.map((item) => item.ticketNo)

    expect(overdueNumbers).toContain(openTicket.ticketNo)
    expect(overdueNumbers).not.toContain(finalTicket.ticketNo)
    expect(overdueNumbers).not.toContain(closed.ticketNo)
    expect(overdueNumbers).not.toContain(cancelled.ticketNo)

    const all = await listTickets(db, {
      open: undefined,
      overdue: undefined,
      order: 'priority',
      direction: 'desc',
      limit: 100,
      offset: 0,
    })
    const allNumbers = all.tickets.map((item) => item.ticketNo)

    expect(allNumbers).toContain(finalTicket.ticketNo)
    expect(allNumbers.indexOf(openTicket.ticketNo)).toBeLessThan(allNumbers.indexOf(finalTicket.ticketNo))
    expect(all.tickets.find((item) => item.ticketNo === finalTicket.ticketNo)?.timelineState).toBe('stopped')
  })

  it('filters by the drill-down of the statistics: object, day, test flag and system type', async () => {
    const objectNo = `DD-${randomUUID().slice(0, 6)}`
    const [object] = await db
      .insert(objects)
      .values({ objectNo, name: 'Drill-down probe', externalType: 'BMA' })
      .returning({ id: objects.id })
    const drillObjectId = object?.id ?? ''

    const reportedAt = new Date('2025-03-10T12:00:00.000Z')
    const base = {
      objectId: drillObjectId,
      status: 'NEW',
      priority: 'normal',
      reportedAt,
      receivedAt: reportedAt,
      deadlineAt: new Date('2025-03-12T12:00:00.000Z'),
      faultTemplateKeys: [],
    }
    const real = await db.insert(tickets).values(base).returning({ ticketNo: tickets.ticketNo })
    const test = await db
      .insert(tickets)
      .values({ ...base, isTest: true })
      .returning({ ticketNo: tickets.ticketNo })
    const otherDay = await db
      .insert(tickets)
      .values({ ...base, reportedAt: new Date('2025-03-20T12:00:00.000Z'), receivedAt: reportedAt })
      .returning({ ticketNo: tickets.ticketNo })

    const common = {
      open: undefined,
      overdue: undefined,
      order: 'reportedAt' as const,
      direction: 'desc' as const,
      limit: 100,
      offset: 0,
      objectNo,
      from: '2025-03-10',
      to: '2025-03-10',
    }

    const withoutTest = await listTickets(db, { ...common, includeTest: false })
    expect(withoutTest.tickets.map((item) => item.ticketNo)).toEqual(real.map((row) => row.ticketNo))

    const withTest = await listTickets(db, { ...common, includeTest: true })
    expect(withTest.tickets.map((item) => item.ticketNo).sort()).toEqual(
      [...real, ...test].map((row) => row.ticketNo).sort(),
    )

    const otherSystem = await listTickets(db, { ...common, includeTest: true, systemType: 'Sprinkler' })
    expect(otherSystem.tickets).toHaveLength(0)

    const wholeMonth = await listTickets(db, {
      ...common,
      from: '2025-03-01',
      to: '2025-03-31',
      includeTest: true,
    })
    expect(wholeMonth.tickets.map((item) => item.ticketNo)).toContain(otherDay[0]?.ticketNo)
  })
  it('treats a status marked final as closed and every other status as open (WP-M46-03)', async () => {
    await ensureCustomStatuses()

    const reportedAt = new Date('2026-11-01T08:00:00.000Z')
    const deadlineAt = new Date('2026-11-02T08:00:00.000Z')
    const done = await insertTicket({ status: 'DONE', priority: 'normal', reportedAt, deadlineAt })
    const onHold = await insertTicket({ status: 'ON_HOLD', priority: 'normal', reportedAt, deadlineAt })
    const closed = await insertTicket({ status: 'CLOSED', priority: 'normal', reportedAt, deadlineAt })
    const cancelled = await insertTicket({ status: 'CANCELLED', priority: 'normal', reportedAt, deadlineAt })
    const fresh = await insertTicket({ status: 'NEW', priority: 'normal', reportedAt, deadlineAt })

    const page = { order: 'deadlineAt', direction: 'asc', limit: 200, offset: 0 } as const
    const numbers = async (filter: { open?: boolean; overdue?: boolean }) =>
      (await listTickets(db, { open: undefined, overdue: undefined, ...page, ...filter })).tickets.map(
        (item) => item.ticketNo,
      )

    const open = await numbers({ open: true })
    expect(open).toEqual(expect.arrayContaining([onHold.ticketNo, fresh.ticketNo]))
    expect(open).not.toContain(done.ticketNo)
    expect(open).not.toContain(closed.ticketNo)
    expect(open).not.toContain(cancelled.ticketNo)

    const finished = await numbers({ open: false })
    expect(finished).toEqual(expect.arrayContaining([done.ticketNo, closed.ticketNo, cancelled.ticketNo]))
    expect(finished).not.toContain(onHold.ticketNo)

    const overdue = await numbers({ overdue: true })
    expect(overdue).toEqual(expect.arrayContaining([onHold.ticketNo, fresh.ticketNo]))
    expect(overdue).not.toContain(done.ticketNo)

    const all = await listTickets(db, { open: undefined, overdue: undefined, ...page })
    expect(all.tickets.find((item) => item.ticketNo === done.ticketNo)?.timelineState).toBe('stopped')
  })
})
