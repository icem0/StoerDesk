import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { publicAcknowledgedAt, qrTokenSchema, type PublicTicketStatus } from '@stoerdesk/shared'

import { apiFetch } from '../../lib/api'
import { StatusBadge } from '../../components/status-badge'
import { LocationMap } from './location-map'

/**
 * Public status page at `/s/:token` (`specs/06-report-form.md` §7.3.4/§7.7, WP-M2-06b).
 *
 * The reporter follows the status link of the confirmation page and has no session,
 * so the page is **not** a child of the `Shell` — it must never show the login form.
 * The status token is the only key; the API of WP-M2-06 already filters the timeline
 * to the public event types and never sends payloads or contact data.
 *
 * The position of a colleague rides with the answer since WP-M71-05
 * (`specs/20-location-sharing.md` §20.7, ADR-0089): the sentence „Der Techniker
 * ist unterwegs“ and the marker — the marker only while the visibility lasts.
 *
 * The map of the instance rides with it since WP-M71-05b (§20.9): the public
 * tile route needs the permission `ticket.read` and the page has no session,
 * so the answer carries a short-lived capability of the ticket while the
 * position is visible.
 */

function usePublicStatus(token: string) {
  return useQuery({
    queryKey: ['public-ticket-status', token],
    queryFn: () => apiFetch<PublicTicketStatus>(`/v1/public/tickets/${token}/status`),
    enabled: qrTokenSchema.safeParse(token).success,
    retry: false,
  })
}

function StatusDetails({ status, locale }: { status: PublicTicketStatus; locale: 'de' | 'en' }) {
  const { t } = useTranslation('ticket')
  const format = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(value),
    )
  const feedbackAt = publicAcknowledgedAt(status.events)

  /**
   * The position of the colleague (§20.7): the answer carries it only while
   * the visibility lasts, the sentence of the page stays when it is gone.
   */
  const location = status.location ?? null
  const onTheWay = status.events.some((event) => event.type === 'location_shared')

  return (
    <section className="flex flex-col gap-4 panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">
          {t('status.ticketNo', { ticketNo: status.ticketNo })}
        </h1>
        <StatusBadge className="px-3 text-sm" status={status.status} />
      </div>

      <dl className="flex flex-col gap-1 text-sm text-slate-300">
        <div>
          <dt className="inline text-slate-400">{t('status.reportedAtLabel')} </dt>
          <dd className="inline">{format(status.reportedAt)}</dd>
        </div>
        {/* An acknowledged ticket names the time of the feedback, not the deadline (WP-M46-04). */}
        {feedbackAt === null ? (
          <div>
            <dt className="inline text-slate-400">{t('status.deadlineLabel')} </dt>
            <dd className="inline">{format(status.deadlineAt)}</dd>
          </div>
        ) : (
          <div>
            <dt className="inline text-slate-400">{t('status.acknowledgedAtLabel')} </dt>
            <dd className="inline">{format(feedbackAt)}</dd>
          </div>
        )}
      </dl>

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">{t('status.timeline')}</h2>
        <ol className="flex flex-col gap-3">
          {status.events.map((event, index) => (
            <li
              className="flex flex-col gap-0.5 border-l-2 border-slate-700 pl-3"
              key={`${event.type}-${event.at}-${index}`}
            >
              <span className="text-sm font-medium">
                {event.type === 'location_shared'
                  ? t('status.location.onTheWay')
                  : t(`status.events.${event.type}`)}
              </span>
              <time className="text-xs text-slate-400" dateTime={event.at}>
                {format(event.at)}
              </time>
            </li>
          ))}
        </ol>
      </div>

      {onTheWay ? (
        <div className="flex flex-col gap-2" data-testid="public-location">
          <h2 className="text-base font-semibold">{t('status.location.title')}</h2>

          {location === null ? (
            <p className="text-sm text-slate-400">{t('status.location.notVisible')}</p>
          ) : (
            <>
              <LocationMap
                position={location}
                tileCapability={status.tileCapability ?? null}
                withSession={false}
              />
              {location.accuracyM === null ? null : (
                <p className="text-xs text-slate-400">
                  {t('status.location.accuracy', { metres: Math.round(location.accuracyM) })}
                </p>
              )}
              <p className="text-xs text-slate-400">
                {location.visibleUntil === null
                  ? location.capturedAt === undefined
                    ? null
                    : t('status.location.sharedAt', { time: format(location.capturedAt) })
                  : t('status.location.visibleUntil', { time: format(location.visibleUntil) })}
              </p>
            </>
          )}
        </div>
      ) : null}
    </section>
  )
}

export function StatusPage() {
  const { t, i18n } = useTranslation('ticket')
  const { token: pathToken } = useParams<{ token: string }>()
  const token = pathToken ?? ''
  const tokenIsValid = qrTokenSchema.safeParse(token).success
  const status = usePublicStatus(token)
  const locale = i18n.language === 'en' ? 'en' : 'de'

  return (
    <main className="min-h-dvh bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 px-4 py-3">
        <span className="font-semibold tracking-tight">{t('common:app.title')}</span>
      </header>
      <div className="mx-auto flex max-w-xl flex-col gap-4 p-4">
        <h2 className="text-lg font-semibold">{t('status.title')}</h2>

        {!tokenIsValid ? (
          <p className="text-sm text-rose-400" role="alert">
            {t('status.errors.invalidToken')}
          </p>
        ) : null}

        {tokenIsValid && status.isPending ? (
          <p className="text-sm text-slate-400">{t('status.loading')}</p>
        ) : null}

        {tokenIsValid && status.isError ? (
          <p className="text-sm text-rose-400" role="alert">
            {t('status.errors.not_found')}
          </p>
        ) : null}

        {status.data ? <StatusDetails locale={locale} status={status.data} /> : null}
      </div>
    </main>
  )
}
