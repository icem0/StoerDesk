import { eq } from 'drizzle-orm'
import { createHash } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { reportThrottle } from '../../db/schema'
import { seedRbac } from '../../db/seed-rbac'
import { buildServer } from '../../index'
import { createPendingCustomer } from '../registration'
import { COMPLETE_LEGAL } from '../../settings/__tests__/helpers/legal-fixture'
import { SUSPICION_MAX } from '../../tickets/spam'
import { verifyMailbox } from '../../notifications/__tests__/verify-mailbox'
import { loadEnv } from '../../config/env'

/** The account key of the throttle (ADR-0086) — the hash the route writes. */
const accountKey = (email: string) => createHash('sha256').update(email).digest('hex')

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped customer registration integration: ${testDatabase.reason}\n`)
}

const { accountTokens, notificationChannels, roles, userRoles, users, settings } = schema

type ErrorBody = { code?: string }

describe.skipIf(testDatabase.status === 'unavailable')(
  'the registration of a customer (integration)',
  () => {
    const url = testDatabase.status === 'available' ? testDatabase.url : ''
    const client = postgres(url, { max: 2 })
    const db = drizzle(client, { schema })

    let app: FastifyInstance

    beforeAll(async () => {
      await migrate(db, { migrationsFolder })

      // §19.13 (ADR-0062): the portal of the customer is switched off by
      // default — the tests of the portal switch it on.
      await db.insert(settings).values([
        { key: 'customer.portal_enabled', value: true },
        { key: 'customer.registration_enabled', value: true },
        { key: 'legal', value: COMPLETE_LEGAL },
      ])
      await seedRbac(db)

      process.env.DATABASE_URL = url
      process.env.NODE_ENV = 'test'
      process.env.API_LOG_LEVEL = 'silent'
      process.env.RATE_LIMIT_MAX = '10000'
      // ADR-0086: the throttle counts one attempt per caller IP, and the tests
      // name that caller — behind the nginx of the stack the header carries the
      // real address of the client, never a client-chosen one.
      process.env.TRUST_PROXY = 'true'
      process.env.ALTCHA_SECRET = ''

      app = await buildServer()
    })

    afterAll(async () => {
      await app.close()
      await client.end({ timeout: 2 })

      if (testDatabase.status === 'available') {
        await testDatabase.close()
      }
    })

    /** A mailbox that cannot send — the answers must not depend on the mail. */
    async function withMailbox(): Promise<void> {
      const existing = await db
        .select({ id: notificationChannels.id })
        .from(notificationChannels)
        .where(eq(notificationChannels.kind, 'email'))
        .limit(1)

      if (existing.length > 0) {
        return
      }

      await db.insert(notificationChannels).values({
        name: 'E-Mail',
        kind: 'email',
        enabled: true,
        label: 'SMTP',
        config: { host: '127.0.0.1', port: '1', from: 'stoerdesk@example.org' },
      })
      // The gate (ADR-0077): only a tested mailbox sends.
      await verifyMailbox(db, loadEnv({}))
    }

    /**
     * The route of the registration. ADR-0086 counts an attempt per caller and
     * per account, so every test names its own TEST-NET caller.
     */
    function register(email: string, ip?: string) {
      return app.inject({
        method: 'POST',
        url: '/api/v1/public/auth/register',
        headers: {
          'content-type': 'application/json',
          ...(ip === undefined ? {} : { 'x-forwarded-for': ip }),
        },
        payload: { email, privacyAccepted: true },
      })
    }

    /** The attempts of the forgotten password of one caller. */
    function reset(email: string, ip?: string) {
      return app.inject({
        method: 'POST',
        url: '/api/v1/public/auth/password-reset',
        headers: {
          'content-type': 'application/json',
          ...(ip === undefined ? {} : { 'x-forwarded-for': ip }),
        },
        payload: { email },
      })
    }

    it('refuses the registration without a mailbox', async () => {
      const answer = await register('ohne-postfach@example.org')

      expect(answer.statusCode).toBe(409)
      expect((answer.json() as ErrorBody).code).toBe('registration_unavailable')
    })

    it('names the availability of the registration', async () => {
      await withMailbox()

      const answer = await app.inject({ method: 'GET', url: '/api/v1/public/auth/registration' })

      expect(answer.json()).toEqual({ available: true })
      // A cached availability answer would hide that the office switched the portal
      // off, so the answer is never stored by a shared cache.
      expect(answer.headers['cache-control']).toBe('no-store')
    })

    it('answers every address the same way', async () => {
      await withMailbox()

      const known = await register('gibt-es-nicht@example.org', '203.0.113.11')
      const unknown = await register('gibt-es-nicht@example.org', '203.0.113.11')

      expect(known.statusCode).toBe(202)
      expect(known.json()).toEqual({ status: 'accepted' })
      expect(unknown.json()).toEqual(known.json())
    })

    it('registers a customer, confirms him over the link and lets him log in', async () => {
      await withMailbox()

      const customer = await createPendingCustomer(db, {
        email: 'kunde@example.org',
        givenName: 'Erika',
        familyName: 'Mustermann',
        createdVia: 'registration',
      })

      const [user] = await db
        .select({ active: users.active })
        .from(users)
        .where(eq(users.id, customer.userId))

      expect(user?.active).toBe(false)

      const [role] = await db
        .select({ key: roles.key })
        .from(userRoles)
        .innerJoin(roles, eq(roles.id, userRoles.roleId))
        .where(eq(userRoles.userId, customer.userId))

      expect(role?.key).toBe('customer')

      const [row] = await db
        .select({ tokenHash: accountTokens.tokenHash })
        .from(accountTokens)
        .where(eq(accountTokens.userId, customer.userId))

      expect(row?.tokenHash).not.toBe(customer.token)

      const answer = await app.inject({
        method: 'POST',
        url: `/api/v1/public/auth/token/${customer.token}/password`,
        headers: { 'content-type': 'application/json' },
        payload: { password: 'a-very-long-password' },
      })

      expect(answer.statusCode).toBe(204)

      const [active] = await db
        .select({ active: users.active })
        .from(users)
        .where(eq(users.id, customer.userId))

      expect(active?.active).toBe(true)

      const login = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        headers: { 'content-type': 'application/json' },
        payload: { email: 'kunde@example.org', password: 'a-very-long-password' },
      })

      expect(login.statusCode).toBe(200)

      const second = await app.inject({
        method: 'POST',
        url: `/api/v1/public/auth/token/${customer.token}/password`,
        headers: { 'content-type': 'application/json' },
        payload: { password: 'another-very-long-password' },
      })

      expect(second.statusCode).toBe(404)
    })

    it('refuses an unknown token', async () => {
      const answer = await app.inject({
        method: 'GET',
        url: `/api/v1/public/auth/token/${'a'.repeat(43)}`,
      })

      expect(answer.statusCode).toBe(404)
      expect((answer.json() as ErrorBody).code).toBe('token_unknown')
    })

    it('sends the link of the forgotten password', async () => {
      await withMailbox()

      const answer = await reset('kunde@example.org', '203.0.113.12')

      expect(answer.statusCode).toBe(202)
      expect(answer.json()).toEqual({ status: 'accepted' })
    })

    it('counts the attempts of the portal in the throttle of the report path', async () => {
      await withMailbox()

      const email = 'throttle@example.org'
      const answer = await register(email, '203.0.113.21')

      expect(answer.statusCode).toBe(202)

      const rows = await db
        .select({ ip: reportThrottle.ip, account: reportThrottle.account })
        .from(reportThrottle)
        .where(eq(reportThrottle.ip, '203.0.113.21'))

      expect(rows).toHaveLength(1)
      // ADR-0086: the rows carry the hash of the address, never the address.
      expect(rows[0]?.account).toBe(accountKey(email))
      expect(rows[0]?.account).not.toBe(email)
    })

    it('refuses the fourth attempt of one account before anything is written', async () => {
      await withMailbox()

      const email = 'flood@example.org'

      for (let index = 1; index <= SUSPICION_MAX; index += 1) {
        const answer = await register(email, `203.0.113.3${index}`)

        expect(answer.statusCode).toBe(202)
        expect(answer.json()).toEqual({ status: 'accepted' })
      }

      const fourth = await register(email, '203.0.113.34')

      // Without a configured captcha the suspicious attempt is refused: a
      // registration has no place to store a suspected account the office could
      // review, so nothing is written and no mail goes out.
      expect(fourth.statusCode).toBe(409)
      expect((fourth.json() as ErrorBody).code).toBe('registration_suspicious')

      const accounts = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))

      // The address is unique: the repeat is answered the same way and changes
      // nothing (§19.3, ADR-0054).
      expect(accounts).toHaveLength(1)
    })

    it('refuses a filled honeypot without writing anything', async () => {
      await withMailbox()

      const email = 'honeypot@example.org'

      const answer = await app.inject({
        method: 'POST',
        url: '/api/v1/public/auth/register',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '203.0.113.41',
        },
        payload: { email, website: 'https://bot.example.org', privacyAccepted: true },
      })

      // The bot cannot tell that it was caught (§19.3: the answer is the same).
      expect(answer.statusCode).toBe(202)
      expect(answer.json()).toEqual({ status: 'accepted' })

      const accounts = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))

      expect(accounts).toHaveLength(0)

      const throttled = await db
        .select({ account: reportThrottle.account })
        .from(reportThrottle)
        .where(eq(reportThrottle.ip, '203.0.113.41'))

      // The attempt of a bot still counts, so its next requests are caught too.
      expect(throttled).toHaveLength(1)
      expect(throttled[0]?.account).toBe(accountKey(email))
    })

    it('refuses the honeypot of a forgotten password as well', async () => {
      await withMailbox()

      const email = 'kunde@example.org'

      const before = await db
        .select({ id: accountTokens.id })
        .from(accountTokens)
        .where(eq(accountTokens.purpose, 'password_reset'))

      const answer = await app.inject({
        method: 'POST',
        url: '/api/v1/public/auth/password-reset',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '203.0.113.51',
        },
        payload: { email, website: 'https://bot.example.org' },
      })

      expect(answer.statusCode).toBe(202)
      expect(answer.json()).toEqual({ status: 'accepted' })

      const after = await db
        .select({ id: accountTokens.id })
        .from(accountTokens)
        .where(eq(accountTokens.purpose, 'password_reset'))

      expect(after).toHaveLength(before.length)
    })
  },
)
