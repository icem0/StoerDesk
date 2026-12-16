import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../i18n'
import { StatusBadge } from '../status-badge'

/**
 * WP-M66-01: every page draws the status with the name and the colour of the
 * status administration (`GET /api/v1/statuses`); without an answer the
 * translation of the key stands in.
 */
function renderBadge(status: string, answer: unknown) {
  const fetchMock = vi.fn(async (_input: RequestInfo | URL) =>
    answer === null ? new Response(null, { status: 500 }) : Response.json(answer),
  )
  vi.stubGlobal('fetch', fetchMock)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <StatusBadge status={status} />
      </I18nextProvider>
    </QueryClientProvider>,
  )

  return fetchMock
}

describe('StatusBadge', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the name of the interface language and the configured colour', async () => {
    await i18n.changeLanguage('de')
    const fetchMock = renderBadge('IN_REVIEW', {
      statuses: [
        {
          key: 'IN_REVIEW',
          names: { de: 'Wird geprüft', en: 'Checking' },
          color: '#ff8800',
          position: 2,
          active: true,
          isTerminal: false,
        },
      ],
    })

    const badge = await screen.findByText('Wird geprüft')

    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/v1/statuses')
    expect(badge.getAttribute('style')).toContain('color: rgb(255, 136, 0)')
  })

  it('falls back to the translation of the key while the statuses are unknown', async () => {
    await i18n.changeLanguage('de')
    renderBadge('NEW', null)

    expect(await screen.findByText('Neu')).toBeTruthy()
  })
})
