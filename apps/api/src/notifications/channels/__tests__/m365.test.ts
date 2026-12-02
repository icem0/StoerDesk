import { beforeEach, describe, expect, it, vi } from 'vitest'

import { sendEmailNotification } from '../email'
import {
  clearGraphTokenCache,
  GraphError,
  pollDeviceLogin,
  sendViaGraph,
  startDeviceLogin,
} from '../m365'

const config = {
  tenantId: 'tenant-1',
  clientId: 'client-1',
  clientSecret: 'super-secret-value',
  from: 'stoerdesk@example.org',
}
const mail = { to: ['a@example.org'], subject: 'ST-1', html: '<p>x</p>' }

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status })

beforeEach(() => clearGraphTokenCache())

describe('sendViaGraph', () => {
  it('fetches a token with client credentials and sends the mail', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ access_token: 'tok', expires_in: 3600 }))
      .mockResolvedValueOnce(new Response(null, { status: 202 }))

    await sendViaGraph(config, mail, fetchMock as unknown as typeof fetch)

    const [tokenUrl, tokenInit] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(tokenUrl).toBe('https://login.microsoftonline.com/tenant-1/oauth2/v2.0/token')
    expect(String(tokenInit.body)).toContain('grant_type=client_credentials')
    expect(String(tokenInit.body)).toContain('scope=https%3A%2F%2Fgraph.microsoft.com%2F.default')

    const [sendUrl, sendInit] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(sendUrl).toBe(
      'https://graph.microsoft.com/v1.0/users/stoerdesk%40example.org/sendMail',
    )
    expect((sendInit.headers as Record<string, string>).authorization).toBe('Bearer tok')
    const payload = JSON.parse(String(sendInit.body))
    expect(payload.message.toRecipients).toEqual([{ emailAddress: { address: 'a@example.org' } }])
    expect(payload.message.body).toEqual({ contentType: 'HTML', content: '<p>x</p>' })
    expect(payload.saveToSentItems).toBe(false)
  })

  it('reuses the token until it expires', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ access_token: 'tok', expires_in: 3600 }))
      .mockResolvedValue(new Response(null, { status: 202 }))

    await sendViaGraph(config, mail, fetchMock as unknown as typeof fetch, 1000)
    await sendViaGraph(config, mail, fetchMock as unknown as typeof fetch, 2000)

    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it.each([
    [401, 'm365_auth_failed'],
    [403, 'm365_forbidden'],
    [404, 'm365_sender_unknown'],
    [429, 'm365_throttled'],
    [500, 'm365_send_failed'],
  ])('maps the send status %i to %s', async (status, code) => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ access_token: 'tok', expires_in: 3600 }))
      .mockResolvedValueOnce(new Response('denied', { status }))

    await expect(
      sendViaGraph(config, mail, fetchMock as unknown as typeof fetch),
    ).rejects.toMatchObject({ code })
  })

  it('reports a failed token request and never leaks the secret', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(`bad ${config.clientSecret}`, { status: 401 }))

    const error = await sendViaGraph(
      config,
      mail,
      fetchMock as unknown as typeof fetch,
    ).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(GraphError)
    expect((error as GraphError).code).toBe('m365_auth_failed')
    expect((error as GraphError).message).not.toContain(config.clientSecret)
  })

  it('refuses an incomplete configuration without a request', async () => {
    const fetchMock = vi.fn()

    await expect(
      sendViaGraph({ ...config, clientSecret: '' }, mail, fetchMock as unknown as typeof fetch),
    ).rejects.toMatchObject({ code: 'm365_incomplete' })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('sendEmailNotification over m365', () => {
  const emailConfig = {
    to: ['a@example.org'],
    transport: 'm365' as const,
    tenantId: 'tenant-1',
    clientId: 'client-1',
    host: '',
    port: 587,
    secure: false,
    user: '',
    password: 'super-secret-value',
    from: 'stoerdesk@example.org',
  }

  it('sends over Graph and never opens an SMTP transport', async () => {
    const createTransport = vi.fn()
    const graph = vi.fn().mockResolvedValue(undefined)

    await sendEmailNotification(
      emailConfig,
      { title: 'ST-1', body: 'Text' },
      'https://x.example/t/1',
      createTransport as never,
      graph,
    )

    expect(createTransport).not.toHaveBeenCalled()
    expect(graph).toHaveBeenCalledWith(
      expect.objectContaining({ clientSecret: 'super-secret-value', tenantId: 'tenant-1' }),
      expect.objectContaining({ to: ['a@example.org'], subject: 'ST-1' }),
    )
    expect(String(graph.mock.calls[0]?.[1].html)).toContain('href="https://x.example/t/1"')
  })

  it('turns a Graph error into an EmailError with its machine code', async () => {
    const graph = vi.fn().mockRejectedValue(new GraphError('m365_forbidden', 'nope'))

    await expect(
      sendEmailNotification(emailConfig, { title: 't', body: 'b' }, '', undefined, graph),
    ).rejects.toMatchObject({ name: 'EmailError', code: 'm365_forbidden' })
  })
})

describe('sendViaGraph — delegated (ADR-0072)', () => {
  const delegated = { ...config, clientSecret: 'refresh-1', mode: 'delegated' as const }

  it('refreshes the token with the refresh token and sends as the signed-in user', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ access_token: 'tok', expires_in: 3600 }))
      .mockResolvedValueOnce(new Response(null, { status: 202 }))

    await sendViaGraph(delegated, mail, fetchMock as unknown as typeof fetch)

    const [, tokenInit] = fetchMock.mock.calls[0] as [string, RequestInit]
    const form = String(tokenInit.body)
    expect(form).toContain('grant_type=refresh_token')
    expect(form).toContain('refresh_token=refresh-1')
    expect(form).not.toContain('client_secret')
    expect(form).toContain('offline_access')

    const [sendUrl] = fetchMock.mock.calls[1] as [string]
    expect(sendUrl).toBe('https://graph.microsoft.com/v1.0/me/sendMail')
  })

  it('hands a rotated refresh token to the caller and survives a failing write', async () => {
    const onRefreshToken = vi.fn().mockRejectedValue(new Error('db down'))
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ access_token: 'tok', expires_in: 3600, refresh_token: 'refresh-2' }))
      .mockResolvedValueOnce(new Response(null, { status: 202 }))

    await sendViaGraph({ ...delegated, onRefreshToken }, mail, fetchMock as unknown as typeof fetch)

    expect(onRefreshToken).toHaveBeenCalledWith('refresh-2')
  })

  it('asks for a new sign-in when the refresh token is refused', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('invalid_grant', { status: 400 }))

    await expect(
      sendViaGraph(delegated, mail, fetchMock as unknown as typeof fetch),
    ).rejects.toMatchObject({ code: 'm365_login_expired' })
  })

  it('names a missing delegated permission', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ access_token: 'tok', expires_in: 3600 }))
      .mockResolvedValueOnce(new Response('denied', { status: 403 }))

    await expect(
      sendViaGraph(delegated, mail, fetchMock as unknown as typeof fetch),
    ).rejects.toMatchObject({ code: 'm365_forbidden_delegated' })
  })
})

describe('device login (ADR-0072)', () => {
  it('starts the device code with the delegated scope', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      json({
        device_code: 'dev',
        user_code: 'ABCD-EFGH',
        verification_uri: 'https://microsoft.com/devicelogin',
        expires_in: 900,
        interval: 5,
      }),
    )

    const login = await startDeviceLogin('t', 'c', fetchMock as unknown as typeof fetch)

    expect(login).toMatchObject({ userCode: 'ABCD-EFGH', deviceCode: 'dev', interval: 5 })
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://login.microsoftonline.com/t/oauth2/v2.0/devicecode')
    expect(String(init.body)).toContain('Mail.Send')
  })

  it('asks for the ID token, so the account needs no User.Read', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      json({ device_code: 'd', user_code: 'u', verification_uri: 'v', expires_in: 900, interval: 5 }),
    )

    await startDeviceLogin('t', 'c', fetchMock as unknown as typeof fetch)

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(String(init.body)).toContain('openid')
    expect(String(init.body)).toContain('email')
  })

  it('names the account out of the ID token without calling GET /me', async () => {
    const idToken = [
      'h',
      Buffer.from(JSON.stringify({ preferred_username: 'office@example.org' })).toString('base64url'),
      's',
    ].join('.')
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ access_token: 'a', refresh_token: 'r', id_token: idToken }))

    await expect(
      pollDeviceLogin('t', 'c', 'dev', fetchMock as unknown as typeof fetch),
    ).resolves.toEqual({ state: 'done', refreshToken: 'r', account: 'office@example.org' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('names the switch „public client flows“ and the AADSTS number of Microsoft', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      json(
        {
          error: 'invalid_client',
          error_codes: [7000218],
          error_description: 'AADSTS7000218: The request body must contain client_assertion or client_secret.',
        },
        400,
      ),
    )

    await expect(
      pollDeviceLogin('t', 'c', 'dev', fetchMock as unknown as typeof fetch),
    ).resolves.toEqual({ state: 'failed', code: 'm365_login_public_client', detail: 'AADSTS7000218' })
  })

  it('reports a sign-in without a readable account as such', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ access_token: 'a', refresh_token: 'r' }))
      .mockResolvedValueOnce(json({ error: { code: 'Authorization_RequestDenied' } }, 403))

    await expect(
      pollDeviceLogin('t', 'c', 'dev', fetchMock as unknown as typeof fetch),
    ).resolves.toEqual({ state: 'failed', code: 'm365_login_no_account' })
  })

  it('polls: pending, then done with the account', async () => {
    const pending = vi.fn().mockResolvedValueOnce(json({ error: 'authorization_pending' }, 400))
    await expect(
      pollDeviceLogin('t', 'c', 'dev', pending as unknown as typeof fetch),
    ).resolves.toEqual({ state: 'pending' })

    const done = vi
      .fn()
      .mockResolvedValueOnce(json({ access_token: 'a', refresh_token: 'r' }))
      .mockResolvedValueOnce(json({ mail: null, userPrincipalName: 'office@example.org' }))
    await expect(
      pollDeviceLogin('t', 'c', 'dev', done as unknown as typeof fetch),
    ).resolves.toEqual({ state: 'done', refreshToken: 'r', account: 'office@example.org' })
  })

  it('fails with a code when the user declines or no refresh token comes', async () => {
    const declined = vi.fn().mockResolvedValueOnce(json({ error: 'authorization_declined' }, 400))
    await expect(
      pollDeviceLogin('t', 'c', 'dev', declined as unknown as typeof fetch),
    ).resolves.toEqual({ state: 'failed', code: 'm365_login_declined' })

    const noRefresh = vi.fn().mockResolvedValueOnce(json({ access_token: 'a' }))
    await expect(
      pollDeviceLogin('t', 'c', 'dev', noRefresh as unknown as typeof fetch),
    ).resolves.toEqual({ state: 'failed', code: 'm365_login_no_refresh' })
  })
})
