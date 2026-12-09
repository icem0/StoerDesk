import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'

import { i18n } from '../../i18n'
import { ConsentPage } from '../consent-page'

/** The service register page (ADR-0084, WP-M58-02). */

const empty = { forceBanner: false, renewalMonths: 12, services: [] }

function stub(permissions: string[]) {
  const puts: unknown[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/v1/me')) {
        return Response.json({ user: { email: 'ada@example.org', roles: ['admin'], permissions } })
      }
      if (url.endsWith('/v1/admin/consent')) {
        if (init?.method === 'PUT') {
          const body = JSON.parse(String(init.body)) as typeof empty
          puts.push(body)
          return Response.json({ data: body, version: 1, updatedAt: null, required: true })
        }
        return Response.json({ data: empty, version: 0, updatedAt: null, required: false })
      }
      if (url.includes('/v1/public/consent')) {
        return Response.json({
          lang: 'de',
          version: 0,
          required: false,
          renewalMonths: 12,
          services: [],
          necessary: [{ id: 'session', text: 'Anmeldung' }],
        })
      }
      return Response.json({ code: 'not_found', params: {} }, { status: 404 })
    }),
  )
  return puts
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <ConsentPage />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('ConsentPage', () => {
  it('adds a preset switched off and saves the register', async () => {
    const puts = stub(['settings.read', 'settings.write'])
    renderPage()

    expect(await screen.findByText(/Kein Banner/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Statistik-Tool hinzufügen' }))
    const card = await screen.findByTestId('consent-service-statistics')
    expect(card).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(puts).toHaveLength(1))
    const saved = puts[0] as { services: { id: string; enabled: boolean; category: string }[] }
    expect(saved.services[0]).toMatchObject({
      id: 'statistics',
      enabled: false,
      category: 'statistics',
    })
    expect(await screen.findByText('Der Banner wird angezeigt.')).toBeTruthy()
  })

  it('is read only without settings.write', async () => {
    stub(['settings.read'])
    renderPage()

    expect(await screen.findByText('Nur Lesen.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Speichern' })).toBeNull()
  })

  it('shows the necessary inventory in the preview', async () => {
    stub(['settings.read'])
    renderPage()

    expect(await screen.findByText('Anmeldung')).toBeTruthy()
  })
})
