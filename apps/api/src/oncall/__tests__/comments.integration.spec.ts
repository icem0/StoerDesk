import { and, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import {
  notificationAccounts,
  oncallPools,
  oncallShiftComments,
  oncallShifts,
  outbox,
} from '../../db/schema'
import {
  denyPermission,
} from '../../db/__tests__/helpers/customRole'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped on-call comments integration: ${testDatabase.reason}\n`)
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
  'the shift carries comments with mentions (integration)',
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

    async function shiftIn(state: string, userId: string | null = null) {
      const startsAt = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000 + Math.random() * 1e8)
      const [row] = await db
        .insert(oncallShifts)
        .values({ poolId, userId, state, startsAt, endsAt: new Date(startsAt.getTime() + 3600_000) })
        .returning({ id: oncallShifts.id })

      return row!.id
    }

    function comment(cookie: string, shiftId: string, payload: Record<string, unknown>) {
      return app.inject({
        method: 'POST',
        url: `/api/v1/oncall/shifts/${shiftId}/comments`,
        headers: { cookie },
        payload,
      })
    }

    async function mentionRows(shiftId: string) {
      const rows = await db
        .select({ target: outbox.target })
        .from(outbox)
        .where(and(eq(outbox.shiftId, shiftId), eq(outbox.eventType, 'oncall.mentioned')))

      return rows.map((row) => row.target as Record<string, unknown>)
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      adminId = await userIdFor('admin-comments@example.org')
      techId = await userIdFor('tech-comments@example.org')
      otherId = await userIdFor('other-comments@example.org')
      strangerId = await userIdFor('customer-comments@example.org')

      await db
        .update(users)
        .set({ givenName: 'Anna', familyName: 'Admin' })
        .where(eq(users.id, adminId))

      await db.insert(userRoles).values([
        { userId: adminId, roleId: await roleIdFor('admin') },
        { userId: techId, roleId: await roleIdFor('oncall') },
        { userId: otherId, roleId: await roleIdFor('office') },
        { userId: strangerId, roleId: await roleIdFor('customer') },
      ])

      // The distribution reads the names by default; this colleague is denied them.
      await denyPermission(db, otherId, 'oncall.read_names')

      // A mention reaches a confirmed channel only — the fallback never names
      // the mail (ADR-0073). Every user confirms one, so the guard against the
      // author and the stranger is a real one.
      await db.insert(notificationAccounts).values(
        [adminId, techId, otherId, strangerId].map((userId, index) => ({
          userId,
          channel: 'telegram',
          externalId: `-55500050${index}`,
          verifiedAt: new Date(),
        })),
      )

      const [pool] = await db
        .insert(oncallPools)
        .values({ name: 'Kommentarpool' })
        .returning({ id: oncallPools.id })

      poolId = pool!.id

      cookies['admin'] = await sessionCookieFor(adminId)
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

    it('takes a comment on an unstaffed and on a drafted shift and notifies nobody', async () => {
      for (const state of ['UNFILLED', 'DRAFT']) {
        const shiftId = await shiftIn(state, state === 'DRAFT' ? techId : null)

        const created = await comment(cookies['admin'], shiftId, { body: '  Bitte Schlüssel mitnehmen  ' })

        expect(created.statusCode).toBe(201)
        expect(created.json<{ body: string }>().body).toBe('Bitte Schlüssel mitnehmen')
        expect(await mentionRows(shiftId)).toEqual([])

        const listed = await app.inject({
          method: 'GET',
          url: `/api/v1/oncall/shifts/${shiftId}/comments`,
          headers: { cookie: cookies['other'] },
        })

        expect(listed.json<{ comments: { body: string; author: { id: string } }[] }>().comments).toMatchObject([
          { body: 'Bitte Schlüssel mitnehmen', author: { id: adminId } },
        ])
      }
    })

    it('notifies the mentioned user only — never the author, never a user outside the readiness', async () => {
      const shiftId = await shiftIn('PLANNED', techId)

      const created = await comment(cookies['admin'], shiftId, {
        body: '@Tech bitte Elektro anrufen',
        mentions: [techId, adminId, strangerId],
      })

      expect(created.statusCode).toBe(201)
      expect(created.json<{ mentions: { id: string }[] }>().mentions.map((m) => m.id)).toEqual([
        techId,
      ])

      const rows = await mentionRows(shiftId)

      expect(rows.length).toBeGreaterThan(0)
      expect(new Set(rows.map((row) => row['assignedTo']))).toEqual(new Set([techId]))
      expect(rows[0]).toMatchObject({ authorName: 'Anna Admin', excerpt: '@Tech bitte Elektro anrufen' })
    })

    it('sends a second mention while the first one waits', async () => {
      const shiftId = await shiftIn('CONFIRMED', techId)

      await comment(cookies['admin'], shiftId, { body: 'eins', mentions: [techId] })
      await comment(cookies['admin'], shiftId, { body: 'zwei', mentions: [techId] })

      const excerpts = (await mentionRows(shiftId)).map((row) => row['excerpt'])

      expect(excerpts).toContain('eins')
      expect(excerpts).toContain('zwei')
    })

    it('refuses an empty comment and a reader without the readiness', async () => {
      const shiftId = await shiftIn('UNFILLED')

      expect((await comment(cookies['admin'], shiftId, { body: '   ' })).statusCode).toBe(400)
      expect((await comment(cookies['stranger'], shiftId, { body: 'Hallo' })).statusCode).toBe(403)
    })

    it('guards the list after @ with the right to the names', async () => {
      const forAdmin = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/mentionable',
        headers: { cookie: cookies['admin'] },
      })
      const forOffice = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/mentionable',
        headers: { cookie: cookies['other'] },
      })

      const ids = forAdmin.json<{ users: { id: string }[] }>().users.map((user) => user.id)

      expect(ids).toEqual(expect.arrayContaining([adminId, techId, otherId]))
      expect(ids).not.toContain(strangerId)
      expect(forOffice.statusCode).toBe(403)
    })

    it('keeps a comment append-only', async () => {
      const shiftId = await shiftIn('UNFILLED')

      await comment(cookies['admin'], shiftId, { body: 'bleibt' })

      await expect(
        db
          .update(oncallShiftComments)
          .set({ body: 'geändert' })
          .where(eq(oncallShiftComments.shiftId, shiftId)),
      ).rejects.toThrow()
      await expect(
        db.delete(oncallShiftComments).where(eq(oncallShiftComments.shiftId, shiftId)),
      ).rejects.toThrow()

      // The delete of the shift takes its comments along.
      await db.delete(oncallShifts).where(eq(oncallShifts.id, shiftId))

      const left = await db
        .select({ id: oncallShiftComments.id })
        .from(oncallShiftComments)
        .where(eq(oncallShiftComments.shiftId, shiftId))

      expect(left).toEqual([])
    })
  },
)
