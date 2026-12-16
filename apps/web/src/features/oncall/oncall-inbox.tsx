import { useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { OnCallShift } from '@stoerdesk/shared'

import { ApiError, apiFetch } from '../../lib/api'
import { formatShiftTime, oncallInboxKey, type OncallInbox } from './use-oncall-inbox'

/**
 * The personal inbox of the readiness (`specs/04-oncall.md` §4a.5.1,
 * WP-M69-01, WP-M69-02).
 *
 * `GET /api/v1/oncall/inbox` answers in one request what waits for the answer
 * of the signed-in user: the own shifts to confirm (`awaiting`), the shifts
 * offered to the pool or group of the user (`offers`, „Übernehmen“ claims), the
 * swaps colleagues asked of the user or of the whole pool (`swapOffers`,
 * „Übernehmen“ accepts) and the own open swap requests (`mySwaps`). The page
 * puts it at the very top, the header counts it.
 */

function requesterName(swap: OncallInbox['swapOffers'][number]): string | null {
  if (swap.requestedBy === null) {
    return null
  }

  const name = `${swap.requestedBy.givenName} ${swap.requestedBy.familyName}`.trim()

  return name === '' ? swap.requestedBy.email : name
}

/**
 * The offers of the inbox as rows with one button each: a shift offered to
 * the pool or group („Übernehmen“ claims it) and a swap a colleague asked of
 * the user („Übernehmen“ accepts it).
 */
export function InboxOfferRows(props: {
  offers: OnCallShift[]
  swapOffers: OncallInbox['swapOffers']
  pools: { id: string; name: string }[]
  mayClaim: boolean
  mayAcceptSwap: boolean
}) {
  const { t, i18n } = useTranslation('oncall')
  const queryClient = useQueryClient()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const done = (text: string) => {
    setMessage({ ok: true, text })
    void queryClient.invalidateQueries({ queryKey: ['oncall'] })
  }

  const failed = (cause: unknown) => {
    const code = cause instanceof ApiError ? cause.code : undefined
    setMessage({
      ok: false,
      text:
        code === 'oncall_shift_already_taken' || code === 'swap_taken' || code === 'swap_not_pending'
          ? t('readiness.offers.taken')
          : code === 'oncall_shift_started'
            ? t('admin.errors.oncall_shift_started')
            : cause instanceof ApiError && cause.status === 403
              ? t('readiness.answer.notMember')
              : t('admin.errors.unknown'),
    })
    void queryClient.invalidateQueries({ queryKey: oncallInboxKey })
  }

  const claim = useMutation({
    mutationFn: (shiftId: string) =>
      apiFetch<OnCallShift>(`/v1/oncall/shifts/${shiftId}/claim`, { method: 'POST' }),
    onSuccess: () => done(t('readiness.answer.claimed')),
    onError: failed,
  })

  const accept = useMutation({
    mutationFn: (swapId: string) =>
      apiFetch<{ shiftChanged: boolean }>(`/v1/oncall/swaps/${swapId}/accept`, { method: 'POST' }),
    onSuccess: (result) =>
      done(result.shiftChanged ? t('readiness.inbox.swapTaken') : t('readiness.inbox.swapAcceptedPending')),
    onError: failed,
  })

  const poolName = (poolId: string) =>
    props.pools.find((pool) => pool.id === poolId)?.name ?? '—'
  const pending = claim.isPending || accept.isPending

  return (
    <>
      {props.offers.map((shift) => (
        <InboxRow
          key={`offer-${shift.id}`}
          kind={t('readiness.inbox.kindOffer')}
          pool={poolName(shift.poolId)}
          range={`${formatShiftTime(shift.startsAt, i18n.language)} – ${formatShiftTime(shift.endsAt, i18n.language)}`}
          testId="inbox-offer"
        >
          {props.mayClaim ? (
            <button
              className="rounded bg-emerald-700 px-3 py-1 text-sm font-medium text-white hover:bg-emerald-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
              disabled={pending}
              onClick={() => claim.mutate(shift.id)}
              type="button"
            >
              {t('readiness.offers.claim')}
            </button>
          ) : null}
        </InboxRow>
      ))}
      {props.swapOffers.map((swap) => {
        const name = requesterName(swap)

        return (
          <InboxRow
            key={`swap-${swap.id}`}
            kind={
              swap.targetUserId === null
                ? name === null
                  ? t('readiness.inbox.kindSwapPool')
                  : t('readiness.inbox.kindSwapPoolFrom', { name })
                : name === null
                  ? t('readiness.inbox.kindSwapYou')
                  : t('readiness.inbox.kindSwapYouFrom', { name })
            }
            pool={swap.shift.poolName}
            range={`${formatShiftTime(swap.shift.startsAt, i18n.language)} – ${formatShiftTime(swap.shift.endsAt, i18n.language)}`}
            testId="inbox-swap"
          >
            {props.mayAcceptSwap ? (
              <button
                className="rounded bg-emerald-700 px-3 py-1 text-sm font-medium text-white hover:bg-emerald-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
                disabled={pending}
                onClick={() => accept.mutate(swap.id)}
                type="button"
              >
                {t('readiness.offers.claim')}
              </button>
            ) : null}
          </InboxRow>
        )
      })}
      {message !== null ? (
        <p
          className={`text-sm ${message.ok ? 'text-emerald-300' : 'text-rose-400'}`}
          role={message.ok ? 'status' : 'alert'}
        >
          {message.text}
        </p>
      ) : null}
    </>
  )
}

function InboxRow(props: {
  kind: string
  pool: string
  range: string
  testId: string
  children: ReactNode
}) {
  return (
    <div
      className="panel flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
      data-testid={props.testId}
    >
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-amber-300">{props.kind}</p>
        <p>
          <span className="font-semibold text-slate-100">{props.pool}</span>
          <span className="ml-2 text-slate-300">{props.range}</span>
        </p>
      </div>
      <div className="flex shrink-0 gap-2">{props.children}</div>
    </div>
  )
}
