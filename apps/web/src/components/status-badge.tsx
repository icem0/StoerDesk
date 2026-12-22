import type { CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { TICKET_STATUS_VALUES, type TicketStatusDisplayListResponse } from '@stoerdesk/shared'

import { apiFetch } from '../lib/api'
import { localizedName } from '../lib/localized-name'

/**
 * The status badge of every page (WP-M66-01, `specs/07-escalation.md` §7.9).
 *
 * The name per language and the colour of a status come from the status
 * administration (`/admin/statuses`), read once through `GET /api/v1/statuses`.
 * The list, the ticket view, the dashboard cards and the public pages draw the
 * status with the same text and the same colour. Until the answer arrives, or
 * for a key the table does not know, the translation of the key and a neutral
 * grey stand in, so a badge is never empty.
 *
 * The query key lies below `ticket-statuses`, so a save on the status page
 * refreshes every badge.
 */

const FALLBACK_COLOR = '#94a3b8'
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

export function useStatusDisplay() {
  const { t, i18n } = useTranslation('ticket')
  const query = useQuery({
    queryKey: ['ticket-statuses', 'display'],
    queryFn: () => apiFetch<TicketStatusDisplayListResponse>('/v1/statuses'),
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
  const byKey = new Map((query.data?.statuses ?? []).map((status) => [status.key, status]))
  const locale = i18n.language.split('-')[0] ?? 'de'

  return {
    /** The keys of the active statuses in their order; the built-in keys until the answer arrives. */
    keys(): string[] {
      const active = (query.data?.statuses ?? []).filter((status) => status.active)

      return active.length > 0 ? active.map((status) => status.key) : [...TICKET_STATUS_VALUES]
    },
    label(key: string): string {
      const fallback = t(`status.values.${key}`, { defaultValue: key })
      const status = byKey.get(key)

      return status === undefined ? fallback : localizedName(status.names, locale, fallback)
    },
    color(key: string): string {
      const color = byKey.get(key)?.color

      return color !== undefined && HEX_COLOR.test(color) ? color : FALLBACK_COLOR
    },
  }
}

/**
 * The inline style of a badge in a colour: the text in the colour, a tint behind
 * it. Together with the class `status-badge` the light theme darkens the text.
 */
export function statusBadgeStyle(color: string): CSSProperties {
  return {
    color,
    backgroundColor: `${color}26`,
    borderColor: `${color}66`,
    '--status-color': color,
  } as CSSProperties
}

export function StatusBadge({
  status,
  size = 'md',
  className = '',
  testId = 'status-badge',
}: {
  status: string
  size?: 'sm' | 'md'
  className?: string
  testId?: string
}) {
  const display = useStatusDisplay()
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'

  return (
    <span
      className={`status-badge inline-flex items-center rounded-full border font-medium ${sizeClass} ${className}`}
      data-status={status}
      data-testid={testId}
      style={statusBadgeStyle(display.color(status))}
    >
      {display.label(status)}
    </span>
  )
}
