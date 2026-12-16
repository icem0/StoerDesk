import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fromZonedTime } from 'date-fns-tz'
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
  'oncall_shift_ended',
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

/**
 * The Berlin calendar date of an instant as `YYYY-MM-DD` (WP-M46-11): read with
 * `Intl` in the time zone of the readiness, so the browser's own zone never
 * moves the first hours of a Monday into the week before.
 */
function localIsoDate(value: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ONCALL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value)
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? ''

  return `${part('year')}-${part('month')}-${part('day')}`
}

function addDaysToIso(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map((part) => Number(part))
  const next = new Date(Date.UTC(year!, month! - 1, day! + days))

  return next.toISOString().slice(0, 10)
}

/** The configured first day of the week that holds the date `iso` (WP-M46-11). */
function snapToWeekStart(iso: string, weekStartWeekday: number): string {
  const [year, month, day] = iso.split('-').map((part) => Number(part))
  const weekday = new Date(Date.UTC(year!, month! - 1, day!)).getUTCDay()
  const offset = (weekday - weekStartWeekday + 7) % 7

  return addDaysToIso(iso, -offset)
}

function weekStartIso(weekStartWeekday: number, now: Date = new Date()): string {
  return snapToWeekStart(localIsoDate(now), weekStartWeekday)
}

/** The ISO calendar week of a date `YYYY-MM-DD`. */
function isoWeekNumber(iso: string): number {
  const [year, month, day] = iso.split('-').map((part) => Number(part))
  const date = new Date(Date.UTC(year!, month! - 1, day!))
  // The Thursday of the same ISO week decides the year of the week.
  date.setUTCDate(date.getUTCDate() + 3 - ((date.getUTCDay() + 6) % 7))
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4))

  return (
    1 +
    Math.round(
      ((date.getTime() - firstThursday.getTime()) / 86_400_000 -
        3 +
        ((firstThursday.getUTCDay() + 6) % 7)) /
        7,
    )
  )
}

/** „KW 49 · 30.11.–06.12.“ for the week that starts on `iso`. */
function weekLabel(iso: string): string {
  const short = (value: string) => `${value.slice(8, 10)}.${value.slice(5, 7)}.`

  return `${isoWeekNumber(iso)} · ${short(iso)}–${short(addDaysToIso(iso, 6))}`
}

function weekBounds(iso: string): { from: string; to: string } {
  return {
    from: fromZonedTime(`${iso}T00:00:00`, ONCALL_TIMEZONE).toISOString(),
    to: fromZonedTime(`${addDaysToIso(iso, 7)}T00:00:00`, ONCALL_TIMEZONE).toISOString(),
  }
}

/**
 * The wall clock of a `datetime-local` field as the instant of the readiness
 * (WP-M69-01). The browser sends `YYYY-MM-DDTHH:mm` in the zone of the input;
 * the API stores UTC of `Europe/Berlin`.
 */
function localInputToIso(value: string): string {
  const withSeconds = value.length === 16 ? `${value}:00` : value

  return fromZonedTime(withSeconds, ONCALL_TIMEZONE).toISOString()
}

type ShiftPattern = { weekdays: number[]; dailyStart: string; dailyEnd: string }

/** The short local name of a weekday (0 = Sunday), „Mo“ in German. */
function weekdayShort(weekday: number, locale: string): string {
  // 07.01.2024 is a Sunday.
  return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, 0, 7 + weekday)))
    .replace(/\.$/, '')
}

/** „Mo–Do“ for consecutive weekdays of the week from Monday, else „Mo, Mi“. */
function weekdaysLabel(weekdays: number[], locale: string): string {
  const order = (weekday: number) => (weekday + 6) % 7
  const sorted = [...weekdays].sort((a, b) => order(a) - order(b))
  const consecutive = sorted.every(
    (weekday, index) => index === 0 || order(weekday) === order(sorted[index - 1]!) + 1,
  )

  if (sorted.length > 2 && consecutive) {
    return `${weekdayShort(sorted[0]!, locale)}–${weekdayShort(sorted[sorted.length - 1]!, locale)}`
  }

  return sorted.map((weekday) => weekdayShort(weekday, locale)).join(', ')
}

/**
 * The instants of duty of a shift (WP-M46-12): its whole span without a
 * pattern, else the daily window of every covered day inside the span.
 */
function dutyIntervals(shift: OnCallShift): { from: number; to: number }[] {
  const spanFrom = new Date(shift.startsAt).getTime()
  const spanTo = new Date(shift.endsAt).getTime()
  const patterns: ShiftPattern[] = shift.patterns ?? []

  if (patterns.length === 0) {
    return [{ from: spanFrom, to: spanTo }]
  }

  const intervals: { from: number; to: number }[] = []
  const lastDay = localIsoDate(new Date(spanTo))

  for (let day = localIsoDate(new Date(spanFrom)); day <= lastDay; day = addDaysToIso(day, 1)) {
    const [year, month, date] = day.split('-').map((part) => Number(part))
    const weekday = new Date(Date.UTC(year!, month! - 1, date!)).getUTCDay()

    for (const pattern of patterns) {
      if (!pattern.weekdays.includes(weekday)) {
        continue
      }

      const endDay = pattern.dailyEnd <= pattern.dailyStart ? addDaysToIso(day, 1) : day
      const endTime = pattern.dailyEnd === '24:00' ? '00:00' : pattern.dailyEnd
      const from = fromZonedTime(`${day}T${pattern.dailyStart}:00`, ONCALL_TIMEZONE).getTime()
      const to = fromZonedTime(
        `${pattern.dailyEnd === '24:00' ? addDaysToIso(day, 1) : endDay}T${endTime}:00`,
        ONCALL_TIMEZONE,
      ).getTime()

      intervals.push({ from: Math.max(from, spanFrom), to: Math.min(to, spanTo) })
    }
  }

  return intervals.filter((interval) => interval.to > interval.from)
}

/** Whether the duty of two shifts meets, pattern aware (WP-M46-12). */
function dutiesOverlap(left: OnCallShift, right: OnCallShift): boolean {
  const rightIntervals = dutyIntervals(right)

  return dutyIntervals(left).some((a) => rightIntervals.some((b) => a.from < b.to && b.from < a.to))
}

/** The states in which a technician holds a shift. */
const HOLDING_STATES = new Set(['DRAFT', 'PLANNED', 'CONFIRMED', 'SWAP_REQUESTED'])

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

  const weekStartWeekday = settings.data?.weekStartWeekday ?? 1
  const poolId = chosenPoolId ?? defaultPoolId ?? settings.data?.defaultPoolId ?? pools[0]?.id ?? ''
  const shifts = useShifts(poolId, weekStart)
  // The shifts of every pool of the week, for the double-booking hint (WP-M46-12).
  const allShifts = useShifts('', weekStart)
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

  // A shift by hand (WP-M69-01): the weekly plan makes one shift per week, so
  // a second technician of the same hours — an overlapping duty of the same
  // pool — is added here. The server numbers the parallel slot (§4a.11.6).
  const addShift = useMutation({
    mutationFn: (input: { startsAt: string; endsAt: string }) =>
      apiFetch<OnCallShift>('/v1/oncall/shifts', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ poolId, startsAt: input.startsAt, endsAt: input.endsAt }),
      }),
    onSuccess: () => {
      setAddOpen(false)
      setAddError(null)
      setFeedback(t('admin.grid.newShiftCreated'))
      invalidate()
    },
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
  /** The shift whose delete waits for the confirmation (WP-M46-11). */
  const [pendingDelete, setPendingDelete] = useState<OnCallShift | null>(null)
  const [bulkError, setBulkError] = useState<unknown>(null)
  const [bulkPending, setBulkPending] = useState(false)
  /** The form of a shift added by hand (WP-M69-01). */
  const [addOpen, setAddOpen] = useState(false)
  const [addStart, setAddStart] = useState('')
  const [addEnd, setAddEnd] = useState('')
  const [addError, setAddError] = useState<string | null>(null)

  /**
   * Every action starts from a clean slate (WP-M46-11): the message of an
   * earlier action — a success text or an error — never stands beside the
   * result of the current one.
   */
  const clearMessages = () => {
    setFeedback(null)
    setBulkError(null)
    generate.reset()
    update.reset()
    remove.reset()
    offer.reset()
    addShift.reset()
    setAddError(null)
  }

  const changeWeek = (iso: string) => {
    clearMessages()
    setWeekStart(snapToWeekStart(iso, weekStartWeekday))
  }

  const mutationError =
    generate.error ?? update.error ?? remove.error ?? offer.error ?? addShift.error ?? bulkError

  /** Opens the form of a shift by hand with the start time of the plan. */
  const openAdd = () => {
    clearMessages()
    const time = settings.data?.startTime ?? '07:00'
    setAddStart(`${weekStart}T${time}`)
    setAddEnd(`${addDaysToIso(weekStart, 7)}T${time}`)
    setAddOpen(true)
  }

  /** Validates the wall clock of the form and creates the shift. */
  const submitAdd = () => {
    const startsAt = localInputToIso(addStart)
    const endsAt = localInputToIso(addEnd)

    if (Date.parse(endsAt) <= Date.parse(startsAt)) {
      setAddError(t('admin.errors.oncall_shift_range_invalid'))
      return
    }

    setAddError(null)
    addShift.mutate({ startsAt, endsAt })
  }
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
   * The duty of the shift is over (ADR-0088): the plan of a pool is one shift
   * per week (ADR-0080), so a shift that has begun may still be offered while
   * its week lasts.
   */
  const ended = (shift: OnCallShift) => new Date(shift.endsAt) <= new Date()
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
  const drafts = rows.filter((shift) => shift.state === 'DRAFT')

  /** Publishes the drafts of the shown week one after the other (WP-M46-11). */
  async function publishAllDrafts() {
    clearMessages()
    setBulkPending(true)
    let published = 0

    try {
      for (const draft of drafts) {
        await apiFetch<OnCallShift>(`/v1/oncall/shifts/${draft.id}`, {
          method: 'PATCH',
          headers: jsonHeaders,
          body: JSON.stringify({ publish: true }),
        })
        published += 1
      }
    } catch (error) {
      setBulkError(error)
    } finally {
      setBulkPending(false)
      setFeedback(t('admin.grid.publishedAll', { published, count: drafts.length }))
      invalidate()
    }
  }

  /** The pool of another shift that already holds `userId` during `shift`. */
  const bookedElsewhere = (shift: OnCallShift, userId: string | null): string | null => {
    if (userId === null) {
      return null
    }

    const clash = (allShifts.data?.shifts ?? []).find(
      (other) =>
        other.id !== shift.id &&
        other.poolId !== shift.poolId &&
        other.userId === userId &&
        HOLDING_STATES.has(other.state) &&
        dutiesOverlap(shift, other),
    )

    return clash === undefined
      ? null
      : (pools.find((pool) => pool.id === clash.poolId)?.name ?? '—')
  }

  const declined = rows.filter((shift) => shift.state === 'DECLINED').length
  const unfilled = rows.filter((shift) => shift.state === 'UNFILLED').length

  return (
    <section className="mt-6 panel p-4">
      <div className="flex items-center gap-1">
        <h2 className="text-lg font-semibold">{t('admin.grid.title')}</h2>
        <HelpPopover
          className={helpTriggerClass}
          topic={t('admin.grid.title')}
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
            onChange={(event) => {
              clearMessages()
              setChosenPoolId(event.target.value)
            }}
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
            onChange={(event) => {
              if (event.target.value !== '') {
                changeWeek(event.target.value)
              }
            }}
          />
          <span className="text-xs text-slate-400" data-testid="planning-week-label">
            {t('admin.grid.weekLabel', { label: weekLabel(weekStart) })}
          </span>
        </label>
        <button
          className="rounded border border-slate-600 px-3 py-2 text-slate-200"
          type="button"
          onClick={() => changeWeek(addDaysToIso(weekStart, -7))}
        >
          {t('admin.grid.previous')}
        </button>
        <button
          className="rounded border border-slate-600 px-3 py-2 text-slate-200"
          type="button"
          onClick={() => changeWeek(addDaysToIso(weekStart, 7))}
        >
          {t('admin.grid.next')}
        </button>
        <button
          className="rounded bg-accent-600 px-4 py-2 font-medium text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
          type="button"
          disabled={!mayPlan || poolId === '' || generate.isPending}
          onClick={() => {
            clearMessages()
            generate.mutate()
          }}
        >
          {generate.isPending ? t('admin.grid.generating') : t('admin.grid.generate')}
        </button>
        <button
          className="rounded border border-slate-600 px-4 py-2 text-slate-200 hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
          type="button"
          disabled={!mayPlan || poolId === '' || addShift.isPending}
          onClick={openAdd}
        >
          {t('admin.grid.addShift')}
        </button>
      </div>

      {addOpen ? (
        <form
          className="mt-3 flex flex-wrap items-end gap-3 rounded border border-slate-700 bg-slate-950/60 p-3"
          onSubmit={(event) => {
            event.preventDefault()
            submitAdd()
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            {t('admin.grid.newShiftStart')}
            <input
              className="rounded bg-slate-950 p-2 text-slate-100"
              onChange={(event) => setAddStart(event.target.value)}
              required
              step={900}
              type="datetime-local"
              value={addStart}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t('admin.grid.newShiftEnd')}
            <input
              className="rounded bg-slate-950 p-2 text-slate-100"
              onChange={(event) => setAddEnd(event.target.value)}
              required
              step={900}
              type="datetime-local"
              value={addEnd}
            />
          </label>
          <div className="flex basis-full items-center gap-1">
            <span className="text-sm font-medium">{t('admin.grid.addShift')}</span>
            <HelpPopover
              className={helpTriggerClass}
              topic={t('admin.grid.addShift')}
              text={t('admin.grid.addShiftHint')}
            />
          </div>
          {addError ? (
            <p className="basis-full text-sm text-rose-400" role="alert">
              {addError}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button
              className="rounded bg-accent-600 px-3 py-2 text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
              disabled={addShift.isPending || poolId === ''}
              type="submit"
            >
              {t('admin.grid.newShiftCreate')}
            </button>
            <button
              className="rounded border border-slate-600 px-3 py-2 text-slate-200"
              onClick={() => setAddOpen(false)}
              type="button"
            >
              {t('admin.grid.newShiftCancel')}
            </button>
          </div>
        </form>
      ) : null}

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
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-400">
              {t('admin.grid.summary', { total: rows.length, declined, unfilled })}
            </p>
            {drafts.length > 0 ? (
              <button
                className="rounded bg-accent-600 px-3 py-1 text-sm text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
                type="button"
                disabled={!mayAdmin || bulkPending || update.isPending}
                onClick={() => void publishAllDrafts()}
              >
                {t('admin.grid.publishAll', { count: drafts.length })}
              </button>
            ) : null}
          </div>
          <div className="mt-2 max-h-[28rem] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-900">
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
                      <td className="py-2 pr-2">
                        {formatInstant(shift.startsAt, i18n.language)}
                        {(shift.patterns ?? []).map((pattern, index) => (
                          <span
                            className="block text-xs text-slate-400"
                            data-testid="planning-pattern"
                            key={index}
                          >
                            {t('admin.grid.pattern', {
                              weekdays: weekdaysLabel(pattern.weekdays, i18n.language),
                              start: pattern.dailyStart,
                              end: pattern.dailyEnd,
                            })}
                          </span>
                        ))}
                      </td>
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
                            poolId === ''
                              ? t('admin.grid.choosePoolToAssign')
                              : shift.state === 'DECLINED'
                                ? t('admin.grid.reassignHint')
                                : undefined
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
                                // A published shift stays published: the handover
                                // of a confirmed or swapped shift (WP-M23-10) and a
                                // new technician on a planned one (WP-M46-11). A
                                // draft stays a draft.
                                ...(shift.state === 'CONFIRMED' ||
                                shift.state === 'SWAP_REQUESTED' ||
                                shift.state === 'PLANNED'
                                  ? { publish: true }
                                  : {}),
                              },
                            })
                          }}
                          // „Alle Pools“ loads no members: the select would offer
                          // „Nicht zugewiesen“ only (WP-M46-11).
                          disabled={
                            !mayAdmin || poolId === '' || update.isPending || offer.isPending
                          }
                        >
                          <option value="">
                            {shift.state === 'CONFIRMED' || shift.state === 'SWAP_REQUESTED'
                              ? t('admin.grid.releaseUnassigned')
                              : t('admin.grid.unassigned')}
                          </option>
                          {candidates.map((member) => {
                            const elsewhere = bookedElsewhere(shift, member.id)

                            return (
                              <option key={member.id} value={member.id}>
                                {elsewhere === null
                                  ? displayName(member)
                                  : `${displayName(member)} — ${t('admin.grid.bookedElsewhere', {
                                      pool: elsewhere,
                                    })}`}
                              </option>
                            )
                          })}
                          {shift.userId !== null && !inMembers ? (
                            <option value={shift.userId}>{technicianName(shift)}</option>
                          ) : null}
                          {mayAdmin &&
                          (OFFERABLE.has(shift.state) || choiceOf(shift).startsWith('offer:')) &&
                          !ended(shift) ? (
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
                        {bookedElsewhere(shift, shift.userId) !== null ? (
                          <p
                            className="mt-1 text-xs text-amber-300"
                            data-testid="planning-double-booking"
                          >
                            {t('admin.grid.bookedElsewhere', {
                              pool: bookedElsewhere(shift, shift.userId),
                            })}
                          </p>
                        ) : null}
                        {new Date(shift.endsAt) < new Date() ? (
                          <p className="mt-1 text-xs text-slate-400" data-testid="planning-past">
                            {t('admin.grid.pastShift')}
                          </p>
                        ) : null}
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
                            onClick={() => {
                              clearMessages()
                              setPendingDelete(shift)
                            }}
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
      {pendingDelete !== null ? (
        <div
          aria-labelledby="planning-delete-title"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
        >
          <div className="panel flex max-w-md flex-col gap-3 p-4">
            <h3 className="text-base font-semibold" id="planning-delete-title">
              {t('admin.grid.deleteTitle')}
            </h3>
            <p className="text-sm">
              {t('admin.grid.deleteQuestion', {
                from: formatInstant(pendingDelete.startsAt, i18n.language),
                to: formatInstant(pendingDelete.endsAt, i18n.language),
                technician: technicianName(pendingDelete),
              })}
            </p>
            {pendingDelete.userId !== null && pendingDelete.state !== 'DECLINED' ? (
              <p className="text-sm text-amber-300">{t('admin.grid.deleteNotifies')}</p>
            ) : null}
            <div className="flex justify-end gap-2">
              <button
                autoFocus
                className="rounded border border-slate-600 px-3 py-1 text-slate-200"
                type="button"
                onClick={() => setPendingDelete(null)}
              >
                {t('admin.grid.deleteCancel')}
              </button>
              <button
                className="rounded bg-rose-700 px-3 py-1 text-white"
                type="button"
                onClick={() => {
                  remove.mutate(pendingDelete.id)
                  setPendingDelete(null)
                }}
              >
                {t('admin.grid.delete')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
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
