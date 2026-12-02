import Fastify, { type FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Database } from '../../db/client'
import { saveChannelConfiguration } from '../routes'
import { m365LoginRoutes } from '../m365-login'

type Db = Database['database']

interface StoredRow {
  kind: string
  enabled: boolean
  config: Record<string, string>
  secret: string
}

/** The chains the guard, the login routes and `saveChannelConfiguration` use. */
function fakeDatabase(store: StoredRow[], held: string[]): Db {
  const granted = { innerJoin: () => granted, where: async () => held.map((key) => ({ key })) }
  const overrides = { innerJoin: () => ({ where: async () => [] }) }

  return {
    selectDistinct: () => ({ from: () => granted }),
    select: () => ({
      from: (table: unknown) => {
        const rows = table === undefined ? [] : store

        return {
          where: () => ({ limit: async () => rows.slice(0, 1) }),
          ...overrides,
        }
      },
    }),
    insert: () => ({
      values: (values: Record<string, unknown>) => ({
        onConflictDoUpdate: async ({ set }: { set: Record<string, unknown> }) => {
          const existing = store.find((row) => row.kind === values.kind)

          if (existing !== undefined) {
            Object.assign(existing, set)
            return
          }

          store.push({
            kind: String(values.kind),
            enabled: true,
            config: (values.config as Record<string, string> | undefined) ?? {},
            secret: (values.secret as string | undefined) ?? '',
          })
        },
      }),
    }),
  } as unknown as Db
}

const apps: FastifyInstance[] = []

async function buildApp(store: StoredRow[], held: string[], m365Fetch: typeof fetch) {
  const app = Fastify({ logger: false })

  app.addHook('onRequest', async (request) => {
    const user = request.headers['x-test-user']

    if (typeof user === 'string' && user !== '') {
      request.user = {
        id: user,
        email: 'admin@example.org',
        givenName: '',
        familyName: '',
        locale: 'de',
        theme: 'auto',
        roles: [],
        mustChangePassword: false,
      }
    }
  })
  await app.register(m365LoginRoutes, { database: fakeDatabase(store, held), m365Fetch })
  apps.push(app)

  return app
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status })
const headers = { 'x-test-user': 'u1' }
const start = { tenantId: 'tenant-1', clientId: 'client-1' }

describe('the sign-in of the delegated Microsoft 365 way (ADR-0072)', () => {
  it('refuses without notification.write', async () => {
    const app = await buildApp([], ['notification.read'], vi.fn() as unknown as typeof fetch)

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/channels/email/m365/login',
      headers,
      payload: start,
    })

    expect(response.statusCode).toBe(403)
  })

  it('starts, waits, and stores the refresh token as the secret — never in an answer', async () => {
    const store: StoredRow[] = [
      { kind: 'email', enabled: true, config: { host: 'old.example.org', displayName: 'Desk' }, secret: 'old' },
    ]
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json({ device_code: 'dev', user_code: 'ABCD-EFGH', verification_uri: 'https://x/devicelogin', expires_in: 900, interval: 5 }),
      )
      .mockResolvedValueOnce(json({ error: 'authorization_pending' }, 400))
      .mockResolvedValueOnce(json({ access_token: 'a', refresh_token: 'refresh-secret' }))
      .mockResolvedValueOnce(json({ mail: 'office@example.org' }))
    const app = await buildApp(store, ['notification.write'], fetchMock as unknown as typeof fetch)

    const started = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/channels/email/m365/login',
      headers,
      payload: start,
    })
    expect(started.json()).toMatchObject({ userCode: 'ABCD-EFGH', interval: 5 })
    expect(started.body).not.toContain('"dev"')

    const poll = () =>
      app.inject({ method: 'POST', url: '/api/v1/admin/channels/email/m365/login/poll', headers })

    expect((await poll()).json()).toEqual({ state: 'pending' })

    const done = await poll()
    expect(done.json()).toEqual({ state: 'done', account: 'office@example.org' })
    expect(done.body).not.toContain('refresh-secret')

    expect(store[0]?.secret).toBe('refresh-secret')
    expect(store[0]?.config).toMatchObject({
      transport: 'm365',
      authMode: 'delegated',
      tenantId: 'tenant-1',
      clientId: 'client-1',
      from: 'office@example.org',
      displayName: 'Desk',
    })
  })

  it('answers a failed sign-in with its code and stops waiting', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json({ device_code: 'dev', user_code: 'X', verification_uri: 'u', expires_in: 900, interval: 5 }),
      )
      .mockResolvedValueOnce(json({ error: 'authorization_declined' }, 400))
    const app = await buildApp([], ['notification.write'], fetchMock as unknown as typeof fetch)

    await app.inject({ method: 'POST', url: '/api/v1/admin/channels/email/m365/login', headers, payload: start })
    const poll = await app.inject({ method: 'POST', url: '/api/v1/admin/channels/email/m365/login/poll', headers })
    expect(poll.json()).toEqual({ state: 'failed', code: 'm365_login_declined' })

    const again = await app.inject({ method: 'POST', url: '/api/v1/admin/channels/email/m365/login/poll', headers })
    expect(again.json()).toMatchObject({ state: 'failed' })
  })
})

describe('saveChannelConfiguration — a secret belongs to its way (ADR-0072)', () => {
  it('drops the secret when the way changes without a new one', async () => {
    const store: StoredRow[] = [
      { kind: 'email', enabled: true, config: { transport: 'm365', authMode: 'app' }, secret: 'client-secret' },
    ]

    await saveChannelConfiguration(fakeDatabase(store, []), 'email', {
      config: { transport: 'm365', authMode: 'delegated' },
    })

    expect(store[0]?.secret).toBe('')
  })

  it('keeps the secret while the way stays, and takes a new one when typed', async () => {
    const store: StoredRow[] = [
      { kind: 'email', enabled: true, config: { transport: 'm365', authMode: 'app' }, secret: 'client-secret' },
    ]
    const database = fakeDatabase(store, [])

    await saveChannelConfiguration(database, 'email', { config: { transport: 'm365', authMode: 'app' } })
    expect(store[0]?.secret).toBe('client-secret')

    await saveChannelConfiguration(database, 'email', {
      config: { transport: 'm365', authMode: 'delegated' },
      secret: 'typed',
    })
    expect(store[0]?.secret).toBe('typed')
  })
})
