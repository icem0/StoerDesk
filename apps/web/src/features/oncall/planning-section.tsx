import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'
import type { TFunction } from 'i18next'
import { ONCALL_TIMEZONE, type OnCallSettingsResponse, type OnCallShift } from '@stoerdesk/shared'

import { ApiError, apiFetch } from '../../lib/api'
import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'
import { usePermission } from '../../auth/usePermission'
import { ShiftDetailDialog } from './shift-detail-dialog'

/**
 * The weekly planning tool of the readiness (`specs/04-oncall.md` §4a.3,
 * §4a.4, §4a.8).
 *
 * The tool lives in the readiness view where the calendar already shows who is
 * on duty: an admin sees the shifts of a week, generates the slots of the plan,
 * assigns or reassigns a technician, publishes a draft and deletes a slot that
 * did not start. The server guards (`oncall.plan`, `oncall.admin`) stay the only
 * enforcement point — the section is hidden for a role without them and every
 * action is disabled when its key is missing.
 */

type PlanningPool = {
  id: string
  name: string
  active?: boolean
  groupId?: string | null
}

type PoolMember = {
  id: string
  givenName: string
  familyName: string
  email: string
}

const handledErrorCodes = [
  'session_invalid',
  'forbidden',
  'invalid_request',
  'oncall_shift_not_found',
  'oncall_shift_locked',
  'oncall_shift_started',
  'oncall_range_too_large',
  'oncall_range_invalid',
  'oncall_shift_unassigned',
  'oncall_shift_invalid_transition',
  'oncall_shift_range_invalid',
  'oncall_pool_inactive',
] as const

const jsonHeaders = { 'content-type': 'application/json' }

function errorMessage(t: TFunction<'oncall'>, error: unknown): string {
  const code =
    error instanceof ApiError &&
    error.code !== undefined &&
    (handledErrorCodes as readonly string[]).includes(error.code)
      ? error.code
      : 'unknown'

  return t(`admin.errors.${code}`)
}

function formatInstant(value: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: ONCALL_TIMEZONE,
  }).format(new Date(value))
}

function localIsoDate(value: Date): string {
  const zoned = toZonedTime(value, ONCALL_TIMEZONE)

  return [
    zoned.getUTCFullYear().toString().padStart(4, '0'),
    (zoned.getUTCMonth() + 1).toString().padStart(2, '0'),
    zoned.getUTCDate().toString().padStart(2, '0'),
  ].join('-')
}

function addDaysToIso(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map((part) => Number(part))
  const next = new Date(Date.UTC(year!, month! - 1, day! + days))

  return next.toISOString().slice(0, 10)
}

function weekStartIso(weekStartWeekday: number): string {
  const today = localIsoDate(new Date())
  const [year, month, day] = today.split('-').map((part) => Number(part))
  const weekday = new Date(Date.UTC(year!, month! - 1, day!)).getUTCDay()
  const offset = (weekday - weekStartWeekday + 7) % 7

  return addDaysToIso(today, -offset)
}

function weekBounds(iso: string): { from: string; to: string } {
  return {
    from: fromZonedTime(`${iso}T00:00:00`, ONCALL_TIMEZONE).toISOString(),
    to: fromZonedTime(`${addDaysToIso(iso, 7)}T00:00:00`, ONCALL_TIMEZONE).toISOString(),
  }
}

function displayName(member: PoolMember): string {
  const name = `${member.givenName} ${member.familyName}`.trim()

  return name === '' ? member.email : name
}

function technicianName(shift: OnCallShift): string {
  const technician = shift.technician

  if (technician === undefined || technician === null) {
    return '—'
  }

  const name = `${technician.givenName} ${technician.familyName}`.trim()

  return name === '' ? technician.email : name
}

function usePlanningSettings() {
  return useQuery({
    queryKey: ['oncall', 'settings'],
    queryFn: () => apiFetch<OnCallSettingsResponse>('/v1/settings/oncall'),
    retry: false,
  })
}

/** The user groups an admin may offer a shift to (WP-M53-08). */
function useOfferGroups(enabled: boolean) {
  return useQuery({
    queryKey: ['oncall', 'offer-groups'],
    queryFn: async () => {
      const answer = await apiFetch<{ groups?: { id: string; name: string }[] }>(
        '/v1/oncall/offer-groups',
      )

      return Array.isArray(answer.groups) ? answer.groups : []
    },
    retry: false,
    enabled,
  })
}

/** The states a shift may be offered from (§4a.11.1): every state without a duty. */
const OFFERABLE = new Set(['UNFILLED', 'DRAFT', 'PLANNED', 'DECLINED'])

/** The value of the technician choice of a row: a user id, or the offer. */
function choiceOf(shift: OnCallShift): string {
  if (shift.offeredAt !== null && shift.offeredAt !== undefined && shift.userId === null) {
    return shift.offeredGroupId ? `offer:group:${shift.offeredGroupId}` : 'offer:pool'
  }

  return shift.userId ?? ''
}

function useMembers(poolId: string) {
  return useQuery({
    queryKey: ['oncall', 'members', poolId],
    queryFn: () => apiFetch<{ members: PoolMember[] }>(`/v1/oncall/pools/${poolId}/members`),
    retry: false,
    enabled: poolId !== '',
  })
}

function useShifts(poolId: string, week: string) {
  const { from, to } = weekBounds(week)

  return useQuery({
    queryKey: ['oncall', 'shifts', poolId, from, to],
    queryFn: () => {
      const params = new URLSearchParams({ from, to })

      if (poolId !== '') {
        params.set('poolId', poolId)
      }

      return apiFetch<{ shifts: OnCallShift[] }>(`/v1/oncall/shifts?${params.toString()}`)
    },
    retry: false,
  })
}

export function PlanningSection({
  pools,
  defaultPoolId,
  mayPlan,
  mayAdmin,
}: {
  pools: PlanningPool[]
  defaultPoolId: string | null
  mayPlan: boolean
  mayAdmin: boolean
}) {
  const { t, i18n } = useTranslation('oncall')
  const queryClient = useQueryClient()
  const settings = usePlanningSettings()
  // `null` means "not chosen yet": fall back to the default pool until the user
  // picks a pool or explicitly chooses "all pools" (`''`).
  const [chosenPoolId, setChosenPoolId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [weekStart, setWeekStart] = useState(() => weekStartIso(1))
  const initialisedWeek = useRef(false)

  useEffect(() => {
    if (!initialisedWeek.current && settings.data !== undefined) {
      initialisedWeek.current = true
      setWeekStart(weekStartIso(settings.data.weekStartWeekday))
    }
  }, [settings.data])

  const poolId = chosenPoolId ?? defaultPoolId ?? settings.data?.defaultPoolId ?? pools[0]?.id ?? ''
  const shifts = useShifts(poolId, weekStart)
  const members = useMembers(poolId)

  const activePool = pools.find((pool) => pool.id === poolId)

  const invalidate = () => {
    // The offers of the own pools and the dialog read the plan as well.
    void queryClient.invalidateQueries({ queryKey: ['oncall'] })
    void queryClient.invalidateQueries({ queryKey: ['oncall', 'shifts'] })
    void queryClient.invalidateQueries({ queryKey: ['oncall', 'warnings'] })
    void queryClient.invalidateQueries({ queryKey: ['oncall', 'pools'] })
    void queryClient.invalidateQueries({ queryKey: ['oncall', 'swaps'] })
  }

  const generate = useMutation({
    mutationFn: () => {
      const { from, to } = weekBounds(weekStart)

      return apiFetch<{ created: number; skipped: number; overlapping: number }>(
        '/v1/oncall/shifts/generate',
        {
          method: 'POST',
          headers: jsonHeaders,
          body: JSON.stringify({ poolId, from, to }),
        },
      )
    },
    onSuccess: (result) => {
      setFeedback(
        t('admin.grid.generated', {
          created: result.created,
          skipped: result.skipped,
          overlapping: result.overlapping,
        }),
      )
      invalidate()
    },
  })

  const update = useMutation({
    mutationFn: (input: { id: string; body: Record<string, unknown> }) =>
      apiFetch<OnCallShift>(`/v1/oncall/shifts/${input.id}`, {
        method: 'PATCH',
        headers: jsonHeaders,
        body: JSON.stringify(input.body),
      }),
    onSuccess: invalidate,
  })

  const remove = useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/v1/oncall/shifts/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })

  // The offer to the pool or to a user group (ADR-0078, WP-M53-08): the
  // members receive it and the first one who takes it holds the shift.
  const offerGroups = useOfferGroups(mayAdmin)
  const offer = useMutation({
    mutationFn: (input: { id: string; groupId: string | null }) =>
      apiFetch<OnCallShift>(`/v1/oncall/shifts/${input.id}/offer`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ groupId: input.groupId }),
      }),
    onSuccess: invalidate,
  })
  const showNames = usePermission('oncall.read_names')
  const [detailShift, setDetailShift] = useState<OnCallShift | null>(null)

  const mutationError = generate.error ?? update.error ?? remove.error ?? offer.error
  // A fixed order (WP-M53-09): parallel shifts keep their row after every
  // write — start, pool name, id.
  const rows = [...(shifts.data?.shifts ?? [])].sort(
    (a, b) =>
      new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime() ||
      (pools.find((pool) => pool.id === a.poolId)?.name ?? '').localeCompare(
        pools.find((pool) => pool.id === b.poolId)?.name ?? '',
      ) ||
      a.id.localeCompare(b.id),
  )
  const started = (shift: OnCallShift) => new Date(shift.startsAt) <= new Date()
  /**
   * The delete of a shift (ADR-0047, ADR-0058): a shift that has not started
   * is released by the delete — also a confirmed one. A shift that started
   * keeps its place in the history: a confirmed or a swapped shift, and a
   * published shift that started. A shift that nobody ever confirmed may be
   * deleted, also when it started.
   */
  const deletable = (shift: OnCallShift) =>
    !started(shift) ||
    (shift.state !== 'CONFIRMED' && shift.state !== 'SWAP_REQUESTED' && shift.state !== 'PLANNED')
  const candidates = members.data?.members ?? []
  const declined = rows.filter((shift) => shift.state === 'DECLINED').length
  const unfilled = rows.filter((shift) => shift.state === 'UNFILLED').length

  return (
    <section className="mt-6 panel p-4">
      <div className="flex items-center gap-1">
        <h2 className="text-lg font-semibold">{t('admin.grid.title')}</h2>
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: t('admin.grid.title') })}
          text={
            activePool?.groupId
              ? [t('admin.grid.hint'), t('admin.grid.groupMembersHint')].join('\n\n')
              : t('admin.grid.hint')
          }
        />
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          {t('admin.grid.pool')}
          <select
            className="rounded bg-slate-950 p-2 text-slate-100"
            value={poolId}
            onChange={(event) => setChosenPoolId(event.target.value)}
          >
            <option value="">{t('admin.grid.allPools')}</option>
            {pools.map((pool) => (
              <option key={pool.id} value={pool.id}>
                {pool.name}
                {pool.active === false ? ` (${t('admin.pools.activeOff')})` : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('admin.grid.week')}
          <input
            className="rounded bg-slate-950 p-2 text-slate-100"
            type="date"
            value={weekStart}
            onChange={(event) => setWeekStart(event.target.value)}
          />
        </label>
        <button
          className="rounded border border-slate-600 px-3 py-2 text-slate-200"
          type="button"
          onClick={() => setWeekStart(addDaysToIso(weekStart, -7))}
        >
          {t('admin.grid.previous')}
        </button>
        <button
          className="rounded border border-slate-600 px-3 py-2 text-slate-200"
          type="button"
          onClick={() => setWeekStart(addDaysToIso(weekStart, 7))}
        >
          {t('admin.grid.next')}
        </button>
        <button
          className="rounded bg-accent-600 px-4 py-2 font-medium text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
          type="button"
          disabled={!mayPlan || poolId === '' || generate.isPending}
          onClick={() => {
            setFeedback(null)
            generate.mutate()
          }}
        >
          {generate.isPending ? t('admin.grid.generating') : t('admin.grid.generate')}
        </button>
      </div>

      {feedback ? <p className="mt-2 text-sm text-emerald-400">{feedback}</p> : null}
      {mutationError ? (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {errorMessage(t, mutationError)}
        </p>
      ) : null}

      {shifts.isPending ? (
        <p className="mt-2 text-sm text-slate-400">{t('admin.loading')}</p>
      ) : rows.length === 0 ? (
        <p className="mt-2 text-sm text-slate-400">{t('admin.grid.empty')}</p>
      ) : (
        <>
          <p className="mt-3 text-sm text-slate-400">
            {t('admin.grid.summary', { total: rows.length, declined, unfilled })}
          </p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400">
                  <th className="py-2">{t('admin.grid.startsAt')}</th>
                  <th className="py-2">{t('admin.grid.endsAt')}</th>
                  <th className="py-2">{t('admin.grid.pool')}</th>
                  <th className="py-2">{t('admin.grid.state')}</th>
                  <th className="py-2">{t('admin.grid.technician')}</th>
                  <th className="py-2">{t('admin.grid.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((shift) => {
                  const pool = pools.find((row) => row.id === shift.poolId)
                  const inMembers = candidates.some((member) => member.id === shift.userId)

                  return (
                    <tr
                      key={shift.id}
                      className={`border-b border-slate-800 align-top ${
                        shift.state === 'DECLINED' ? 'bg-rose-950/20' : ''
                      }`}
                    >
                      <td className="py-2 pr-2">{formatInstant(shift.startsAt, i18n.language)}</td>
                      <td className="py-2 pr-2">{formatInstant(shift.endsAt, i18n.language)}</td>
                      <td className="py-2 pr-2">{pool?.name ?? '—'}</td>
                      <td
                        className={`py-2 pr-2 ${
                          shift.state === 'DECLINED'
                            ? 'text-rose-300'
                            : shift.state === 'UNFILLED'
                              ? 'text-rose-400'
                              : ''
                        }`}
                      >
                        {t(`admin.state.${shift.state}`)}
                      </td>
                      <td className="py-2 pr-2">
                        <select
                          aria-label={t('admin.grid.technician')}
                          className="rounded bg-slate-950 p-1 text-slate-100"
                          title={
                            shift.state === 'DECLINED' ? t('admin.grid.reassignHint') : undefined
                          }
                          value={choiceOf(shift)}
                          onChange={(event) => {
                            const value = event.target.value

                            // The offer: to the pool, or to a user group.
                            if (value.startsWith('offer:')) {
                              offer.mutate({
                                id: shift.id,
                                groupId: value.startsWith('offer:group:')
                                  ? value.slice('offer:group:'.length)
                                  : null,
                              })

                              return
                            }

                            // „Nicht zugewiesen“ never publishes: the shift
                            // is unfilled again and its technician is told
                            // (WP-M46-10).
                            if (value === '') {
                              update.mutate({ id: shift.id, body: { userId: null } })

                              return
                            }

                            update.mutate({
                              id: shift.id,
                              body: {
                                userId: value,
                                // The handover of a confirmed or swapped shift
                                // stays published (WP-M23-10); every other
                                // assignment waits for the publication.
                                ...(shift.state === 'CONFIRMED' || shift.state === 'SWAP_REQUESTED'
                                  ? { publish: true }
                                  : {}),
                              },
                            })
                          }}
                          disabled={!mayAdmin || update.isPending || offer.isPending}
                        >
                          <option value="">
                            {shift.state === 'CONFIRMED' || shift.state === 'SWAP_REQUESTED'
                              ? t('admin.grid.releaseUnassigned')
                              : t('admin.grid.unassigned')}
                          </option>
                          {candidates.map((member) => (
                            <option key={member.id} value={member.id}>
                              {displayName(member)}
                            </option>
                          ))}
                          {shift.userId !== null && !inMembers ? (
                            <option value={shift.userId}>{technicianName(shift)}</option>
                          ) : null}
                          {mayAdmin &&
                          (OFFERABLE.has(shift.state) || choiceOf(shift).startsWith('offer:')) &&
                          !started(shift) ? (
                            <optgroup label={t('admin.grid.offerGroup')}>
                              <option value="offer:pool">
                                {t('admin.grid.offerToPool', { pool: pool?.name ?? '—' })}
                              </option>
                              {(offerGroups.data ?? []).map((group) => (
                                <option key={group.id} value={`offer:group:${group.id}`}>
                                  {t('admin.grid.offerToGroup', { group: group.name })}
                                </option>
                              ))}
                            </optgroup>
                          ) : null}
                        </select>
                      </td>
                      <td className="py-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            className="rounded border border-slate-600 px-3 py-1 text-slate-200 hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                            onClick={() => setDetailShift(shift)}
                            type="button"
                          >
                            {t('admin.grid.details')}
                          </button>
                          {shift.state === 'DRAFT' ? (
                            <button
                              className="rounded bg-accent-600 px-3 py-1 text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
                              type="button"
                              disabled={!mayAdmin || update.isPending}
                              onClick={() =>
                                update.mutate({ id: shift.id, body: { publish: true } })
                              }
                            >
                              {t('admin.grid.publish')}
                            </button>
                          ) : null}
                          <button
                            className="rounded border border-rose-800 px-3 py-1 text-rose-300 disabled:opacity-50"
                            type="button"
                            title={deletable(shift) ? undefined : t('admin.grid.locked')}
                            disabled={!mayAdmin || remove.isPending || !deletable(shift)}
                            onClick={() => remove.mutate(shift.id)}
                          >
                            {t('admin.grid.delete')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {detailShift !== null ? (
        <ShiftDetailDialog
          onChanged={invalidate}
          onClose={() => setDetailShift(null)}
          poolName={pools.find((row) => row.id === detailShift.poolId)?.name ?? null}
          shift={rows.find((row) => row.id === detailShift.id) ?? detailShift}
          showNames={showNames}
        />
      ) : null}
    </section>
  )
}
