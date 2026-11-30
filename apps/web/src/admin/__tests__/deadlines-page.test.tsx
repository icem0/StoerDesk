import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { i18n } from '../../i18n'
import { DeadlinesPage } from '../deadlines-page'

function stubApi(permissions: string[], deadlines: () => Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const path = String(input)

      if (path.includes('/v1/me')) {
        return Response.json({ user: { id: 'u1', email: 'admin@example.invalid', permissions } })
      }

      return deadlines()
    }),
  )
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/admin/deadlines']}>
          <Routes>
            <Route path="/admin/deadlines" element={<DeadlinesPage />} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the deadlines page', () => {
  it('shows the deadline hours of ADR-0008 while the settings are pending', async () => {
    void i18n.changeLanguage('de')
    stubApi(['settings.read'], () => new Promise<Response>(() => {}))
    renderPage()

    const hours = await screen.findByTestId('deadline-hours')

    expect(
      within(hours)
        .getAllByRole('spinbutton')
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(['168', '72', '24', '8'])
  })

  it('keeps the deadline help behind the ⓘ', async () => {
    void i18n.changeLanguage('de')
    stubApi(['settings.read'], async () =>
      Response.json({ hours: { low: 168, normal: 72, high: 24, critical: 8 } }),
    )
    renderPage()
    await screen.findByTestId('deadline-hours')

    const help = i18n.t('escalation.deadlinesMore', { ns: 'help' })

    expect(screen.queryByText(help)).toBeNull()
    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('triggerFor', { ns: 'help', name: 'Fristen' }) }),
    )
    await waitFor(() => expect(screen.getByRole('note').textContent).toContain(help))
  })
})
