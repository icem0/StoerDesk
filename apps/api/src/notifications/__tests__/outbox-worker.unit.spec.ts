import type { Database } from '../../db/client'
import { loadEnv } from '../../config/env'
import type { Env } from '../../config/env'
import { drainOutbox, type ClaimedOutboxRow, type OutboxRow } from '../outbox'
import {
  notificationAccounts,
  notificationChannels,
  notificationChannelVerifications,
  notificationMessages,
  outbox,
} from '../../db/schema'
import { afterEach, describe, expect, it, vi } from 'vitest'

type Db = Database['database']

type MutableRow = {
  id: string
  ticketId: string
  channel: string
  target: Record<string, unknown>
  state: string
  attempts: number
  /** The personal message of the delivery (WP-M14-120b). */
  notificationMessageId?: string
}

const ticketNo = 'ST-2026-0001'

const row = (channel: string): MutableRow => ({
  id: 'row-id-1',
  ticketId: 'ticket-id-1',
  channel,
  target: { ticketNo, priority: 'normal', objectName: 'Rathaus' },
  state: 'PENDING',
  attempts: 0,
})

const envNtfy = (): Env =>
  loadEnv({ NTFY_URL: 'https://ntfy.mock/stoerdesk', NTFY_TOPIC: 'stoerdesk' })

/** Signal and Matrix configured: the escalation chain is `signal → matrix`. */
const envSignalMatrix = (): Env =>
  loadEnv({
    SIGNAL_CLI_URL: 'https://signal.mock',
    SIGNAL_SOURCE_NUMBER: '+491234567890',
    SIGNAL_RECIPIENTS: '+491234567891',
    MATRIX_HOMESERVER: 'https://matrix.mock',
    MATRIX_ROOM_ID: '!room:mock',
    MATRIX_ACCESS_TOKEN: 'mock-token',
  })

/** Only Matrix configured: it is the last entry of the chain. */
const envMatrix = (): Env =>
  loadEnv({
    MATRIX_HOMESERVER: 'https://matrix.mock',
    MATRIX_ROOM_ID: '!room:mock',
    MATRIX_ACCESS_TOKEN: 'mock-token',
  })

/**
 * Mocks `fetch` so the i-th call answers with `statuses[i - 1]` (`500` past the
 * end). Every channel adapter uses `fetch`, so one mock drives every channel.
 */
function mockFetch(statuses: number[]) {
  let calls = 0

  return vi.fn(async () => {
    calls += 1

    return new Response('{}', { status: statuses[calls - 1] ?? 500 })
  })
}

/** A draineable in-memory `outbox`: exactly the Drizzle chain the worker uses, nothing more. */
function inMemoryDatabase(rows: MutableRow[]) {
  const events: Array<{
    ticketId: string
    type: string
    actorKind: string
    payload: Record<string, unknown>
  }> = []
  /** The personal messages of the deliveries (WP-M14-120b). */
  const messages: Array<{ id: string; userId: string; state: string }> = []
  let claimed: MutableRow | undefined

  const fakeDatabase = {
    update: (table: unknown) => ({
      set: (setArg: unknown) => {
        const set = setArg as { state?: string }

        // The message of the claimed delivery follows the delivery (WP-M14-120b);
        // the outbox row keeps its own state.
        if (table === notificationMessages) {
          if (typeof set.state === 'string' && claimed !== undefined) {
            const message = messages.find((entry) => entry.id === claimed?.notificationMessageId)

            if (message !== undefined) {
              message.state = set.state
            }
          }

          return { where: (_where: unknown) => ({}) }
        }

        if (typeof set.state === 'string' && claimed !== undefined) {
          claimed.state = set.state
        }

        return {
          where: (_where: unknown) => ({
            returning: async (_columns: unknown): Promise<ClaimedOutboxRow[]> => {
              const next = rows.find((row) => row.state === 'PENDING')

              if (next === undefined) {
                claimed = undefined
                return []
              }

              next.attempts += 1
              claimed = next

              return [
                {
                  id: next.id,
                  ticketId: next.ticketId,
                  shiftId: null,
                  channel: next.channel,
                  target: next.target,
                  eventType: 'ticket.created',
                  attempts: next.attempts,
                  notificationMessageId: next.notificationMessageId ?? null,
                },
              ]
            },
          }),
        }
      },
    }),
    select: (_columns: unknown) => ({
      from: (table: unknown) => {
        // The saved rows of the channels (§11.2): the drain reads the row of
        // the e-mail channel, the unit test has none — the environment alone
        // decides which channels exist.
        if (table === notificationChannels || table === notificationChannelVerifications) {
          return [] as Array<Record<string, unknown>>
        }

        // No confirmed mail address exists in the unit test (ADR-0069).
        if (table === notificationAccounts) {
          const none = (): Array<Record<string, unknown>> =>
            Object.assign([] as Array<Record<string, unknown>>, { where: none, limit: none })

          return none()
        }

        return {
          where: (_where: unknown): Array<{ channel: string }> =>
            rows
              .filter((row) => row.state === 'PENDING')
              .map((row) => ({ channel: row.channel })),
        }
      },
    }),
    insert: (table: unknown) => ({
      values: async (value: unknown) => {
        if (table === outbox) {
          const fallback = value as OutboxRow

          rows.push({
            id: `fallback-row-${rows.length}`,
            ticketId: fallback.ticketId ?? '',
            channel: fallback.channel,
            target: fallback.target as Record<string, unknown>,
            state: 'PENDING',
            attempts: 0,
            notificationMessageId: fallback.notificationMessageId,
          })

          return
        }

        if (table === notificationMessages) {
          const inserted = (Array.isArray(value) ? value : [value]).map(
            (entry, index) => {
              const message = entry as { userId?: string; title?: string; body?: string }
              const row = {
                id: `msg-row-${messages.length + index}`,
                userId: message.userId ?? '',
                state: 'PENDING',
              }

              messages.push(row)

              return row
            },
          )

          return {
            returning: async () => inserted.map((message) => ({ id: message.id })),
          }
        }

        events.push(
          value as {
            ticketId: string
            type: string
            actorKind: string
            payload: Record<string, unknown>
          },
        )
      },
    }),
    transaction: async (fn: (tx: unknown) => unknown) => fn(fakeDatabase),
  } as unknown as Db

  return { fakeDatabase, events, rows, messages }
}

describe('drainOutbox (notification outbox drain worker, unit)', () => {
  afterEach(() => {
    const originalFetch = global.fetch

    if (typeof originalFetch !== 'undefined') {
      ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch
    }
  })

  it('drains nothing and writes nothing when no row is pending', async () => {
    const { fakeDatabase, events } = inMemoryDatabase([])

    const result = await drainOutbox(fakeDatabase, envNtfy())

    expect(result).toEqual({ sent: 0, failed: 0, fallback: 0, attempts: 0 })
    expect(events).toEqual([])
  })

  it('sends the access token of the target in the Authorization header (WP-M14-51)', async () => {
    const rows = [row('ntfy')]
    const { fakeDatabase, events } = inMemoryDatabase(rows)

    const seen: string[] = []
    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch =
      vi.fn((_: string | URL | Request, init?: RequestInit) => {
        const headers = init?.headers as Record<string, string> | undefined
        seen.push(typeof headers?.authorization === 'string' ? headers.authorization : '')

        return new Response('{}', { status: 200 })
      }) as unknown as typeof fetch

    const result = await drainOutbox(
      fakeDatabase,
      loadEnv({}),
      undefined,
      { url: 'https://ntfy.mock', topic: 'stoerdesk', token: 'tk_row' },
    )

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(result).toEqual({ sent: 1, failed: 0, fallback: 0, attempts: 1 })
    expect(events.filter((event) => event.type === 'notification_sent')).toHaveLength(1)
    expect(seen).toEqual(['Bearer tk_row'])
  })

  it('links the ntfy message to the ticket of the row (WP-M14-68, §11.5)', async () => {
    const rows = [row('ntfy')]
    const { fakeDatabase, events } = inMemoryDatabase(rows)
    const bodies: string[] = []

    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch =
      vi.fn((_: string | URL | Request, init?: RequestInit) => {
        bodies.push(typeof init?.body === 'string' ? init.body : '')

        return new Response('{}', { status: 200 })
      }) as unknown as typeof fetch

    const result = await drainOutbox(
      fakeDatabase,
      loadEnv({ NTFY_URL: 'https://ntfy.mock', NTFY_TOPIC: 'stoerdesk', PWA_URL: 'https://pwa.mock/' }),
    )

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(result).toEqual({ sent: 1, failed: 0, fallback: 0, attempts: 1 })
    expect(events.filter((event) => event.type === 'notification_sent')).toHaveLength(1)
    expect(bodies[0]).toContain('"url":"https://pwa.mock/tickets/ST-2026-0001"')
  })

  it('links the telegram message to the ticket of the row (WP-M14-68, §11.5)', async () => {
    const rows = [row('telegram')]
    const { fakeDatabase, events } = inMemoryDatabase(rows)
    const bodies: string[] = []

    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch =
      vi.fn((_: string | URL | Request, init?: RequestInit) => {
        bodies.push(typeof init?.body === 'string' ? init.body : '')

        return new Response('{}', { status: 200 })
      }) as unknown as typeof fetch

    const result = await drainOutbox(
      fakeDatabase,
      loadEnv({
        TELEGRAM_BOT_TOKEN: 'mock-bot-token',
        TELEGRAM_CHAT_ID: '@stoerdesk',
        PWA_URL: 'https://pwa.mock',
      }),
    )

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(result).toEqual({ sent: 1, failed: 0, fallback: 0, attempts: 1 })
    expect(events.filter((event) => event.type === 'notification_sent')).toHaveLength(1)

    const text = JSON.parse(bodies[0] ?? '') as { text?: string }

    expect(String(text.text)).toContain('https://pwa.mock/tickets/ST-2026-0001')
  })

  it('ends SENT with three attempts when the channel fails twice then succeeds', async () => {
    const statuses = [500, 500, 200]
    let calls = 0
    const rows = [row('ntfy')]
    const { fakeDatabase, events } = inMemoryDatabase(rows)

    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch = vi.fn(async () => {
      calls += 1

      return new Response('{}', { status: statuses[calls - 1] ?? 200 })
    }) as unknown as typeof fetch

    const result = await drainOutbox(fakeDatabase, envNtfy())

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(result).toEqual({ sent: 1, failed: 0, fallback: 0, attempts: 3 })
    expect(calls).toBe(3)
    expect(rows[0]?.state).toBe('SENT')
    expect(rows[0]?.attempts).toBe(3)

    const sentEvent = events.find((event) => event.type === 'notification_sent')

    expect(sentEvent).toBeDefined()
    expect(sentEvent?.actorKind).toBe('system')
    expect(sentEvent?.payload).toEqual({ channel: 'ntfy', ticketNo, attempts: 3 })
    expect(events.filter((event) => event.type === 'notification_failed')).toEqual([])
  })

  it('flips the state of the personal message of a delivery (WP-M14-120b)', async () => {
    const rows = [row('ntfy')]
    rows[0]!.notificationMessageId = 'message-1'
    const { fakeDatabase, messages } = inMemoryDatabase(rows)

    messages.push({ id: 'message-1', userId: 'user-1', state: 'PENDING' })

    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch = vi.fn(async () => {
      return new Response('{}', { status: 200 })
    }) as unknown as typeof fetch

    const result = await drainOutbox(fakeDatabase, envNtfy())

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(result.sent).toBe(1)
    expect(messages[0]?.state).toBe('SENT')
  })

  it('marks the personal message of a failed delivery as FAILED (WP-M14-120b)', async () => {
    const rows = [row('ntfy')]
    rows[0]!.notificationMessageId = 'message-1'
    const { fakeDatabase, messages } = inMemoryDatabase(rows)

    messages.push({ id: 'message-1', userId: 'user-1', state: 'PENDING' })

    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch = vi.fn(async () => {
      return new Response('nope', { status: 500 })
    }) as unknown as typeof fetch

    const result = await drainOutbox(fakeDatabase, envNtfy())

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(result.failed).toBe(1)
    expect(messages[0]?.state).toBe('FAILED')
  })

  it('ends FAILED when the channel always fails', async () => {
    const rows = [row('ntfy')]
    const { fakeDatabase, events } = inMemoryDatabase(rows)

    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch = vi.fn(async () => {
      return new Response('nope', { status: 500 })
    }) as unknown as typeof fetch

    const result = await drainOutbox(fakeDatabase, envNtfy())

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(result).toEqual({ sent: 0, failed: 1, fallback: 0, attempts: 3 })
    expect(rows[0]?.state).toBe('FAILED')
    expect(rows[0]?.attempts).toBe(3)

    const failedEvent = events.find((event) => event.type === 'notification_failed')

    expect(failedEvent).toBeDefined()
    expect(failedEvent?.actorKind).toBe('system')
    expect(failedEvent?.payload).toEqual({ channel: 'ntfy', ticketNo, attempts: 3, errorCode: 'http_500' })
    expect(events.filter((event) => event.type === 'notification_sent')).toEqual([])
  })

  it('ends FAILED without a send when the channel is no longer configured', async () => {
    const rows = [row('telegram')]
    const { fakeDatabase, events } = inMemoryDatabase(rows)

    const fetchMock = vi.fn()
    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch = fetchMock as unknown as typeof fetch

    const result = await drainOutbox(fakeDatabase, envNtfy())

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(result).toEqual({ sent: 0, failed: 1, fallback: 0, attempts: 1 })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(rows[0]?.state).toBe('FAILED')
    expect(rows[0]?.attempts).toBe(1)

    const failedEvent = events.find((event) => event.type === 'notification_failed')

    expect(failedEvent).toBeDefined()
    expect(failedEvent?.payload).toEqual({ channel: 'telegram', ticketNo, attempts: 1, errorCode: 'channel_unconfigured' })
  })

  it('keeps the oldest-first order across multiple pending rows', async () => {
    const first = row('ntfy')
    const second = row('ntfy')
    second.id = 'row-id-2'
    second.ticketId = 'ticket-id-2'
    const statuses = [200, 200]
    let calls = 0
    const rows = [first, second]
    const { fakeDatabase, events } = inMemoryDatabase(rows)

    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch = vi.fn(async () => {
      calls += 1

      return new Response('{}', { status: statuses[calls - 1] ?? 200 })
    }) as unknown as typeof fetch

    const result = await drainOutbox(fakeDatabase, envNtfy())

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(result).toEqual({ sent: 2, failed: 0, fallback: 0, attempts: 2 })
    expect(rows[0]?.state).toBe('SENT')
    expect(rows[1]?.state).toBe('SENT')
    expect(events).toHaveLength(2)
    expect(events[0]?.ticketId).toBe('ticket-id-1')
    expect(events[1]?.ticketId).toBe('ticket-id-2')
  })

  it('keeps the existing `created` event of the ticket untouched', async () => {
    const { fakeDatabase, events } = inMemoryDatabase([row('ntfy')])
    const created = { ticketId: 'ticket-id-1', type: 'created', actorKind: 'public', payload: {} }

    events.push(created)

    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch = vi.fn(
      async () => new Response('{}', { status: 500 }),
    ) as unknown as typeof fetch

    await drainOutbox(fakeDatabase, envNtfy())

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(events).toContainEqual(created)
    expect(events.filter((event) => event.type === 'notification_failed')).toHaveLength(1)
  })

  it('falls back to the next channel when an exhausted row escalates', async () => {
    const fetchMock = mockFetch([500, 500, 500, 200])
    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch = fetchMock as unknown as typeof fetch

    const rows = [row('signal')]
    const { fakeDatabase, events } = inMemoryDatabase(rows)

    const result = await drainOutbox(fakeDatabase, envSignalMatrix())

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(result).toEqual({ sent: 1, failed: 0, fallback: 1, attempts: 4 })
    expect(rows).toHaveLength(2)
    expect(rows[0]?.state).toBe('FAILED')
    expect(rows[0]?.attempts).toBe(3)
    expect(rows[1]?.channel).toBe('matrix')
    expect(rows[1]?.state).toBe('SENT')
    expect(rows[1]?.attempts).toBe(1)

    const failedEvent = events.find((event) => event.type === 'notification_failed')

    expect(failedEvent).toBeDefined()
    expect(failedEvent?.payload).toEqual({ channel: 'signal', ticketNo, attempts: 3, errorCode: 'http_error' })

    const sentEvent = events.find((event) => event.type === 'notification_sent')

    expect(sentEvent).toBeDefined()
    expect(sentEvent?.payload).toEqual({ channel: 'matrix', ticketNo, attempts: 1 })
  })

  it('queues no fallback while the next channel still has a pending row', async () => {
    const fetchMock = mockFetch([500, 500, 500, 200])
    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch = fetchMock as unknown as typeof fetch

    const pendingNext = row('matrix')
    pendingNext.id = 'row-id-2'
    const rows = [row('signal'), pendingNext]
    const { fakeDatabase, events } = inMemoryDatabase(rows)

    const result = await drainOutbox(fakeDatabase, envSignalMatrix())

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(result).toEqual({ sent: 1, failed: 1, fallback: 0, attempts: 4 })
    expect(rows).toHaveLength(2)
    expect(rows[0]?.state).toBe('FAILED')
    expect(rows[0]?.attempts).toBe(3)
    expect(rows[1]?.state).toBe('SENT')
    expect(rows[1]?.attempts).toBe(1)

    const failedEvent = events.find((event) => event.type === 'notification_failed')

    expect(failedEvent?.payload).toEqual({ channel: 'signal', ticketNo, attempts: 3, errorCode: 'http_error' })

    const sentEvent = events.find((event) => event.type === 'notification_sent')

    expect(sentEvent?.payload).toEqual({ channel: 'matrix', ticketNo, attempts: 1 })
  })

  it('ends FAILED without a fallback at the end of the chain', async () => {
    const fetchMock = mockFetch([])
    const originalFetch = global.fetch
    ;(globalThis as unknown as Record<string, unknown>).fetch = fetchMock as unknown as typeof fetch

    const rows = [row('matrix')]
    const { fakeDatabase, events } = inMemoryDatabase(rows)

    const result = await drainOutbox(fakeDatabase, envMatrix())

    ;(globalThis as unknown as Record<string, unknown>).fetch = originalFetch

    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(result).toEqual({ sent: 0, failed: 1, fallback: 0, attempts: 3 })
    expect(rows).toHaveLength(1)
    expect(rows[0]?.state).toBe('FAILED')
    expect(rows[0]?.attempts).toBe(3)

    const failedEvent = events.find((event) => event.type === 'notification_failed')

    expect(failedEvent?.payload).toEqual({ channel: 'matrix', ticketNo, attempts: 3, errorCode: 'http_error' })
  })
})
