import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AUDIT_SOURCES, type AuditEntry, type AuditListResponse } from '@stoerdesk/shared'

import { usePermission } from '../auth/usePermission'
import { ApiError, apiFetch } from '../lib/api'
import { CopyEntryButton } from './copy-entry-button'
import { HelpPopover } from '../components/help-popover'
import { helpTriggerClass } from '../components/help-trigger'

/**
 * The protocol of the instance — „Protokoll (Log)“ (ADR-0071,
 * `specs/14-nfr.md` §15.4): who did what and when, in one list, newest first.
 * The changes of the administration with the values before and after, the
 * sign-ins with their address, the events of the tickets and of the readiness,
 * the purges, the escalation firings, the BMAcloud sync and the updates. The
 * filters live in the URL, so a filtered view can be shared. Guarded by
 * `audit.read`; the server guard is the enforcement point.
 */

const PAGE_SIZE = 100

function errorCode(error: unknown): string {
  return error instanceof ApiError ? (error.code ?? 'unknown') : 'unknown'
}

/** A date of the filter (`YYYY-MM-DD`) as the start or the end of that day. */
function dayBound(value: string, end: boolean): string | undefined {
  if (value === '') return undefined
  const date = new Date(`${value}T${end ? '23:59:59.999' : '00:00:00.000'}`)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

function show(value: unknown): string {
  if (value === undefined || value === null || value === '') return '—'
  return typeof value === 'string' ? value : JSON.stringify(value)
}

export function AuditPage() {
  const { t, i18n } = useTranslation('settings')
  const mayRead = usePermission('audit.read')
  const [searchParams, setSearchParams] = useSearchParams()
  const [open, setOpen] = useState<string | null>(null)
  const [search, setSearch] = useState(searchParams.get('q') ?? '')

  const filter = {
    source: searchParams.get('source') ?? '',
    userId: searchParams.get('userId') ?? '',
    from: searchParams.get('from') ?? '',
    to: searchParams.get('to') ?? '',
    q: searchParams.get('q') ?? '',
  }

  function updateFilter(key: keyof typeof filter, value: string) {
    const next = new URLSearchParams(searchParams)
    if (value === '') next.delete(key)
    else next.set(key, value)
    setSearchParams(next)
  }

  const protocol = useInfiniteQuery({
    queryKey: ['audit', filter],
    initialPageParam: '',
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ limit: String(PAGE_SIZE) })
      if (filter.source !== '') query.set('source', filter.source)
      if (filter.userId !== '') query.set('userId', filter.userId)
      const from = dayBound(filter.from, false)
      const to = dayBound(filter.to, true)
      if (from !== undefined) query.set('from', from)
      if (to !== undefined) query.set('to', to)
      if (filter.q !== '') query.set('q', filter.q)
      if (pageParam !== '') query.set('before', pageParam)

      return apiFetch<AuditListResponse>(`/v1/audit?${query.toString()}`)
    },
    getNextPageParam: (last) => (last.hasMore ? (last.entries.at(-1)?.at ?? undefined) : undefined),
    enabled: mayRead,
    retry: false,
  })

  const entries = protocol.data?.pages.flatMap((page) => page.entries) ?? []
  const users = protocol.data?.pages[0]?.users ?? []

  const timeOf = (value: string) =>
    new Date(value).toLocaleString(i18n.language, {
      dateStyle: 'short',
      timeStyle: 'medium',
    })

  const actionOf = (entry: AuditEntry): string => {
    if (entry.source === 'ticket') {
      return t(`ticket:status.events.${entry.action}`, { defaultValue: entry.action })
    }

    return t(`admin.audit.actions.${entry.action.replace(/\./g, '_')}`, {
      defaultValue: entry.action,
    })
  }

  const areaOf = (entry: AuditEntry): string =>
    t(`admin.audit.areas.${entry.area}`, { defaultValue: entry.area })

  const outcomeClass: Record<AuditEntry['outcome'], string> = {
    ok: 'text-emerald-300',
    denied: 'text-amber-300',
    failed: 'text-rose-300',
  }

  return (
    <section className="page-stack">
      <Link
        className="back-link"
        to="/settings"
      >
        {t('admin.back')}
      </Link>
      <div className="flex items-center gap-1">
        <h1 className="text-2xl font-semibold">{t('admin.audit.title')}</h1>
        <HelpPopover
          className={helpTriggerClass}
          topic={t('admin.audit.title')}
          text={t('admin.audit.lead')}
        />
      </div>

      {!mayRead ? (
        <p className="text-sm text-rose-400" role="alert">
          {t('admin.audit.forbidden')}
        </p>
      ) : (
        <>
          <form
            className="flex flex-wrap items-end gap-3 panel p-4"
            onSubmit={(event) => {
              event.preventDefault()
              updateFilter('q', search.trim())
            }}
          >
            <label className="flex flex-col gap-1 text-sm">
              {t('admin.audit.filter.source')}
              <select
                className="min-h-11 rounded bg-slate-900 p-2 text-slate-100"
                value={filter.source}
                onChange={(event) => updateFilter('source', event.target.value)}
              >
                <option value="">{t('admin.audit.filter.all')}</option>
                {AUDIT_SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {t(`admin.audit.sources.${source}`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm">
              {t('admin.audit.filter.user')}
              <select
                className="min-h-11 max-w-64 rounded bg-slate-900 p-2 text-slate-100"
                value={filter.userId}
                onChange={(event) => updateFilter('userId', event.target.value)}
              >
                <option value="">{t('admin.audit.filter.all')}</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm">
              {t('admin.audit.filter.from')}
              <input
                className="min-h-11 rounded bg-slate-900 p-2 text-slate-100"
                type="date"
                value={filter.from}
                onChange={(event) => updateFilter('from', event.target.value)}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              {t('admin.audit.filter.to')}
              <input
                className="min-h-11 rounded bg-slate-900 p-2 text-slate-100"
                type="date"
                value={filter.to}
                onChange={(event) => updateFilter('to', event.target.value)}
              />
            </label>

            <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
              {t('admin.audit.filter.search')}
              <input
                className="min-h-11 rounded bg-slate-900 p-2 text-slate-100"
                placeholder={t('admin.audit.filter.searchPlaceholder')}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>

            <button
              className="min-h-11 rounded bg-accent-600 px-3 text-sm text-white"
              type="submit"
            >
              {t('admin.audit.filter.apply')}
            </button>
            <button
              className="min-h-11 rounded bg-slate-800 px-3 text-sm hover:bg-slate-700"
              onClick={() => {
                setSearch('')
                setSearchParams(new URLSearchParams())
              }}
              type="button"
            >
              {t('admin.audit.filter.reset')}
            </button>
          </form>

          {protocol.isError ? (
            <p className="text-sm text-rose-400" role="alert">
              {t('admin.audit.error', { code: errorCode(protocol.error) })}
            </p>
          ) : protocol.isPending ? (
            <p className="text-sm text-slate-400">{t('admin.audit.loading')}</p>
          ) : entries.length === 0 ? (
            <p className="text-sm text-slate-400">{t('admin.audit.empty')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {entries.map((entry) => {
                const key = `${entry.source}:${entry.id}`
                const expandable =
                  entry.changes.length > 0 ||
                  Object.keys(entry.details).length > 0 ||
                  entry.route !== null
                const isOpen = open === key

                return (
                  <li className="relative panel p-3 pr-28" key={key}>
                    <div className="absolute right-2 top-2">
                      <CopyEntryButton entry={entry} />
                    </div>
                    <button
                      aria-expanded={expandable ? isOpen : undefined}
                      className="flex w-full flex-col gap-1 text-left"
                      disabled={!expandable}
                      onClick={() => setOpen(isOpen ? null : key)}
                      type="button"
                    >
                      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <span className="text-xs text-slate-400">{timeOf(entry.at)}</span>
                        <span className="rounded bg-slate-800 px-1.5 text-xs text-slate-300">
                          {areaOf(entry)}
                        </span>
                        <span className="font-medium text-slate-100">{actionOf(entry)}</span>
                        {entry.target !== null ? (
                          <span className="text-slate-300">{entry.target}</span>
                        ) : null}
                        <span className={`text-xs ${outcomeClass[entry.outcome]}`}>
                          {t(`admin.audit.outcome.${entry.outcome}`)}
                          {entry.statusCode !== null && entry.outcome !== 'ok'
                            ? ` (${entry.statusCode})`
                            : ''}
                        </span>
                      </span>
                      <span className="flex flex-wrap gap-x-3 text-xs text-slate-400">
                        <span>
                          {entry.actorLabel ??
                            t(`admin.audit.actorKinds.${entry.actorKind}`, {
                              defaultValue: entry.actorKind,
                            })}
                        </span>
                        {entry.ip !== null ? (
                          <span>{t('admin.audit.ip', { ip: entry.ip })}</span>
                        ) : null}
                        {entry.changes.length > 0 ? (
                          <span>
                            {t('admin.audit.changeCount', { count: entry.changes.length })}
                          </span>
                        ) : null}
                      </span>
                    </button>

                    {isOpen ? (
                      <div className="mt-2 flex flex-col gap-2 border-t border-slate-700 pt-2 text-xs">
                        {entry.changes.length > 0 ? (
                          <table className="w-full table-fixed border-collapse">
                            <thead>
                              <tr className="text-left text-slate-400">
                                <th className="w-1/4 p-1 font-medium">{t('admin.audit.field')}</th>
                                <th className="p-1 font-medium">{t('admin.audit.before')}</th>
                                <th className="p-1 font-medium">{t('admin.audit.after')}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {entry.changes.map((change) => (
                                <tr
                                  className="border-t border-slate-800 align-top"
                                  key={change.field}
                                >
                                  <td className="break-words p-1 text-slate-300">{change.field}</td>
                                  <td className="break-words p-1 text-rose-200">
                                    {show(change.before)}
                                  </td>
                                  <td className="break-words p-1 text-emerald-200">
                                    {show(change.after)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : null}
                        {Object.keys(entry.details).length > 0 ? (
                          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                            {Object.entries(entry.details).map(([name, value]) => (
                              <div className="contents" key={name}>
                                <dt className="text-slate-400">{name}</dt>
                                <dd className="break-words text-slate-200">{show(value)}</dd>
                              </div>
                            ))}
                          </dl>
                        ) : null}
                        {entry.route !== null ? (
                          <p className="font-mono text-slate-500">
                            {entry.method} {entry.route}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}

          {protocol.hasNextPage ? (
            <button
              className="min-h-11 self-start rounded bg-slate-800 px-3 text-sm hover:bg-slate-700"
              disabled={protocol.isFetchingNextPage}
              onClick={() => void protocol.fetchNextPage()}
              type="button"
            >
              {t('admin.audit.more')}
            </button>
          ) : null}
        </>
      )}
    </section>
  )
}
