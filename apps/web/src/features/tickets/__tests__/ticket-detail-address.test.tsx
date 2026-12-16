import 'fake-indexeddb/auto'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { formatObjectAddress, mapHref } from '../ticket-detail-helpers'
import { TicketDetailPage } from '../ticket-detail-page'

const REPORTED_AT = '2026-11-09T19:00:00.000Z'
const RECEIVED_AT = '2026-11-10T08:00:00.000Z'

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
  photos: [],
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

describe('formatObjectAddress', () => {
  it('joins the street and the place into one line', () => {
    expect(
      formatObjectAddress({
        street: 'Rathausplatz',
        houseNumber: '1',
        postalCode: '12345',
        city: 'Musterstadt',
      }),
    ).toBe('Rathausplatz 1, 12345 Musterstadt')
  })

  it('keeps a missing house number or place out of the line', () => {
    expect(
      formatObjectAddress({
        street: 'Rathausplatz',
        houseNumber: null,
        postalCode: null,
        city: null,
      }),
    ).toBe('Rathausplatz')
    expect(
      formatObjectAddress({
        street: null,
        houseNumber: null,
        postalCode: '12345',
        city: 'Musterstadt',
      }),
    ).toBe('12345 Musterstadt')
    expect(
      formatObjectAddress({ street: null, houseNumber: null, postalCode: null, city: null }),
    ).toBe('')
  })
})

describe('mapHref', () => {
  const address = 'Rathausplatz 1, 12345 Musterstadt'

  it('opens Apple Maps on an iPhone and an iPad', () => {
    expect(mapHref(address, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(
      'https://maps.apple.com/?q=Rathausplatz%201%2C%2012345%20Musterstadt',
    )
    expect(mapHref(address, 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)')).toBe(
      'https://maps.apple.com/?q=Rathausplatz%201%2C%2012345%20Musterstadt',
    )
    // iPadOS names itself "Macintosh" since 13.
    expect(mapHref(address, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)')).toBe(
      'https://maps.apple.com/?q=Rathausplatz%201%2C%2012345%20Musterstadt',
    )
  })

  it('opens Google Maps everywhere else', () => {
    expect(mapHref(address, 'Mozilla/5.0 (Linux; Android 15; Pixel 9)')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Rathausplatz%201%2C%2012345%20Musterstadt',
    )
    expect(mapHref(address, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Rathausplatz%201%2C%2012345%20Musterstadt',
    )
  })
})

describe('TicketDetailPage contact and address', () => {
  it('shows the address of the object with the way into the map and the contact of the reporter', async () => {
    renderPage()

    await waitFor(() => expect(screen.getByText('Rathausplatz 1, 12345 Musterstadt')).toBeTruthy())

    const map = screen.getByRole('link', { name: /Karte öffnen/ })
    expect(map.getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Rathausplatz%201%2C%2012345%20Musterstadt',
    )
    expect(map.getAttribute('target')).toBe('_blank')
    expect(map.getAttribute('rel')).toBe('noreferrer')

    const phone = screen.getByRole('link', { name: /\+49 30 23125 001/ })
    expect(phone.getAttribute('href')).toBe('tel:+493023125001')
    // Only the number is the link, the label „Telefon:“ stands beside it.
    expect(phone.textContent).toBe('+49 30 23125 001')

    const email = screen.getByRole('link', { name: /erika@example\.invalid/ })
    expect(email.getAttribute('href')).toBe('mailto:erika@example.invalid')
    expect(email.textContent).toBe('erika@example.invalid')
  })
})
