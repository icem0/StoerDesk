import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'

import { i18n } from '../../i18n'
import { LogsPage } from '../logs-page'

const entry = {
  id: '01990000-0000-7000-8000-000000000001',
  createdAt: '2026-12-01T10:00:00.000Z',
  level: 'info',
  source: 'request',
  action: 'POST /api/v1/tickets',
  method: 'POST',
  path: '/api/v1/tickets',
  status: 201,
  durationMs: 12,
  actorId: '11111111-1111-4111-8111-111111111111',
  actorName: 'Ada Admin',
  code: null,
  requestId: 'req-1',
  details: {},
}

function meResponse(permissions: string[]) {
  return {
    user: {
      id: entry.actorId,
      email: 'admin@example.com',
      locale: 'de',
      roles: ['admin'],
      permissions,
    },
  }
}

function stub(permissions: string[], calls: string[] = []) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)

      if (url.includes('/v1/me')) return Response.json(meResponse(permissions))
      if (url.includes('/v1/admin/logs/settings')) {
        if (init?.method === 'PUT') calls.push(`PUT ${String(init.body)}`)
        return Response.json({ level: 'info' })
      }
      if (url.includes('/v1/admin/logs/sources')) {
        return Response.json({ sources: ['request', 'auth'] })
      }
      if (url.includes('/v1/admin/logs/actors')) {
        return Response.json({ actors: [{ id: entry.actorId, name: 'Ada Admin' }] })
      }
      if (url.includes('/v1/admin/logs')) {
        calls.push(url)
        return Response.json({ entries: [entry], next: null })
      }

      return Response.json({ code: 'not_found', params: {} }, { status: 404 })
    }),
  )
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/admin/logs']}>
          <LogsPage />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('LogsPage', () => {
  it('shows the entries with the actor and the action', async () => {
    stub(['log.read'])
    renderPage()

    expect(await screen.findByText('POST /api/v1/tickets')).toBeTruthy()
    expect(screen.getAllByText('Ada Admin').length).toBeGreaterThan(0)
  })

  it('copies one entry as JSON to the clipboard', async () => {
    const writeText = vi.fn(async () => undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    stub(['log.read'])
    renderPage()

    fireEvent.click(
      await screen.findByRole('button', { name: 'Eintrag in die Zwischenablage kopieren' }),
    )

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    expect(JSON.parse(String((writeText.mock.calls as unknown[][])[0]?.[0]))).toMatchObject({
      id: entry.id,
      action: entry.action,
    })
  })

  it('copies over the selection when the clipboard API is missing (plain HTTP)', async () => {
    vi.stubGlobal('navigator', {})
    const exec = vi.fn(() => true)
    Object.defineProperty(document, 'execCommand', { value: exec, configurable: true })
    stub(['log.read'])
    renderPage()

    fireEvent.click(
      await screen.findByRole('button', { name: 'Eintrag in die Zwischenablage kopieren' }),
    )

    await waitFor(() => expect(exec).toHaveBeenCalledWith('copy'))
    expect(await screen.findByText('Kopiert')).toBeTruthy()
  })

  it('sends the filter to the server', async () => {
    const calls: string[] = []
    stub(['log.read'], calls)
    renderPage()

    await screen.findByText('POST /api/v1/tickets')
    fireEvent.change(screen.getByLabelText('Methode'), { target: { value: 'DELETE' } })

    await waitFor(() => expect(calls.some((url) => url.includes('method=DELETE'))).toBe(true))
  })

  it('changes the level only with log.write', async () => {
    const calls: string[] = []
    stub(['log.read', 'log.write'], calls)
    renderPage()

    const select = await screen.findByLabelText('Protokollstufe')
    await waitFor(() => expect((select as HTMLSelectElement).value).toBe('info'))
    fireEvent.change(select, { target: { value: 'debug' } })

    await waitFor(() => expect(calls).toContain('PUT {"level":"debug"}'))
  })

  it('shows the forbidden notice without log.read', async () => {
    stub(['user.read'])
    renderPage()

    expect(await screen.findByText(/Protokoll lesen/)).toBeTruthy()
  })
})
