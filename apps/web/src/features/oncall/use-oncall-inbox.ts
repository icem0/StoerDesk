import { useQuery } from '@tanstack/react-query'
import { toZonedTime } from 'date-fns-tz'
import type { OnCallShift } from '@stoerdesk/shared'
import { ONCALL_TIMEZONE } from '@stoerdesk/shared'

import { apiFetch } from '../../lib/api'
import { usePermission } from '../../auth/usePermission'

/**
 * The personal inbox of the readiness (`specs/04-oncall.md` §4a.5.1,
 * WP-M69-01, WP-M69-02): `GET /api/v1/oncall/inbox` answers in one request
 * what waits for the answer of the signed-in user. The page `/oncall` puts it
 * at the very top, the header counts it.
 */

type SwapItem = {
  id: string
  shiftId: string
  status: string
  requestedByUserId: string | null
  targetUserId: string | null
  acceptedByUserId: string | null
  shift: { id: string; poolId: string; poolName: string; startsAt: string; endsAt: string }
}

export type OncallInbox = {
  awaiting: OnCallShift[]
  offers: OnCallShift[]
  swapOffers: (SwapItem & {
    requestedBy: { givenName: string; familyName: string; email: string } | null
  })[]
  mySwaps: SwapItem[]
}

export const oncallInboxKey = ['oncall', 'inbox'] as const

/** The inbox of the user; disabled without `oncall.read`. */
export function useOncallInbox() {
  const mayRead = usePermission('oncall.read')

  return useQuery({
    queryKey: oncallInboxKey,
    queryFn: () => apiFetch<OncallInbox>('/v1/oncall/inbox'),
    enabled: mayRead,
    retry: false,
    refetchInterval: 5 * 60 * 1000,
  })
}

/** The number of entries that wait for the answer of the user. */
export function inboxCount(inbox: OncallInbox | undefined): number {
  if (inbox === undefined) {
    return 0
  }

  return inbox.awaiting.length + inbox.offers.length + inbox.swapOffers.length
}

export function formatShiftTime(value: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: ONCALL_TIMEZONE,
  }).format(toZonedTime(new Date(value), ONCALL_TIMEZONE))
}

