import { afterEach, describe, expect, it, vi } from 'vitest'

import { CHANNEL_TIMEOUT_MS, withDeadline } from '../deadline'
import { sendMatrixNotification } from '../matrix'
import { sendViaGraph } from '../m365'
import { sendSignalNotification } from '../signal'
import { sendTelegramNotification } from '../telegram'
import { sendWhatsAppNotification } from '../whatsapp'

/** A transport that accepts the request and never answers — not even to its signal. */
const hangingFetch = (() => new Promise<Response>(() => undefined)) as unknown as typeof fetch

const message = { title: 'T-2026-0007', body: 'urgent · Lift 2' }

/** Runs `send` against the hanging transport and lets the deadline pass. */
async function codeOfHangingSend(send: (fetchImpl: typeof fetch) => Promise<unknown>) {
  const outcome = send(hangingFetch).then(
    () => 'resolved',
    (error: unknown) => (error as { code?: string }).code,
  )

  await vi.advanceTimersByTimeAsync(CHANNEL_TIMEOUT_MS + 1)

  return outcome
}

describe('withDeadline (WP-M60-01)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('passes the answer of a transport that answers in time', async () => {
    const fetchMock = vi.fn(async () => new Response('ok', { status: 200 }))
    const timed = withDeadline(fetchMock as unknown as typeof fetch, () => new Error('late'))

    const response = await timed('https://example.org/', { method: 'POST' })

    expect(await response.text()).toBe('ok')
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.method).toBe('POST')
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('ends a hanging request with the error of the caller and aborts it', async () => {
    vi.useFakeTimers()
    let signal: AbortSignal | undefined
    const fetchMock = ((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined
      return new Promise<Response>(() => undefined)
    }) as unknown as typeof fetch

    const timed = withDeadline(fetchMock, () => Object.assign(new Error('late'), { code: 'http_timeout' }), 500)
    const outcome = timed('https://example.org/').catch((error: unknown) => error)

    await vi.advanceTimersByTimeAsync(501)

    expect(await outcome).toMatchObject({ code: 'http_timeout' })
    expect(signal?.aborted).toBe(true)
  })

  it('passes every other error of the transport unchanged', async () => {
    const failing = (async () => {
      throw new TypeError('fetch failed')
    }) as unknown as typeof fetch

    await expect(withDeadline(failing, () => new Error('late'))('https://example.org/')).rejects.toThrow(
      'fetch failed',
    )
  })

  it('ends every bridge channel that never answers as http_timeout', async () => {
    vi.useFakeTimers()

    const sends: [string, (fetchImpl: typeof fetch) => Promise<unknown>][] = [
      ['telegram', (f) => sendTelegramNotification({ token: 't', chatId: 'c' }, message, '', f)],
      [
        'matrix',
        (f) =>
          sendMatrixNotification(
            { homeserver: 'https://matrix.example.org', accessToken: 'a', roomId: '!r:example.org' },
            message,
            '',
            f,
          ),
      ],
      [
        'signal',
        (f) =>
          sendSignalNotification(
            { url: 'https://signal.example.org', source: '+49000', recipients: ['+49001'] },
            message,
            '',
            f,
          ),
      ],
      [
        'whatsapp',
        (f) => sendWhatsAppNotification({ baseUrl: 'https://wa.example.org', token: 't', chatId: 'c' }, message, '', f),
      ],
      [
        'm365',
        (f) =>
          sendViaGraph(
            { tenantId: 'tenant', clientId: 'client', clientSecret: 'secret', from: 'office@example.org' },
            { to: ['a@example.org'], subject: 's', html: '<p>h</p>' },
            f,
          ),
      ],
    ]

    for (const [name, send] of sends) {
      expect([name, await codeOfHangingSend(send)]).toEqual([name, 'http_timeout'])
    }
  })
})
