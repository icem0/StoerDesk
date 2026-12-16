import 'fake-indexeddb/auto'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { TicketDetailPage } from '../ticket-detail-page'

const REPORTED_AT = '2026-11-09T19:00:00.000Z'
const RECEIVED_AT = '2026-11-10T08:00:00.000Z'

const BASE = {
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

function renderPage(FIXTURE: Record<string, unknown>) {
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

/** The pinned fields („Anpinnen“) at the top of the ticket view. */
describe('TicketDetailPage pinned fields', () => {
  it('shows each pinned field as „Name: Wert“', async () => {
    renderPage({
      ...BASE,
      pinnedFields: [
        {
          key: 'work_order#1.action_1',
          names: { de: 'Arbeitsauftragsnummer', en: 'Work order number' },
          value: '0815',
          setAt: RECEIVED_AT,
        },
        {
          key: 'work_order#1.action_2',
          names: { de: 'Kostenstelle', en: 'Cost centre' },
          value: 'K-42',
          setAt: RECEIVED_AT,
        },
      ],
    })

    const area = await screen.findByTestId('ticket-pinned-fields')
    const fields = screen.getAllByTestId('ticket-pinned-field')

    expect(fields).toHaveLength(2)
    expect(fields[0]?.textContent).toBe('Arbeitsauftragsnummer:0815')
    expect(area.textContent).toContain('Kostenstelle:K-42')
  })

  it('shows no area while no pinned field is set', async () => {
    renderPage({ ...BASE, pinnedFields: [] })

    await waitFor(() => expect(screen.getByTestId('ticket-header-actions')).toBeTruthy())
    expect(screen.queryByTestId('ticket-pinned-fields')).toBeNull()
  })
})
