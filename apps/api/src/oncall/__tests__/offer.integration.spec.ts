import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createSession } from '../../auth/session'
import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import {
  groups,
  notificationAccounts,
  oncallPools,
  oncallShifts,
  outbox,
  userGroups,
} from '../../db/schema'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped on-call offer integration: ${testDatabase.reason}\n`)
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
  'the admin offers a shift to the pool (integration)',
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
    let groupId = ''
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

    async function confirmAccount(userId: string, channel: string, externalId: string) {
      await db
        .insert(notificationAccounts)
        .values({ userId, channel, externalId, verifiedAt: new Date() })
        .onConflictDoNothing()
    }

    function post(cookie: string, url: string, payload?: Record<string, unknown>) {
      return app.inject({ method: 'POST', url, headers: { cookie }, payload })
    }

    async function shiftAt(daysAhead: number, values: Partial<typeof oncallShifts.$inferInsert> = {}) {
      const startsAt = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000)
      const [row] = await db
        .insert(oncallShifts)
        .values({
          poolId,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 8 * 60 * 60 * 1000),
          ...values,
        })
        .returning({ id: oncallShifts.id })

      return row!.id
    }

    function offeredRowsOf(shiftId: string) {
      return db
        .select({ target: outbox.target })
        .from(outbox)
        .where(eq(outbox.shiftId, shiftId))
        .then((rows) =>
          rows
            .map((row) => row.target as Record<string, unknown>)
            .filter((target) => target['assignedTo'] !== undefined),
        )
    }

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })
      await seedRbac(db)

      adminId = await userIdFor('admin-offer@example.org')
      techId = await userIdFor('tech-offer@example.org')
      otherId = await userIdFor('other-offer@example.org')
      strangerId = await userIdFor('stranger-offer@example.org')

      await db.insert(userRoles).values([
        { userId: adminId, roleId: await roleIdFor('admin') },
        { userId: techId, roleId: await roleIdFor('oncall') },
        { userId: otherId, roleId: await roleIdFor('oncall') },
        { userId: strangerId, roleId: await roleIdFor('oncall') },
      ])

      // The pool has a group: its members are the technician and the other
      // one; the stranger holds the role but is no member.
      const [group] = await db
        .insert(groups)
        .values({ name: 'Sicherheitstechnik Angebot' })
        .returning({ id: groups.id })

      groupId = group!.id

      await db.insert(userGroups).values([
        { userId: techId, groupId },
        { userId: otherId, groupId },
      ])

      const [pool] = await db
        .insert(oncallPools)
        .values({ name: 'Angebotspool', groupId })
        .returning({ id: oncallPools.id })

      poolId = pool!.id

      cookies['admin'] = await sessionCookieFor(adminId)
      cookies['tech'] = await sessionCookieFor(techId)
      cookies['other'] = await sessionCookieFor(otherId)
      cookies['stranger'] = await sessionCookieFor(strangerId)

      await confirmAccount(techId, 'telegram', '-555000311')
      await confirmAccount(otherId, 'telegram', '-555000322')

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

    it('offers an unstaffed shift and notifies every member of the pool', async () => {
      const shiftId = await shiftAt(3)

      const offered = await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`)

      expect(offered.statusCode).toBe(200)
      expect(offered.json<{ state: string; offeredAt: string | null }>().offeredAt).not.toBeNull()

      const targets = (await offeredRowsOf(shiftId)).filter(
        (target) => target['poolName'] === 'Angebotspool',
      )
      const addressees = new Set(targets.map((target) => target['assignedTo']))

      expect(addressees).toEqual(new Set([techId, otherId]))

      const [event] = await db
        .select({ type: schema.oncallEvents.payload })
        .from(schema.oncallEvents)
        .where(eq(schema.oncallEvents.shiftId, shiftId))

      expect((event!.type as Record<string, unknown>)['type']).toBe('shift_offered')
    })

    it('lists the offer for a member and not for a stranger', async () => {
      const shiftId = await shiftAt(4)

      await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`)

      const forMember = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/offers',
        headers: { cookie: cookies['tech'] },
      })
      const forStranger = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/offers',
        headers: { cookie: cookies['stranger'] },
      })

      expect(forMember.statusCode).toBe(200)
      expect(forMember.json<{ shifts: { id: string }[] }>().shifts.map((s) => s.id)).toContain(
        shiftId,
      )
      expect(forStranger.json<{ shifts: { id: string }[] }>().shifts.map((s) => s.id)).not.toContain(
        shiftId,
      )
    })

    it('gives the shift to the first claim and refuses the second', async () => {
      const shiftId = await shiftAt(5)

      await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`)

      const first = await post(cookies['tech'], `/api/v1/oncall/shifts/${shiftId}/claim`)
      const second = await post(cookies['other'], `/api/v1/oncall/shifts/${shiftId}/claim`)

      expect(first.statusCode).toBe(200)
      expect(first.json<{ state: string; userId: string; offeredAt: string | null }>()).toMatchObject({
        state: 'CONFIRMED',
        userId: techId,
        offeredAt: null,
      })
      expect(second.statusCode).toBe(409)
      expect(second.json<{ code: string }>().code).toBe('oncall_shift_already_taken')
    })

    it('refuses the claim of a user outside the pool', async () => {
      const shiftId = await shiftAt(6)

      await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`)

      const claimed = await post(cookies['stranger'], `/api/v1/oncall/shifts/${shiftId}/claim`)

      expect(claimed.statusCode).toBe(403)
    })

    it('refuses the claim of a shift that is not offered', async () => {
      const shiftId = await shiftAt(7)

      const claimed = await post(cookies['tech'], `/api/v1/oncall/shifts/${shiftId}/claim`)

      expect(claimed.statusCode).toBe(409)
      expect(claimed.json<{ code: string }>().code).toBe('oncall_shift_not_offered')
    })

    it('takes a published shift back from its technician and tells him', async () => {
      const shiftId = await shiftAt(8, { userId: techId, state: 'PLANNED' })

      const offered = await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`)

      expect(offered.statusCode).toBe(200)
      expect(offered.json<{ state: string; userId: string | null }>()).toMatchObject({
        state: 'UNFILLED',
        userId: null,
      })

      const released = await db
        .select({ target: outbox.target })
        .from(outbox)
        .where(eq(outbox.eventType, 'oncall.released'))

      expect(
        released.some(
          (row) =>
            (row.target as Record<string, unknown>)['shiftId'] === shiftId &&
            (row.target as Record<string, unknown>)['releasedToPool'] === true,
        ),
      ).toBe(true)
    })

    it('refuses to offer a confirmed shift and a shift whose duty is over', async () => {
      const confirmed = await shiftAt(9, { userId: techId, state: 'CONFIRMED' })
      const over = await shiftAt(-1)

      const refusedConfirmed = await post(
        cookies['admin'],
        `/api/v1/oncall/shifts/${confirmed}/offer`,
      )
      const refusedOver = await post(cookies['admin'], `/api/v1/oncall/shifts/${over}/offer`)

      expect(refusedConfirmed.statusCode).toBe(409)
      expect(refusedOver.statusCode).toBe(409)
      expect(refusedOver.json<{ code: string }>().code).toBe('oncall_shift_ended')
    })

    it('offers a shift whose duty has begun and lets a member take it (ADR-0088)', async () => {
      // The plan of a pool is one shift per week (ADR-0080): the shift started
      // on Monday, but its duty lasts until Friday. The week may still be
      // offered to the pool and a member may take it.
      const shiftId = await shiftAt(-1, {
        startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
        endsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      })

      const offered = await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`)

      expect(offered.statusCode).toBe(200)
      expect(offered.json<{ state: string; userId: string | null }>()).toMatchObject({
        state: 'UNFILLED',
        userId: null,
      })

      const listed = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/offers',
        headers: { cookie: cookies['tech'] },
      })

      expect(listed.json<{ shifts: { id: string }[] }>().shifts.map((s) => s.id)).toContain(shiftId)

      const claimed = await post(cookies['tech'], `/api/v1/oncall/shifts/${shiftId}/claim`)

      expect(claimed.statusCode).toBe(200)
      expect(claimed.json<{ state: string; userId: string }>()).toMatchObject({
        state: 'CONFIRMED',
        userId: techId,
      })
    })

    it('refuses the claim of a shift whose duty is over', async () => {
      const shiftId = await shiftAt(-1)

      const claimed = await post(cookies['tech'], `/api/v1/oncall/shifts/${shiftId}/claim`)

      expect(claimed.statusCode).toBe(409)
      expect(claimed.json<{ code: string }>().code).toBe('oncall_shift_ended')
    })

    it('ends the offer when the admin assigns the shift', async () => {
      const shiftId = await shiftAt(10)

      await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`)

      const assigned = await app.inject({
        method: 'PATCH',
        url: `/api/v1/oncall/shifts/${shiftId}`,
        headers: { cookie: cookies['admin'] },
        payload: { userId: otherId, publish: true },
      })

      expect(assigned.json<{ offeredAt: string | null }>().offeredAt).toBeNull()

      const claimed = await post(cookies['tech'], `/api/v1/oncall/shifts/${shiftId}/claim`)

      expect(claimed.statusCode).toBe(409)
    })

    it('offers a shift to a user group: its members claim, a pool member outside it does not', async () => {
      // The group of the electrical service holds the stranger only — he is no
      // member of the pool, the technician is no member of the group.
      const [electric] = await db
        .insert(groups)
        .values({ name: 'Elektro-Notdienst Angebot' })
        .returning({ id: groups.id })

      await db.insert(userGroups).values({ userId: strangerId, groupId: electric!.id })
      // The offer reaches a confirmed channel only (ADR-0073).
      await confirmAccount(strangerId, 'telegram', '-555000333')

      const shiftId = await shiftAt(11)

      const offered = await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`, {
        groupId: electric!.id,
      })

      expect(offered.statusCode).toBe(200)
      expect(offered.json<{ offeredGroupId: string | null }>().offeredGroupId).toBe(electric!.id)

      const addressees = new Set(
        (await offeredRowsOf(shiftId))
          .filter((target) => target['poolName'] === 'Angebotspool')
          .map((target) => target['assignedTo']),
      )

      expect(addressees).toEqual(new Set([strangerId]))

      const offersOfStranger = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/offers',
        headers: { cookie: cookies['stranger'] },
      })

      expect(offersOfStranger.json<{ shifts: { id: string }[] }>().shifts.map((s) => s.id)).toContain(
        shiftId,
      )

      expect((await post(cookies['tech'], `/api/v1/oncall/shifts/${shiftId}/claim`)).statusCode).toBe(403)

      const claimed = await post(cookies['stranger'], `/api/v1/oncall/shifts/${shiftId}/claim`)

      expect(claimed.statusCode).toBe(200)
      expect(claimed.json<{ userId: string; offeredGroupId: string | null }>()).toMatchObject({
        userId: strangerId,
        offeredGroupId: null,
      })
    })

    it('re-offers an offered shift to another target and refuses an unknown group', async () => {
      const shiftId = await shiftAt(12)

      await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`)

      const toGroup = await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`, { groupId })

      expect(toGroup.json<{ offeredGroupId: string | null }>().offeredGroupId).toBe(groupId)

      const unknown = await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`, {
        groupId: '00000000-0000-4000-8000-000000000000',
      })

      expect(unknown.statusCode).toBe(400)
    })

    it('lists the user groups for the choice of the offer', async () => {
      const listed = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/offer-groups',
        headers: { cookie: cookies['admin'] },
      })
      const refused = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/offer-groups',
        headers: { cookie: cookies['tech'] },
      })

      expect(listed.json<{ groups: { name: string }[] }>().groups.map((g) => g.name)).toContain(
        'Sicherheitstechnik Angebot',
      )
      expect(refused.statusCode).toBe(403)
    })

    it('offers the shift of a pool without a group to everybody who may confirm a shift', async () => {
      // WP-M53-15: a pool without a group counts every active user with
      // `oncall.confirm` as a candidate of the offer — the administrator too,
      // not only the users of the role `oncall`.
      const [open] = await db
        .insert(oncallPools)
        .values({ name: 'Angebotspool ohne Gruppe' })
        .returning({ id: oncallPools.id })
      const shiftId = await shiftAt(12, { poolId: open!.id })

      await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/offer`)

      const forAdmin = await app.inject({
        method: 'GET',
        url: '/api/v1/oncall/offers',
        headers: { cookie: cookies['admin'] },
      })

      expect(forAdmin.json<{ shifts: { id: string }[] }>().shifts.map((s) => s.id)).toContain(
        shiftId,
      )

      const claimed = await post(cookies['admin'], `/api/v1/oncall/shifts/${shiftId}/claim`)

      expect(claimed.statusCode).toBe(200)
      expect(claimed.json<{ userId: string; state: string }>()).toMatchObject({
        userId: adminId,
        state: 'CONFIRMED',
      })
    })
  },
)
