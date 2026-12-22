import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { CustomerObject, CustomerTicketDetail, CustomerTicketSummary } from '@stoerdesk/shared'

import { ApiError, apiFetch } from '../../lib/api'
import { useMe } from '../../auth/usePermission'
import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'
import { StatusBadge } from '../../components/status-badge'

/**
 * The portal of the customer (`specs/19-customer-portal.md` §19.5, ADR-0053):
 * his own open tickets and the detail of one of them.
 *
 * The page lies outside the shell of the app — a customer never sees the menu
 * of the office and never sees the data of another customer.
 */

interface TicketListAnswer {
  tickets: CustomerTicketSummary[]
}

type TicketDetailAnswer = CustomerTicketDetail

interface ObjectListAnswer {
  objects: CustomerObject[]
}

function formatDate(value: string, locale: string): string {
  return new Date(value).toLocaleString(locale)
}

/**
 * The portal of a switched-off installation (§19.13, ADR-0062): the customer
 * sees a clear notice instead of an empty list.
 */
function portalNotice(t: TFunction<'customer'>, error: unknown): string {
  const code =
    error instanceof ApiError && error.code === 'customer_portal_disabled'
      ? 'customer_portal_disabled'
      : 'internal_error'

  return t(`auth.errors.${code}`)
}

export function PortalTicketsPage() {
  const { t, i18n } = useTranslation('customer')
  const me = useMe()

  const ticketsQuery = useQuery({
    queryKey: ['customer', 'tickets'],
    queryFn: () => apiFetch<TicketListAnswer>('/v1/customer/tickets'),
    retry: false,
  })

  const objectsQuery = useQuery({
    queryKey: ['customer', 'objects'],
    queryFn: () => apiFetch<ObjectListAnswer>('/v1/customer/objects'),
    retry: false,
  })

  const tickets = ticketsQuery.data?.tickets ?? []
  const objects = objectsQuery.data?.objects ?? []
  const navigate = useNavigate()

  // Without a session the portal has nothing to show — the customer signs in
  // at the portal (§19.3).
  useEffect(() => {
    if (me.isError) {
      navigate('/portal/auth', { replace: true })
    }
  }, [me.isError, navigate])

  // ADR-0061: the open tickets come first, the closed ones below them. Exactly
  // one open ticket opens its detail directly — the customer does not have to
  // click his way to the one thing that is open.
  const openTickets = tickets.filter((ticket) => ticket.open)
  const closedTickets = tickets.filter((ticket) => !ticket.open)
  const singleOpen = openTickets.length === 1 ? openTickets[0] : undefined

  useEffect(() => {
    if (singleOpen !== undefined) {
      navigate(`/portal/tickets/${singleOpen.ticketNo}`, { replace: true })
    }
  }, [singleOpen, navigate])

  // A switched-off portal is a state of the installation, not an error: the
  // page shows the notice alone, without list headings (WP-M46-06).
  const portalOff =
    ticketsQuery.error instanceof ApiError && ticketsQuery.error.code === 'customer_portal_disabled'

  if (portalOff) {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 p-6">
        <h1 className="text-2xl font-semibold">{t('portal.title')}</h1>
        <p className="text-sm text-slate-400" data-testid="portal-disabled" role="status">
          {t('portal.disabled')}
        </p>
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1">
          <h1 className="text-2xl font-semibold">{t('portal.title')}</h1>
          <HelpPopover
            className={helpTriggerClass}
            topic={t('portal.title')}
            text={[t('portal.hint'), t('portal.addressHint')].join('\n\n')}
          />
        </div>
      </div>

      {ticketsQuery.isError ? (
        <p className="text-sm text-red-400" role="alert">
          {portalNotice(t, ticketsQuery.error)}
        </p>
      ) : null}

      {ticketsQuery.isPending ? <p className="text-sm">{t('portal.loading')}</p> : null}

      {openTickets.length > 0 ? (
        <section className="flex flex-col gap-2 panel p-4">
          <h2 className="text-lg font-semibold">{t('portal.open')}</h2>
          {openTickets.map((ticket) => (
            <Link
              key={ticket.ticketNo}
              to={`/portal/tickets/${ticket.ticketNo}`}
              className="flex flex-col gap-1 panel-inset p-3"
            >
              <span className="text-sm font-medium">
                {`${ticket.ticketNo} — ${ticket.objectName}`}
              </span>
              <span className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <StatusBadge size="sm" status={ticket.status} />
                {formatDate(ticket.reportedAt, i18n.language)}
              </span>
            </Link>
          ))}
        </section>
      ) : null}

      {closedTickets.length > 0 ? (
        <section className="flex flex-col gap-2 panel p-4">
          <h2 className="text-lg font-semibold">{t('portal.closed')}</h2>
          {closedTickets.map((ticket) => (
            <Link
              key={ticket.ticketNo}
              to={`/portal/tickets/${ticket.ticketNo}`}
              className="flex flex-col gap-1 panel-inset p-3"
            >
              <span className="text-sm font-medium">
                {`${ticket.ticketNo} — ${ticket.objectName}`}
              </span>
              <span className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <StatusBadge size="sm" status={ticket.status} />
                {formatDate(ticket.reportedAt, i18n.language)}
              </span>
            </Link>
          ))}
        </section>
      ) : null}

      {!ticketsQuery.isPending && tickets.length === 0 ? (
        <p className="text-sm text-slate-400">{t('portal.empty')}</p>
      ) : null}

      <section className="flex flex-col gap-2 panel p-4">
        <h2 className="text-lg font-semibold">{t('portal.objects')}</h2>
        {objects.map((object) => (
          <span key={object.objectNo} className="text-sm text-slate-300">
            {`${object.objectNo} — ${object.name}`}
          </span>
        ))}
      </section>
    </main>
  )
}

export function PortalTicketPage() {
  const { t, i18n } = useTranslation('customer')
  const { ticketNo } = useParams()
  const navigate = useNavigate()
  const me = useMe()

  useEffect(() => {
    if (me.isError) {
      navigate('/portal/auth', { replace: true })
    }
  }, [me.isError, navigate])
  const queryClient = useQueryClient()

  const ticketQuery = useQuery({
    queryKey: ['customer', 'ticket', ticketNo],
    queryFn: () => apiFetch<TicketDetailAnswer>(`/v1/customer/tickets/${ticketNo ?? ''}`),
    enabled: ticketNo !== undefined,
    retry: false,
  })

  const ticket = ticketQuery.data

  // §19.6: the customer decides himself about the messages about his ticket.
  const notifications = useMutation({
    mutationFn: (emailNotifications: boolean) =>
      apiFetch<unknown>(`/v1/customer/tickets/${ticketNo ?? ''}/notifications`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ emailNotifications }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer', 'ticket', ticketNo] })
      void queryClient.invalidateQueries({ queryKey: ['customer', 'tickets'] })
    },
  })

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-4 p-6">
      <Link to="/portal" className="back-link">
        {t('portal.ticket.back')}
      </Link>

      {ticketQuery.isError ? (
        <p className="text-sm text-red-400" role="alert">
          {portalNotice(t, ticketQuery.error)}
        </p>
      ) : null}

      {ticket !== undefined ? (
        <>
          <h1 className="text-2xl font-semibold">{`${ticket.ticketNo} — ${ticket.objectName}`}</h1>

          <dl className="flex flex-col gap-1 panel p-4 text-sm">
            <div className="flex gap-2">
              <dt className="text-slate-400">{t('portal.ticket.status')}</dt>
              <dd>
                <StatusBadge size="sm" status={ticket.status} />
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-slate-400">{t('portal.ticket.priority')}</dt>
              <dd>{t(`ticket:priority.${ticket.priority}`, { defaultValue: ticket.priority })}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-slate-400">{t('portal.ticket.reportedAt')}</dt>
              <dd>{formatDate(ticket.reportedAt, i18n.language)}</dd>
            </div>
          </dl>

          {ticket.description !== null ? <p className="text-sm">{ticket.description}</p> : null}

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={ticket.emailNotifications}
              disabled={notifications.isPending}
              onChange={(event) => notifications.mutate(event.target.checked)}
            />
            <span>{t('portal.ticket.emailNotifications')}</span>
          </label>

          <section className="flex flex-col gap-2 panel p-4">
            <h2 className="text-lg font-semibold">{t('portal.ticket.history')}</h2>
            {ticket.events.map((event, index) => (
              <div key={`${event.at}-${index}`} className="flex flex-col gap-0.5">
                <span className="text-xs text-slate-400">
                  {formatDate(event.at, i18n.language)}
                </span>
                <span className="text-sm">{event.text}</span>
              </div>
            ))}
          </section>
        </>
      ) : null}
    </main>
  )
}
