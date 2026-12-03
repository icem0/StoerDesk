import { and, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { notificationAccounts, oncallPools, oncallShifts, outbox } from '../../db/schema'
import { loadEnv } from '../../config/env'
import { sendPersonalShiftReminders } from '../personal-reminder'
import { messageOf } from '../../notifications/outbox'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped personal reminder integration: ${testDatabase.reason}\n`)
}

const { roles, userRoles, users } = schema

function onlyRow<T>(rows: T[], what: string): T {
  const [row] = rows

  if (!row) {
    throw new Error(`expected one ${what}`)
  }

  return row
}

describe.skipIf(testDatabase.status === 'unavailable')(
  'the user sets his own reminder (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance
    let adminId = ''
    let techId = ''
    let otherId = ''
    let strangerId = ''
    let poolId = ''
    const cookies: Record<'admin' | 'tech' | 'other' | 'stranger', string> = {
      admin: '',
      tech: '',
      other: '',
      stranger: '',
    }

    async function userIdFor(email: string): Promise<string> {
      const inserted = await db
        .insert(users)
        .values({ email, passwordHash: 'no-login-for-route-user' })
        .returning({ id: users.id })

      return onlyRow(inserted, `user ${email}`).id
    }

    async function roleIdFor(key: string): Promise<string> {
      return onlyRow(await db.select({ id: roles.id }).from(roles).where(eq(roles.key, key)), key)
        .id
    }

    async function sessionCookieFor(userId: string): Promise<string> {
      const session = await createSession(db, userId, 1)

      return `session=${session.token}`
    }

    const HOUR = 60 * 60 * 1000

    async function shiftIn(hoursAhead: number, userId: string, state = 'CONFIRMED') {
      const startsAt = new Date(Date.now() + hoursAhead * HOUR)
      const [row] = await db
        .insert(oncallShifts)
        .values({ poolId, userId, state, startsAt, endsAt: new Date(startsAt.getTime() + 8 * HOUR) })
        .returning({ id: oncallShifts.id })

      return row!.id
    }

    function putReminder(cookie: string, payload: Record<string, unknown>) {
      return app.inject({ method: 'PUT', url: '/api/v1/oncall/reminder', headers: { cookie }, payload })
    }

    async function reminderRows(shiftId: string) {
      const rows = await db
        .select({ target: outbox.target })
        .from(outbox)
        .where(and(eq(outbox.shiftId, shiftId), eq(outbox.eventType, 'oncall.shift_reminder')))

      return rows.map((row) => row.target as Record<string, unknown>)
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      adminId = await userIdFor('admin-reminder@example.org')
      techId = await userIdFor('tech-reminder@example.org')
      otherId = await userIdFor('other-reminder@example.org')
      strangerId = await userIdFor('customer-reminder@example.org')

      await db.insert(userRoles).values([
        { userId: adminId, roleId: await roleIdFor('admin') },
        { userId: techId, roleId: await roleIdFor('oncall') },
        { userId: otherId, roleId: await roleIdFor('oncall') },
        { userId: strangerId, roleId: await roleIdFor('customer') },
      ])

      // A reminder reaches a confirmed channel only — the fallback never names
      // the mail (ADR-0073).
      await db.insert(notificationAccounts).values(
        [techId, otherId].map((userId, index) => ({
          userId,
          channel: 'telegram',
          externalId: `-55500060${index}`,
          verifiedAt: new Date(),
        })),
      )

      const [pool] = await db
        .insert(oncallPools)
        .values({ name: 'Erinnerungspool' })
        .returning({ id: oncallPools.id })

      poolId = pool!.id

      cookies['tech'] = await sessionCookieFor(techId)
      cookies['other'] = await sessionCookieFor(otherId)
      cookies['stranger'] = await sessionCookieFor(strangerId)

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

    it('answers the default and stores the own reminder', async () => {
      const before = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/reminder',
        headers: { cookie: cookies['tech'] },
      })

      expect(before.json()).toEqual({ enabled: false, leadAmount: 1, leadUnit: 'days', priority: 'normal' })

      const written = await putReminder(cookies['tech'], {
        enabled: true,
        leadAmount: 2,
        leadUnit: 'days',
        priority: 'urgent',
      })

      expect(written.statusCode).toBe(200)
      expect(
        (
          await app.inject({
            method: 'GET',
            url: '/api/v1/oncall/reminder',
            headers: { cookie: cookies['tech'] },
          })
        ).json(),
      ).toEqual({ enabled: true, leadAmount: 2, leadUnit: 'days', priority: 'urgent' })
    })

    it('refuses an invalid reminder and a user without the readiness', async () => {
      expect(
        (await putReminder(cookies['tech'], { enabled: true, leadAmount: 0, leadUnit: 'days', priority: 'normal' }))
          .statusCode,
      ).toBe(400)
      expect(
        (await putReminder(cookies['stranger'], { enabled: true, leadAmount: 1, leadUnit: 'days', priority: 'normal' }))
          .statusCode,
      ).toBe(403)
    })

    it('reminds once inside the lead with the own priority, never outside of it', async () => {
      await putReminder(cookies['tech'], { enabled: true, leadAmount: 2, leadUnit: 'days', priority: 'urgent' })

      const inside = await shiftIn(30, techId)
      const outside = await shiftIn(60, techId)
      const started = await shiftIn(-1, techId)
      const unpublished = await shiftIn(20, techId, 'DRAFT')

      await sendPersonalShiftReminders(db, loadEnv())
      await sendPersonalShiftReminders(db, loadEnv())

      const rows = await reminderRows(inside)

      expect(rows.length).toBeGreaterThan(0)
      // one reminder: every channel row of the same message, no second message
      expect(new Set(rows.map((row) => row['assignedTo']))).toEqual(new Set([techId]))
      expect(rows.length).toBe(new Set(rows.map((row) => JSON.stringify({ ...row, recipientTarget: '' }))).size)
      expect(rows[0]).toMatchObject({ ntfyPriority: 5, urgency: 'high', reminderPriority: 'urgent' })

      const message = messageOf(rows[0]!, 'oncall.shift_reminder')

      expect(message.title).toBe('Erinnerung: Bereitschaft Erinnerungspool')
      expect(message.body).toContain('Deine Bereitschaft im Pool Erinnerungspool beginnt am')
      expect(message).toMatchObject({ ntfyPriority: 5, urgency: 'high' })

      expect(await reminderRows(outside)).toEqual([])
      expect(await reminderRows(started)).toEqual([])
      expect(await reminderRows(unpublished)).toEqual([])
    })

    it('reminds in hours and not a user who switched it off', async () => {
      await putReminder(cookies['other'], { enabled: true, leadAmount: 3, leadUnit: 'hours', priority: 'low' })

      const soon = await shiftIn(2, otherId, 'PLANNED')
      const later = await shiftIn(5, otherId, 'PLANNED')

      await sendPersonalShiftReminders(db, loadEnv())

      expect((await reminderRows(soon))[0]).toMatchObject({ ntfyPriority: 2 })
      expect(await reminderRows(later)).toEqual([])

      await putReminder(cookies['other'], { enabled: false, leadAmount: 3, leadUnit: 'hours', priority: 'low' })

      const off = await shiftIn(1, otherId, 'PLANNED')

      await sendPersonalShiftReminders(db, loadEnv())

      expect(await reminderRows(off)).toEqual([])
    })
  },
)
