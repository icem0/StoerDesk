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

describe('the delegated way (ADR-0070)', () => {
  const delegated = {
    tenantId: 'tenant-1',
    clientId: 'client-1',
    clientSecret: 'refresh-token-value',
    from: 'person@example.org',
    auth: 'delegated' as const,
  }

  it('refreshes the token of the user, sends over /me and stores the rotated token', async () => {
    const rotated: string[] = []
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ access_token: 'tok', expires_in: 3600, refresh_token: 'new-refresh' }))
      .mockResolvedValueOnce(new Response(null, { status: 202 }))

    await sendViaGraph(
      { ...delegated, onRefreshToken: async (token) => void rotated.push(token) },
      mail,
      fetchMock as unknown as typeof fetch,
    )

    const [, tokenInit] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(String(tokenInit.body)).toContain('grant_type=refresh_token')
    expect(String(tokenInit.body)).toContain('refresh_token=refresh-token-value')
    expect(String(tokenInit.body)).not.toContain('client_secret')

    const [sendUrl] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(sendUrl).toBe('https://graph.microsoft.com/v1.0/me/sendMail')
    expect(rotated).toEqual(['new-refresh'])
  })

  it('names an expired sign-in', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ error: 'invalid_grant' }, 400))

    await expect(sendViaGraph(delegated, mail, fetchMock as unknown as typeof fetch)).rejects.toMatchObject({
      code: 'm365_signin_expired',
    })
  })

  it('starts the device login and reads the account of the finished one', async () => {
    const start = vi
      .fn()
      .mockResolvedValueOnce(
        json({ device_code: 'dc', user_code: 'ABCD', verification_uri: 'https://microsoft.com/devicelogin' }),
      )

    await expect(startDeviceLogin('t', 'c', start as unknown as typeof fetch)).resolves.toMatchObject({
      userCode: 'ABCD',
      interval: 5,
    })

    const idToken = `x.${Buffer.from(JSON.stringify({ preferred_username: 'me@example.org' })).toString('base64url')}.y`
    const poll = vi
      .fn()
      .mockResolvedValueOnce(json({ error: 'authorization_pending' }, 400))
      .mockResolvedValueOnce(json({ refresh_token: 'rt', id_token: idToken }))

    await expect(pollDeviceLogin('t', 'c', 'dc', poll as unknown as typeof fetch)).resolves.toEqual({
      status: 'pending',
    })
    await expect(pollDeviceLogin('t', 'c', 'dc', poll as unknown as typeof fetch)).resolves.toEqual({
      status: 'signed_in',
      refreshToken: 'rt',
      account: 'me@example.org',
    })
  })

  it('names an app registration without public client flows', async () => {
    const poll = vi
      .fn()
      .mockResolvedValueOnce(json({ error: 'invalid_client', error_description: 'AADSTS7000218 ...' }, 401))

    await expect(pollDeviceLogin('t', 'c', 'dc', poll as unknown as typeof fetch)).rejects.toBeInstanceOf(GraphError)
  })
})
