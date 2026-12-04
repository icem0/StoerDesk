import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'

import { i18n } from '../../i18n'
import { AuditPage } from '../audit-page'

/**
 * „Protokoll (Log)“ (ADR-0071): the list of who did what, the values before and
 * after of a change, the filters in the URL and the guard `audit.read`.
 */

const listing = {
  entries: [
    {
      id: 'a1',
      at: '2026-12-01T13:00:00.000Z',
      source: 'audit',
      area: 'roles',
      action: 'update',
      actorKind: 'user',
      actorUserId: 'u1',
      actorLabel: 'Ada Admin <ada@example.org>',
      ip: '203.0.113.7',
      target: 'office',
      outcome: 'ok',
      statusCode: 200,
      method: 'PATCH',
      route: '/api/v1/roles/:key',
      changes: [{ field: 'permissionKeys', before: ['ticket.read'], after: ['stats.read'] }],
      details: {},
    },
    {
      id: 'a2',
      at: '2026-12-01T12:00:00.000Z',
      source: 'audit',
      area: 'auth',
      action: 'login_failed',
      actorKind: 'anonymous',
      actorUserId: null,
      actorLabel: 'ada@example.org',
      ip: '198.51.100.1',
      target: null,
      outcome: 'denied',
      statusCode: 401,
      method: 'POST',
      route: '/api/v1/auth/login',
      changes: [],
      details: { code: 'invalid_credentials' },
    },
  ],
  users: [{ id: 'u1', label: 'Ada Admin' }],
  hasMore: false,
}

function stub(permissions: string[]) {
  const calls: string[] = []

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      calls.push(url)

      if (url.endsWith('/v1/me')) {
        return Response.json({ user: { email: 'ada@example.org', roles: ['admin'], permissions } })
      }

      if (url.includes('/v1/audit')) {
        return Response.json(listing)
      }

      return Response.json({ code: 'not_found', params: {} }, { status: 404 })
    }),
  )

  return calls
}

function renderPage(path = '/admin/protocol') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={[path]}>
          <AuditPage />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AuditPage', () => {
  it('lists who did what and opens the values before and after', async () => {
    stub(['audit.read'])
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Protokoll (Log)' })).toBeTruthy()
    expect(await screen.findByText('Ada Admin <ada@example.org>')).toBeTruthy()
    expect(screen.getByText('Anmeldung fehlgeschlagen')).toBeTruthy()
    expect(screen.getByText('IP 198.51.100.1')).toBeTruthy()
    expect(screen.getByText('abgewiesen (401)')).toBeTruthy()

    fireEvent.click(screen.getByText('geändert'))

    expect(screen.getByText('Vorher')).toBeTruthy()
    expect(screen.getByText('permissionKeys')).toBeTruthy()
    expect(screen.getByText('["ticket.read"]')).toBeTruthy()
    expect(screen.getByText('["stats.read"]')).toBeTruthy()
  })

  it('sends the filters of the URL to the API', async () => {
    const calls = stub(['audit.read'])
    renderPage('/admin/protocol?source=audit&userId=u1&q=office')

    await screen.findByText('Ada Admin <ada@example.org>')

    const request = calls.find((url) => url.includes('/v1/audit')) ?? ''
    expect(request).toContain('source=audit')
    expect(request).toContain('userId=u1')
    expect(request).toContain('q=office')
  })

  it('names the missing permission and asks nothing', async () => {
    const calls = stub([])
    renderPage()

    expect(await screen.findByText('Ihnen fehlt die Berechtigung „Historie der Installation lesen“.')).toBeTruthy()
    expect(calls.some((url) => url.includes('/v1/audit'))).toBe(false)
  })
})
