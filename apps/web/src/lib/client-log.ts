import type { ClientLogRequest, LogLevel } from '@stoerdesk/shared'

import { apiBaseUrl } from './api'

/**
 * Reports an event of the browser to the audit log (ADR-0075). Best effort:
 * a failed report is dropped, never retried and never shown. At most 30
 * reports per minute leave the browser, so a loop of errors cannot flood the
 * server. Only machine codes, a short message and the route path are sent.
 */

const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 30

let windowStart = 0
let sent = 0

export function reportClientEvent(
  level: LogLevel,
  action: string,
  message?: string,
  path: string = typeof window === 'undefined' ? '' : window.location.pathname,
): void {
  const now = Date.now()

  if (now - windowStart > WINDOW_MS) {
    windowStart = now
    sent = 0
  }

  if (sent >= MAX_PER_WINDOW) return

  sent += 1

  const body: ClientLogRequest = {
    level,
    action,
    path: path.slice(0, 300),
    ...(message === undefined ? {} : { message: message.slice(0, 500) }),
  }

  void fetch(`${apiBaseUrl}/v1/client-logs`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => undefined)
}

/** Script errors, rejected promises and every navigation of the router. */
export function installClientLog(router: {
  subscribe: (listener: (state: { location: { pathname: string } }) => void) => unknown
}): void {
  window.addEventListener('error', (event) => {
    reportClientEvent('error', 'script_error', event.message)
  })

  window.addEventListener('unhandledrejection', (event) => {
    reportClientEvent(
      'error',
      'unhandled_rejection',
      event.reason instanceof Error ? event.reason.message : String(event.reason),
    )
  })

  let last = ''

  router.subscribe((state) => {
    if (state.location.pathname === last) return
    last = state.location.pathname
    reportClientEvent('debug', 'navigate', undefined, state.location.pathname)
  })
}
