import 'fake-indexeddb/auto'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { TicketDetailPage } from '../ticket-detail-page'

/**
 * The position as an attachment of a comment (`specs/20-location-sharing.md`
 * §20.8, ADR-0089, WP-M71-07): the comment area carries the attachment
 * „Standort" next to the text.
 *
 * The colleague alone decides: the press of the attachment opens the
 * confirmation — the storage time and the consent — and only after his consent
 * does the app read the position with the browser.
 */

const TICKET_NO = 'ST-2026-0043'

function stubGeolocation(granted: boolean) {
  const getCurrentPosition = vi.fn(
    (
      success: PositionCallback,
      failure?: PositionErrorCallback | null,
      _options?: PositionOptions,
    ) => {
      if (granted) {
        success({
          coords: { latitude: 52.520008, longitude: 13.404954, accuracy: 12.5 },
          timestamp: Date.parse('2026-12-17T08:30:00.000Z'),
        } as GeolocationPosition)

        return
      }

      failure?.({ code: 1, message: 'denied' } as GeolocationPositionError)
    },
  )

  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
    writable: true,
  })

  return getCurrentPosition
}

function fixture(events: unknown[] = []) {
  return {
    ticket: {
      id: '11111111-1111-4111-8111-111111111143',
      ticketNo: TICKET_NO,
      objectNo: '12345_01',
      objectName: 'Rathaus',
      status: 'IN_REVIEW',
      priority: 'normal',
      title: null,
      description: null,
      faultTemplateKeys: [],
      source: 'INTERNAL',
      reportedAt: '2026-12-16T19:00:00.000Z',
      receivedAt: '2026-12-17T08:00:00.000Z',
      deadlineAt: '2026-12-19T19:00:00.000Z',
      reporterName: 'Erika Extern',
      reporterPhone: null,
      reporterEmail: 'erika@example.invalid',
      recordedBy: 'Max Muster',
      statusToken: null,
      statusFinal: false,
    },
    events,
    photos: [],
    timeline: {
      reportedAt: '2026-12-16T19:00:00.000Z',
      deadlineAt: '2026-12-19T19:00:00.000Z',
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
    location: null,
  }
}

function renderPage(options: { permissions?: string[]; events?: unknown[] } = {}) {
  const comments: Record<string, unknown>[] = []
  const internalComments: Record<string, unknown>[] = []

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input)

    if (path.includes('/v1/me')) {
      return Response.json({
        user: {
          id: 'u1',
          email: 'max@example.invalid',
          permissions: options.permissions ?? [],
        },
      })
    }

    if (path.includes('/v1/settings/display')) {
      return Response.json({ internalCommentColor: '#450a0a' })
    }

    if (path.includes('/v1/text-templates')) {
      return Response.json({ templates: [] })
    }

    if (path.includes('/v1/escalation-stages')) {
      return Response.json({ stages: [] })
    }

    // The effective window of the positions (§20.9): the administration sets it
    // under `/admin/legal`.
    if (path.includes('/v1/settings/location-retention')) {
      return Response.json({ locationMonths: 7 })
    }

    if (path.includes(`/v1/tickets/${TICKET_NO}/comments/internal`)) {
      internalComments.push(JSON.parse(String(init?.body ?? '{}')))
      return Response.json({ ticketNo: TICKET_NO, at: '2026-12-17T09:00:00.000Z', replayed: false })
    }

    if (path.includes(`/v1/tickets/${TICKET_NO}/comments`)) {
      comments.push(JSON.parse(String(init?.body ?? '{}')))
      return Response.json({ ticketNo: TICKET_NO, at: '2026-12-17T09:00:00.000Z', replayed: false })
    }

    return Response.json(fixture(options.events ?? []))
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

  return { comments, internalComments }
}

function composer(): HTMLTextAreaElement {
  return screen.getByLabelText('Kommentar') as HTMLTextAreaElement
}

afterEach(() => {
  vi.unstubAllGlobals()
  void i18n.changeLanguage('de')
})

describe('the attachment „Standort" of a comment', () => {
  it('offers the attachment next to the text', async () => {
    stubGeolocation(true)
    renderPage()

    await waitFor(() => expect(screen.getByTestId('comment-location-button')).toBeTruthy())
    expect(composer()).toBeTruthy()
  })

  it('names the storage time and the consent before the position is read', async () => {
    const getCurrentPosition = stubGeolocation(true)
    renderPage()

    await waitFor(() => expect(screen.getByTestId('comment-location-button')).toBeTruthy())
    fireEvent.click(screen.getByTestId('comment-location-button'))

    const confirm = await waitFor(() => screen.getByTestId('comment-location-confirm'))

    // The effective window of the instance, not a constant (§20.9).
    await waitFor(() => expect(confirm.textContent).toContain('7 Monate'))
    expect(confirm.textContent).toContain('QR-Code')
    // A fixed point, never a location history (WP-M71-08).
    expect(confirm.textContent).toContain('fester Punkt')
    expect(confirm.textContent).not.toContain('Minuten')
    // Nothing was read before the consent.
    expect(getCurrentPosition).not.toHaveBeenCalled()
  })

  it('reads the position after the consent and attaches it', async () => {
    const getCurrentPosition = stubGeolocation(true)
    renderPage()

    await waitFor(() => expect(screen.getByTestId('comment-location-button')).toBeTruthy())
    fireEvent.click(screen.getByTestId('comment-location-button'))
    fireEvent.click(await waitFor(() => screen.getByTestId('comment-location-confirm-submit')))

    await waitFor(() => expect(getCurrentPosition).toHaveBeenCalled())
    await waitFor(() =>
      expect(screen.getByTestId('comment-location-button').textContent).toContain('angehängt'),
    )
  })

  it('attaches nothing when the browser refuses', async () => {
    stubGeolocation(false)
    const { comments } = renderPage()

    await waitFor(() => expect(screen.getByTestId('comment-location-button')).toBeTruthy())
    fireEvent.click(screen.getByTestId('comment-location-button'))
    fireEvent.click(await waitFor(() => screen.getByTestId('comment-location-confirm-submit')))

    await waitFor(() => expect(screen.getByTestId('comment-location-error')).toBeTruthy())
    expect(comments).toHaveLength(0)
  })

  it('sends the position with the comment', async () => {
    stubGeolocation(true)
    const { comments } = renderPage()

    await waitFor(() => expect(screen.getByTestId('comment-location-button')).toBeTruthy())
    fireEvent.click(screen.getByTestId('comment-location-button'))
    fireEvent.click(await waitFor(() => screen.getByTestId('comment-location-confirm-submit')))

    await waitFor(() =>
      expect(screen.getByTestId('comment-location-button').textContent).toContain('angehängt'),
    )

    fireEvent.change(composer(), { target: { value: 'Ich bin unterwegs' } })
    fireEvent.click(screen.getByTestId('ticket-escalation-submit'))

    await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(comments).toHaveLength(1))
    expect(comments[0]).toMatchObject({
      text: 'Ich bin unterwegs',
      location: {
        latitude: 52.520008,
        longitude: 13.404954,
        accuracy: 12.5,
      },
    })
  })

  it('saves a comment with a position and without a text', async () => {
    stubGeolocation(true)
    const { comments } = renderPage()

    await waitFor(() => expect(screen.getByTestId('comment-location-button')).toBeTruthy())
    fireEvent.click(screen.getByTestId('comment-location-button'))
    fireEvent.click(await waitFor(() => screen.getByTestId('comment-location-confirm-submit')))

    await waitFor(() =>
      expect(screen.getByTestId('comment-location-button').textContent).toContain('angehängt'),
    )

    // A comment with a position and without a text is a valid comment (§20.8).
    const submit = screen.getByTestId('ticket-escalation-submit') as HTMLButtonElement

    expect(submit.disabled).toBe(false)

    fireEvent.click(submit)

    await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(comments).toHaveLength(1))
    expect(comments[0]).toMatchObject({ text: '' })
    expect(comments[0]?.location).toMatchObject({ latitude: 52.520008 })
  })

  it('shows the position of the comment in the history', async () => {
    stubGeolocation(true)
    renderPage({
      events: [
        {
          id: '33333333-3333-4333-8333-333333333333',
          type: 'internal_comment',
          actorKind: 'user',
          actorName: 'Tara Techniker',
          payload: { text: 'Nur für die Kollegen' },
          location: {
            latitude: 52.520008,
            longitude: 13.404954,
            accuracyM: 12.5,
            capturedAt: '2026-12-17T08:30:00.000Z',
          },
          createdAt: '2026-12-17T09:00:00.000Z',
        },
      ],
    })

    // The attachment rides with the comment (§20.8): the office sees it next to
    // the comment in the history.
    const entry = await waitFor(() => screen.getByTestId('history-comment-location'))

    expect(entry.textContent).toContain('52.52001')
    expect(entry.textContent).toContain('13.40495')
  })

  it('keeps the position of an internal comment in the house', async () => {
    stubGeolocation(true)
    const { comments, internalComments } = renderPage({ permissions: ['ticket.comment.internal'] })

    await waitFor(() => expect(screen.getByTestId('comment-location-button')).toBeTruthy())
    fireEvent.click(screen.getByRole('checkbox', { name: /Interner Kommentar|Internal comment/i }))
    fireEvent.click(screen.getByTestId('comment-location-button'))

    const confirm = await waitFor(() => screen.getByTestId('comment-location-confirm'))

    // The consent of the internal comment names the house, not the QR code.
    expect(confirm.textContent).toContain('Haus')
    expect(confirm.textContent).not.toContain('QR-Code')

    fireEvent.click(screen.getByTestId('comment-location-confirm-submit'))
    fireEvent.change(composer(), { target: { value: 'Nur für die Kollegen' } })
    fireEvent.click(screen.getByTestId('ticket-escalation-submit'))

    await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(internalComments).toHaveLength(1))
    expect(internalComments[0]).toMatchObject({ location: { latitude: 52.520008 } })
    expect(comments).toHaveLength(0)
  })
})
