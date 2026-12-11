import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toZonedTime } from 'date-fns-tz'
import type { OnCallShift } from '@stoerdesk/shared'
import { ONCALL_TIMEZONE } from '@stoerdesk/shared'

import { ApiError, apiFetch } from '../../lib/api'
import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'

/**
 * The shifts the admin of the readiness offered to the pools of the user
 * (`specs/04-oncall.md` §4a.11.1, ADR-0078, WP-M53-02).
 *
 * The list reads `GET /api/v1/oncall/offers`: the offered shifts without a
 * technician that have not started, in the pools the user is a member of. A
 * user with `oncall.confirm` takes a shift with „Übernehmen“ — the first claim
 * wins, a later one learns that the shift is taken. Without an offer the
 * section renders nothing, so the page stays quiet.
 */

type Pool = { id: string; name: string }

function formatLocal(value: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: ONCALL_TIMEZONE,
  }).format(toZonedTime(new Date(value), ONCALL_TIMEZONE))
}

export function OfferedShiftsSection(props: { pools: Pool[]; mayClaim: boolean }) {
  const { t, i18n } = useTranslation('oncall')
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)

  const offers = useQuery({
    queryKey: ['oncall', 'offers'],
    queryFn: () => apiFetch<{ shifts: OnCallShift[] }>('/v1/oncall/offers'),
    retry: false,
  })

  const claim = useMutation({
    mutationFn: (shiftId: string) =>
      apiFetch<OnCallShift>(`/v1/oncall/shifts/${shiftId}/claim`, { method: 'POST' }),
    onSuccess: () => {
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ['oncall'] })
    },
    onError: (cause) => {
      setError(
        cause instanceof ApiError && cause.code === 'oncall_shift_already_taken'
          ? t('readiness.offers.taken')
          : cause instanceof ApiError && cause.code === 'oncall_shift_started'
            ? t('admin.errors.oncall_shift_started')
            : t('admin.errors.unknown'),
      )
      void queryClient.invalidateQueries({ queryKey: ['oncall', 'offers'] })
    },
  })

  const shifts = offers.data?.shifts ?? []

  if (shifts.length === 0 && error === null) {
    return null
  }

  const poolName = (poolId: string) =>
    props.pools.find((pool) => pool.id === poolId)?.name ?? '—'

  return (
    <section className="mt-6 rounded border border-amber-700/60 bg-amber-950/20 p-3">
      <div className="flex items-center gap-1">
        <h2 className="text-lg font-semibold">{t('readiness.offers.title')}</h2>
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: t('readiness.offers.title') })}
          text={t('readiness.offers.hint')}
        />
      </div>
      <ul className="mt-2 flex flex-col gap-2">
        {shifts.map((shift) => (
          <li
            className="flex flex-wrap items-center justify-between gap-2 panel p-2 text-sm"
            key={shift.id}
          >
            <span>
              <span className="font-medium text-slate-100">{poolName(shift.poolId)}</span>
              <span className="ml-2 text-slate-300">
                {formatLocal(shift.startsAt, i18n.language)} –{' '}
                {formatLocal(shift.endsAt, i18n.language)}
              </span>
            </span>
            {props.mayClaim ? (
              <button
                className="rounded bg-accent-600 px-3 py-1 text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
                disabled={claim.isPending}
                onClick={() => claim.mutate(shift.id)}
                type="button"
              >
                {t('readiness.offers.claim')}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {error ? (
        <p className="mt-2 text-sm text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  )
}
