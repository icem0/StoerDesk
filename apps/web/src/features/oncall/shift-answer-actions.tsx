import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { OnCallShift } from '@stoerdesk/shared'

import { useMe, usePermission } from '../../auth/usePermission'
import { ApiError, apiFetch } from '../../lib/api'
import { useShiftActions } from './use-shift-actions'

/**
 * The answer of the own user inside the shift dialog (WP-M53-15).
 *
 * A shift that waits for the own user — assigned to him and still drafted or
 * planned — offers „Bestätigen“; a shift offered to a pool without a
 * technician offers „Übernehmen“ (the first claim wins, the server checks the
 * membership). Both need `oncall.confirm`. The confirmation needs a shift that
 * has not started, the claim a shift whose duty still lies ahead (ADR-0088).
 * Otherwise the block renders nothing.
 */
export function ShiftAnswerActions(props: { shift: OnCallShift; onChanged?: () => void }) {
  const { t } = useTranslation('oncall')
  const me = useMe()
  const mayConfirm = usePermission('oncall.confirm')
  const queryClient = useQueryClient()
  const actions = useShiftActions(props.shift.id)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [now] = useState(() => Date.now())

  const claim = useMutation({
    mutationFn: () =>
      apiFetch<OnCallShift>(`/v1/oncall/shifts/${props.shift.id}/claim`, { method: 'POST' }),
    onSuccess: () => {
      setMessage({ ok: true, text: t('readiness.answer.claimed') })
      void queryClient.invalidateQueries({ queryKey: ['oncall'] })
      props.onChanged?.()
    },
    onError: (cause) => {
      setMessage({
        ok: false,
        text:
          cause instanceof ApiError && cause.code === 'oncall_shift_already_taken'
            ? t('readiness.offers.taken')
            : cause instanceof ApiError && cause.code === 'oncall_shift_started'
              ? t('admin.errors.oncall_shift_started')
              : cause instanceof ApiError && cause.code === 'oncall_shift_ended'
                ? t('admin.errors.oncall_shift_ended')
                : cause instanceof ApiError && cause.status === 403
                  ? t('readiness.answer.notMember')
                  : t('admin.errors.unknown'),
      })
    },
  })

  const meId = me.data?.user?.id
  const started = new Date(props.shift.startsAt).getTime() <= now
  // The offer of a shift stays open while its duty lasts (ADR-0088): the plan
  // of a pool is one shift per week (ADR-0080), so a week that has begun may
  // still be taken over by a member of the pool.
  const ended = new Date(props.shift.endsAt).getTime() <= now

  if (!mayConfirm || meId === undefined) {
    return message === null ? null : <Message message={message} />
  }

  const own =
    props.shift.userId === meId &&
    (props.shift.state === 'DRAFT' || props.shift.state === 'PLANNED') &&
    !started
  const offered =
    props.shift.userId === null &&
    props.shift.offeredAt !== null &&
    props.shift.offeredAt !== undefined &&
    !ended

  if (!own && !offered) {
    return message === null ? null : <Message message={message} />
  }

  return (
    <section className="mt-4 rounded border border-amber-700/60 bg-amber-950/20 p-3">
      <p className="text-sm text-amber-100">
        {own ? t('readiness.answer.ownHint') : t('readiness.answer.offerHint')}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {own ? (
          <button
            className="rounded bg-accent-600 px-3 py-1 text-sm text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
            disabled={actions.isPending}
            onClick={() =>
              void actions
                .confirm()
                .then(() => {
                  setMessage({ ok: true, text: t('readiness.answer.confirmed') })
                  void queryClient.invalidateQueries({ queryKey: ['oncall'] })
                  props.onChanged?.()
                })
                .catch(() => setMessage({ ok: false, text: t('admin.errors.unknown') }))
            }
            type="button"
          >
            {t('admin.myShifts.confirm')}
          </button>
        ) : (
          <button
            className="rounded bg-accent-600 px-3 py-1 text-sm text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
            disabled={claim.isPending}
            onClick={() => claim.mutate()}
            type="button"
          >
            {t('readiness.offers.claim')}
          </button>
        )}
      </div>
      {message !== null ? <Message message={message} /> : null}
    </section>
  )
}

function Message(props: { message: { ok: boolean; text: string } }) {
  return (
    <p
      className={`mt-2 text-sm ${props.message.ok ? 'text-emerald-300' : 'text-rose-400'}`}
      role={props.message.ok ? 'status' : 'alert'}
    >
      {props.message.text}
    </p>
  )
}
