import { useQuery } from '@tanstack/react-query'
import type { TicketDetailResponse } from '@stoerdesk/shared'

import { apiFetch } from '../../lib/api'
import { i18n } from '../../i18n'

/**
 * The constants and pure helpers of the ticket detail page, split out of
 * `ticket-detail-page.tsx` (WP-M60-11): the loader of a ticket, the date of a history entry, the action routes, the
 * results of an acknowledgement, the assign targets and the colour of the
 * internal entries.
 */

export function useTicket(ticketNo: string | undefined) {
  return useQuery({
    queryKey: ['tickets', 'detail', ticketNo],
    queryFn: () => apiFetch<TicketDetailResponse>(`/v1/tickets/${ticketNo ?? ''}`),
    enabled: ticketNo !== undefined,
    retry: false,
    // A running location history (§20.2, WP-M71-08) moves: the readers see the
    // new points every 30 seconds while it runs.
    refetchInterval: (query) =>
      query.state.data?.location?.position?.mode === 'track' ? 30_000 : false,
  })
}

/**
 * Every history entry carries the date next to the clock time, so entries of
 * different days stay readable.
 */
export function formatEventDateTime(iso: string): string {
  const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'
  return new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(iso),
  )
}

/** The address parts of the object as the detail answer carries them (WP-M62-01). */
export type ObjectAddress = {
  street: string | null
  houseNumber: string | null
  postalCode: string | null
  city: string | null
}

/** The address of the object as one line: „Straße Hausnr., PLZ Ort“ (WP-M62-01). */
export function formatObjectAddress(address: ObjectAddress): string {
  const street = [address.street ?? '', address.houseNumber ?? '']
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(' ')
  const place = [address.postalCode ?? '', address.city ?? '']
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(' ')

  return [street, place].filter((part) => part !== '').join(', ')
}

/**
 * The way into the map app of the device (WP-M62-01): Apple Maps on an iPhone,
 * an iPad or a Mac, Google Maps everywhere else. The ticket view calls this
 * only when the address is not empty, and the target opens in a new tab — no
 * map is embedded, so no request leaves the browser before the click.
 */
export function mapHref(address: string, userAgent: string = navigator.userAgent): string {
  const query = encodeURIComponent(address)

  return /iPhone|iPad|iPod|Macintosh/.test(userAgent)
    ? `https://maps.apple.com/?q=${query}`
    : `https://www.google.com/maps/search/?api=1&query=${query}`
}

/**
 * Workflow events are not URL segments (`WP-M2-19c`): the detail page maps each
 * event to the route path of `apps/api/src/tickets/workflow-routes.ts`.
 */
export const ACTION_SEGMENTS: Record<string, string> = {
  review_started: 'review',
  work_order_set: 'work-order',
  assigned: 'assign',
  offered: 'offer',
  claimed: 'claim',
  accepted: 'accept',
  declined: 'decline',
  acknowledged: 'acknowledge',
  commented: 'comments',
  internal_commented: 'comments/internal',
  closed: 'close',
  reopened: 'reopen',
  cancelled: 'cancel',
  uncancelled: 'uncancel',
}

/**
 * The four results of the acknowledge step, in the order of the API contract
 * (`ACK_RESULT` of `apps/api/src/tickets/workflow-routes.ts`, PLAN.md §7). The
 * panel offers them as a selection, so the office cannot mistype the value.
 */
export const ACKNOWLEDGE_RESULTS = [
  'fixed',
  'partially_fixed',
  'follow_up_required',
  'no_fault_found',
] as const

/**
 * The targets of the manual assignment (`GET /api/v1/ticket-assign-targets`,
 * §7.14, ADR-0057): the readiness pools and the user groups of the
 * installation with their members, and every active user of the installation.
 * The first member of a pool or of a group gets the ticket; a refusal passes
 * it to the next member of the same target.
 */
/**
 * The target of the assignment in the value of the picker (§7.14, ADR-0057):
 * `pool:<id>`, `group:<id>` or `user:<id>`.
 */
export function parseAssignTarget(
  value: string,
): { kind: 'pool' | 'group' | 'user'; id: string } | null {
  const separator = value.indexOf(':')

  if (separator <= 0) {
    return null
  }

  const kind = value.slice(0, separator)
  const id = value.slice(separator + 1)

  if (kind !== 'pool' && kind !== 'group' && kind !== 'user') {
    return null
  }

  return { kind, id }
}

export type AssignTargetsResponse = {
  pools: { id: string; name: string; members: { id: string; name: string }[] }[]
  groups: { id: string; name: string; members: { id: string; name: string }[] }[]
  users: { id: string; name: string }[]
}

/**
 * The default colour of the internal comment: a dark red (ADR-0034). The
 * administration sets the real value under „Darstellung".
 */
export const DEFAULT_INTERNAL_COMMENT_COLOR = '#7f1d1d'

/**
 * The reasons of the history that are machine keys (WP-M72-01): the workflow
 * writes them into the payload of an event — the offer of the readiness that
 * ran out is the one today — and the office reads the text of the interface
 * instead of the key. Every other reason is the free text of a colleague and
 * stays as it was written.
 */
export const HISTORY_REASON_KEYS = ['oncall_timeout'] as const

/**
 * Whether the reason of a history entry is a machine key of the workflow
 * (WP-M72-01) — such a reason gets its localized text.
 */
export function isHistoryReasonKey(reason: string): boolean {
  return (HISTORY_REASON_KEYS as readonly string[]).includes(reason)
}

/**
 * The text colour that stays readable on the configured background — the
 * contrast rule of `PLAN.md` §14. A dark colour takes a light text, a light
 * colour a dark one.
 */
export function textOnColor(color: string): string {
  const hex = /^#([0-9a-fA-F]{6})$/.exec(color)

  if (hex === null) {
    return 'text-slate-100'
  }

  const value = hex[1] ?? ''
  const red = Number.parseInt(value.slice(0, 2), 16)
  const green = Number.parseInt(value.slice(2, 4), 16)
  const blue = Number.parseInt(value.slice(4, 6), 16)
  const brightness = (red * 299 + green * 587 + blue * 114) / 1000

  return brightness > 140 ? 'text-slate-900' : 'text-slate-100'
}

/**
 * The event of the press a captured text belongs to (WP-M77-02): the action
 * „Text erfassen“ writes the id of the press next to the field, so the history
 * shows the text inside the entry of the stage. `null` for every other entry.
 */
export function capturePressId(payload: Record<string, unknown>): string | null {
  const field = payload.field
  const pressId = payload.pressEventId

  return typeof field === 'object' && field !== null && typeof pressId === 'string' && pressId !== ''
    ? pressId
    : null
}
