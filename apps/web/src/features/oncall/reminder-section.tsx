import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { apiFetch } from '../../lib/api'
import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'

/**
 * The personal reminder before the own shifts (`specs/04-oncall.md` §4a.11.4,
 * ADR-0078, WP-M53-06).
 *
 * Every user switches it on for himself and says how long before the start
 * of a shift — a number of hours or days — and how loud the message arrives.
 * The message goes over the own channels of `/settings/notifications`; the
 * priority sets the level of ntfy and the urgency of the browser push.
 */

type Reminder = {
  enabled: boolean
  leadAmount: number
  leadUnit: 'hours' | 'days'
  priority: 'low' | 'normal' | 'high' | 'urgent'
}

const PRIORITIES: Reminder['priority'][] = ['low', 'normal', 'high', 'urgent']

export function ReminderSection(props: { embedded?: boolean } = {}) {
  const { t } = useTranslation('oncall')
  const queryClient = useQueryClient()
  const stored = useQuery({
    queryKey: ['oncall', 'reminder'],
    queryFn: () => apiFetch<Reminder>('/v1/oncall/reminder'),
    retry: false,
  })
  // The form starts from the stored reminder and keeps what the user types.
  const [edited, setEdited] = useState<Reminder | null>(null)
  const draft = edited ?? stored.data ?? null

  const save = useMutation({
    mutationFn: (reminder: Reminder) =>
      apiFetch<Reminder>('/v1/oncall/reminder', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(reminder),
      }),
    onSuccess: (written) => {
      queryClient.setQueryData(['oncall', 'reminder'], written)
    },
  })

  if (draft === null) {
    return null
  }

  const amountValid = Number.isInteger(draft.leadAmount) && draft.leadAmount >= 1 && draft.leadAmount <= 99
  const change = (patch: Partial<Reminder>) => {
    save.reset()
    setEdited({ ...draft, ...patch })
  }

  return (
    <section className={props.embedded === true ? 'mt-2' : 'mt-6 panel p-3'}>
      <div className="flex items-center gap-1">
        {/* Folded into „Meine Schichten“ the summary carries the title (WP-M69-02). */}
        {props.embedded === true ? null : (
          <h2 className="text-lg font-semibold">{t('reminder.title')}</h2>
        )}
        <HelpPopover
          className={helpTriggerClass}
          topic={t('reminder.title')}
          text={t('reminder.intro')}
        />
      </div>
      <form
        className="mt-3 flex flex-wrap items-end gap-3 text-sm"
        onSubmit={(event) => {
          event.preventDefault()

          if (amountValid) {
            save.mutate(draft)
          }
        }}
      >
        <label className="flex items-center gap-2">
          <input
            checked={draft.enabled}
            name="reminderEnabled"
            onChange={(event) => change({ enabled: event.target.checked })}
            type="checkbox"
          />
          <span>{t('reminder.enabled')}</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-slate-400">{t('reminder.lead')}</span>
          <span className="flex gap-1">
            <input
              aria-invalid={!amountValid}
              aria-label={t('reminder.leadAmount')}
              className="w-20 rounded bg-slate-950 p-1 text-slate-100"
              disabled={!draft.enabled}
              max={99}
              min={1}
              name="leadAmount"
              onChange={(event) => change({ leadAmount: Number(event.target.value) })}
              type="number"
              value={Number.isNaN(draft.leadAmount) ? '' : draft.leadAmount}
            />
            <select
              aria-label={t('reminder.leadUnit')}
              className="rounded bg-slate-950 p-1 text-slate-100"
              disabled={!draft.enabled}
              name="leadUnit"
              onChange={(event) => change({ leadUnit: event.target.value as Reminder['leadUnit'] })}
              value={draft.leadUnit}
            >
              <option value="hours">{t('reminder.units.hours')}</option>
              <option value="days">{t('reminder.units.days')}</option>
            </select>
          </span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-slate-400">{t('reminder.priority')}</span>
          <select
            className="rounded bg-slate-950 p-1 text-slate-100"
            disabled={!draft.enabled}
            name="priority"
            onChange={(event) => change({ priority: event.target.value as Reminder['priority'] })}
            value={draft.priority}
          >
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {t(`reminder.priorities.${priority}`)}
              </option>
            ))}
          </select>
        </label>
        <button
          className="rounded bg-accent-600 px-3 py-1 text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
          disabled={save.isPending || !amountValid}
          type="submit"
        >
          {t('reminder.save')}
        </button>
      </form>
      {draft.enabled ? (
        <p className="mt-2 text-xs text-slate-400">
          {t('reminder.summary', {
            amount: draft.leadAmount,
            unit: t(`reminder.units.${draft.leadUnit}`),
            priority: t(`reminder.priorities.${draft.priority}`),
          })}
        </p>
      ) : null}
      {amountValid ? null : (
        <p className="mt-2 text-xs text-rose-400" role="alert">
          {t('reminder.invalidAmount')}
        </p>
      )}
      {save.isSuccess ? <p className="mt-2 text-xs text-emerald-400">{t('reminder.saved')}</p> : null}
      {save.isError ? (
        <p className="mt-2 text-xs text-rose-400" role="alert">
          {t('reminder.saveError')}
        </p>
      ) : null}
    </section>
  )
}
