import 'fake-indexeddb/auto'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { TicketDetailPage } from '../ticket-detail-page'

/**
 * The photo tile of the ticket detail page (`specs/06-report-form.md` §7.4,
 * WP-M64-01): the size of the photo lies on the image itself and never beside
 * the page.
 */

const REPORTED_AT = '2026-11-09T19:00:00.000Z'
const RECEIVED_AT = '2026-11-10T08:00:00.000Z'
const PHOTO_ID = '33333333-3333-4333-8333-333333333333'

const FIXTURE = {
  ticket: {
    id: '11111111-1111-4111-8111-111111111111',
    ticketNo: 'ST-2026-0001',
    objectNo: '12345_01',
    objectName: 'Rathaus',
    objectStreet: 'Rathausplatz',
    objectHouseNumber: '1',
    objectPostalCode: '12345',
    objectCity: 'Musterstadt',
    status: 'NEW',
    priority: 'normal',
    title: null,
    description: null,
    objectInfoText: null,
    faultTemplateKeys: [],
    source: 'INTERNAL',
    reportedAt: REPORTED_AT,
    receivedAt: RECEIVED_AT,
    deadlineAt: '2026-11-12T19:00:00.000Z',
    reporterName: 'Erika Extern',
    reporterPhone: '+49 30 23125 001',
    reporterEmail: 'erika@example.invalid',
    recordedBy: 'Max Muster',
    statusToken: null,
    workOrderText: null,
    assignee: null,
    assignmentStatus: null,
  },
  events: [
    {
      id: '22222222-2222-4222-8222-222222222222',
      type: 'created',
      actorKind: 'user',
      actorName: 'Max Muster',
      payload: { reporterChannel: 'phone', reporterKind: 'external' },
      createdAt: RECEIVED_AT,
    },
  ],
  photos: [
    {
      id: PHOTO_ID,
      filePath: 'tickets/ST-2026-0001/photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 134246,
      createdAt: RECEIVED_AT,
    },
  ],
  timeline: {
    reportedAt: REPORTED_AT,
    deadlineAt: '2026-11-12T19:00:00.000Z',
    stoppedAt: null,
    pausedMs: 0,
    totalMs: 259_200_000,
    elapsedMs: 46_800_000,
    remainingMs: 212_400_000,
    percent: 18,
    state: 'green',
    pause: null,
    markers: [{ type: 'created', at: RECEIVED_AT }],
  },
  pauses: [],
}

function renderPage() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const path = String(input)

      if (path.includes('/v1/me')) {
        return Response.json({ user: { id: 'u1', email: 'max@example.invalid', permissions: [] } })
      }

      if (path.includes('/v1/text-templates')) {
        return Response.json({ templates: [] })
      }

      return Response.json(FIXTURE)
    }),
  )

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/tickets/ST-2026-0001']}>
          <Routes>
            <Route path="/tickets/:ticketNo" element={<TicketDetailPage />} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  void i18n.changeLanguage('de')
})

describe('TicketDetailPage photos', () => {
  it('shows the photo with its size', async () => {
    renderPage()

    await waitFor(() => expect(screen.getByTestId('photo-tile')).toBeTruthy())

    const image = screen.getByAltText('Foto 1')
    expect(image.getAttribute('src')).toContain(`/v1/tickets/ST-2026-0001/photos/${PHOTO_ID}`)
    expect(screen.getByText('131.1 kB')).toBeTruthy()
  })

  it('keeps the size bar inside the tile of the photo', async () => {
    renderPage()

    await waitFor(() => expect(screen.getByTestId('photo-tile')).toBeTruthy())

    const tile = screen.getByTestId('photo-tile')
    const size = screen.getByTestId('photo-size')

    // The size bar is placed over the image with `absolute`. Without a
    // positioned tile it leaves the tile and lies over the whole page.
    expect(tile.className.split(/\s+/)).toContain('relative')
    expect(tile.contains(size)).toBe(true)
  })
})
