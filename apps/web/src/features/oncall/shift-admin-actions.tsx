import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { OnCallShift } from '@stoerdesk/shared'

import { usePermission } from '../../auth/usePermission'
import { ApiError, apiFetch } from '../../lib/api'

/**
 * The actions of the admin for one shift (`specs/04-oncall.md` §4a.3, WP-M23-06).
 *
 * The dialog of a shift showed the state, the pool, the period and the history
 * — and no action at all, so the admin who opens a shift nobody accepted found
 * nothing to do there. This component carries the three actions of the plan:
 * assign a technician of the pool, publish a draft and delete the shift.
 *
 * The component renders nothing without the permission `oncall.admin`; the
 * server guards the writes anyway (`PATCH` and `DELETE /api/v1/oncall/shifts/:id`),
 * the interface only shows what the role may do. The candidates of the
 * assignment come from the members of the pool (`oncall.read`), so the admin
 * needs no right beyond the readiness itself.
 *
 * The delete of the past (ADR-0066): a shift that started and holds its place
 * in the history is refused by the server (`409 oncall_shift_locked`). A user
 * with the right `oncall.delete_past` gets two more steps after that refusal —
 * the warning that the shift lies in the past and a last warning that its
 * history is lost — and then deletes it with `?past=true`. Without the right
 * the refusal stays the end of the delete.
 */

type PoolMember = {
  id: string
  givenName: string
  familyName: string
  email: string
}

function memberName(member: PoolMember): string {
  const name = `${member.givenName} ${member.familyName}`.trim()

  return name === '' ? member.email : name
}

/** The reason of a refused delete (`ADR-0047`). */
function lockedReason(error: unknown): string {
  if (error instanceof ApiError && error.code === 'oncall_shift_locked') {
    const reason = error.params?.reason

    if (reason === 'confirmed') {
      return 'confirmed'
    }

    if (reason === 'started') {
      return 'started'
    }

    return 'state'
  }

  return 'unknown'
}

export function ShiftAdminActions(props: {
  shift: OnCallShift
  /** Called after an action, so the page reads the plan again. */
  onChanged?: () => void
}) {
  const { t } = useTranslation('oncall')
  const queryClient = useQueryClient()
  const mayAdmin = usePermission('oncall.admin')
  const mayDeletePast = usePermission('oncall.delete_past')
  const [technicianId, setTechnicianId] = useState('')
  /**
   * The steps of the delete: the confirmation, then — for a locked shift of
   * the past and a user with `oncall.delete_past` — the warning of the past
   * and the last warning (ADR-0066).
   */
  const [deleteStep, setDeleteStep] = useState<'idle' | 'confirm' | 'past' | 'final'>('idle')
  const [error, setError] = useState<string | null>(null)
  // The clock of the view, read once: the state of the buttons must not move
  // while the admin reads them.
  const [now] = useState(() => Date.now())

  // Every action reads the plan again: the calendar, the weekly plan and the
  // own shifts of the page all live under the key `oncall`.
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['oncall'] })
    props.onChanged?.()
  }

  const members = useQuery({
    queryKey: ['oncall', 'members', props.shift.poolId],
    queryFn: () =>
      apiFetch<{ members: PoolMember[] }>(
        `/v1/oncall/pools/${props.shift.poolId}/members`,
      ),
    retry: false,
    enabled: mayAdmin,
  })

  const assign = useMutation({
    mutationFn: (userId: string) =>
      apiFetch<OnCallShift>(`/v1/oncall/shifts/${props.shift.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        // The shift is published again: the new technician has to accept it.
        body: JSON.stringify({ userId, publish: true }),
      }),
    onSuccess: () => {
      setError(null)
      setTechnicianId('')
      refresh()
    },
    onError: (cause) => {
      setError(errorText(cause))
    },
  })

  const publish = useMutation({
    mutationFn: () =>
      apiFetch<OnCallShift>(`/v1/oncall/shifts/${props.shift.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ publish: true }),
      }),
    onSuccess: () => {
      setError(null)
      refresh()
    },
    onError: (cause) => {
      setError(errorText(cause))
    },
  })

  const remove = useMutation({
    mutationFn: (past: boolean) =>
      apiFetch<void>(
        `/v1/oncall/shifts/${props.shift.id}${past ? '?past=true' : ''}`,
        { method: 'DELETE' },
      ),
    onSuccess: () => {
      setError(null)
      setDeleteStep('idle')
      refresh()
    },
    onError: (cause, past) => {
      // The second warning: the shift lies in the past. A user who may delete
      // the past goes on to the last warning from here (ADR-0066).
      if (
        !past &&
        mayDeletePast &&
        cause instanceof ApiError &&
        cause.code === 'oncall_shift_locked'
      ) {
        setError(null)
        setDeleteStep('past')

        return
      }

      setDeleteStep('idle')
      setError(errorText(cause))
    },
  })

  // The offer to the pool (ADR-0078, WP-M53-02): the shift goes back to the
  // pool and the first member who claims it holds it.
  // The target of the offer (WP-M53-08): '' is the pool, else a user group.
  const [offerTarget, setOfferTarget] = useState('')
  const offerGroups = useQuery({
    queryKey: ['oncall', 'offer-groups'],
    queryFn: async () => {
      const answer = await apiFetch<{ groups?: { id: string; name: string }[] }>(
        '/v1/oncall/offer-groups',
      )

      return Array.isArray(answer.groups) ? answer.groups : []
    },
    retry: false,
    enabled: mayAdmin,
  })
  const offer = useMutation({
    mutationFn: () =>
      apiFetch<OnCallShift>(`/v1/oncall/shifts/${props.shift.id}/offer`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ groupId: offerTarget === '' ? null : offerTarget }),
      }),
    onSuccess: () => {
      setError(null)
      refresh()
    },
    onError: (cause) => {
      setError(errorText(cause))
    },
  })

  const remind = useMutation({
    mutationFn: () =>
      apiFetch<{ remindersQueued: number; reminderNumber: number }>(
        `/v1/oncall/shifts/${props.shift.id}/remind`,
        { method: 'POST' },
      ),
    onSuccess: () => {
      setError(null)
      refresh()
    },
    onError: (cause) => {
      setError(errorText(cause))
    },
  })

  if (!mayAdmin) {
    return null
  }

  const candidates = members.data?.members ?? []
  const busy =
    assign.isPending ||
    publish.isPending ||
    remove.isPending ||
    remind.isPending ||
    offer.isPending
  // A shift that holds no duty and whose duty still lies ahead may be offered
  // to its pool; an offered shift waits for a member (§4a.11.1, ADR-0088).
  const offered = props.shift.offeredAt !== null && props.shift.offeredAt !== undefined
  const offerable =
    ['UNFILLED', 'DRAFT', 'PLANNED', 'DECLINED'].includes(props.shift.state) &&
    new Date(props.shift.endsAt).getTime() > now
  // A confirmed or swapped shift that started stays locked for the delete
  // (ADR-0058): a shift that has not started is released by the delete.
  const started = new Date(props.shift.startsAt).getTime() <= now
  // A user with `oncall.delete_past` may start the delete anyway; the server
  // answers the lock and the dialog asks twice more (ADR-0066).
  const locked =
    !mayDeletePast &&
    started &&
    (props.shift.state === 'CONFIRMED' || props.shift.state === 'SWAP_REQUESTED')
  // The reminder needs a technician and a shift that did not start yet.
  const remindable =
    props.shift.userId !== null && new Date(props.shift.startsAt).getTime() > now
  // The handover of a duty that the office has to cover otherwise: a confirmed
  // or a swapped shift goes to another technician (WP-M23-10).
  const handover =
    props.shift.state === 'CONFIRMED' || props.shift.state === 'SWAP_REQUESTED'
  const dangerClass =
    'rounded bg-rose-700 px-3 py-1 text-white hover:bg-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50'
  const cancelButton = (
    <button
      className="rounded border border-slate-600 px-3 py-1 text-slate-300 hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
      disabled={busy}
      onClick={() => setDeleteStep('idle')}
      type="button"
    >
      {t('admin.shiftDetail.cancel')}
    </button>
  )

  return (
    <div className="mt-4 rounded border border-slate-700 bg-slate-950/40 p-3">
      <h3 className="text-sm font-semibold text-slate-200">
        {t('admin.shiftDetail.adminActions')}
      </h3>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-slate-400">
            {handover
              ? t('admin.shiftDetail.handoverTechnician')
              : t('admin.shiftDetail.assign')}
          </span>
          <select
            aria-label={
              handover
                ? t('admin.shiftDetail.handoverTechnician')
                : t('admin.shiftDetail.assign')
            }
            className="rounded bg-slate-900 p-1 text-slate-100"
            disabled={busy || candidates.length === 0}
            value={technicianId}
            onChange={(event) => setTechnicianId(event.target.value)}
          >
            <option value="">{t('admin.shiftDetail.unassigned')}</option>
            {candidates.map((member) => (
              <option key={member.id} value={member.id}>
                {memberName(member)}
              </option>
            ))}
          </select>
        </label>
        <button
          className="rounded bg-accent-600 px-3 py-1 text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
          disabled={busy || technicianId === ''}
          onClick={() => assign.mutate(technicianId)}
          type="button"
        >
          {handover
            ? t('admin.shiftDetail.handoverAction')
            : t('admin.shiftDetail.assignAction')}
        </button>
        {props.shift.state === 'DRAFT' ? (
          <button
            className="rounded bg-slate-700 px-3 py-1 text-slate-100 hover:bg-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
            disabled={busy}
            onClick={() => publish.mutate()}
            type="button"
          >
            {t('admin.grid.publish')}
          </button>
        ) : null}
        {offerable ? (
          <span className="flex items-center gap-2">
            <select
              aria-label={t('admin.shiftDetail.offerTarget')}
              className="rounded bg-slate-900 p-1 text-slate-100"
              disabled={busy}
              onChange={(event) => setOfferTarget(event.target.value)}
              value={offerTarget}
            >
              <option value="">{t('admin.shiftDetail.offerTargetPool')}</option>
              {(offerGroups.data ?? []).map((group) => (
                <option key={group.id} value={group.id}>
                  {t('admin.grid.offerToGroup', { group: group.name })}
                </option>
              ))}
            </select>
            <button
              className="rounded border border-amber-600 px-3 py-1 text-amber-200 hover:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
              disabled={busy}
              onClick={() => offer.mutate()}
              title={t('admin.shiftDetail.offerHint')}
              type="button"
            >
              {t('admin.shiftDetail.offer')}
            </button>
          </span>
        ) : null}
        {offered ? (
          <span className="rounded bg-amber-900/40 px-2 py-1 text-xs text-amber-200">
            {props.shift.offeredGroupId
              ? t('admin.shiftDetail.offeredToGroup', {
                  group:
                    offerGroups.data?.find((group) => group.id === props.shift.offeredGroupId)
                      ?.name ?? '—',
                })
              : t('admin.shiftDetail.offered')}
          </span>
        ) : null}
        <button
          className="rounded border border-slate-600 px-3 py-1 text-slate-200 hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
          disabled={busy || !remindable}
          title={remindable ? undefined : t('admin.shiftDetail.remindLocked')}
          onClick={() => remind.mutate()}
          type="button"
        >
          {t('admin.shiftDetail.remind')}
        </button>
        {deleteStep === 'confirm' ? (
          <span className="flex items-center gap-2">
            <button
              className={dangerClass}
              disabled={busy}
              onClick={() => remove.mutate(false)}
              type="button"
            >
              {t('admin.shiftDetail.deleteConfirm')}
            </button>
            {cancelButton}
          </span>
        ) : deleteStep === 'idle' ? (
          <button
            className="rounded border border-rose-800 px-3 py-1 text-rose-300 hover:border-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
            disabled={busy || locked}
            title={locked ? t('admin.shiftDetail.deleteLocked') : undefined}
            onClick={() => setDeleteStep('confirm')}
            type="button"
          >
            {t('admin.grid.delete')}
          </button>
        ) : null}
      </div>

      {deleteStep === 'past' || deleteStep === 'final' ? (
        <div
          className="mt-3 rounded border border-rose-700 bg-rose-950/40 p-3 text-sm text-rose-200"
          role="alertdialog"
          aria-label={
            deleteStep === 'past'
              ? t('admin.shiftDetail.deletePast.pastTitle')
              : t('admin.shiftDetail.deletePast.finalTitle')
          }
        >
          <p className="font-semibold">
            {deleteStep === 'past'
              ? t('admin.shiftDetail.deletePast.pastTitle')
              : t('admin.shiftDetail.deletePast.finalTitle')}
          </p>
          <p className="mt-1">
            {deleteStep === 'past'
              ? t('admin.shiftDetail.deletePast.pastText')
              : t('admin.shiftDetail.deletePast.finalText')}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {deleteStep === 'past' ? (
              <button
                className={dangerClass}
                disabled={busy}
                onClick={() => setDeleteStep('final')}
                type="button"
              >
                {t('admin.shiftDetail.deletePast.continue')}
              </button>
            ) : (
              <button
                className={dangerClass}
                disabled={busy}
                onClick={() => remove.mutate(true)}
                type="button"
              >
                {t('admin.shiftDetail.deletePast.delete')}
              </button>
            )}
            {cancelButton}
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="mt-2 text-xs text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )

  function errorText(cause: unknown): string {
    if (cause instanceof ApiError && cause.code === 'oncall_shift_locked') {
      const reason = lockedReason(cause)

      if (reason === 'confirmed') {
        return t('admin.shiftDetail.lockedConfirmed')
      }

      if (reason === 'started') {
        return t('admin.shiftDetail.lockedStarted')
      }

      return t('admin.shiftDetail.lockedState')
    }

    if (cause instanceof ApiError && cause.code === 'oncall_shift_invalid_transition') {
      return t('admin.shiftDetail.lockedTransition')
    }

    if (cause instanceof ApiError && cause.code === 'oncall_invalid_shift_state') {
      return t('admin.errors.oncall_invalid_shift_state')
    }

    if (cause instanceof ApiError && cause.code === 'oncall_shift_started') {
      return t('admin.errors.oncall_shift_started')
    }

    if (cause instanceof ApiError && cause.code === 'oncall_shift_ended') {
      return t('admin.errors.oncall_shift_ended')
    }

    return t('admin.errors.unknown')
  }
}
