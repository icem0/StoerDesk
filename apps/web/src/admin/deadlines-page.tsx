import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  DEADLINE_HOURS,
  TICKET_PRIORITIES,
  type DeadlineHours,
  type DeadlineSettings,
} from '@stoerdesk/shared'

import { useMe, usePermission } from '../auth/usePermission'
import { HelpPopover } from '../components/help-popover'
import { ApiError, apiFetch } from '../lib/api'
import { Link } from 'react-router-dom'

/**
 * The deadlines of the priorities (`/admin/deadlines`): the hours a ticket may
 * wait per priority before the escalation takes over. The page is its own
 * entry of the settings menu — it used to be a tab of the escalation page,
 * where nobody looked for it. Without `settings.write` the fields stay
 * read-only; the server enforces the permission again.
 */

const jsonHeaders = { 'content-type': 'application/json' }
const popoverClass =
  'flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'

export function DeadlinesPage() {
  const { t } = useTranslation('settings')
  const me = useMe()
  const canRead = usePermission('settings.read')
  const canWrite = usePermission('settings.write')
  const settingsQuery = useQuery({
    queryKey: ['deadline-settings'],
    queryFn: () => apiFetch<DeadlineSettings>('/v1/settings/deadlines'),
    retry: false,
  })
  const [savedHours, setSavedHours] = useState<DeadlineHours | null>(null)
  const [showInvalid, setShowInvalid] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const hours = savedHours ?? settingsQuery.data?.hours ?? DEADLINE_HOURS

  const saveHours = useMutation({
    mutationFn: (body: DeadlineSettings) =>
      apiFetch<DeadlineSettings>('/v1/settings/deadlines', {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify(body),
      }),
    onSuccess: (saved) => {
      setSavedHours(saved.hours as DeadlineHours)
      setJustSaved(true)
    },
  })

  if (me.isPending) {
    return <p className="text-slate-400">{t('admin.escalation.loading')}</p>
  }

  if (me.isError) {
    return (
      <p role="alert" className="text-sm text-amber-300">
        {t('admin.deadlines.sessionNotice')}
      </p>
    )
  }

  if (!canRead) {
    return (
      <p role="alert" className="text-sm text-amber-300">
        {t('admin.deadlines.forbiddenNotice')}
      </p>
    )
  }

  const saveCode =
    saveHours.error instanceof ApiError &&
    ['session_invalid', 'forbidden', 'invalid_request'].includes(saveHours.error.code ?? '')
      ? saveHours.error.code
      : 'unknown'

  // An empty or zero field blocks the save and is marked (WP-M46-01).
  const invalidHour = (value: number) => !Number.isInteger(value) || value < 1 || value > 8760
  const anyInvalid = TICKET_PRIORITIES.some((priority) => invalidHour(hours[priority]))

  function submit() {
    if (anyInvalid) {
      setShowInvalid(true)
      return
    }

    setShowInvalid(false)
    saveHours.mutate({ hours })
  }

  return (
    <section className="page-stack">
      <Link className="back-link" to="/settings">
        {t('admin.back')}
      </Link>
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-semibold">{t('admin.deadlines.title')}</h1>
        <HelpPopover
          className={popoverClass}
          topic={t('admin.deadlines.title')}
          text={t('help:escalation.deadlinesMore')}
        />
      </div>

      {saveHours.isError ? (
        <p role="alert" className="text-sm text-rose-400">
          {t(`admin.escalation.errors.${saveCode}`)}
        </p>
      ) : null}

      <div className="flex flex-col gap-4 panel p-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="deadline-hours">
          {TICKET_PRIORITIES.map((priority) => (
            <label key={priority} className="flex flex-col gap-1 text-sm text-slate-300">
              {t(`admin.escalation.hours.${priority}`)}
              <input
                aria-invalid={showInvalid && invalidHour(hours[priority]) ? true : undefined}
                className={`w-full rounded border bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60 ${
                  showInvalid && invalidHour(hours[priority])
                    ? 'border-rose-500'
                    : ''
                }`}
                disabled={!canWrite}
                max={8760}
                min={1}
                required
                step={1}
                type="number"
                value={hours[priority]}
                onChange={(event) => {
                  setJustSaved(false)
                  setSavedHours({
                    ...hours,
                    [priority]: event.target.value === '' ? 0 : Number(event.target.value),
                  })
                }}
              />
            </label>
          ))}
        </div>

        {!canWrite ? (
          <p className="text-sm text-amber-300">{t('admin.escalation.readOnly')}</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              className="min-h-11 w-fit rounded bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
              disabled={saveHours.isPending}
              onClick={submit}
              type="button"
            >
              {t('admin.escalation.save')}
            </button>
            <span aria-live="polite" className="text-sm text-slate-300">
              {saveHours.isPending
                ? t('admin.escalation.draft.saving')
                : justSaved
                  ? t('admin.escalation.draft.saved')
                  : ''}
            </span>
            {showInvalid && anyInvalid ? (
              <p role="alert" className="text-sm text-rose-400">
                {t('admin.deadlines.invalid')}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </section>
  )
}
