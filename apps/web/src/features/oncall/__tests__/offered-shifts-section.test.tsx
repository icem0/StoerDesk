import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { OfferedShiftsSection } from '../offered-shifts-section'

const poolId = '33333333-3333-4333-8333-333333333333'
const shiftId = '22222222-2222-4222-8222-222222222222'

function offer() {
  const startsAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)

  return {
    id: shiftId,
    poolId,
    userId: null,
    state: 'UNFILLED',
    startsAt: startsAt.toISOString(),
    endsAt: new Date(startsAt.getTime() + 8 * 60 * 60 * 1000).toISOString(),
    createdAt: startsAt.toISOString(),
    updatedAt: startsAt.toISOString(),
    offeredAt: new Date().toISOString(),
  }
}

function renderSection(mayClaim = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <OfferedShiftsSection mayClaim={mayClaim} pools={[{ id: poolId, name: 'Elektro' }]} />
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('OfferedShiftsSection', () => {
  it('renders nothing without an offer', async () => {
    const fetchMock = vi.fn(async () => Response.json({ shifts: [] }))

    vi.stubGlobal('fetch', fetchMock)

    const { container } = renderSection()

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })

  it('lists the offer and claims it', async () => {
    const calls: string[] = []

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)

        calls.push(`${init?.method ?? 'GET'} ${url}`)

        if (url.endsWith('/claim')) {
          return Response.json({ ...offer(), state: 'CONFIRMED', offeredAt: null })
        }

        return Response.json({ shifts: [offer()] })
      }),
    )

    renderSection()

    expect(await screen.findByText('Angebotene Schichten')).toBeDefined()
    expect(screen.getByText('Elektro')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Übernehmen' }))

    await waitFor(() =>
      expect(calls).toContain(`POST /api/v1/oncall/shifts/${shiftId}/claim`),
    )
  })

  it('names a shift that someone else took first', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).endsWith('/claim')) {
          return Response.json(
            { code: 'oncall_shift_already_taken', params: {} },
            { status: 409 },
          )
        }

        return Response.json({ shifts: [offer()] })
      }),
    )

    renderSection()

    fireEvent.click(await screen.findByRole('button', { name: 'Übernehmen' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Die Schicht wurde bereits von jemand anderem übernommen.',
    )
  })

  it('offers no claim without the right', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ shifts: [offer()] })))

    renderSection(false)

    expect(await screen.findByText('Elektro')).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Übernehmen' })).toBeNull()
  })
})
