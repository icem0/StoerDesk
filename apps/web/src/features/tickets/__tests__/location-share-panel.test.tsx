import 'fake-indexeddb/auto'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { TicketDetailPage } from '../ticket-detail-page'

/**
 * The panel of the colleague (`specs/20-location-sharing.md` §20.6, ADR-0089,
 * WP-M71-03, WP-M71-08): he pressed „Standort teilen“ himself; the panel is
 * the confirmation, and only his tap on „Standort teilen“ reads the position
 * with `navigator.geolocation.getCurrentPosition`.
 */

const TICKET_NO = 'ST-2026-0042'
const COLLEAGUE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const OFFICE_USER_ID = 'u1'

type GeolocationStub = {
  /** `true` — the browser reads the position; `false` — it refuses. */
  granted: boolean
}

function stubGeolocation(stub: GeolocationStub) {
  const getCurrentPosition = vi.fn(
    (
      success: PositionCallback,
      failure?: PositionErrorCallback | null,
      _options?: PositionOptions,
    ) => {
      if (stub.granted) {
        success({
          coords: { latitude: 52.520008, longitude: 13.404954, accuracy: 12.5 },
          timestamp: Date.parse('2026-11-10T08:30:00.000Z'),
        } as GeolocationPosition)

        return
      }

      failure?.({ code: 1, message: 'denied' } as GeolocationPositionError)
    },
  )

  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition, watchPosition: vi.fn(() => 1), clearWatch: vi.fn() },
    configurable: true,
    writable: true,
  })

  return getCurrentPosition
}

function fixture(location: unknown) {
  return {
    ticket: {
      id: '11111111-1111-4111-8111-111111111142',
      ticketNo: TICKET_NO,
      objectNo: '12345_01',
      objectName: 'Rathaus',
      status: 'ASSIGNED',
      priority: 'normal',
      title: null,
      description: null,
      faultTemplateKeys: [],
      source: 'INTERNAL',
      reportedAt: '2026-11-09T19:00:00.000Z',
      receivedAt: '2026-11-10T08:00:00.000Z',
      deadlineAt: '2026-11-12T19:00:00.000Z',
      reporterName: 'Erika Extern',
      reporterPhone: null,
      reporterEmail: 'erika@example.invalid',
      recordedBy: 'Max Muster',
      statusToken: null,
      assignee: { id: COLLEAGUE_ID, name: 'Tara Techniker' },
      assignmentStatus: 'accepted',
      statusFinal: false,
    },
    events: [],
    photos: [],
    timeline: {
      reportedAt: '2026-11-09T19:00:00.000Z',
      deadlineAt: '2026-11-12T19:00:00.000Z',
      stoppedAt: null,
      pausedMs: 0,
      totalMs: 259_200_000,
      elapsedMs: 46_800_000,
      remainingMs: 212_400_000,
      percent: 18,
      state: 'green',
      pause: null,
      markers: [],
    },
    pauses: [],
    availableStages: [],
    location,
  }
}

function pendingRequest(userId: string, mode: 'static' | 'track' = 'static') {
  return {
    id: '22222222-2222-4222-8222-222222222222',
    ticketId: '11111111-1111-4111-8111-111111111142',
    userId,
    requestedByUserId: OFFICE_USER_ID,
    requestedByName: 'Max Muster',
    status: 'pending',
    expiresAt: '2026-11-10T09:00:00.000Z',
    answeredAt: null,
    createdAt: '2026-11-10T08:00:00.000Z',
    mode,
    visibilityMinutes: mode === 'track' ? 30 : null,
  }
}

const RUNNING_TRACK = {
  requests: [{ ...pendingRequest(COLLEAGUE_ID, 'track'), status: 'accepted' }],
  position: {
    latitude: 52.52,
    longitude: 13.4,
    accuracyM: 10,
    visibleUntil: '2099-01-01T10:00:00.000Z',
    capturedAt: '2026-11-10T08:30:00.000Z',
    mode: 'track',
    userId: COLLEAGUE_ID,
    sharedByName: 'Tara Techniker',
  },
  trail: [
    { latitude: 52.519, longitude: 13.399, capturedAt: '2026-11-10T08:29:00.000Z' },
    { latitude: 52.52, longitude: 13.4, capturedAt: '2026-11-10T08:30:00.000Z' },
  ],
  lastSharedAt: '2026-11-10T08:30:00.000Z',
}

function renderPage(
  meId: string,
  location: unknown = {
    requests: [pendingRequest(COLLEAGUE_ID)],
    position: null,
    trail: [],
    lastSharedAt: null,
  },
): {
  writes: string[]
  bodies: Record<string, unknown>[]
} {
  const writes: string[] = []
  const bodies: Record<string, unknown>[] = []

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input)

    if (path.includes('/v1/me')) {
      return Response.json({
        user: { id: meId, email: 'max@example.invalid', permissions: [] },
      })
    }

    if (path.includes('/v1/text-templates')) {
      return Response.json({ templates: [] })
    }

    if (path.includes('/v1/settings/display')) {
      return Response.json({ internalCommentColor: '#450a0a' })
    }

    if (path.includes('/v1/escalation-stages')) {
      return Response.json({ stages: [] })
    }

    // The effective window of the positions (§20.9): the administration sets it
    // under `/admin/legal`.
    if (path.includes('/v1/settings/location-retention')) {
      return Response.json({ locationMonths: 7 })
    }

    if (path.includes(`/v1/tickets/${TICKET_NO}/location/`)) {
      writes.push(path.split(`/v1/tickets/${TICKET_NO}/`)[1] ?? '')
      bodies.push(init?.body === undefined ? {} : JSON.parse(String(init.body)))

      return Response.json({ requestId: 'request', answeredAt: '2026-11-10T08:30:00.000Z' })
    }

    return Response.json(fixture(location))
  })

  vi.stubGlobal('fetch', fetchMock)

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={[`/tickets/${TICKET_NO}`]}>
          <Routes>
            <Route path="/tickets/:ticketNo" element={<TicketDetailPage />} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )

  return { writes, bodies }
}

afterEach(() => {
  vi.unstubAllGlobals()
  void i18n.changeLanguage('de')
})

describe('the panel of the colleague', () => {
  it('shows the panel to the colleague the request names', async () => {
    stubGeolocation({ granted: true })
    renderPage(COLLEAGUE_ID)

    await waitFor(() => expect(screen.getByTestId('location-share-panel')).toBeTruthy())
    expect(screen.getByTestId('location-share-button')).toBeTruthy()
    expect(screen.getByTestId('location-decline-button')).toBeTruthy()
  })

  it('names a fixed point and the circle of recipients before the consent', async () => {
    stubGeolocation({ granted: true })
    renderPage(COLLEAGUE_ID)

    const panel = await waitFor(() => screen.getByTestId('location-share-panel'))

    expect(screen.getByTestId('location-confirm-mode').textContent).toContain('fester Punkt')
    expect(panel.textContent).not.toContain('Minuten')
    expect(panel.textContent).toContain('QR-Code')
  })

  it('names the minutes of a location history', async () => {
    stubGeolocation({ granted: true })
    renderPage(COLLEAGUE_ID, {
      requests: [pendingRequest(COLLEAGUE_ID, 'track')],
      position: null,
      trail: [],
      lastSharedAt: null,
    })

    await waitFor(() =>
      expect(screen.getByTestId('location-confirm-mode').textContent).toContain('30 Minuten'),
    )
  })

  it('names the effective window of the positions, not a constant', async () => {
    stubGeolocation({ granted: true })
    renderPage(COLLEAGUE_ID)

    const panel = await waitFor(() => screen.getByTestId('location-share-panel'))

    await waitFor(() => expect(panel.textContent).toContain('7 Monate'))
  })

  it('reads the position after the tap and sends it', async () => {
    const getCurrentPosition = stubGeolocation({ granted: true })
    const { writes, bodies } = renderPage(COLLEAGUE_ID)

    await waitFor(() => expect(screen.getByTestId('location-share-button')).toBeTruthy())
    expect(getCurrentPosition).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('location-share-button'))

    await waitFor(() => expect(writes).toHaveLength(1))

    expect(getCurrentPosition).toHaveBeenCalled()
    expect(writes[0]).toBe('location/share')
    expect(bodies[0]).toMatchObject({
      latitude: 52.520008,
      longitude: 13.404954,
      accuracy: 12.5,
    })
  })

  it('sends nothing when the browser refuses', async () => {
    stubGeolocation({ granted: false })
    const { writes } = renderPage(COLLEAGUE_ID)

    await waitFor(() => expect(screen.getByTestId('location-share-button')).toBeTruthy())
    fireEvent.click(screen.getByTestId('location-share-button'))

    await waitFor(() => expect(screen.getByTestId('location-error')).toBeTruthy())
    expect(writes).toHaveLength(0)
  })

  it('runs the own location history and ends it on request', async () => {
    stubGeolocation({ granted: true })
    const { writes } = renderPage(COLLEAGUE_ID, RUNNING_TRACK)

    await waitFor(() => expect(screen.getByTestId('location-track-runner')).toBeTruthy())
    expect(navigator.geolocation.watchPosition).toHaveBeenCalled()

    fireEvent.click(screen.getByTestId('location-track-stop'))

    await waitFor(() => expect(writes).toContain('location/stop'))
  })

  it('shows another reader the running history', async () => {
    stubGeolocation({ granted: true })
    renderPage(OFFICE_USER_ID, RUNNING_TRACK)

    await waitFor(() => expect(screen.getByTestId('location-visible-until')).toBeTruthy())
    expect(screen.queryByTestId('location-track-runner')).toBeNull()
    expect(screen.getByTestId('location-visible-until').textContent).toContain(
      'Standortverlauf läuft',
    )
  })

  it('sends the refusal of the colleague', async () => {
    stubGeolocation({ granted: true })
    const { writes } = renderPage(COLLEAGUE_ID)

    await waitFor(() => expect(screen.getByTestId('location-decline-button')).toBeTruthy())
    fireEvent.click(screen.getByTestId('location-decline-button'))

    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toBe('location/decline')
  })

  it('shows another reader the state of the request', async () => {
    stubGeolocation({ granted: true })
    renderPage(OFFICE_USER_ID)

    await waitFor(() => expect(screen.getByTestId('location-request-status')).toBeTruthy())
    expect(screen.queryByTestId('location-share-panel')).toBeNull()
    expect(screen.getByTestId('location-state-pending').textContent).toContain(
      'wartet auf die Bestätigung',
    )
  })
})
