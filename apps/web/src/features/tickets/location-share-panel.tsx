import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  LOCATION_RETENTION_MONTHS_DEFAULT,
  type LegalRetention,
  type LocationRequestState,
  type TicketLocation,
} from '@stoerdesk/shared'

import { apiFetch, ApiError } from '../../lib/api'
import { formatEventDateTime } from './ticket-detail-helpers'

/**
 * The panel of the colleague (`specs/20-location-sharing.md` §20.6, ADR-0089,
 * WP-M71-03): the open request of the ticket with the buttons „Standort
 * freigeben“ and „Nicht freigeben“.
 *
 * The colleague alone decides: the press of „Standort freigeben“ opens the
 * **confirmation** — the visibility, the deletion deadline and the circle of
 * recipients — and only after his consent does the app read the position with
 * `navigator.geolocation.getCurrentPosition`. A refusal of the browser, a
 * timeout and an error of the device lead to the refusal path: nothing is
 * sent.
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

interface LocationSharePanelProps {
  /** The open request of the colleague (§20.5). */
  request: LocationRequestState
  /** The ticket the request belongs to. */
  ticketNo: string
  /** Called after an answer — the ticket view reads the ticket again. */
  onAnswered: () => void
}

export function LocationSharePanel({ request, ticketNo, onAnswered }: LocationSharePanelProps) {
  const { t } = useTranslation('ticket')
  const [confirmOpen, setConfirmOpen] = useState(false)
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

  /**
   * The reading of the position (§20.6): the browser asks for the permission,
   * the app reads once and the promise settles — a refusal, a timeout and an
   * error are the same answer: nothing is sent.
   */
  async function readPosition(): Promise<GeolocationPosition> {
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

  function messageOf(failure: unknown): string {
    if (failure instanceof ApiError) {
      return t(`detail.errors.${failure.code ?? 'unknown'}`, {
        defaultValue: t('detail.location.errors.shareFailed'),
      })
    }

    if (failure instanceof Error && failure.message === 'geolocation_unsupported') {
      return t('detail.location.errors.unsupported')
    }

    // The browser answers with a `GeolocationPositionError` — the class does
    // not exist in every environment, so the code of the error decides.
    const code = geolocationErrorCode(failure)

    if (code !== null) {
      const key = GEOLOCATION_ERROR_KEYS[code]

      return key === undefined
        ? t('detail.location.errors.unavailable')
        : t(key)
    }

    return t('detail.location.errors.shareFailed')
  }

  /** The share: the position of the browser goes to the share route (§20.6). */
  async function share(): Promise<void> {
    setBusy(true)
    setError(null)

    try {
      const position = await readPosition()

      await apiFetch(`/v1/tickets/${ticketNo}/location/share`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          capturedAt: new Date(position.timestamp).toISOString(),
        }),
      })

      setConfirmOpen(false)
      onAnswered()
    } catch (failure) {
      // Nothing was sent: the request waits for the colleague (§20.6).
      setError(messageOf(failure))
    } finally {
      setBusy(false)
    }
  }

  /** The refusal: the request is closed and the history names it (§20.6). */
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
    <div className="flex flex-col gap-3" data-testid="location-share-panel">
      <div>
        <p className="text-sm text-slate-200">
          {t('detail.location.panelText', { name: request.requestedByName ?? t('detail.field.unknown') })}
        </p>
        <p className="text-xs text-slate-400">
          {t('detail.location.requestedAt', { time: formatEventDateTime(request.createdAt) })}
        </p>
      </div>

      <p className="text-xs text-slate-400">{t('detail.location.note')}</p>

      <div className="flex flex-wrap gap-2">
        <button
          data-testid="location-share-button"
          className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-slate-200 bg-accent-600 hover:bg-accent-700 disabled:opacity-50"
          type="button"
          disabled={busy}
          onClick={() => {
            setError(null)
            setConfirmOpen(true)
          }}
        >
          {t('detail.location.share')}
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

      {confirmOpen ? (
        <div
          className="flex flex-col gap-2 rounded-lg border border-slate-700 bg-slate-950/40 p-3"
          data-testid="location-confirm"
          role="group"
          aria-label={t('detail.location.confirmTitle')}
        >
          <p className="text-sm font-medium text-slate-100">{t('detail.location.confirmTitle')}</p>
          <p className="text-sm text-slate-300">
            {t('detail.location.confirmVisibility', { minutes: request.visibilityMinutes })}
          </p>
          <p className="text-sm text-slate-300">{t('detail.location.confirmRecipients')}</p>
          <p className="text-sm text-slate-300">
            {t('detail.location.confirmDeletion', {
              months: retention.data?.locationMonths ?? LOCATION_RETENTION_MONTHS_DEFAULT,
            })}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              data-testid="location-confirm-submit"
              className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-slate-200 bg-accent-600 hover:bg-accent-700 disabled:opacity-50"
              type="button"
              disabled={busy}
              onClick={() => void share()}
            >
              {busy ? t('detail.location.reading') : t('detail.location.confirmSubmit')}
            </button>
            <button
              data-testid="location-confirm-abort"
              className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-slate-200 bg-slate-600 hover:bg-slate-500"
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirmOpen(false)
                setError(null)
              }}
            >
              {t('detail.location.confirmAbort')}
            </button>
          </div>
        </div>
      ) : null}

      {busy && !confirmOpen ? <p className="text-xs text-slate-400">{t('detail.location.reading')}</p> : null}

      {error !== null ? (
        <p className="text-xs text-rose-300" role="alert" data-testid="location-error">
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

      {location.position !== null ? (
        <p className="text-xs text-slate-400" data-testid="location-visible-until">
          {t('detail.location.visibleUntil', {
            time: formatEventDateTime(location.position.visibleUntil),
          })}
        </p>
      ) : location.lastSharedAt !== null ? (
        <p className="text-xs text-slate-400" data-testid="location-not-visible">
          {t('detail.location.notVisible')}
        </p>
      ) : null}
    </div>
  )
}
