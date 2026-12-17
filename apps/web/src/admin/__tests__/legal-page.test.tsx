import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { DEFAULT_LEGAL_DATA } from '@stoerdesk/shared'

import { i18n } from '../../i18n'
import { LegalPage } from '../legal-page'

/**
 * The legal page (`/admin/legal`, ADR-0081, WP-M56-02) with the window of the
 * positions of the colleagues (`specs/20-location-sharing.md` §20.9, WP-M71-06):
 * the administration sets the deadline of the positions here, and the colleague
 * reads the effective value in his confirmation.
 */

type Written = { path: string; body: Record<string, unknown> }

function stubApi(written: Written[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input)

      if (path.includes('/v1/me')) {
        return Response.json({
          user: {
            id: 'u1',
            email: 'admin@example.invalid',
            permissions: ['settings.read', 'settings.write'],
          },
        })
      }

      if (path.includes('/v1/admin/legal')) {
        if (init?.method === 'PUT') {
          written.push({
            path,
            body: JSON.parse(String(init.body)) as Record<string, unknown>,
          })

          return Response.json({
            data: DEFAULT_LEGAL_DATA,
            version: 2,
            updatedAt: '2026-12-17T10:00:00.000Z',
            complete: true,
            missing: [],
            publicNtfy: false,
            retention: { locationMonths: 9 },
          })
        }

        return Response.json({
          data: DEFAULT_LEGAL_DATA,
          version: 1,
          updatedAt: '2026-12-16T10:00:00.000Z',
          complete: true,
          missing: [],
          publicNtfy: false,
          retention: { locationMonths: 6 },
        })
      }

      if (path.includes('/v1/settings/location-retention')) {
        return Response.json({ locationMonths: 6 })
      }

      return Response.json({
        lang: 'de',
        complete: true,
        version: 1,
        updatedAt: '2026-12-16T10:00:00.000Z',
        imprint: { title: 'Impressum', sections: [] },
        privacy: { title: 'Datenschutzerklärung', sections: [] },
      })
    }),
  )
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/admin/legal']}>
          <Routes>
            <Route path="/admin/legal" element={<LegalPage />} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the window of the positions', () => {
  it('shows the effective window of the instance', async () => {
    void i18n.changeLanguage('de')
    stubApi([])
    renderPage()

    const field = await screen.findByTestId('legal-location-retention')

    await waitFor(() => expect((field as HTMLInputElement).value).toBe('6'))
  })

  it('saves the window with the legal data', async () => {
    void i18n.changeLanguage('de')
    const written: Written[] = []
    stubApi(written)
    renderPage()

    const field = await screen.findByTestId('legal-location-retention')
    await waitFor(() => expect((field as HTMLInputElement).value).toBe('6'))

    fireEvent.change(field, { target: { value: '9' } })
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(written).toHaveLength(1))
    expect(written[0]?.body.retention).toEqual({ locationMonths: 9 })
  })

  it('keeps the stored window when the field is untouched', async () => {
    void i18n.changeLanguage('de')
    const written: Written[] = []
    stubApi(written)
    renderPage()

    await screen.findByTestId('legal-location-retention')
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(written).toHaveLength(1))
    expect(written[0]?.body.retention).toBeUndefined()
  })
})
