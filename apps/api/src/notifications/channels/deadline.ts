/**
 * The deadline of an outgoing HTTP request of a channel (WP-M60-01).
 *
 * `fetch` has no default timeout of its own: a server that accepts the
 * connection but never answers holds the request for the five minutes of the
 * undici defaults. The outbox drains its rows one after the other, so a single
 * hanging bridge (Telegram, Matrix, Signal, WhatsApp, Microsoft 365) held every
 * other alarm back for up to 15 minutes (three attempts). ntfy already had its
 * own deadline (WP-M14-53); every other channel now shares this one.
 *
 * The request is aborted through its `signal`, and the wrapper also races the
 * deadline itself, so a transport that ignores the signal still ends in time.
 */

/** The deadline of one request of a notification channel. */
export const CHANNEL_TIMEOUT_MS = 10_000

type FetchImpl = typeof fetch

/**
 * Wraps `fetchImpl` so that every request ends after `timeoutMs`. A request
 * that runs out of time rejects with the error of `onTimeout`, which the caller
 * builds with its own error class and the machine code `http_timeout`. Every
 * other error of the transport passes through unchanged.
 */
export function withDeadline(
  fetchImpl: FetchImpl,
  onTimeout: () => Error,
  timeoutMs: number = CHANNEL_TIMEOUT_MS,
): FetchImpl {
  return (async (input: Parameters<FetchImpl>[0], init?: Parameters<FetchImpl>[1]) => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined

    const deadline = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort()
        reject(onTimeout())
      }, timeoutMs)
    })

    const signal =
      init?.signal === undefined || init.signal === null
        ? controller.signal
        : AbortSignal.any([init.signal, controller.signal])

    try {
      return await Promise.race([fetchImpl(input, { ...init, signal }), deadline])
    } catch (error) {
      if (controller.signal.aborted) {
        throw onTimeout()
      }

      throw error
    } finally {
      clearTimeout(timer)
    }
  }) as FetchImpl
}
