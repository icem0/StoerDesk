import { randomUUID } from 'node:crypto'

import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DEFAULT_WORKFLOW_ESCALATION_RULES } from '@stoerdesk/shared'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { seedEscalation } from '../../db/seed-escalation'
import { dispatchEscalationActions } from '../../escalation/actions'
import { buildReadinessReport } from '../readiness-report'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped readiness note integration: ${testDatabase.reason}\n`)
}

const { notificationAccounts, objects, oncallPools, oncallShifts, ticketEvents, tickets, users } =
  schema
const HOUR = 60 * 60 * 1000

/**
 * The action „Bereitschaftslage notieren“ (ADR-0079, WP-M53-11): the readiness
 * of the moment as an internal comment — active shifts, technicians, mobile
 * numbers, reachable or not, unstaffed, offered, no shift.
 */
describe.skipIf(testDatabase.status === 'unavailable')(
  'the readiness note (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })
    // A Wednesday 10:00 in Berlin.
    const at = new Date('2032-01-14T09:00:00.000Z')

    async function user(email: string, givenName: string, familyName: string, mobilePhone: string | null) {
      const [row] = await db
        .insert(users)
        .values({ email, passwordHash: 'no-login-for-route-user', givenName, familyName, mobilePhone })
        .returning({ id: users.id })

      return row!.id
    }

    async function pool(name: string, active = true): Promise<string> {
      const [row] = await db.insert(oncallPools).values({ name, active }).returning({ id: oncallPools.id })

      return row!.id
    }

    async function shift(values: Partial<typeof oncallShifts.$inferInsert> & { poolId: string }) {
      await db.insert(oncallShifts).values({
        state: 'UNFILLED',
        startsAt: new Date(at.getTime() - 2 * HOUR),
        endsAt: new Date(at.getTime() + 6 * HOUR),
        ...values,
      })
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedEscalation(db)

      const erika = await user('note-erika@example.org', 'Erika', 'Verwaltung', '+49 30 23125 011')
      const max = await user('note-max@example.org', 'Max', 'Elektro', null)

      await db
        .insert(notificationAccounts)
        .values({ userId: erika, channel: 'telegram', externalId: '-555000911', verifiedAt: new Date() })

      const verwaltung = await pool('A Verwaltung Notiz')
      const elektro = await pool('B Elektro Notiz')
      const sicherheit = await pool('C Sicherheit Notiz')
      const leer = await pool('D Ohne Schicht Notiz')

      await pool('E Inaktiv Notiz', false)

      // A weekly shift with two blocks (ADR-0080): Monday to Thursday 07:00–17:00
      // and Friday 07:00–12:00 — Wednesday 10:00 lies inside the first block.
      const woche = await pool('F Woche Notiz')

      await shift({
        poolId: woche,
        userId: erika,
        state: 'CONFIRMED',
        startsAt: new Date(at.getTime() - 2 * 24 * HOUR),
        endsAt: new Date(at.getTime() + 2 * 24 * HOUR),
        patternBlocks: [
          { weekdays: [1, 2, 3, 4], dailyStart: '07:00', dailyEnd: '17:00' },
          { weekdays: [5], dailyStart: '07:00', dailyEnd: '12:00' },
        ],
      })

      await shift({ poolId: verwaltung, userId: erika, state: 'CONFIRMED' })
      await shift({ poolId: elektro, userId: max, state: 'PLANNED' })
      await shift({ poolId: sicherheit, userId: null, state: 'UNFILLED', offeredAt: new Date() })
      await shift({ poolId: sicherheit, userId: null, state: 'UNFILLED', slot: 1 })
      // Outside its daily window: Monday to Friday 13:00–17:00.
      await shift({
        poolId: leer,
        userId: erika,
        state: 'CONFIRMED',
        weekdays: '1,2,3,4,5',
        dailyStart: '13:00',
        dailyEnd: '17:00',
      })
    })

    afterAll(async () => {
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    it('names every active pool, the shifts of the moment, the people and their numbers', async () => {
      const text = await buildReadinessReport(db, at, 'de')
      const lines = text.split('\n')

      expect(lines[0]).toMatch(/^Bereitschaftslage am /)
      expect(text).toContain(
        'A Verwaltung Notiz: 14.01.32, 08:00 – 14.01.32, 16:00 · Bestätigt · Erika Verwaltung, Mobil +49 30 23125 011, erreichbar',
      )
      expect(text).toContain(
        'B Elektro Notiz: 14.01.32, 08:00 – 14.01.32, 16:00 · Geplant · Max Elektro, Mobil keine Handynummer hinterlegt, nicht erreichbar',
      )
      expect(text).toContain('C Sicherheit Notiz: 14.01.32, 08:00 – 14.01.32, 16:00 · Unbesetzt · dem Pool angeboten, noch nicht übernommen')
      expect(text).toContain('C Sicherheit Notiz: 14.01.32, 08:00 – 14.01.32, 16:00 · Unbesetzt · nicht besetzt')
      expect(text).toContain('• D Ohne Schicht Notiz: keine aktive Schicht')
      expect(text).not.toContain('E Inaktiv Notiz')
      // The weekly shift names both of its blocks.
      expect(text).toContain('F Woche Notiz: Mo–Do 07:00–17:00, Fr 07:00–12:00 (')
    })

    it('writes the note as an internal comment of the system when the action fires', async () => {
      const [object] = await db
        .insert(objects)
        .values({ objectNo: `RN-${randomUUID().slice(0, 6)}`, name: 'Readiness note probe' })
        .returning({ id: objects.id })
      const [ticket] = await db
        .insert(tickets)
        .values({
          objectId: object!.id,
          status: 'NEW',
          priority: 'normal',
          reportedAt: at,
          receivedAt: at,
          deadlineAt: new Date(at.getTime() + 72 * HOUR),
        })
        .returning({ id: tickets.id })
      const ruleKey = DEFAULT_WORKFLOW_ESCALATION_RULES.find((rule) => rule.stageKey === 'new')!.key

      await db.insert(schema.escalationActions).values({
        key: 'readiness_note_probe',
        ruleKey,
        type: 'readiness_note',
        config: {},
        condition: { all: [] },
        position: 9,
        active: true,
      })

      const result = await dispatchEscalationActions(
        db,
        { ticketId: ticket!.id, ruleKey, stageKey: 'new', eventId: randomUUID() },
        {} as never,
        at,
      )

      expect(result.notes).toBeGreaterThanOrEqual(1)

      const notes = await db
        .select({ type: ticketEvents.type, actorKind: ticketEvents.actorKind, payload: ticketEvents.payload })
        .from(ticketEvents)
        .where(and(eq(ticketEvents.ticketId, ticket!.id), eq(ticketEvents.type, 'internal_comment')))

      const note = notes.find((row) =>
        String((row.payload as Record<string, unknown>)['text']).startsWith('Bereitschaftslage am '),
      )

      expect(note).toBeDefined()
      expect(note!.actorKind).toBe('system')
      expect(String((note!.payload as Record<string, unknown>)['text'])).toContain('Erika Verwaltung')
    })
  },
)
