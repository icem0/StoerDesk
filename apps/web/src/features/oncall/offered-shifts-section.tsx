import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toZonedTime } from 'date-fns-tz'
import type { OnCallShift } from '@stoerdesk/shared'
import { ONCALL_TIMEZONE } from '@stoerdesk/shared'

import { ApiError, apiFetch } from '../../lib/api'
import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'
import { BoundedList } from './bounded-list'

/**
 * The shifts the admin of the readiness offered to the pools of the user
 * (`specs/04-oncall.md` §4a.11.1, ADR-0078, WP-M53-02).
 *
 * The list reads `GET /api/v1/oncall/offers`: the offered shifts without a
 * technician whose duty still lies ahead, in the pools the user is a member
 * of. A user with `oncall.confirm` takes a shift with „Übernehmen“ — the
 * first claim wins, a later one learns that the shift is taken. Without an
 * offer the section renders nothing, so the page stays quiet.
 */

type Pool = { id: string; name: string }

function formatLocal(value: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: ONCALL_TIMEZONE,
  }).format(toZonedTime(new Date(value), ONCALL_TIMEZONE))
}

export function OfferedShiftsSection(props: {
  pools: Pool[]
  mayClaim: boolean
  /**
   * Inside the answer block of the readiness page the section carries no frame
   * of its own and names the empty list, so the user sees where an offer would
   * appear (WP-M69-01).
   */
  embedded?: boolean
}) {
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
            : cause instanceof ApiError && cause.code === 'oncall_shift_ended'
              ? t('admin.errors.oncall_shift_ended')
              : t('admin.errors.unknown'),
      )
      void queryClient.invalidateQueries({ queryKey: ['oncall', 'offers'] })
    },
  })

  const shifts = offers.data?.shifts ?? []
  const Heading = props.embedded ? 'h3' : 'h2'

  if (shifts.length === 0 && error === null) {
    return props.embedded ? (
      <p className="mt-2 text-sm text-slate-400">{t('readiness.offers.none')}</p>
    ) : null
  }

  const poolName = (poolId: string) => props.pools.find((pool) => pool.id === poolId)?.name ?? '—'

  const rows = (
    <>
      <div className="flex items-center gap-1">
        <Heading
          className={
            props.embedded ? 'text-sm font-semibold text-amber-100' : 'text-lg font-semibold'
          }
        >
          {t('readiness.offers.title')}
        </Heading>
        <HelpPopover
          className={helpTriggerClass}
          topic={t('readiness.offers.title')}
          text={t('readiness.offers.hint')}
        />
      </div>
      <BoundedList className="mt-2 flex flex-col gap-2" items={shifts} keyOf={(shift) => shift.id}>
        {(shift) => (
          <div className="flex flex-wrap items-center justify-between gap-2 panel p-2 text-sm">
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
          </div>
        )}
      </BoundedList>
      {error ? (
        <p className="mt-2 text-sm text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )

  return props.embedded ? (
    <div className="mt-3">{rows}</div>
  ) : (
    <section className="mt-6 rounded border border-amber-700/60 bg-amber-950/20 p-3">
      {rows}
    </section>
  )
}
