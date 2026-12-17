import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  LOCATION_RETENTION_MONTHS_DEFAULT,
  LOCATION_VISIBILITY_MINUTES_DEFAULT,
  type CommentLocation,
  type LocationPosition,
  type LegalRetention,
  type LocationRequestState,
  type TicketLocation,
} from '@stoerdesk/shared'

import { apiFetch, ApiError } from '../../lib/api'
import { formatEventDateTime } from './ticket-detail-helpers'

/**
 * The panel of the colleague (`specs/20-location-sharing.md` §20.6, ADR-0089,
 * WP-M71-03, WP-M71-08): he pressed the stage „Standort teilen“ himself, and
 * the panel is the **confirmation** — the way of the share (a fixed point or a
 * course for some minutes), the circle of recipients and the deletion
 * deadline. Only his tap on „Standort teilen“ reads the position with
 * `navigator.geolocation`; „Abbrechen“ closes the request without a position.
 * A refusal of the browser, a timeout and an error of the device send
 * nothing.
 */

/** The timeout of the reading of the position (§20.6): 30 seconds. */
const GEOLOCATION_TIMEOUT_MS = 30_000

/**
 * The codes of the browser (`GeolocationPositionError`): 1 is the refusal of
 * the user, 2 an unreadable position and 3 the timeout.
 */
const GEOLOCATION_ERROR_KEYS: Record<number, string> = {
  1: 'detail.location.errors.permissionDenied',
  2: 'detail.location.errors.unavailable',
  3: 'detail.location.errors.timeout',
}

/**
 * The code of a `GeolocationPositionError` — the class of the browser does not
 * exist in every environment, so the code of the error decides.
 */
function geolocationErrorCode(failure: unknown): number | null {
  if (typeof failure !== 'object' || failure === null) {
    return null
  }

  const code = (failure as { code?: unknown }).code

  return typeof code === 'number' ? code : null
}

/**
 * The reading of the position with the browser (§20.6, §20.8): the browser
 * asks for the permission, the app reads once and the promise settles — a
 * refusal, a timeout and an error are the same answer: nothing is sent.
 *
 * The share of the workflow (§20.6) and the attachment of a comment (§20.8)
 * read the position the same way: the colleague has consented before.
 */
async function readBrowserPosition(): Promise<GeolocationPosition> {
  return await new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || navigator.geolocation === undefined) {
      reject(new Error('geolocation_unsupported'))
      return
    }

    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: GEOLOCATION_TIMEOUT_MS,
      maximumAge: 0,
    })
  })
}

/**
 * The message of a failed reading (§20.6): the code of the browser decides —
 * a refusal, an unreadable position and a timeout are three answers of the
 * same kind.
 */
function geolocationMessage(failure: unknown, t: TFunction<'ticket'>): string {
  if (failure instanceof Error && failure.message === 'geolocation_unsupported') {
    return t('detail.location.errors.unsupported')
  }

  // The browser answers with a `GeolocationPositionError` — the class does
  // not exist in every environment, so the code of the error decides.
  const code = geolocationErrorCode(failure)

  if (code !== null) {
    const key = GEOLOCATION_ERROR_KEYS[code]

    return key === undefined ? t('detail.location.errors.unavailable') : t(key)
  }

  return t('detail.location.errors.shareFailed')
}

interface LocationSharePanelProps {
  /** The open request of the colleague (§20.5). */
  request: LocationRequestState
  /** The ticket the request belongs to. */
  ticketNo: string
  /** Called after an answer — the ticket view reads the ticket again. */
  onAnswered: () => void
}

/** The body of a point the browser read (§20.5). */
function pointBody(position: GeolocationPosition): string {
  return JSON.stringify({
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    ...(Number.isFinite(position.coords.accuracy) && position.coords.accuracy <= 10_000
      ? { accuracy: position.coords.accuracy }
      : {}),
    capturedAt: new Date(position.timestamp).toISOString(),
  })
}

export function LocationSharePanel({ request, ticketNo, onAnswered }: LocationSharePanelProps) {
  const { t } = useTranslation('ticket')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /**
   * The effective window of the positions (`specs/20-location-sharing.md` §20.9):
   * the administration sets it under `/admin/legal` and the confirmation names
   * the value of the instance — never a constant. The default of the contract is
   * the fallback while the answer of the settings route is on the way.
   */
  const retention = useQuery({
    queryKey: ['location-retention'],
    queryFn: () => apiFetch<LegalRetention>('/v1/settings/location-retention'),
    retry: false,
  })

  function messageOf(failure: unknown): string {
    if (failure instanceof ApiError) {
      return t(`detail.errors.${failure.code ?? 'unknown'}`, {
        defaultValue: t('detail.location.errors.shareFailed'),
      })
    }

    return geolocationMessage(failure, t)
  }

  const minutes = request.visibilityMinutes ?? LOCATION_VISIBILITY_MINUTES_DEFAULT

  /** The share: the position of the browser goes to the share route (§20.6). */
  async function share(): Promise<void> {
    setBusy(true)
    setError(null)

    try {
      const position = await readBrowserPosition()

      await apiFetch(`/v1/tickets/${ticketNo}/location/share`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: pointBody(position),
      })

      onAnswered()
    } catch (failure) {
      // Nothing was sent: the request waits for the colleague (§20.6).
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  /** „Abbrechen“: the request is closed without a position (§20.6). */
  async function decline(): Promise<void> {
    setBusy(true)
    setError(null)

    try {
      await apiFetch(`/v1/tickets/${ticketNo}/location/decline`, { method: 'POST' })
      onAnswered()
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="flex flex-col gap-2"
      data-testid="location-share-panel"
      role="group"
      aria-label={t('detail.location.confirmTitle')}
    >
      <p className="text-sm font-medium text-slate-100" data-testid="location-confirm">
        {t('detail.location.confirmTitle')}
      </p>
      <p className="text-xs text-slate-400">
        {t('detail.location.requestedAt', { time: formatEventDateTime(request.createdAt) })}
      </p>
      <p className="text-sm text-slate-300" data-testid="location-confirm-mode">
        {request.mode === 'track'
          ? t('detail.location.confirmTrack', { minutes })
          : t('detail.location.confirmStatic')}
      </p>
      <p className="text-sm text-slate-300">{t('detail.location.confirmRecipients')}</p>
      <p className="text-sm text-slate-300">
        {t('detail.location.confirmDeletion', {
          months: retention.data?.locationMonths ?? LOCATION_RETENTION_MONTHS_DEFAULT,
        })}
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          data-testid="location-share-button"
          className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-slate-200 bg-accent-600 hover:bg-accent-700 disabled:opacity-50"
          type="button"
          disabled={busy}
          onClick={() => void share()}
        >
          {busy ? t('detail.location.reading') : t('detail.location.share')}
        </button>
        <button
          data-testid="location-decline-button"
          className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500 disabled:opacity-50"
          type="button"
          disabled={busy}
          onClick={() => void decline()}
        >
          {t('detail.location.decline')}
        </button>
      </div>

      {error !== null ? (
        <p className="text-xs text-rose-300" role="alert" data-testid="location-error">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** The least time between two points of a course (§20.2): 30 seconds. */
const TRACK_INTERVAL_MS = 30_000

/** The distance that sends a point before the interval is over: 50 metres. */
const TRACK_DISTANCE_M = 50

/** The distance of two points in metres (haversine). */
function distanceMetres(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const radius = 6_371_000
  const toRad = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = toRad(b.latitude - a.latitude)
  const dLon = toRad(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2

  return 2 * radius * Math.asin(Math.sqrt(h))
}

/**
 * The running course of the colleague on his own device (§20.2, WP-M71-08):
 * while this view stays open the browser reports the position and the app
 * sends a point every 30 seconds — sooner when he moved 50 metres. A PWA
 * cannot report in the background: a closed page or a locked phone sends
 * nothing until the page is open again. „Verlauf beenden“ ends the course
 * for every reader at once.
 */
export function LocationTrackRunner({
  position,
  ticketNo,
  onChanged,
}: {
  /** The newest point of the course of the colleague. */
  position: LocationPosition
  ticketNo: string
  /** Called when the course ended — the ticket view reads the ticket again. */
  onChanged: () => void
}) {
  const { t } = useTranslation('ticket')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // The newest point the server knows — the next one is due 30 seconds after it.
  const last = useRef({
    at: Date.parse(position.capturedAt),
    latitude: position.latitude,
    longitude: position.longitude,
  })
  const onChangedRef = useRef(onChanged)

  useEffect(() => {
    onChangedRef.current = onChanged
  }, [onChanged])
  const visibleUntil = position.visibleUntil

  useEffect(() => {
    if (visibleUntil === null) {
      return
    }

    const end = Date.parse(visibleUntil)
    const timer = setTimeout(() => onChangedRef.current(), Math.max(0, end - Date.now()) + 1_000)

    if (typeof navigator === 'undefined' || navigator.geolocation === undefined) {
      return () => clearTimeout(timer)
    }

    let sending = false

    const watch = navigator.geolocation.watchPosition(
      (reading) => {
        const point = { latitude: reading.coords.latitude, longitude: reading.coords.longitude }
        const due =
          Date.now() - last.current.at >= TRACK_INTERVAL_MS ||
          distanceMetres(last.current, point) >= TRACK_DISTANCE_M

        if (!due || sending || Date.now() >= end) {
          return
        }

        sending = true
        last.current = { at: Date.now(), ...point }

        apiFetch(`/v1/tickets/${ticketNo}/location/track`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: pointBody(reading),
        })
          .then(() => setError(null))
          .catch((failure: unknown) => {
            if (failure instanceof ApiError && failure.code === 'location_track_closed') {
              onChangedRef.current()
              return
            }

            setError(t('detail.location.trackFailed'))
          })
          .finally(() => {
            sending = false
          })
      },
      () => setError(t('detail.location.trackFailed')),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: GEOLOCATION_TIMEOUT_MS },
    )

    return () => {
      clearTimeout(timer)
      navigator.geolocation.clearWatch(watch)
    }
  }, [ticketNo, visibleUntil, t])

  async function stop(): Promise<void> {
    setBusy(true)

    try {
      await apiFetch(`/v1/tickets/${ticketNo}/location/stop`, { method: 'POST' })
    } catch {
      // A course that already ended needs no stop.
    } finally {
      setBusy(false)
      onChanged()
    }
  }

  return (
    <div className="flex flex-col gap-2" data-testid="location-track-runner">
      <p className="text-sm text-slate-200">
        {t('detail.location.trackOwn', {
          time: formatEventDateTime(visibleUntil ?? position.capturedAt),
        })}
      </p>
      <button
        data-testid="location-track-stop"
        className="min-h-11 w-fit rounded-lg px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500 disabled:opacity-50"
        type="button"
        disabled={busy}
        onClick={() => void stop()}
      >
        {t('detail.location.trackStop')}
      </button>
      {error !== null ? (
        <p className="text-xs text-rose-300" role="alert" data-testid="location-track-error">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/**
 * The state of the request in the ticket view (§20.7): the office sees that
 * the request „wartet auf die Freigabe“ (with the deadline), that it was
 * „freigegeben um …“, that it was „nicht freigegeben“ or that there was
 * „keine Antwort“. A share whose visibility is over stays visible as such —
 * without the position.
 */
export function LocationRequestStatus({ location }: { location: TicketLocation }) {
  const { t } = useTranslation('ticket')
  const request = location.requests[0]

  if (request === undefined) {
    return null
  }

  return (
    <div className="flex flex-col gap-1 text-sm text-slate-300" data-testid="location-request-status">
      {request.status === 'pending' ? (
        <p data-testid="location-state-pending">
          {t('detail.location.state.pending')}{' '}
          <span className="text-xs text-slate-400">
            {t('detail.location.deadline', { time: formatEventDateTime(request.expiresAt) })}
          </span>
        </p>
      ) : null}
      {request.status === 'accepted' ? (
        <p data-testid="location-state-accepted">
          {t('detail.location.state.accepted', {
            time: formatEventDateTime(request.answeredAt ?? request.createdAt),
          })}
        </p>
      ) : null}
      {request.status === 'declined' ? (
        <p data-testid="location-state-declined">{t('detail.location.state.declined')}</p>
      ) : null}
      {request.status === 'expired' ? (
        <p data-testid="location-state-expired">{t('detail.location.state.none')}</p>
      ) : null}

      {location.position === null ? (
        location.lastSharedAt !== null ? (
          <p className="text-xs text-slate-400" data-testid="location-not-visible">
            {t('detail.location.notVisible')}
          </p>
        ) : null
      ) : location.position.visibleUntil === null ? (
        <p className="text-xs text-slate-400" data-testid="location-static-at">
          {t('detail.location.staticAt', {
            time: formatEventDateTime(location.position.capturedAt),
          })}
        </p>
      ) : (
        <p className="text-xs text-slate-400" data-testid="location-visible-until">
          {t('detail.location.trackRunning', {
            time: formatEventDateTime(location.position.visibleUntil),
          })}
        </p>
      )}
    </div>
  )
}

/**
 * The attachment „Standort" of a comment (`specs/20-location-sharing.md`
 * §20.8, ADR-0089, WP-M71-07): the comment carries text, a photo or a
 * position — one of them or all three.
 *
 * The position of a comment is a **fixed point** (WP-M71-08): the current
 * position, once — never a course. The colleague alone decides: the press of
 * the attachment opens the **confirmation** — the fixed point, the storage
 * time and the circle of recipients — and only after his consent does the app read the position with
 * `navigator.geolocation.getCurrentPosition`. A refusal of the browser, a
 * timeout and an error of the device attach nothing (§20.6, §20.8).
 */
export function CommentLocationAttachment({
  internal,
  attached,
  onChange,
}: {
  /** `true` — the comment is internal: the position stays in the house (§20.8). */
  internal: boolean
  /** `true` — a position is attached to the comment. */
  attached: boolean
  /** Called with the position the browser read — `null` removes the attachment. */
  onChange: (location: CommentLocation | null) => void
}) {
  const { t } = useTranslation('ticket')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /**
   * The effective window of the positions (`specs/20-location-sharing.md`
   * §20.9): the administration sets it under `/admin/legal` and the
   * confirmation names the value of the instance — never a constant. The
   * default of the contract is the fallback while the answer of the settings
   * route is on the way.
   */
  const retention = useQuery({
    queryKey: ['location-retention'],
    queryFn: () => apiFetch<LegalRetention>('/v1/settings/location-retention'),
    retry: false,
  })

  /** The attachment: the position of the browser joins the comment (§20.8). */
  async function attach(): Promise<void> {
    setBusy(true)
    setError(null)

    try {
      const position = await readBrowserPosition()

      // A coarse reading above 10 km has no accuracy the API accepts: the
      // position goes without it instead of failing the comment.
      onChange({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        ...(Number.isFinite(position.coords.accuracy) && position.coords.accuracy <= 10_000
          ? { accuracy: position.coords.accuracy }
          : {}),
        capturedAt: new Date(position.timestamp).toISOString(),
      })

      setConfirmOpen(false)
    } catch (failure) {
      // Nothing was attached: the comment goes without a position (§20.6).
      setError(geolocationMessage(failure, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2" data-testid="comment-location">
      <div className="flex flex-wrap items-center gap-2">
        <button
          data-testid="comment-location-button"
          className="tile-inner-radius min-h-11 border border-slate-600 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
          type="button"
          disabled={busy}
          onClick={() => {
            setError(null)
            setConfirmOpen(true)
          }}
        >
          {attached ? t('detail.comment.locationAttached') : t('detail.comment.locationAttach')}
        </button>

        {attached ? (
          <button
            data-testid="comment-location-remove"
            className="min-h-11 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-700"
            type="button"
            disabled={busy}
            onClick={() => onChange(null)}
          >
            {t('detail.comment.locationRemove')}
          </button>
        ) : null}
      </div>

      {confirmOpen ? (
        <div
          className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-950/40 p-3"
          data-testid="comment-location-confirm"
          role="group"
          aria-label={t('detail.comment.locationConfirmTitle')}
        >
          <p className="text-sm font-medium text-slate-100">
            {t('detail.comment.locationConfirmTitle')}
          </p>

          <p className="text-sm text-slate-300" data-testid="comment-location-static">
            {t('detail.comment.locationConfirmStatic')}
          </p>

          <p className="text-sm text-slate-300">
            {internal
              ? t('detail.comment.locationConsentInternal')
              : t('detail.comment.locationConsentPublic')}
          </p>

          <p className="text-sm text-slate-300">
            {t('detail.comment.locationConfirmStorage', {
              months: retention.data?.locationMonths ?? LOCATION_RETENTION_MONTHS_DEFAULT,
            })}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              data-testid="comment-location-confirm-submit"
              className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-slate-200 bg-accent-600 hover:bg-accent-700 disabled:opacity-50"
              type="button"
              disabled={busy}
              onClick={() => void attach()}
            >
              {busy ? t('detail.comment.locationReading') : t('detail.comment.locationConfirmSubmit')}
            </button>
            <button
              data-testid="comment-location-confirm-abort"
              className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirmOpen(false)
                setError(null)
              }}
            >
              {t('detail.comment.locationConfirmAbort')}
            </button>
          </div>
        </div>
      ) : null}

      {error !== null ? (
        <p className="text-xs text-rose-300" role="alert" data-testid="comment-location-error">
          {error}
        </p>
      ) : null}
    </div>
  )
}
