import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Link, useSearchParams } from 'react-router-dom'

import type {
  NotificationItem,
  NotificationItemCategory,
  NotificationItemListResponse,
  NotificationItemReadAllResponse,
  WebPushConfigResponse,
  WebPushSubscriptionCheckResponse,
} from '@stoerdesk/shared'

import { apiFetch } from '../../lib/api'
import { type BrowserPush, useBrowserPush } from '../../lib/web-push'
import { AdminLayout } from '../../components/admin-layout'

/** The cause of the hint of the web push; `none` means: no hint. */
type WebPushHint =
  'none' | 'not_subscribed' | 'unsupported' | 'denied' | 'not_configured' | 'not_registered'

/**
 * The cause of the hint. The state of the browser comes from the probe of
 * WP-M14-142, the state of the server from the configuration of the channel
 * and from the answer whether the server knows this device (WP-M14-144) — the
 * hint names the cause it found and stays silent while a question is open: a
 * statement about the browser that was never checked is a lie.
 */
function webPushHint(
  push: BrowserPush | null,
  serverConfigured: boolean | null,
  deviceKnown: boolean | null,
): WebPushHint {
  if (push === null || push.state === 'unknown') {
    return 'none'
  }

  if (push.state === 'subscribed') {
    return deviceKnown === false ? 'not_registered' : 'none'
  }

  if (push.state === 'unsupported') {
    return 'unsupported'
  }

  if (push.state === 'denied') {
    return 'denied'
  }

  return serverConfigured === false ? 'not_configured' : 'not_subscribed'
}

/**
 * The **readable text** of a task (`specs/10-notifications.md` §11.18,
 * ADR-0052): the interface composes it from the event type and the params of
 * the task — the API stores no translated text (§3.1). A task of a ticket names
 * the ticket, a task of the readiness the pool and the time.
 *
 * The text says what happened; the details of the task (ticket, reason, way)
 * stand in the lines below it (ADR-0068).
 */
function taskText(
  t: TFunction<'common'>,
  item: NotificationItem,
  language: string,
  statuses: Record<string, Record<string, string>>,
): string {
  const params = item.params
  const ticket = item.ticketNo ?? ''
  const object = typeof params.objectName === 'string' ? params.objectName : ''
  const pool = typeof params.poolName === 'string' ? params.poolName : ''

  switch (item.eventType) {
    case 'ticket.assigned':
      return t('inbox.task.assigned', { ticket, object })
    case 'ticket.assignment_answered': {
      const answer =
        params.answer === 'accepted' ? t('inbox.task.accepted') : t('inbox.task.declined')
      const who = typeof params.assigneeName === 'string' ? params.assigneeName : ''

      return t('inbox.task.answered', { ticket, who, answer })
    }
    case 'ticket.escalated': {
      // The escalation says where to (ADR-0068): the status change of the rule
      // „von … zu …“, else the workflow stage whose rule fired.
      const to = typeof params.toStatus === 'string' ? params.toStatus : ''
      const from = typeof params.fromStatus === 'string' ? params.fromStatus : ''
      const nameOf = (key: string): string => localName(statuses[key] ?? null, language) ?? key

      if (to !== '' && from !== '' && from !== to) {
        return t('inbox.task.statusChange', { ticket, from: nameOf(from), to: nameOf(to) })
      }

      if (to !== '') {
        return t('inbox.task.statusChangeTo', { ticket, to: nameOf(to) })
      }

      const stage = localName(item.stageNames, language)

      return stage === null
        ? t('inbox.task.escalated', { ticket, object })
        : t('inbox.task.workflowRule', { ticket, stage })
    }
    case 'ticket.resolved':
      return t('inbox.task.resolved', { ticket, object })
    case 'oncall.assigned':
      return t('inbox.task.oncallAssigned', { pool })
    case 'oncall.swap_requested':
      return t('inbox.task.swapRequested', { pool })
    case 'oncall.unconfirmed_reminder':
      return t('inbox.task.unconfirmed', { pool })
    case 'oncall.released': {
      // The release of a shift (`ADR-0058`): the duty of the technician is
      // gone — the shift was deleted or handed over to another technician.
      // Since ADR-0068 the message names who acted and where the shift went —
      // a technician by name or back to the pool.
      const actor = typeof params.actorName === 'string' ? params.actorName : ''
      const successor = typeof params.successorName === 'string' ? params.successorName : ''
      let cause: string

      if (params.release !== 'reassigned') {
        cause =
          actor === ''
            ? t('inbox.task.releasedDeleted')
            : t('inbox.task.releasedDeletedBy', { actor })
      } else {
        const where =
          successor !== ''
            ? t('inbox.task.releasedTo', { name: successor })
            : params.releasedToPool === true
              ? t('inbox.task.releasedToPool')
              : t('inbox.task.releasedReassigned')

        cause = actor === '' ? where : t('inbox.task.releasedBy', { cause: where, actor })
      }

      return t('inbox.task.oncallReleased', { pool, cause })
    }
    case 'notification.delivery_failed': {
      const channel = typeof params.channel === 'string' ? params.channel : ''
      const code = typeof params.code === 'string' ? params.code : ''

      return t('inbox.task.deliveryFailed', {
        channel: t(`inbox.channels.${channel}`),
        code,
      })
    }
    default:
      return t('inbox.task.unknown', { ticket })
  }
}

/** The colors of the priority badge — the same as the ticket list. */
const PRIORITY_COLORS: Record<string, string> = {
  low: 'bg-slate-900/30 text-slate-300',
  normal: 'bg-blue-900/30 text-blue-300',
  high: 'bg-amber-900/30 text-amber-300',
  critical: 'bg-rose-900/30 text-rose-300',
}

/** The mark of a delivery state in the compact line of the way. */
const DELIVERY_MARK: Record<string, string> = { SENT: '✓', FAILED: '✗', PENDING: '…' }

/** The section of a task by the day of its latest message. */
/** The kind of a task, as the filter of the server decides it (ADR-0068). */
function categoryOf(item: NotificationItem): NotificationItemCategory {
  if (item.eventType.startsWith('oncall.')) return 'oncall'
  if (item.eventType.startsWith('notification.')) return 'system'

  return item.ticketNo !== null && item.ticketNo !== '' ? 'ticket' : 'system'
}

/** The color of the kind: the border of the task and its badge. */
const CATEGORY_STYLES: Record<NotificationItemCategory, { border: string; badge: string }> = {
  ticket: { border: 'border-l-sky-500', badge: 'bg-sky-900/60 text-sky-200' },
  oncall: { border: 'border-l-violet-500', badge: 'bg-violet-900/60 text-violet-200' },
  system: { border: 'border-l-amber-500', badge: 'bg-amber-900/60 text-amber-200' },
}

type Section = 'today' | 'yesterday' | 'older'

function sectionOf(value: string, now: Date): Section {
  const day = new Date(value)
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  if (day >= start) return 'today'

  const yesterday = new Date(start)

  yesterday.setDate(start.getDate() - 1)

  return day >= yesterday ? 'yesterday' : 'older'
}

/** A string param of a task, or nothing. */
function stringParam(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

/** A name of a configured map per locale: the language, else German, else any. */
function localName(names: Record<string, string> | null, language: string): string | null {
  if (names === null) return null

  return names[language] ?? names.de ?? Object.values(names)[0] ?? null
}

/** The reason why the user got the task — the target of the escalation action. */
function reasonOf(t: TFunction<'common'>, item: NotificationItem): string | null {
  const kind = item.params.targetKind
  const name = typeof item.params.targetName === 'string' ? item.params.targetName : ''

  if (kind === 'pool') return t('inbox.reason.pool', { name })
  if (kind === 'user') return t('inbox.reason.user')
  if (kind === 'assigned') return t('inbox.reason.assigned')
  if (kind === 'assigner') return t('inbox.reason.assigner')

  return null
}

const PAGE_SIZE = 50

/**
 * The inbox of the user (`specs/10-notifications.md` §11.18, ADR-0052,
 * ADR-0068): a **notification system**, not a log. One entry per message — a
 * message that reaches the user over three channels, three actions or again
 * later is one entry that counts its messages and moves to the top.
 *
 * An entry says what the user needs to act: the ticket as it stands now
 * (priority, status, object, location, short text), the escalation stage, why
 * the user got it (the target of the action), the user group it came through
 * and a compact line of the way (channel ✓/✗). A task of a finished ticket is
 * shown as done and no longer counts.
 *
 * Opening an entry marks it as read; „mark all as read“ clears the inbox. The
 * entries are grouped by today, yesterday and older and filtered by kind and
 * by user group; „load more“ pages further back.
 *
 * The page never shows a contact of a reporter and never a photo (§11.5).
 *
 * While this browser receives no push message the page names the cause and
 * the setup page of the settings menu (WP-M14-128, WP-M14-143) — it only links
 * there, registering this browser stays the card of WP-M14-126a. The hint sits
 * at the top of the page, right under the heading, so a channel problem is
 * never below the fold; a server without VAPID keys names its message itself
 * as the link to the setup guide at `/help/web-push`.
 */
export function InboxPage() {
  const { t, i18n } = useTranslation('common')
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const [limit, setLimit] = useState(PAGE_SIZE)
  const [acknowledging, setAcknowledging] = useState<ReadonlySet<string>>(new Set())

  // The filters of the own inbox live in the URL, so a filtered view can be
  // shared: only the open tasks, the kind and the user group.
  const unread = searchParams.get('unread') === 'true'
  const categoryParam = searchParams.get('category') ?? ''
  const category: NotificationItemCategory | '' =
    categoryParam === 'ticket' || categoryParam === 'oncall' || categoryParam === 'system'
      ? categoryParam
      : ''
  const groupId = searchParams.get('group') ?? ''

  function updateFilter(key: string, value: string, active: boolean) {
    const next = new URLSearchParams(searchParams)

    if (value === '' || !active) {
      next.delete(key)
    } else {
      next.set(key, value)
    }

    setLimit(PAGE_SIZE)
    setSearchParams(next)
  }

  const query = new URLSearchParams({ limit: String(limit) })

  if (unread) query.set('unread', 'true')
  if (category !== '') query.set('category', category)
  if (groupId !== '') query.set('groupId', groupId)

  const items = useQuery({
    queryKey: ['notification-items', limit, unread, category, groupId],
    queryFn: () =>
      apiFetch<NotificationItemListResponse>(`/v1/notifications/items?${query.toString()}`),
    // An alarm must appear without a reload: the inbox asks again every half
    // minute, like the bell of the shell.
    refetchInterval: 30_000,
    retry: false,
    placeholderData: (previous) => previous,
  })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['notification-items'] })
    void queryClient.invalidateQueries({ queryKey: ['notification-unread-count'] })
  }

  const markRead = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ id: string; readAt: string | null }>(`/v1/notifications/items/${id}/read`, {
        method: 'PATCH',
      }),
    // Every row keeps its own pending state, so a slow receipt for one task
    // never blocks the quittature of the next one — an alarm is quit quickly.
    onMutate: (id: string) => {
      setAcknowledging((previous) => new Set(previous).add(id))
    },
    onSuccess: invalidate,
    onSettled: (_data, _error, id: string) => {
      setAcknowledging((previous) => {
        const next = new Set(previous)
        next.delete(id)

        return next
      })
    },
  })

  const markAllRead = useMutation({
    mutationFn: () =>
      apiFetch<NotificationItemReadAllResponse>('/v1/notifications/items/read-all', {
        method: 'POST',
      }),
    onSuccess: invalidate,
  })

  // The office asked: an inbox whose browser receives no push message names the
  // way there (WP-M14-128). The card of WP-M14-126a on `/settings/notifications`
  // owns the subscribe action; the inbox only links to it. The question goes to
  // the browser itself (WP-M14-142) and to the configuration of the channel —
  // a pending or failed question shows no hint, the inbox never blocks on the
  // state of the channel.
  const { push } = useBrowserPush()

  const webPush = useQuery({
    queryKey: ['webpush-config'],
    queryFn: () => apiFetch<WebPushConfigResponse>('/v1/notifications/accounts/webpush'),
    retry: false,
  })

  const serverConfigured = webPush.isSuccess ? (webPush.data?.publicKey ?? '') !== '' : null

  // Does the server know the device of this browser? The browser knows its own
  // subscription, the server knows its rows — only both together say whether a
  // push message can arrive (WP-M14-144). The endpoint travels in the body and
  // never in the answer.
  const device = useQuery({
    queryKey: ['webpush-device', push?.endpoint ?? ''],
    queryFn: () =>
      apiFetch<WebPushSubscriptionCheckResponse>('/v1/notifications/accounts/webpush/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ endpoint: push?.endpoint }),
      }),
    enabled: push !== null && push.endpoint !== null,
    retry: false,
  })

  const deviceKnown =
    device.isSuccess && typeof device.data.registered === 'boolean' ? device.data.registered : null

  const hint = webPushHint(push, serverConfigured, deviceKnown)

  const hintTexts = {
    not_subscribed: t('inbox.webpush.hint'),
    unsupported: t('inbox.webpush.unsupported'),
    denied: t('inbox.webpush.denied'),
    not_configured: t('inbox.webpush.notConfigured'),
    not_registered: t('inbox.webpush.notRegistered'),
  }

  /** The time of the task in the language of the interface, not the browser. */
  const timeOf = (value: string): string =>
    new Date(value).toLocaleString(i18n.language, { dateStyle: 'short', timeStyle: 'short' })

  /** The link of the task: into the ticket or into the readiness. */
  const linkOf = (item: NotificationItem): string | null => {
    // A failed delivery is a problem of the channel: its text leads to the
    // page of the delivery, filtered to the failed attempts of the channel;
    // the ticket of the failed message has a link of its own (ADR-0068).
    if (item.eventType === 'notification.delivery_failed') {
      const filter = new URLSearchParams({ state: 'FAILED' })

      if (typeof item.params.channel === 'string' && item.params.channel !== '') {
        filter.set('channel', item.params.channel)
      }

      return `/admin/delivery?${filter.toString()}`
    }

    if (item.ticketNo !== null && item.ticketNo !== '') {
      return `/tickets/${encodeURIComponent(item.ticketNo)}`
    }

    if (item.shiftId !== null && item.shiftId !== '') {
      return '/oncall'
    }

    return null
  }

  const tasks = items.data?.items ?? []
  const groups = items.data?.groups ?? []
  const hasMore = items.data?.hasMore === true
  const statuses = items.data?.statuses ?? {}
  const now = new Date()
  const sectionsOf = (list: NotificationItem[]): { key: Section; tasks: NotificationItem[] }[] => {
    const result: { key: Section; tasks: NotificationItem[] }[] = []

    for (const item of list) {
      const key = sectionOf(item.lastAt, now)
      const last = result[result.length - 1]

      if (last?.key === key) {
        last.tasks.push(item)
      } else {
        result.push({ key, tasks: [item] })
      }
    }

    return result
  }

  // The addressee is first of all a receiver of disturbance tickets: the tasks of
  // the system (failed deliveries) stand apart in a block of their own.
  const blocks = [
    { key: 'main', sections: sectionsOf(tasks.filter((item) => categoryOf(item) !== 'system')) },
    { key: 'system', sections: sectionsOf(tasks.filter((item) => categoryOf(item) === 'system')) },
  ].filter((block) => block.sections.length > 0)

  const selectClass =
    'rounded border border-slate-700 bg-slate-800 px-2 py-1 text-sm text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400'

  return (
    <AdminLayout className="mx-auto w-full max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">{t('inbox.title')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="inline-flex min-h-11 items-center rounded border border-sky-600/60 px-3 text-sm text-sky-200 hover:bg-sky-950/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-progress disabled:opacity-60"
            disabled={markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
            type="button"
          >
            {t('inbox.markAllRead')}
          </button>
          <Link
            className="inline-flex min-h-11 items-center rounded bg-slate-800 px-3 text-sm hover:bg-slate-700"
            to="/"
          >
            {t('back')}
          </Link>
        </div>
      </div>

      {hint !== 'none' ? (
        <p className="mt-4 flex flex-col gap-1">
          {hint === 'not_configured' ? (
            <Link
              className="text-sm text-amber-400 underline hover:text-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              to="/help/web-push"
            >
              {hintTexts[hint]}
            </Link>
          ) : (
            <span className="text-sm text-slate-400">{hintTexts[hint]}</span>
          )}
          <Link
            className="mt-1 inline-flex min-h-11 items-center rounded-lg border border-slate-600 px-3 text-sm text-sky-300 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            to="/settings/notifications"
          >
            {t('inbox.webpush.setup')}
          </Link>
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="flex w-fit items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm">
          <input
            checked={unread}
            onChange={(event) => updateFilter('unread', 'true', event.target.checked)}
            type="checkbox"
          />
          {t('inbox.openOnly')}
        </label>

        <label className="flex items-center gap-2">
          <span className="text-sm text-slate-400">{t('inbox.category.label')}</span>
          <select
            className={selectClass}
            onChange={(event) => updateFilter('category', event.target.value, true)}
            value={category}
          >
            <option value="">{t('inbox.category.all')}</option>
            <option value="ticket">{t('inbox.category.ticket')}</option>
            <option value="oncall">{t('inbox.category.oncall')}</option>
            <option value="system">{t('inbox.category.system')}</option>
          </select>
        </label>

        {groups.length > 0 || groupId !== '' ? (
          <label className="flex items-center gap-2">
            <span className="text-sm text-slate-400">{t('inbox.groupFilter.label')}</span>
            <select
              className={selectClass}
              onChange={(event) => updateFilter('group', event.target.value, true)}
              value={groupId}
            >
              <option value="">{t('inbox.groupFilter.all')}</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {markRead.isError || markAllRead.isError ? (
        <p className="mt-4 text-sm text-rose-400" role="alert">
          {t('inbox.acknowledgeError')}
        </p>
      ) : null}

      {items.isPending ? <p className="mt-4 text-slate-400">{t('auth.loading')}</p> : null}

      {items.isError ? (
        <p className="mt-4 text-sm text-rose-400" role="alert">
          {t('inbox.error')}
        </p>
      ) : null}

      {items.isSuccess && tasks.length === 0 ? (
        <p className="mt-4 text-slate-400">{t('inbox.empty')}</p>
      ) : null}

      {blocks.map((block) => (
        <div
          className={block.key === 'system' ? 'mt-8 border-t-2 border-amber-600/50 pt-2' : ''}
          key={block.key}
        >
          {block.key === 'system' ? (
            <h2 className="text-sm font-semibold text-amber-300">
              {t('inbox.category.systemHeading')}
            </h2>
          ) : null}
          {block.sections.map((section) => (
            <section className="mt-4" key={section.key}>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {t(`inbox.sections.${section.key}`)}
              </h2>
              <ul className="mt-2 flex flex-col gap-2">
                {section.tasks.map((item) => {
                  const link = linkOf(item)
                  const category = categoryOf(item)
                  const isSystem = category === 'system'
                  const pending = acknowledging.has(item.id)
                  const text = taskText(t, item, i18n.language, statuses)
                  const ticket = isSystem ? null : item.ticket
                  const done = ticket?.terminal === true
                  const open = item.readAt === null && !done
                  const reason = reasonOf(t, item)
                  const stage = localName(item.stageNames, i18n.language)
                  const statusName =
                    ticket === null
                      ? null
                      : (localName(ticket.statusNames, i18n.language) ?? ticket.status)
                  const occurrences = item.occurrences
                  const deliveries = item.deliveries
                  const lastAt = item.lastAt
                  // The object of the ticket as it stands now — or, when the ticket
                  // is gone, the object the message named when it was sent.
                  const objectLine = [
                    ticket?.objectName ?? stringParam(item.params.objectName),
                    ticket?.objectLocation ?? stringParam(item.params.objectLocation),
                  ]
                    .filter((part) => part !== null && part !== '')
                    .join(' · ')

                  return (
                    <li
                      className={`flex flex-col gap-1 rounded-xl border border-l-4 ${CATEGORY_STYLES[category].border} p-3 text-left transition-colors ${
                        open
                          ? 'border-slate-700 bg-slate-900/60 ring-1 ring-sky-500/30'
                          : 'border-slate-800 bg-slate-900/30'
                      } ${done ? 'opacity-70' : ''}`}
                      key={item.id}
                    >
                      <span className="flex flex-wrap items-baseline gap-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_STYLES[category].badge}`}
                        >
                          {t('inbox.category.badge', {
                            name: t(`inbox.category.name.${category}`),
                          })}
                        </span>
                        {ticket !== null ? (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_COLORS[ticket.priority] ?? PRIORITY_COLORS.low}`}
                          >
                            {t(`priority.${ticket.priority}`, {
                              ns: 'ticket',
                              defaultValue: ticket.priority,
                            })}
                          </span>
                        ) : null}
                        {link === null ? (
                          <span className="font-medium text-slate-100">{text}</span>
                        ) : (
                          <Link
                            className="font-medium text-sky-300 underline decoration-sky-500/50 underline-offset-2 hover:text-sky-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                            onClick={() => {
                              // Opening the task is reading it.
                              if (item.readAt === null) markRead.mutate(item.id)
                            }}
                            to={link}
                          >
                            {text}
                          </Link>
                        )}
                        <span className="text-xs text-slate-400">{timeOf(lastAt)}</span>
                        {occurrences > 1 ? (
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                            {t('inbox.occurrences', { count: occurrences })} ·{' '}
                            {t('inbox.firstAt', { time: timeOf(item.createdAt) })}
                          </span>
                        ) : null}
                        {done ? (
                          <span className="text-xs text-emerald-300">{t('inbox.done')}</span>
                        ) : open ? (
                          <span className="text-xs text-sky-300">{t('inbox.unread')}</span>
                        ) : null}
                      </span>

                      {!isSystem && (ticket !== null || item.ticketNo !== null) ? (
                        <span className="flex flex-wrap items-baseline gap-x-2 text-sm text-slate-300">
                          {item.ticketNo !== null && item.ticketNo !== '' ? (
                            <Link
                              className="font-mono text-sky-300 underline decoration-sky-500/50 underline-offset-2 hover:text-sky-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                              to={`/tickets/${encodeURIComponent(item.ticketNo)}`}
                            >
                              {item.ticketNo}
                            </Link>
                          ) : null}
                          {objectLine !== '' ? <span>{objectLine}</span> : null}
                        </span>
                      ) : null}

                      {ticket?.shortText ? (
                        <span className="line-clamp-2 text-sm text-slate-400">
                          {ticket.shortText}
                        </span>
                      ) : null}

                      <span className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        {statusName !== null ? (
                          <span
                            className="rounded-full border px-2 py-0.5 text-slate-200"
                            style={
                              ticket?.statusColor?.startsWith('#') === true
                                ? { borderColor: ticket.statusColor }
                                : undefined
                            }
                          >
                            {statusName}
                          </span>
                        ) : null}
                        {stage !== null ? <span>{t('inbox.stage', { stage })}</span> : null}
                        {reason !== null ? <span>{reason}</span> : null}
                        {/* The pool is built on its user group: the entry names the pool
                            and not the group a second time (ADR-0068). */}
                      </span>

                      {!isSystem && deliveries.length > 0 ? (
                        <span className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{t('inbox.deliveryLabel')}:</span>
                          {deliveries.map((delivery) => (
                            <span
                              className={
                                delivery.state === 'FAILED'
                                  ? 'text-rose-400'
                                  : delivery.state === 'SENT'
                                    ? 'text-emerald-400'
                                    : 'text-slate-400'
                              }
                              key={delivery.channel}
                              title={t(`inbox.deliveryState.${delivery.state}`)}
                            >
                              {t(`inbox.channel.${delivery.channel}`, {
                                defaultValue: delivery.channel,
                              })}{' '}
                              {DELIVERY_MARK[delivery.state] ?? ''}
                            </span>
                          ))}
                        </span>
                      ) : null}

                      {open ? (
                        <button
                          className="mt-1 inline-flex min-h-11 items-center self-start rounded-lg border border-sky-600/60 px-3 text-sm text-sky-200 hover:bg-sky-950/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-progress disabled:opacity-60"
                          disabled={pending}
                          onClick={() => markRead.mutate(item.id)}
                          type="button"
                        >
                          {t('inbox.acknowledge')}
                        </button>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      ))}

      {hasMore ? (
        <button
          className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-slate-600 px-3 text-sm text-slate-200 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          onClick={() => setLimit((previous) => previous + PAGE_SIZE)}
          type="button"
        >
          {t('inbox.loadMore')}
        </button>
      ) : null}
    </AdminLayout>
  )
}
