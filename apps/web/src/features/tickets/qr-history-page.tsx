import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { qrTokenSchema } from '@stoerdesk/shared'
import type { PublicTicketHistory } from '@stoerdesk/shared'

import { apiFetch } from '../../lib/api'
import { StatusBadge } from '../../components/status-badge'

/**
 * The history of an object at `/m/:token/historie` (ADR-0076 §4, WP-M51-01):
 * every ticket of the object, newest first, with number, status and dates.
 * An open ticket links to its public view; nothing else of a ticket is shown.
 */
export function QrHistoryPage() {
  const { t, i18n } = useTranslation('ticket')
  const { token = '' } = useParams<{ token: string }>()
  const [page, setPage] = useState(1)
  const valid = qrTokenSchema.safeParse(token).success
  const locale = i18n.language === 'en' ? 'en' : 'de'
  const history = useQuery({
    queryKey: ['public-ticket-history', token, page],
    queryFn: () => {
      const params = new URLSearchParams({ qrToken: token, page: String(page) })

      return apiFetch<PublicTicketHistory>(`/v1/public/tickets/history?${params.toString()}`)
    },
    enabled: valid,
    retry: false,
  })
  const format = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value))
  const data = history.data
  const hasNext = data !== undefined && data.page * data.pageSize < data.total

  return (
    <main className="min-h-dvh bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 px-4 py-3">
        <span className="font-semibold tracking-tight">{t('common:app.title')}</span>
      </header>
      <div className="mx-auto flex max-w-xl flex-col gap-4 p-4">
        <h1 className="text-lg font-semibold">{t('report.landing.historyTitle')}</h1>

        {!valid || history.isError ? (
          <p className="text-sm text-rose-400" role="alert">
            {t('report.errors.qr_token_not_found')}
          </p>
        ) : null}
        {valid && history.isPending ? (
          <p className="text-sm text-slate-400">{t('report.loading')}</p>
        ) : null}
        {data !== undefined && data.tickets.length === 0 ? (
          <p className="text-sm text-slate-300">{t('report.landing.historyEmpty')}</p>
        ) : null}

        <ul className="flex flex-col gap-2" data-testid="landing-history">
          {data?.tickets.map((ticket) => (
            <li
              className="flex flex-col gap-1 panel p-3"
              key={ticket.ticketId}
            >
              <p className="text-sm font-semibold">
                {t('report.landing.ticket', {
                  ticketNo: ticket.ticketNo,
                  reportedAt: format(ticket.reportedAt),
                })}
              </p>
              <p className="text-xs text-slate-400">
                <StatusBadge size="sm" status={ticket.status} />
                {ticket.closedAt !== null
                  ? ` · ${t('report.landing.closedAt', { closedAt: format(ticket.closedAt) })}`
                  : ''}
              </p>
              {ticket.closedAt === null ? (
                <Link
                  className="text-sm text-sky-300 underline"
                  to={`/m/${token}/tickets/${ticket.ticketNo}`}
                >
                  {t('report.landing.open')}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>

        <div className="flex justify-between gap-2">
          <button
            className="min-h-11 rounded border border-slate-700 px-3 disabled:opacity-40"
            disabled={page <= 1}
            onClick={() => setPage((value) => value - 1)}
            type="button"
          >
            {t('report.landing.previous')}
          </button>
          <button
            className="min-h-11 rounded border border-slate-700 px-3 disabled:opacity-40"
            disabled={!hasNext}
            onClick={() => setPage((value) => value + 1)}
            type="button"
          >
            {t('report.landing.next')}
          </button>
        </div>

        <Link
          className="min-h-11 rounded border border-slate-700 px-3 py-2 text-center"
          to={`/m/${token}`}
        >
          {t('report.landing.back')}
        </Link>
      </div>
    </main>
  )
}
