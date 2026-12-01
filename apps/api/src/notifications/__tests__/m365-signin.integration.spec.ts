import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import * as schema from '../../db/schema'
import { loadEnv } from '../../config/env'
import { readEmailChannelConfiguration, recordEmailProof } from '../config'
import { completeM365Signin, startM365Signin } from '../m365-signin'

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped m365 sign-in: ${testDatabase.reason}\n`)
}

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status })

/** The delegated way of ADR-0070: sign in once, the mailbox is red until a test send proved it. */
describe.skipIf(testDatabase.status === 'unavailable')('the delegated sign-in of Microsoft 365', () => {
  const url = testDatabase.status === 'available' ? testDatabase.url : ''
  const client = postgres(url, { max: 2 })
  const db = drizzle(client, { schema })
  const env = loadEnv({})

  beforeAll(async () => {
    await migrate(db, { migrationsFolder })
    await db.insert(schema.notificationChannels).values({
      kind: 'email',
      name: 'email',
      enabled: true,
      config: { transport: 'm365', m365Auth: 'delegated', tenantId: 't-1', clientId: 'c-1' },
    })
  })

  afterAll(async () => {
    await client.end({ timeout: 2 })

    if (testDatabase.status === 'available') {
      await testDatabase.close()
    }
  })

  it('stores the refresh token and the account, and keeps the mailbox red until it is proven', async () => {
    const idToken = `x.${Buffer.from(JSON.stringify({ preferred_username: 'me@example.org' })).toString('base64url')}.y`
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json({ device_code: 'dc', user_code: 'ABCD', verification_uri: 'https://microsoft.com/devicelogin' }),
      )
      .mockResolvedValueOnce(json({ error: 'authorization_pending' }, 400))
      .mockResolvedValueOnce(json({ refresh_token: 'rt', id_token: idToken }))
    const fetchImpl = fetchMock as unknown as typeof fetch

    expect((await startM365Signin(db, env, fetchImpl)).userCode).toBe('ABCD')
    expect(await completeM365Signin(db, env, fetchImpl)).toEqual({ status: 'pending' })
    expect(await completeM365Signin(db, env, fetchImpl)).toEqual({ status: 'signed_in', account: 'me@example.org' })

    const unproven = await readEmailChannelConfiguration(db, env)

    expect(unproven.config.account).toBe('me@example.org')
    expect(unproven.secret).toBe('rt')
    expect(unproven.usable).toBe(true)
    expect(unproven.verified).toBe(false)
    expect(unproven.enabled).toBe(false)

    await recordEmailProof(db, env, true)

    expect((await readEmailChannelConfiguration(db, env)).enabled).toBe(true)
  })

  it('refuses to complete a sign-in that was never started', async () => {
    await expect(completeM365Signin(db, env)).rejects.toMatchObject({ code: 'm365_signin_expired' })
  })
})
