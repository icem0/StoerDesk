import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  computeTicketTimeline,
  type TimelineState,
} from '@stoerdesk/shared'

import { DetailTile } from '../../components/detail-tile'
import { useStatusDisplay } from '../../components/status-badge'

/** How often the client recomputes the timeline so a wrong device clock never
 *  becomes authoritative (PLAN.md §9). */
const REFRESH_MS = 60 * 1000

const STATE_COLOUR: Record<TimelineState, string> = {
  green: 'bg-green-500',
  yellow: 'bg-yellow-500',
  orange: 'bg-orange-500',
  red: 'bg-rose-500',
  stopped: 'bg-slate-500',
}

/** The milestone markers sit on the bar (WP-M9-22): the milestones are the
 *  changes of the status, and the dot is filled with the colour of the new
 *  status from /admin/statuses. The dark ring keeps the dot readable on the
 *  coloured fill and on the empty track, and its title names the status, so a
 *  milestone is never conveyed by colour alone. A marker without a status (the
 *  backdated report) stays white. */
const MARKER_CLASS =
  'pointer-events-auto absolute h-3.5 w-3.5 rounded-full border-2 border-slate-900 bg-slate-100 shadow-sm'

type TicketTimelineProps = {
  reportedAt: string
  /** Server capture time; falls back to `reportedAt` for callers without it. */
  receivedAt?: string
  deadlineAt: string
  stoppedAt: string | null
  markers: readonly { type: string; at: string; status?: string }[]
  /** Deadline length in hours, shown next to the deadline label ("72 Std / 72 h"). */
  deadlineHours: number
  /** Suffix appended to scale numbers ("Std" / "h"). */
  scaleSuffix: string
}

function parseMs(value: string | null | undefined): number | undefined {
  if (value === null || value === undefined) return undefined
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : undefined
}

/** Scale tick positions every 6 hours between reportedAt and deadlineAt. */
function scaleTicks(reportedMs: number, deadlineMs: number): number[] {
  const ticks: number[] = []
  const stepMs = 6 * 60 * 60 * 1000
  let t = reportedMs
  while (t <= deadlineMs) {
    ticks.push(t)
    t += stepMs
  }
  return ticks
}

/**
 * Whether the tick at `index` of `count` ticks carries its number when at most
 * about `room` numbers fit (WP-M75-01): the first and the last always, between
 * them every n-th one, and none so close to the last that the two overlap.
 */
export function labelShown(index: number, count: number, room: number): boolean {
  const step = Math.max(1, Math.ceil(count / room))
  const last = count - 1
  if (index === 0 || index === last) {
    return true
  }
  return index % step === 0 && last - index >= Math.ceil(step / 2)
}

export function TicketTimeline({
  reportedAt,
  receivedAt,
  deadlineAt,
  stoppedAt,
  markers,
  deadlineHours,
  scaleSuffix,
}: TicketTimelineProps) {
  const { t, i18n } = useTranslation('ticket')
  const statusDisplay = useStatusDisplay()

  const [timeline, setTimeline] = useState(() =>
    computeTicketTimeline({ reportedAt, deadlineAt, stoppedAt, pauses: [], now: new Date() }),
  )

  const recompute = useCallback(() => {
    setTimeline(
      computeTicketTimeline({ reportedAt, deadlineAt, stoppedAt, pauses: [], now: new Date() }),
    )
  }, [reportedAt, deadlineAt, stoppedAt])

  useEffect(() => {
    const immediate = setTimeout(recompute, 0)
    const timer = setInterval(recompute, REFRESH_MS)
    return () => {
      clearTimeout(immediate)
      clearInterval(timer)
    }
  }, [recompute])

  const { state, percent, remainingMs } = timeline
  const colour = STATE_COLOUR[state]
  const hoursLeft = Math.max(0, Math.ceil(remainingMs / 3_600_000))
  const hoursOver = Math.max(0, Math.ceil((timeline.elapsedMs - timeline.totalMs) / 3_600_000))

  const reportedMs = parseMs(reportedAt)
  const deadlineMs = parseMs(deadlineAt)
  const span =
    reportedMs !== undefined && deadlineMs !== undefined ? deadlineMs - reportedMs : 0

  const ticks = useMemo(
    () => (reportedMs !== undefined && deadlineMs !== undefined ? scaleTicks(reportedMs, deadlineMs) : []),
    [reportedMs, deadlineMs],
  )

  /** The timestamps of the timeline follow the language of the interface, not the
   *  one of the browser (WP-M9-22). */
  const locale = i18n.language === 'en' ? 'en-US' : 'de-DE'
  const formatTime = (iso: string) =>
    new Date(iso).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })

  const remainingLabel =
    state === 'stopped'
      ? t('timeline.stopped')
      : remainingMs <= 0
        ? t('timeline.overdue', { hours: hoursOver })
        : t('timeline.remaining', { hours: hoursLeft })

  const capturedAt = receivedAt ?? reportedAt
  const reportedTime = reportedMs !== undefined ? formatTime(reportedAt) : ''
  const capturedTime = parseMs(capturedAt) !== undefined ? formatTime(capturedAt) : ''
  const deadlineTime = deadlineMs !== undefined ? formatTime(deadlineAt) : ''

  return (
    <DetailTile label={t('timeline.title')} className="col-span-full" bodyClassName="px-4 pt-3">

      <div className="flex items-baseline gap-2 text-xs text-slate-400 mb-1">
        <span className="font-medium">{t('timeline.reportedAtLabel')}</span>
        <span>{reportedTime}</span>
      </div>
      <div className="flex items-baseline gap-2 text-xs text-slate-400 mb-1">
        <span className="font-medium">{t('timeline.capturedAtLabel')}</span>
        <span>{capturedTime}</span>
      </div>
      <div className="flex items-baseline gap-2 text-xs text-slate-400 justify-end mb-2">
        <span className="font-medium">{t('timeline.deadlineLabel')}</span>
        <span>{deadlineTime} ({deadlineHours} {scaleSuffix})</span>
      </div>

      {/* The bar with the milestone markers (WP-M9-22): the markers live in an
          overlay next to the bar, so they are centered on their own time
          position and on the bar itself and are not clipped by it. */}
      <div className="relative mb-1">
        <div className="h-3 w-full rounded bg-slate-800/50 overflow-hidden">
          <div
            className={`h-full transition-colors duration-300 ${colour}`}
            style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
          />
        </div>
        {reportedMs !== undefined && deadlineMs !== undefined && span > 0 && (
          <div className="pointer-events-none absolute inset-0">
            {markers.map((marker) => {
              const atMs = parseMs(marker.at)
              const left =
                atMs !== undefined
                  ? Math.min(100, Math.max(0, ((atMs - reportedMs) / span) * 100))
                  : 0
              const status = marker.status
              const label =
                status === undefined
                  ? t(`status.events.${marker.type}`, { defaultValue: marker.type })
                  : statusDisplay.label(status)
              const title = t('timeline.markerTitle', { label, time: formatTime(marker.at) })
              return (
                <div
                  key={`${marker.type}-${marker.at}-${status ?? ''}`}
                  data-testid="timeline-marker"
                  data-status={status}
                  role="img"
                  aria-label={title}
                  title={title}
                  className={MARKER_CLASS}
                  style={{
                    left: `${left}%`,
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    ...(status === undefined ? {} : { backgroundColor: statusDisplay.color(status) }),
                  }}
                />
              )
            })}
            <div
              data-testid="timeline-deadline"
              className="pointer-events-auto absolute h-4 w-0.5 rounded-full bg-rose-400/80"
              style={{ left: '100%', top: '50%', transform: 'translate(-50%, -50%)' }}
              title={t('timeline.markerTitle', {
                label: t('timeline.deadline'),
                time: deadlineTime,
              })}
            />
          </div>
        )}
      </div>

      {reportedMs !== undefined && deadlineMs !== undefined && span > 0 && (
        <div className="relative h-4 w-full mb-3">
          {ticks.map((tickMs, index) => {
            // A phone has room for about six labels, a wide screen for about
            // thirteen (WP-M75-01): every tick keeps its line, but only every
            // n-th tick its number, so the numbers never run into each other.
            const phoneShown = labelShown(index, ticks.length, 6)
            const wideShown = labelShown(index, ticks.length, 13)
            const labelClass = `${phoneShown ? '' : 'max-sm:invisible'} ${wideShown ? '' : 'sm:invisible'}`
            const left = ((tickMs - reportedMs) / span) * 100
            const hours = Math.round((tickMs - reportedMs) / 3_600_000)
            // The first label starts at the start point of the axis and the last
            // one ends at its end point, so no number hangs half outside
            // (WP-M9-22).
            const first = index === 0
            const last = index === ticks.length - 1 && left > 99.9
            const alignment = first ? 'items-start' : last ? 'items-end' : 'items-center'
            const shift = first ? 'translateX(0)' : last ? 'translateX(-100%)' : 'translateX(-50%)'
            return (
              <div
                key={index}
                className={`absolute flex flex-col ${alignment}`}
                style={{ left: `${left}%`, transform: shift }}
              >
                <div className="w-[1px] h-2 bg-slate-600" />
                <span className={`text-[10px] text-slate-500 mt-0.5 whitespace-nowrap ${labelClass}`}>
                  {hours} {scaleSuffix}
                </span>
              </div>
            )
          })}
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
        <span className={`font-medium ${state === 'red' ? 'text-rose-400' : 'text-slate-300'}`}>
          {remainingLabel}
        </span>
      </div>
    </DetailTile>
  )
}
