import 'fake-indexeddb/auto'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { TicketDetailPage } from '../ticket-detail-page'

/**
 * The history of the ticket speaks the language of the interface (WP-M72-01):
 * the event type `offer_escalated` and the reason `oncall_timeout` of the
 * workflow get their text, and every part of the view stands in the same tile.
 */

const REPORTED_AT = '2026-11-09T19:00:00.000Z'
const RECEIVED_AT = '2026-11-10T08:00:00.000Z'

const FIXTURE = {
  ticket: {
    id: '11111111-1111-4111-8111-111111111111',
    ticketNo: 'ST-2026-0001',
    objectNo: '12345_01',
    objectName: 'Rathaus',
    objectStreet: null,
    objectHouseNumber: null,
    objectPostalCode: null,
    objectCity: null,
    status: 'OFFERED',
    priority: 'normal',
    title: 'Rathaus gesperrt',
    description: 'Die Tür des Rathauses klemmt seit dem Morgen.',
    objectInfoText: null,
    faultTemplateKeys: ['door_stuck'],
    source: 'INTERNAL',
    reportedAt: REPORTED_AT,
    receivedAt: RECEIVED_AT,
    deadlineAt: '2026-11-12T19:00:00.000Z',
    reporterName: 'Erika Extern',
    reporterPhone: null,
    reporterEmail: null,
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
    {
      id: '33333333-3333-4333-8333-333333333333',
      type: 'offer_escalated',
      actorKind: 'system',
      actorName: null,
      payload: { reason: 'oncall_timeout' },
      createdAt: '2026-11-10T09:00:00.000Z',
    },
    {
      id: '44444444-4444-4444-8444-444444444444',
      type: 'declined',
      actorKind: 'user',
      actorName: 'Max Muster',
      payload: { reason: 'Techniker nicht erreichbar' },
      createdAt: '2026-11-10T09:30:00.000Z',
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
        return Response.json({
          templates: [
            {
              id: '55555555-5555-4555-8555-555555555555',
              key: 'door_stuck',
              archivedAt: null,
              translations: { de: 'Tür klemmt', en: 'Door sticks' },
              usageCount: 1,
            },
          ],
        })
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

describe('the history of the ticket', () => {
  it('names the escalated offer of the readiness in the language of the interface', async () => {
    renderPage()

    const history = await screen.findByTestId('ticket-history')

    await waitFor(() => expect(history).toBeTruthy())

    expect(screen.getByText('Angebot eskaliert')).toBeTruthy()
    expect(screen.getByText('Zeitüberschreitung der Bereitschaft')).toBeTruthy()
    // The machine key of the workflow never reaches the office.
    expect(history.textContent).not.toContain('offer_escalated')
    expect(history.textContent).not.toContain('oncall_timeout')
  })

  it('keeps the free text of a colleague as it was written', async () => {
    renderPage()

    const history = await screen.findByTestId('ticket-history')

    await waitFor(() => expect(history).toBeTruthy())

    // The reason of a refusal is the text of the office, not a key of the
    // workflow — it stays as it was written.
    expect(screen.getByText('Techniker nicht erreichbar')).toBeTruthy()
  })
})

describe('the tiles of the ticket view', () => {
  it('puts the description, the reported faults and the history into a tile', async () => {
    renderPage()

    const description = await screen.findByText(
      'Die Tür des Rathauses klemmt seit dem Morgen.',
    )
    const tile = description.closest('section')

    expect(tile).not.toBeNull()
    // The name of the content stands in the header of the tile.
    expect(tile?.querySelector('span')?.textContent).toBe('Beschreibung')

    const faults = screen.getByText('Tür klemmt')
    expect(faults.closest('section')?.querySelector('span')?.textContent).toBe(
      'Gemeldete Störungsart',
    )

    const history = screen.getByTestId('ticket-history')
    expect(history.closest('section')?.querySelector('span')?.textContent).toBe('Verlauf')
  })
})
