import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { ApiError, apiFetch } from '../../lib/api'
import { formatShiftTime, oncallInboxKey, useOncallInbox, type OncallInbox } from './use-oncall-inbox'

/**
 * The swap requests of colleagues that wait for the signed-in user
 * (`specs/04-oncall.md` §4a.5.1, WP-M69-01). A request asked of the user by
 * name, or of a pool the user belongs to, is taken with „Übernehmen“; the
 * server refuses a request asked of somebody else. Pool offers stay with
 * `OfferedShiftsSection`.
 */
export function SwapOffersSection(props: { mayAccept: boolean }) {
  const { t, i18n } = useTranslation('oncall')
  const queryClient = useQueryClient()
  const inbox = useOncallInbox()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const swaps = inbox.data?.swapOffers ?? []

  const accept = useMutation({
    mutationFn: (swapId: string) =>
      apiFetch<{ shiftChanged: boolean }>(`/v1/oncall/swaps/${swapId}/accept`, { method: 'POST' }),
    onSuccess: (result) => {
      setMessage({
        ok: true,
        text: result.shiftChanged
          ? t('readiness.inbox.swapTaken')
          : t('readiness.inbox.swapAcceptedPending'),
      })
      void queryClient.invalidateQueries({ queryKey: ['oncall'] })
    },
    onError: (cause) => {
      const code = cause instanceof ApiError ? cause.code : undefined
      setMessage({
        ok: false,
        text:
          code === 'swap_taken' || code === 'swap_not_pending'
            ? t('readiness.offers.taken')
            : cause instanceof ApiError && cause.status === 403
              ? t('readiness.answer.notMember')
              : t('admin.errors.unknown'),
      })
      void queryClient.invalidateQueries({ queryKey: oncallInboxKey })
    },
  })

  if (swaps.length === 0 && message === null) {
    return null
  }

  return (
    <div className="mt-3 flex flex-col gap-2" data-testid="inbox-swaps">
      {swaps.map((swap) => {
        const who = swap.requestedBy
        const name = who === null ? null : `${who.givenName} ${who.familyName}`.trim() || who.email
        const kind =
          swap.targetUserId === null
            ? name === null
              ? t('readiness.inbox.kindSwapPool')
              : t('readiness.inbox.kindSwapPoolFrom', { name })
            : name === null
              ? t('readiness.inbox.kindSwapYou')
              : t('readiness.inbox.kindSwapYouFrom', { name })

        return (
          <div
            className="panel flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
            data-testid="inbox-swap"
            key={swap.id}
          >
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-amber-300">{kind}</p>
              <p>
                <span className="font-semibold text-slate-100">{swap.shift.poolName}</span>
                <span className="ml-2 text-slate-300">
                  {formatShiftTime(swap.shift.startsAt, i18n.language)} –{' '}
                  {formatShiftTime(swap.shift.endsAt, i18n.language)}
                </span>
              </p>
            </div>
            {props.mayAccept ? (
              <button
                className="rounded bg-emerald-700 px-3 py-1 text-sm font-medium text-white hover:bg-emerald-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
                disabled={accept.isPending}
                onClick={() => accept.mutate(swap.id)}
                type="button"
              >
                {t('readiness.offers.claim')}
              </button>
            ) : null}
          </div>
        )
      })}
      {message !== null ? (
        <p className={`text-sm ${message.ok ? 'text-emerald-300' : 'text-rose-400'}`} role={message.ok ? 'status' : 'alert'}>
          {message.text}
        </p>
      ) : null}
    </div>
  )
}

export type { OncallInbox }
