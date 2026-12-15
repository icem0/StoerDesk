import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { migrationsFolder, openTestDatabase } from '../../db/__tests__/helpers/testDatabase'
import { outbox } from '../../db/schema'
import { createOutboxWake, listenForOutboxRows, OUTBOX_WAKE_DEBOUNCE_MS } from '../outbox-wake'

describe('createOutboxWake (WP-M60-06)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('turns a burst of wakes into one drain', async () => {
    vi.useFakeTimers()
    const drain = vi.fn(async () => undefined)
    const wake = createOutboxWake(drain)

    wake.wake()
    wake.wake()
    wake.wake()
    await vi.advanceTimersByTimeAsync(OUTBOX_WAKE_DEBOUNCE_MS + 1)

    expect(drain).toHaveBeenCalledTimes(1)
  })

  it('drains once more for a wake that arrives during a drain', async () => {
    vi.useFakeTimers()
    let finish: () => void = () => undefined
    const drain = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    )
    const wake = createOutboxWake(drain)

    wake.wake()
    await vi.advanceTimersByTimeAsync(OUTBOX_WAKE_DEBOUNCE_MS + 1)
    expect(drain).toHaveBeenCalledTimes(1)

    wake.wake()
    await vi.advanceTimersByTimeAsync(OUTBOX_WAKE_DEBOUNCE_MS + 1)
    wake.wake()
    await vi.advanceTimersByTimeAsync(OUTBOX_WAKE_DEBOUNCE_MS + 1)
    expect(drain).toHaveBeenCalledTimes(1)

    finish()
    await vi.advanceTimersByTimeAsync(1)
    expect(drain).toHaveBeenCalledTimes(2)

    finish()
    await wake.idle()
    expect(drain).toHaveBeenCalledTimes(2)
  })

  it('keeps waking after a failed drain', async () => {
    vi.useFakeTimers()
    const drain = vi.fn(async () => {
      throw new Error('database gone')
    })
    const error = vi.fn()
    const wake = createOutboxWake(drain, { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error })

    wake.wake()
    await vi.advanceTimersByTimeAsync(OUTBOX_WAKE_DEBOUNCE_MS + 1)
    wake.wake()
    await vi.advanceTimersByTimeAsync(OUTBOX_WAKE_DEBOUNCE_MS + 1)

    expect(drain).toHaveBeenCalledTimes(2)
    expect(error).toHaveBeenCalledTimes(2)
  })

  it('drains nothing after stop', async () => {
    vi.useFakeTimers()
    const drain = vi.fn(async () => undefined)
    const wake = createOutboxWake(drain)

    wake.wake()
    wake.stop()
    await vi.advanceTimersByTimeAsync(OUTBOX_WAKE_DEBOUNCE_MS + 1)

    expect(drain).not.toHaveBeenCalled()
  })
})

const testDatabase = await openTestDatabase()

if (testDatabase.status === 'unavailable') {
  process.stderr.write(`skipped the wake of the outbox: ${testDatabase.reason}\n`)
}

describe.skipIf(testDatabase.status === 'unavailable')('the wake of the outbox (integration)', () => {
  const url = testDatabase.status === 'available' ? testDatabase.url : ''
  const client = postgres(url, { max: 2 })
  const db = drizzle(client)

  beforeAll(async () => {
    await migrate(db, { migrationsFolder })
  })

  afterAll(async () => {
    await client.end({ timeout: 2 })

    if (testDatabase.status === 'available') {
      await testDatabase.close()
    }
  })

  it('wakes the drain for a new row within a second, once per statement', async () => {
    const drain = vi.fn(async () => undefined)
    const wake = createOutboxWake(drain)
    const close = await listenForOutboxRows(url, wake)

    try {
      // The listen itself wakes once (rows that arrived while nobody listened).
      await vi.waitFor(() => expect(drain).toHaveBeenCalledTimes(1), { timeout: 2000 })
      await wake.idle()

      await db.insert(outbox).values([
        { channel: 'ntfy', eventType: 'channel.health_warning', target: {} },
        { channel: 'email', eventType: 'channel.health_warning', target: {} },
      ])

      await vi.waitFor(() => expect(drain).toHaveBeenCalledTimes(2), { timeout: 1000 })
      await wake.idle()
      expect(drain).toHaveBeenCalledTimes(2)
    } finally {
      await close()
    }
  })
})
