import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  LOG_LEVELS,
  LOG_METHODS,
  type LogEntry,
  type LogLevel,
  type LogListResponse,
  type LogSettings,
} from '@stoerdesk/shared'

import { usePermission } from '../auth/usePermission'
import { HelpPopover } from '../components/help-popover'
import { apiFetch } from '../lib/api'

/**
 * The audit log of the installation (ADR-0075): the filter, the level of the
 * recording and one card per entry with a button that copies the entry as JSON.
 */

type Filters = {
  level: string
  onlyLevel: string
  from: string
  to: string
  actorId: string
  method: string
  statusClass: string
  source: string
  code: string
  q: string
}

const EMPTY_FILTERS: Filters = {
  level: '',
  onlyLevel: '',
  from: '',
  to: '',
  actorId: '',
  method: '',
  statusClass: '',
  source: '',
  code: '',
  q: '',
}

const PAGE_SIZE = 50

const LEVEL_TONE: Record<LogLevel, string> = {
  error: 'bg-rose-900/60 text-rose-200',
  warn: 'bg-amber-900/60 text-amber-200',
  info: 'bg-sky-900/60 text-sky-200',
  debug: 'bg-slate-700 text-slate-200',
}

const fieldClass = 'min-h-11 rounded bg-slate-950 p-2 text-sm text-slate-100'

function toQuery(filters: Filters, before?: string): string {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) })

  for (const [key, value] of Object.entries(filters)) {
    if (value === '') continue
    // `datetime-local` has no zone; the browser zone makes it an instant.
    params.set(key, key === 'from' || key === 'to' ? new Date(value).toISOString() : value)
  }

  if (before !== undefined) params.set('before', before)

  return params.toString()
}

/**
 * Writes the text to the clipboard. `navigator.clipboard` exists only in a
 * secure context (HTTPS or localhost); an installation served over plain HTTP
 * falls back to the selection of a hidden field.
 */
async function copyText(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText !== undefined) {
    try {
      await navigator.clipboard.writeText(text)

      return
    } catch {
      // Denied or unavailable: try the selection below.
    }
  }

  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.opacity = '0'
  document.body.appendChild(field)
  field.select()

  try {
    if (!document.execCommand('copy')) throw new Error('copy refused')
  } finally {
    document.body.removeChild(field)
  }
}

function CopyButton(props: { entry: LogEntry }) {
  const { t } = useTranslation('settings')
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  async function copy() {
    try {
      await copyText(JSON.stringify(props.entry, null, 2))
      setState('copied')
    } catch {
      setState('failed')
    }

    window.setTimeout(() => setState('idle'), 2000)
  }

  return (
    <button
      aria-label={t('logs.copyLabel')}
      className="min-h-11 rounded border border-slate-500 bg-slate-800 px-3 text-xs font-medium text-slate-100 hover:bg-slate-700"
      onClick={() => void copy()}
      type="button"
    >
      {state === 'copied'
        ? t('logs.copied')
        : state === 'failed'
          ? t('logs.copyFailed')
          : t('logs.copy')}
    </button>
  )
}

function Entry(props: { entry: LogEntry }) {
  const { t } = useTranslation('settings')
  const { entry } = props
  const viaApiKey = entry.details.viaApiKey === true
  const actor = entry.actorName ?? (viaApiKey ? t('logs.entry.apiKey') : t('logs.entry.anonymous'))
  const hasDetails = Object.keys(entry.details).length > 0

  return (
    <li
      className="relative flex flex-col gap-1 rounded-lg border border-slate-800 bg-slate-900/60 p-3 pr-24"
      data-testid="log-entry"
    >
      <div className="absolute right-2 top-2">
        <CopyButton entry={entry} />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded px-2 py-0.5 font-semibold uppercase ${LEVEL_TONE[entry.level]}`}>
          {entry.level}
        </span>
        <time className="text-slate-400" dateTime={entry.createdAt}>
          {new Date(entry.createdAt).toLocaleString()}
        </time>
        <span className="text-slate-400">
          {t('logs.entry.actor')}: <span className="text-slate-200">{actor}</span>
        </span>
      </div>
      <p className="break-all font-mono text-sm">{entry.action}</p>
      <p className="flex flex-wrap gap-x-4 text-xs text-slate-400">
        {entry.status !== null ? (
          <span>
            {t('logs.entry.status')}: {entry.status}
          </span>
        ) : null}
        {entry.durationMs !== null ? (
          <span>
            {t('logs.entry.duration')}: {t('logs.entry.duration_value', { ms: entry.durationMs })}
          </span>
        ) : null}
        {entry.code !== null ? (
          <span>
            {t('logs.entry.code')}: <span className="font-mono">{entry.code}</span>
          </span>
        ) : null}
        {entry.requestId !== null ? (
          <span>
            {t('logs.entry.request')}: <span className="font-mono">{entry.requestId}</span>
          </span>
        ) : null}
      </p>
      {hasDetails ? (
        <pre
          className="overflow-x-auto text-xs text-slate-500"
          aria-label={t('logs.entry.details')}
        >
          {JSON.stringify(entry.details)}
        </pre>
      ) : null}
    </li>
  )
}

function LevelPanel(props: { mayWrite: boolean }) {
  const { t } = useTranslation('settings')
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['log-settings'],
    queryFn: () => apiFetch<LogSettings>('/v1/admin/logs/settings'),
    retry: false,
  })
  const save = useMutation({
    mutationFn: (level: LogLevel) =>
      apiFetch<LogSettings>('/v1/admin/logs/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level }),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(['log-settings'], data)
      void queryClient.invalidateQueries({ queryKey: ['logs'] })
    },
  })

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900/60 p-4">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold">{t('logs.level.heading')}</h2>
        <HelpPopover
          label={t('help:triggerFor', { name: t('logs.level.heading') })}
          text={t('logs.level.hint')}
        />
      </div>
      <select
        aria-label={t('logs.level.heading')}
        className={`${fieldClass} w-full sm:w-64`}
        disabled={!props.mayWrite || query.data === undefined || save.isPending}
        onChange={(event) => save.mutate(event.target.value as LogLevel)}
        value={query.data?.level ?? ''}
      >
        {query.data === undefined ? <option value="" /> : null}
        {LOG_LEVELS.map((level) => (
          <option key={level} value={level}>
            {t(`logs.level.${level}`)}
          </option>
        ))}
      </select>
      {!props.mayWrite ? (
        <p className="text-sm text-amber-300">{t('logs.level.readOnly')}</p>
      ) : save.isSuccess ? (
        <p className="text-sm text-emerald-300" role="status">
          {t('logs.level.saved')}
        </p>
      ) : null}
    </section>
  )
}

function Field(props: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-slate-400">
      {props.label}
      {props.children}
    </label>
  )
}

export function LogsPage() {
  const { t } = useTranslation('settings')
  const mayRead = usePermission('log.read')
  const mayWrite = usePermission('log.write')
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)

  const set = (key: keyof Filters) => (value: string) =>
    setFilters((current) => ({ ...current, [key]: value }))

  const actors = useQuery({
    queryKey: ['log-actors'],
    queryFn: () => apiFetch<{ actors: { id: string; name: string }[] }>('/v1/admin/logs/actors'),
    enabled: mayRead,
    retry: false,
  })

  const sources = useQuery({
    queryKey: ['log-sources'],
    queryFn: () => apiFetch<{ sources: string[] }>('/v1/admin/logs/sources'),
    enabled: mayRead,
    retry: false,
  })

  const logs = useInfiniteQuery({
    queryKey: ['logs', filters],
    queryFn: ({ pageParam }) =>
      apiFetch<LogListResponse>(`/v1/admin/logs?${toQuery(filters, pageParam)}`),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: mayRead,
    retry: false,
  })

  const entries = logs.data?.pages.flatMap((page) => page.entries) ?? []

  const levelSelect = (key: 'level' | 'onlyLevel') => (
    <select
      className={fieldClass}
      onChange={(event) => set(key)(event.target.value)}
      value={filters[key]}
    >
      <option value="">{t('logs.filter.any')}</option>
      {LOG_LEVELS.map((level) => (
        <option key={level} value={level}>
          {t(`logs.level.${level}`)}
        </option>
      ))}
    </select>
  )

  return (
    <section className="flex flex-col gap-4">
      <Link
        className="inline-flex min-h-11 items-center self-start rounded bg-slate-800 px-3 text-sm hover:bg-slate-700"
        to="/settings"
      >
        {t('logs.back')}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{t('logs.title')}</h1>
      </div>

      {!mayRead ? (
        <p className="text-sm text-rose-400" role="alert">
          {t('logs.forbidden')}
        </p>
      ) : (
        <>
          <LevelPanel mayWrite={mayWrite} />

          <section
            aria-label={t('logs.filter.heading')}
            className="grid gap-3 rounded-xl border border-slate-700 bg-slate-900/60 p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <Field label={t('logs.filter.level')}>{levelSelect('level')}</Field>
            <Field label={t('logs.filter.onlyLevel')}>{levelSelect('onlyLevel')}</Field>
            <Field label={t('logs.filter.from')}>
              <input
                className={fieldClass}
                onChange={(event) => set('from')(event.target.value)}
                type="datetime-local"
                value={filters.from}
              />
            </Field>
            <Field label={t('logs.filter.to')}>
              <input
                className={fieldClass}
                onChange={(event) => set('to')(event.target.value)}
                type="datetime-local"
                value={filters.to}
              />
            </Field>
            <Field label={t('logs.filter.actor')}>
              <select
                className={fieldClass}
                onChange={(event) => set('actorId')(event.target.value)}
                value={filters.actorId}
              >
                <option value="">{t('logs.filter.any')}</option>
                {(actors.data?.actors ?? []).map((actor) => (
                  <option key={actor.id} value={actor.id}>
                    {actor.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('logs.filter.method')}>
              <select
                className={fieldClass}
                onChange={(event) => set('method')(event.target.value)}
                value={filters.method}
              >
                <option value="">{t('logs.filter.any')}</option>
                {LOG_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('logs.filter.statusClass')}>
              <select
                className={fieldClass}
                onChange={(event) => set('statusClass')(event.target.value)}
                value={filters.statusClass}
              >
                <option value="">{t('logs.filter.any')}</option>
                {(['2', '3', '4', '5'] as const).map((value) => (
                  <option key={value} value={value}>
                    {t(`logs.filter.status${value}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('logs.filter.code')}>
              <input
                className={fieldClass}
                onChange={(event) => set('code')(event.target.value)}
                value={filters.code}
              />
            </Field>
            <Field label={t('logs.filter.source')}>
              <select
                className={fieldClass}
                onChange={(event) => set('source')(event.target.value)}
                value={filters.source}
              >
                <option value="">{t('logs.filter.any')}</option>
                {(sources.data?.sources ?? []).map((source) => (
                  <option key={source} value={source}>
                    {source}
                  </option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label={t('logs.filter.search')}>
                <input
                  className={`${fieldClass} w-full`}
                  onChange={(event) => set('q')(event.target.value)}
                  type="search"
                  value={filters.q}
                />
              </Field>
            </div>
            <div className="flex items-end">
              <button
                className="min-h-11 rounded border border-slate-600 px-3 text-sm hover:bg-slate-800"
                onClick={() => setFilters(EMPTY_FILTERS)}
                type="button"
              >
                {t('logs.filter.reset')}
              </button>
            </div>
          </section>

          {logs.isError ? (
            <p className="text-sm text-rose-400" role="alert">
              {t('logs.error')}
            </p>
          ) : logs.isPending ? (
            <p className="text-slate-400">{t('logs.loading')}</p>
          ) : entries.length === 0 ? (
            <p className="text-slate-400">{t('logs.empty')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {entries.map((entry) => (
                <Entry entry={entry} key={entry.id} />
              ))}
            </ul>
          )}

          {logs.hasNextPage ? (
            <button
              className="min-h-11 self-start rounded border border-slate-600 px-4 text-sm hover:bg-slate-800 disabled:opacity-60"
              disabled={logs.isFetchingNextPage}
              onClick={() => void logs.fetchNextPage()}
              type="button"
            >
              {t('logs.more')}
            </button>
          ) : null}
        </>
      )}
    </section>
  )
}
