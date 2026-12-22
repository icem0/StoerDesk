import { useCallback, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toZonedTime } from 'date-fns-tz'
import type { OnCallShift } from '@stoerdesk/shared'
import { ONCALL_TIMEZONE } from '@stoerdesk/shared'

import { Link } from 'react-router-dom'

import { apiFetch, ApiError } from '../../lib/api'
import { useMe, usePermission } from '../../auth/usePermission'
import { useShiftActions } from './use-shift-actions'
import { ReadinessCalendar } from './readiness-calendar'
import { PlanningSection } from './planning-section'
import { OfferedShiftsSection } from './offered-shifts-section'
import { SwapOffersSection } from './oncall-inbox'
import { useOncallInbox, type OncallInbox } from './use-oncall-inbox'
import { BoundedList } from './bounded-list'
import { OpenShiftsSection } from './open-shifts-section'
import { ReminderSection } from './reminder-section'
import { YearReportButton } from './year-report-button'
import { ShiftDetailDialog } from './shift-detail-dialog'
import { AdminLayout } from '../../components/admin-layout'
import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'

/**
 * My on-call shifts (`specs/04-oncall.md` §4a.4, §4a.5, §4a.7; WP-M8-14).
 *
 * The page is the readiness page of the office (WP-M10-34): the readiness
 * calendar of everybody who has the readiness comes first, the own readiness
 * (own shifts grouped into upcoming and past shifts, the personal iCal feed,
 * confirm, decline and swap) below it. An admin reaches the administration of
 * the readiness from a button at the top; for everybody else the button stays
 * hidden.
 *
 * The signed-in technician confirms and declines planned shifts, requests swaps
 * of confirmed shifts and cancels their own pending swap requests. The personal
 * iCal URL is fetched through `GET /api/v1/oncall/ical-url` so the token never
 * leaves this route as a value the page could log; the page only displays and
 * copies the feed URL it received.
 *
 * Server guards (`oncall.read`/`oncall.confirm`/`oncall.swap`) are the only
 * enforcement point — the page only hides what the role may not do. The names
 * of the technicians in the readiness calendar follow the permission
 * `oncall.read_names` (WP-M14-131): a role without it reads the same calendar
 * without the names (WP-M14-132).
 */

const RANGE_DAYS = 180
const DAY_MS = 24 * 60 * 60 * 1000

function formatLocal(value: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: ONCALL_TIMEZONE,
  }).format(toZonedTime(value, ONCALL_TIMEZONE))
}

const handledErrorCodes = [
  'session_invalid',
  'forbidden',
  'invalid_request',
  'oncall_shift_not_found',
  'oncall_shift_started',
  'oncall_decline_reason_required',
  'swap_taken',
  'swap_not_pending',
  'swap_already_open',
  'oncall_swap_request_not_found',
  'unknown',
] as const

function errorMessage(t: ReturnType<typeof useTranslation>['t'], error: unknown): string {
  const code =
    error instanceof ApiError &&
    error.code !== undefined &&
    (handledErrorCodes as readonly string[]).includes(error.code)
      ? error.code
      : 'unknown'

  return t(`admin.errors.${code}`)
}

type PoolMember = { id: string; givenName: string; familyName: string; email: string }

function MyShiftsPageContent({
  meUserId,
  pools,
  mayConfirm,
  maySwap,
  mayAdmin,
  mayPlan,
  mayShowNames,
}: {
  meUserId: string
  pools: { id: string; name: string; active?: boolean; groupId?: string | null }[]
  mayConfirm: boolean
  maySwap: boolean
  mayAdmin: boolean
  mayPlan: boolean
  mayShowNames: boolean
}) {
  const { t } = useTranslation('oncall')
  const queryClient = useQueryClient()
  const [now] = useState(() => Date.now())
  const [detailShift, setDetailShift] = useState<OnCallShift | null>(null)

  const from = new Date(now - RANGE_DAYS * DAY_MS).toISOString()
  const to = new Date(now + RANGE_DAYS * DAY_MS).toISOString()
  const params = new URLSearchParams({ from, to })

  const shiftsQuery = useQuery({
    queryKey: ['oncall', 'my-shifts', from, to],
    queryFn: () => apiFetch<{ shifts: OnCallShift[] }>(`/v1/oncall/shifts?${params.toString()}`),
    retry: false,
  })

  const ical = useQuery({
    queryKey: ['oncall', 'ical-url'],
    queryFn: () => apiFetch<{ url: string }>('/v1/oncall/ical-url'),
    retry: false,
  })

  const memberCache = useRef<Map<string, PoolMember[]>>(new Map())

  const membersOf = useCallback(
    (poolId: string): PoolMember[] => {
      let members = memberCache.current.get(poolId)

      if (members === undefined) {
        const fetched: PoolMember[] = []
        memberCache.current.set(poolId, fetched)
        void apiFetch<{ members: PoolMember[] }>(`/v1/oncall/pools/${poolId}/members`).then(
          (result) => {
            for (const member of result.members) {
              fetched.push(member)
            }
            void queryClient.invalidateQueries({ queryKey: ['oncall', 'my-shifts'] })
          },
        )
        members = fetched
      }

      return members
    },
    [queryClient],
  )

  const poolNames = useMemo(
    () => Object.fromEntries(pools.map((pool) => [pool.id, pool.name])),
    [pools],
  )

  const rows = (shiftsQuery.data?.shifts ?? []).filter((shift) => shift.userId === meUserId)
  const upcomingAll = rows.filter((shift) => new Date(shift.startsAt).getTime() >= now)
  // The own shifts that wait for an answer stand at the top of the page
  // (WP-M53-15); the list „Kommende Schichten“ keeps the answered ones. A
  // planned shift that already runs still waits for the answer until it ends.
  const awaiting = rows.filter(
    (shift) =>
      (shift.state === 'DRAFT' || shift.state === 'PLANNED') &&
      new Date(shift.endsAt).getTime() > now,
  )
  const upcoming = upcomingAll.filter((shift) => !awaiting.includes(shift))
  const past = rows.filter(
    (shift) => new Date(shift.startsAt).getTime() < now && !awaiting.includes(shift),
  )

  // The inbox answers the open swap of every own shift, so it survives a reload (WP-M71-01).
  const inbox = useOncallInbox()
  const swapFor = (shiftId: string) =>
    (inbox.data?.mySwaps ?? []).find((swap) => swap.shiftId === shiftId) ?? null

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['oncall', 'my-shifts'] })
    void queryClient.invalidateQueries({ queryKey: ['oncall', 'inbox'] })
  }

  const requestSwapFn = useCallback(async (shiftId: string, targetUserId: string | undefined) => {
    return apiFetch(`/v1/oncall/shifts/${shiftId}/swap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ targetUserId }),
    })
  }, [])

  const cancelSwapFn = useCallback(async (swapId: string) => {
    return apiFetch(`/v1/oncall/swaps/${swapId}/cancel`, { method: 'POST' })
  }, [])

  const shiftError = shiftsQuery.error

  if (shiftsQuery.isPending || ical.isPending) {
    return <p className="mt-2 text-sm text-slate-400">{t('admin.loading')}</p>
  }

  if (shiftError) {
    return (
      <p role="alert" className="mt-2 text-sm text-red-400">
        {errorMessage(t, shiftError)}
      </p>
    )
  }

  return (
    <AdminLayout>
      <div className="flex items-center gap-1">
        <h1 className="text-2xl font-semibold">{t('readiness.pageTitle')}</h1>
        <HelpPopover
          className={helpTriggerClass}
          topic={t('readiness.pageTitle')}
          text={mayShowNames ? t('readiness.pageHint') : t('readiness.pageHintWithoutNames')}
        />
      </div>

      {/* What waits for the own answer comes first (WP-M53-15, WP-M69-01):
          the offers and the assigned shifts that wait for a confirmation stand
          in one block at the top, and the block keeps its place with an empty
          list so the answer is never searched below. */}
      {mayConfirm ? (
        <section className="mt-6 panel p-4 ring-1 ring-accent-500/50">
          <div className="flex items-center gap-1">
            <h2 className="text-lg font-semibold">{t('readiness.answer.title')}</h2>
            <HelpPopover
              className={helpTriggerClass}
              topic={t('readiness.answer.title')}
              text={t('readiness.answer.hint')}
            />
          </div>

          <OfferedShiftsSection embedded mayClaim={mayConfirm} pools={pools} />
          <SwapOffersSection mayAccept={maySwap} />

          <h3 className="mt-4 text-sm font-semibold text-slate-200">
            {t('readiness.answer.assignedTitle')}
          </h3>
          {awaiting.length === 0 ? (
            <p className="mt-1 text-sm text-slate-400">{t('readiness.answer.empty')}</p>
          ) : (
            <BoundedList
              className="mt-2 flex flex-col gap-2"
              initial={3}
              items={awaiting}
              keyOf={(shift) => shift.id}
            >
              {(shift) => (
                <ShiftCard
                  shift={{
                    ...shift,
                    poolName: poolNames[shift.poolId] ?? null,
                  }}
                  initialSwap={swapFor(shift.id)}
                  mayConfirm={mayConfirm}
                  maySwap={maySwap}
                  membersOf={membersOf}
                  meUserId={meUserId}
                  onRequestSwap={(shiftId, targetUserId) =>
                    void requestSwapFn(shiftId, targetUserId).then(() => void invalidate())
                  }
                  onCancelSwap={(swapId) => void cancelSwapFn(swapId).then(() => void invalidate())}
                  onShowDetails={(shift) => setDetailShift(shift)}
                />
              )}
            </BoundedList>
          )}
        </section>
      ) : null}

      {/* The own shifts sit above the calendar (WP-M69-01): the technician
          reads his duty before the overview, and the lists stay bounded so the
          plan below is reachable without a long scroll. */}
      <section className="mt-6 panel p-4">
        <div className="flex items-center gap-1">
          <h2 className="text-lg font-semibold">{t('admin.myShifts.title')}</h2>
          <HelpPopover
            className={helpTriggerClass}
            topic={t('admin.myShifts.title')}
            text={t('admin.myShifts.hint')}
          />
        </div>

        <div className="mt-3">
          <h3 className="text-sm font-semibold text-slate-200">{t('admin.myShifts.upcoming')}</h3>
          {upcoming.length === 0 ? (
            <p className="mt-1 text-sm text-slate-400">{t('admin.myShifts.none')}</p>
          ) : (
            <BoundedList
              className="mt-2 flex flex-col gap-2"
              initial={4}
              items={upcoming}
              keyOf={(shift) => shift.id}
            >
              {(shift) => (
                <ShiftCard
                  shift={{
                    ...shift,
                    poolName: poolNames[shift.poolId] ?? null,
                  }}
                  initialSwap={swapFor(shift.id)}
                  mayConfirm={mayConfirm}
                  maySwap={maySwap}
                  membersOf={membersOf}
                  meUserId={meUserId}
                  onRequestSwap={(shiftId, targetUserId) =>
                    void requestSwapFn(shiftId, targetUserId).then(() => void invalidate())
                  }
                  onCancelSwap={(swapId) => void cancelSwapFn(swapId).then(() => void invalidate())}
                  onShowDetails={(shift) => setDetailShift(shift)}
                />
              )}
            </BoundedList>
          )}
        </div>

        <div className="mt-5">
          <h3 className="text-sm font-semibold text-slate-200">{t('admin.myShifts.past')}</h3>
          {past.length === 0 ? (
            <p className="mt-1 text-sm text-slate-400">{t('admin.myShifts.none')}</p>
          ) : (
            <BoundedList
              className="mt-2 flex flex-col gap-2"
              initial={3}
              items={past}
              keyOf={(shift) => shift.id}
            >
              {(shift) => (
                <ShiftCard
                  shift={{
                    ...shift,
                    poolName: poolNames[shift.poolId] ?? null,
                  }}
                  initialSwap={swapFor(shift.id)}
                  mayConfirm={false}
                  maySwap={false}
                  membersOf={membersOf}
                  meUserId={meUserId}
                  onShowDetails={(shift) => setDetailShift(shift)}
                />
              )}
            </BoundedList>
          )}
        </div>
      </section>

      <div className="mt-6">
        <ReadinessCalendar
          icalUrl={ical.data?.url}
          pools={pools}
          shifts={shiftsQuery.data?.shifts ?? []}
          showNames={mayShowNames}
        />
      </div>

      <ReminderSection />

      {/* The line between „I stand duty“ and „I plan the duty“ (WP-M76-01):
          everything above is the own duty of every technician, everything
          below is only for planners and admins and has a band of its own. */}
      {mayAdmin || mayPlan ? (
        <section
          aria-labelledby="oncall-manage-title"
          className="mt-10 border-t border-slate-700 pt-6"
          data-testid="oncall-manage"
        >
          <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <div className="flex items-center gap-1">
                <h2 className="text-lg font-semibold" id="oncall-manage-title">
                  {t('readiness.manage.title')}
                </h2>
                <HelpPopover
                  className={helpTriggerClass}
                  topic={t('readiness.manage.title')}
                  text={t('readiness.manage.hint')}
                />
              </div>
            </div>
            {mayAdmin ? (
              <div className="flex flex-wrap items-center gap-2">
                <YearReportButton />
                <Link
                  className="rounded bg-slate-800 px-3 py-2 text-sm text-slate-200 hover:bg-slate-700"
                  to="/admin/oncall"
                >
                  {t('readiness.adminSettings')}
                </Link>
              </div>
            ) : null}
          </div>

          {mayAdmin ? (
            <OpenShiftsSection
              pools={pools}
              showNames={mayShowNames}
              shifts={shiftsQuery.data?.shifts ?? []}
            />
          ) : null}

          <PlanningSection
            defaultPoolId={null}
            mayAdmin={mayAdmin}
            mayPlan={mayPlan}
            pools={pools}
          />
        </section>
      ) : null}

      {detailShift !== null ? (
        <ShiftDetailDialog
          onChanged={() => void invalidate()}
          onClose={() => setDetailShift(null)}
          poolName={poolNames[detailShift.poolId] ?? null}
          shift={detailShift}
          showNames={mayShowNames}
        />
      ) : null}
    </AdminLayout>
  )
}

function ShiftCard({
  shift,
  mayConfirm,
  maySwap,
  membersOf,
  meUserId,
  onRequestSwap,
  onCancelSwap,
  onShowDetails,
  initialSwap,
}: {
  shift: OnCallShift & { poolName: string | null }
  /** The open swap of the shift from the inbox (WP-M71-01). */
  initialSwap?: OncallInbox['mySwaps'][number] | null
  mayConfirm?: boolean
  maySwap?: boolean
  membersOf: (poolId: string) => PoolMember[]
  meUserId: string
  onRequestSwap?: (shiftId: string, targetUserId: string | undefined) => void
  onCancelSwap?: (swapId: string) => void
  onShowDetails?: (shift: OnCallShift) => void
}) {
  const { t, i18n } = useTranslation('oncall')
  const queryClient = useQueryClient()
  const shiftActions = useShiftActions(shift.id)
  const [declineOpen, setDeclineOpen] = useState(false)
  const [declineReason, setDeclineReason] = useState('')
  const [declineError, setDeclineError] = useState<string | null>(null)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [swapOpen, setSwapOpen] = useState(false)
  const [swapTarget, setSwapTarget] = useState<string | undefined>(undefined)
  const [swapError, setSwapError] = useState<string | null>(null)
  // A swap made in this card wins until the next load; otherwise the server
  // answer of the inbox stands (WP-M71-01).
  const [localSwap, setLocalSwap] = useState<
    | {
        id: string
        status: string
        requestedByUserId: string | null
      }
    | null
    | undefined
  >(undefined)
  const openSwap = localSwap !== undefined ? localSwap : (initialSwap ?? null)
  const setOpenSwap = setLocalSwap

  const members = swapOpen || openSwap !== null ? membersOf(shift.poolId) : []

  const confirmMut = useMutation({
    mutationFn: () => shiftActions.confirm(),
    onSuccess: () => {
      setConfirmError(null)
      void queryClient.invalidateQueries({ queryKey: ['oncall', 'my-shifts'] })
    },
    onError: (error) => {
      setConfirmError(errorMessage(t, error))
    },
  })

  const declineMut = useMutation({
    mutationFn: () => shiftActions.decline(declineReason),
    onSuccess: () => {
      setDeclineError(null)
      setDeclineOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['oncall', 'my-shifts'] })
    },
    onError: (error) => {
      setDeclineError(errorMessage(t, error))
    },
  })

  const requestMut = useMutation({
    mutationFn: async () => {
      void onRequestSwap?.(shift.id, swapTarget)
    },
    onSuccess: (result) => {
      const swap = (
        result as
          { swap?: { id: string; status: string; requestedByUserId: string | null } } | undefined
      )?.swap
      if (swap) {
        setOpenSwap(swap)
      }
      setSwapOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['oncall', 'my-shifts'] })
    },
    onError: (error) => {
      setSwapError(errorMessage(t, error))
    },
  })

  const cancelMut = useMutation({
    mutationFn: async () => {
      if (openSwap === null) {
        return
      }

      void onCancelSwap?.(openSwap.id)
    },
    onSuccess: () => {
      setOpenSwap(null)
      void queryClient.invalidateQueries({ queryKey: ['oncall', 'my-shifts'] })
    },
    onError: (error) => {
      setSwapError(errorMessage(t, error))
    },
  })

  const isOwnPendingSwap =
    openSwap !== null && openSwap.status === 'PENDING' && openSwap.requestedByUserId === meUserId

  return (
    <article className="panel-inset p-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2 text-sm">
        <span className="font-semibold">
          {t('admin.myShifts.startsAt')}: {formatLocal(new Date(shift.startsAt), i18n.language)}
        </span>
        <span className="font-semibold">
          {t('admin.myShifts.endsAt')}: {formatLocal(new Date(shift.endsAt), i18n.language)}
        </span>
        <span>
          {t('admin.myShifts.pool')}: {shift.poolName ?? '—'}
        </span>
        <span className={`font-medium ${stateColor(shift.state)}`}>
          {t(`admin.state.${shift.state}`)}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        {(shift.state === 'DRAFT' || shift.state === 'PLANNED') && mayConfirm ? (
          <button
            className="rounded bg-emerald-700 px-3 py-1 text-white disabled:opacity-50"
            disabled={shiftActions.isPending}
            onClick={() => void confirmMut.mutate()}
          >
            {t('admin.myShifts.confirm')}
          </button>
        ) : null}
        {(shift.state === 'PLANNED' || shift.state === 'CONFIRMED') && mayConfirm ? (
          <button
            className="rounded border border-rose-800 px-3 py-1 text-rose-300 disabled:opacity-50"
            disabled={shiftActions.isPending}
            onClick={() => setDeclineOpen(true)}
          >
            {t('admin.myShifts.decline')}
          </button>
        ) : null}
        {shift.state === 'CONFIRMED' && maySwap && onRequestSwap && openSwap === null ? (
          <button
            className="rounded bg-accent-700 px-3 py-1 text-white disabled:opacity-50"
            disabled={requestMut.isPending}
            onClick={() => setSwapOpen(true)}
          >
            {t('admin.myShifts.swap')}
          </button>
        ) : null}
        {isOwnPendingSwap && onCancelSwap ? (
          <button
            className="rounded border border-rose-800 px-3 py-1 text-rose-300 disabled:opacity-50"
            disabled={cancelMut.isPending}
            onClick={() => void cancelMut.mutate()}
          >
            {t('admin.myShifts.cancel')}
          </button>
        ) : null}
        {onShowDetails ? (
          <button
            className="rounded bg-slate-700 px-3 py-1 text-slate-100"
            onClick={() => onShowDetails(shift)}
            type="button"
          >
            {t('admin.myShifts.details')}
          </button>
        ) : null}
      </div>

      {confirmError ? (
        <p role="alert" className="mt-2 text-xs text-rose-400">
          {confirmError}
        </p>
      ) : null}

      {shiftActions.rows.length > 0 ? (
        <div className="mt-2 rounded border border-amber-500/30 bg-amber-900/20 p-2">
          <p className="text-xs font-medium text-amber-200">{t('ticket:detail.offlineTitle')}</p>
          {shiftActions.rows.map((row) => (
            <div key={row.client_uuid} className="mt-1 flex flex-wrap items-baseline gap-2 text-xs">
              <span className="text-slate-300">{shiftActionLabel(t, row.action)}</span>
              <span className="text-slate-500">{shiftActionStatus(t, row.status)}</span>
              <span className="text-slate-500">
                {t('ticket:detail.offlineAge', { minutes: row.ageMinutes })}
              </span>
              {row.status === 'conflict' ? (
                <span className="text-rose-400">{row.error_code ?? 'unknown'}</span>
              ) : null}
              <button
                type="button"
                className="rounded bg-slate-600 px-2 py-1 text-slate-200 disabled:opacity-50"
                disabled={shiftActions.isPending}
                onClick={() => void shiftActions.retry(row)}
              >
                {t('ticket:detail.offlineAction.retry')}
              </button>
              {row.status === 'conflict' ? (
                <button
                  type="button"
                  className="rounded bg-rose-600 px-2 py-1 text-slate-200 disabled:opacity-50"
                  disabled={shiftActions.isPending}
                  onClick={() => void shiftActions.discard(row)}
                >
                  {t('ticket:detail.offlineAction.discard')}
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {openSwap !== null ? (
        <div className="mt-2 rounded border border-slate-800 bg-slate-950/60 p-2 text-sm text-slate-300">
          {t('admin.myShifts.openSwap')}:{' '}
          {openSwap.requestedByUserId === meUserId
            ? t('admin.myShifts.swapSent')
            : colleagueName(openSwap.requestedByUserId, members)}
          {` (${t(`admin.swapStatus.${openSwap.status}`)})`}
        </div>
      ) : null}

      {declineOpen ? (
        <DeclineForm
          reason={declineReason}
          onChange={setDeclineReason}
          onClose={() => setDeclineOpen(false)}
          onSubmit={() => {
            setDeclineError(null)
            void declineMut.mutate()
          }}
          error={declineError}
          pending={declineMut.isPending}
          t={t}
        />
      ) : null}

      {swapOpen ? (
        <SwapForm
          target={swapTarget}
          onChange={setSwapTarget}
          onClose={() => setSwapOpen(false)}
          onSubmit={() => {
            setSwapError(null)
            void requestMut.mutate()
          }}
          members={members.filter((member) => member.id !== meUserId)}
          pending={requestMut.isPending}
          error={swapError}
          t={t}
        />
      ) : null}
    </article>
  )

  function colleagueName(userId: string | null, members: PoolMember[]): string {
    if (userId === null) {
      return t('admin.myShifts.swapSent')
    }

    const member = members.find((m) => m.id === userId)

    return member
      ? `${member.givenName} ${member.familyName}`.trim() || member.email
      : t('admin.myShifts.swapSent')
  }
}

function stateColor(state: string): string {
  return (
    {
      PLANNED: 'text-amber-400',
      CONFIRMED: 'text-emerald-400',
      DECLINED: 'text-rose-400',
      SWAP_REQUESTED: 'text-purple-400',
    }[state] ?? 'text-slate-400'
  )
}

function shiftActionLabel(
  t: ReturnType<typeof useTranslation>['t'],
  action: 'confirm' | 'decline',
): string {
  return action === 'confirm' ? t('admin.myShifts.confirm') : t('admin.myShifts.decline')
}

function shiftActionStatus(
  t: ReturnType<typeof useTranslation>['t'],
  status: 'queued' | 'sending' | 'failed' | 'conflict',
): string {
  switch (status) {
    case 'queued':
      return t('ticket:detail.offlineStatus.queued')
    case 'sending':
      return t('ticket:detail.offlineStatus.sending')
    case 'failed':
      return t('ticket:detail.offlineStatus.failed')
    case 'conflict':
      return t('ticket:detail.offlineStatus.conflict')
  }
}

function DeclineForm({
  reason,
  onChange,
  onClose,
  onSubmit,
  error,
  pending,
  t,
}: {
  reason: string
  onChange: (value: string) => void
  onClose: () => void
  onSubmit: (reason: string) => void
  error: string | null
  pending: boolean | undefined
  t: ReturnType<typeof useTranslation>['t']
}) {
  const [localError, setLocalError] = useState<string | null>(null)

  return (
    <form
      className="mt-3 flex flex-col gap-2 rounded border border-slate-800 bg-slate-950/60 p-3"
      onSubmit={(event) => {
        event.preventDefault()
        const trimmed = reason.trim()
        if (trimmed.length < 5) {
          setLocalError(t('admin.myShifts.errors.reasonTooShort'))
          return
        }
        setLocalError(null)
        onSubmit(trimmed)
      }}
    >
      <label className="flex flex-col gap-1 text-sm">
        {t('admin.myShifts.declineReason')}
        <textarea
          className="rounded bg-slate-950 p-2 text-slate-100"
          maxLength={500}
          value={reason}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      {(error ?? localError) ? (
        <p role="alert" className="mt-1 text-xs text-rose-400">
          {error ?? localError}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="text-sm text-slate-400 hover:text-slate-200"
          onClick={onClose}
        >
          {t('common:back')}
        </button>
        <button
          className="rounded border border-rose-800 px-3 py-1 text-rose-300"
          type="submit"
          disabled={pending}
        >
          {t('admin.myShifts.decline')}
        </button>
      </div>
    </form>
  )
}

function SwapForm({
  target,
  onChange,
  onClose,
  onSubmit,
  members,
  pending,
  error,
  t,
}: {
  target: string | undefined
  onChange: (value: string | undefined) => void
  onClose: () => void
  onSubmit: () => void
  members: PoolMember[]
  pending: boolean | undefined
  error: string | null
  t: ReturnType<typeof useTranslation>['t']
}) {
  const wholePool = target === undefined
  const [localError, setLocalError] = useState<string | null>(null)

  return (
    <form
      className="mt-3 flex flex-col gap-2 rounded border border-slate-800 bg-slate-950/60 p-3"
      onSubmit={(event) => {
        event.preventDefault()
        setLocalError(null)
        onSubmit()
      }}
    >
      <div className="flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input checked={wholePool} onChange={() => onChange(undefined)} type="radio" />
          {t('admin.myShifts.swapWholePool')}
        </label>
        <label className="flex items-center gap-2">
          <input
            checked={!wholePool}
            onChange={(event) =>
              onChange(event.target.value === '' ? undefined : event.target.value)
            }
            type="radio"
          />
          {t('admin.myShifts.swapColleague')}
          <select
            className="ml-2 rounded bg-slate-950 p-1 text-slate-100"
            disabled={wholePool || pending}
            value={target ?? ''}
            onChange={(event) =>
              onChange(event.target.value === '' ? undefined : event.target.value)
            }
          >
            <option value="">{t('admin.myShifts.swapColleague')}</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {`${member.givenName} ${member.familyName}`.trim() || member.email}
              </option>
            ))}
          </select>
        </label>
      </div>
      {(error ?? localError) ? (
        <p role="alert" className="mt-1 text-xs text-rose-400">
          {error ?? localError}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="text-sm text-slate-400 hover:text-slate-200"
          onClick={onClose}
        >
          {t('common:back')}
        </button>
        <button
          className="rounded bg-accent-700 px-3 py-1 text-white disabled:opacity-50"
          disabled={pending}
          type="submit"
        >
          {t('admin.myShifts.swap')}
        </button>
      </div>
    </form>
  )
}

function MyShiftsPage() {
  const { t } = useTranslation('oncall')
  const me = useMe()
  const mayRead = usePermission('oncall.read')
  const mayConfirm = usePermission('oncall.confirm')
  const maySwap = usePermission('oncall.swap')
  const mayAdmin = usePermission('oncall.admin')
  const mayPlan = usePermission('oncall.plan')
  // The names of the technicians of the readiness are a right of their own
  // (`oncall.read_names`, WP-M14-131): a role without it reads the calendar
  // without the names (WP-M14-132).
  const mayShowNames = usePermission('oncall.read_names')
  const pools = useQuery({
    queryKey: ['oncall', 'pools'],
    queryFn: () =>
      apiFetch<{
        pools: { id: string; name: string; active?: boolean; groupId?: string | null }[]
      }>('/v1/oncall/pools'),
    retry: false,
  })

  if (me.isPending) {
    return <p className="mt-2 text-sm text-slate-400">{t('admin.loading')}</p>
  }

  if (me.isError || !me.data) {
    return (
      <p role="alert" className="mt-2 text-sm text-amber-300">
        {t('admin.sessionNotice')}
      </p>
    )
  }

  if (!mayRead) {
    return (
      <p role="alert" className="mt-2 text-sm text-amber-300">
        {t('admin.forbiddenNotice')}
      </p>
    )
  }

  if (pools.isError) {
    return (
      <p role="alert" className="mt-2 text-sm text-red-400">
        {t('admin.errors.unknown')}
      </p>
    )
  }

  return (
    <MyShiftsPageContent
      meUserId={me.data.user.id}
      pools={pools.data?.pools ?? []}
      mayConfirm={mayConfirm}
      maySwap={maySwap}
      mayAdmin={mayAdmin}
      mayPlan={mayPlan}
      mayShowNames={mayShowNames}
    />
  )
}

export { MyShiftsPage }
