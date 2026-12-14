import postgres from 'postgres'

import type { QrCleanupLogger } from '../jobs/qr-cleanup'

/**
 * The wake of the outbox (WP-M60-06).
 *
 * The drain of the outbox ran only on the schedule of pg-boss, once per minute:
 * an alarm waited up to a minute before its first channel was tried. Every
 * insert into `outbox` now sends `pg_notify('outbox_pending')` (trigger of
 * migration 0095, one notification per statement), and the process that serves
 * the API listens on that channel and drains right away.
 *
 * The wake coalesces: a burst of inserts within `debounceMs` starts one drain,
 * and an insert that arrives while a drain runs starts exactly one more after
 * it. The schedule of one minute stays as the safety net for a notification
 * that was lost, e.g. while the listening connection reconnected. Two drains of
 * two paths never send a row twice: `claimOutboxRow` claims each row once.
 */

/** The channel of `pg_notify` the trigger of migration 0095 writes to. */
export const OUTBOX_WAKE_CHANNEL = 'outbox_pending'

/** Inserts that arrive within this time start one drain together. */
export const OUTBOX_WAKE_DEBOUNCE_MS = 200

export type OutboxWake = {
  /** Asks for a drain; repeated calls before it starts are one drain. */
  wake(): void
  /** Resolves once no drain runs and none is waiting. */
  idle(): Promise<void>
  /** Stops waiting drains; a running drain ends on its own. */
  stop(): void
}

/** The coalescing of `wake()` calls into drains, without a database. */
export function createOutboxWake(
  drain: () => Promise<void>,
  log?: QrCleanupLogger,
  debounceMs: number = OUTBOX_WAKE_DEBOUNCE_MS,
): OutboxWake {
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> | undefined
  let again = false
  let stopped = false

  async function run(): Promise<void> {
    do {
      again = false

      try {
        await drain()
      } catch (error) {
        // Message only: the drain logs its own rows; a failure here waits for
        // the next wake or the schedule.
        log?.error(
          { err: { message: error instanceof Error ? error.message : String(error) }, channel: OUTBOX_WAKE_CHANNEL },
          'outbox wake drain failed',
        )
      }
    } while (again && !stopped)
  }

  function fire(): void {
    timer = undefined

    if (stopped) return

    if (running !== undefined) {
      again = true
      return
    }

    running = run().finally(() => {
      running = undefined
    })
  }

  return {
    wake() {
      if (stopped || timer !== undefined) return
      timer = setTimeout(fire, debounceMs)
    },
    async idle() {
      while (timer !== undefined || running !== undefined) {
        if (running !== undefined) {
          await running
        } else {
          await new Promise((resolve) => setTimeout(resolve, debounceMs))
        }
      }
    },
    stop() {
      stopped = true
      clearTimeout(timer)
      timer = undefined
    },
  }
}

/**
 * Listens on `OUTBOX_WAKE_CHANNEL` over its own connection and calls `wake()`
 * for every notification. Returns the function that closes the connection.
 */
export async function listenForOutboxRows(
  connectionString: string,
  wake: OutboxWake,
  log?: QrCleanupLogger,
): Promise<() => Promise<void>> {
  const listener = postgres(connectionString, { max: 1 })

  await listener.listen(
    OUTBOX_WAKE_CHANNEL,
    () => wake.wake(),
    () => {
      // Called on the first listen and after every reconnect: rows that arrived
      // while the connection was gone are drained now instead of a minute later.
      log?.debug({ channel: OUTBOX_WAKE_CHANNEL }, 'outbox wake listening')
      wake.wake()
    },
  )

  return async () => {
    wake.stop()
    await listener.end({ timeout: 5 })
  }
}
