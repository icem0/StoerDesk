import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { SwapOffersSection } from '../oncall-inbox'

/** WP-M69-02: a swap a colleague asked of the user is taken with „Übernehmen“. */

const swapId = '99999999-9999-4999-8999-999999999999'
const iso = '2026-12-21T17:00:00.000Z'

afterEach(() => {
  vi.unstubAllGlobals()
})

function swapItem() {
  return {
    id: swapId,
    shiftId: '66666666-6666-4666-8666-666666666666',
    status: 'PENDING',
    requestedByUserId: '44444444-4444-4444-8444-444444444444',
    targetUserId: '11111111-1111-4111-8111-111111111111',
    acceptedByUserId: null,
    shift: { id: '66666666-6666-4666-8666-666666666666', poolId: 'p', poolName: 'Elektro', startsAt: iso, endsAt: iso },
    requestedBy: { givenName: 'Max', familyName: 'Mustermann', email: 'max@example.com' },
  }
}

describe('SwapOffersSection', () => {
  it('names the requester and accepts the swap with one button', async () => {
    const accepted: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/v1/me')) {
          return Response.json({
            user: {
              id: '11111111-1111-4111-8111-111111111111',
              email: 'tech@example.com',
              locale: 'de',
              roles: ['oncall'],
              permissions: ['oncall.read', 'oncall.swap'],
            },
          })
        }
        if (url.includes('/v1/oncall/inbox')) {
          return Response.json({ awaiting: [], offers: [], swapOffers: [swapItem()], mySwaps: [] })
        }
        if (url.endsWith(`/v1/oncall/swaps/${swapId}/accept`) && init?.method === 'POST') {
          accepted.push(url)
          return Response.json({ swap: {}, shiftChanged: false })
        }
        return Response.json({ code: 'not_found' }, { status: 404 })
      }),
    )

    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <I18nextProvider i18n={i18n}>
          <SwapOffersSection mayAccept />
        </I18nextProvider>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Tauschanfrage von Max Mustermann an dich')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen' }))
    expect(await screen.findByText('Tausch angenommen. Er wird wirksam, sobald die Bereitschaftsleitung ihn freigibt.')).toBeTruthy()
    expect(accepted).toHaveLength(1)
  })

  it('renders nothing without a swap request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes('/v1/me')
          ? Response.json({ user: { id: 'u', email: 'a@b.de', locale: 'de', roles: [], permissions: ['oncall.read'] } })
          : Response.json({ awaiting: [], offers: [], swapOffers: [], mySwaps: [] }),
      ),
    )
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <I18nextProvider i18n={i18n}>
          <SwapOffersSection mayAccept={false} />
        </I18nextProvider>
      </QueryClientProvider>,
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(container.querySelector('[data-testid="inbox-swaps"]')).toBeNull()
  })
})
