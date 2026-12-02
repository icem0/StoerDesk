import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { ShiftContacts } from '../shift-contacts'

const shiftId = '22222222-2222-4222-8222-222222222222'

function person(id: string, familyName: string, mobilePhone: string | null) {
  return { id, givenName: 'Test', familyName, email: `${familyName}@example.org`, mobilePhone }
}

function renderContacts() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <ShiftContacts shiftId={shiftId} />
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ShiftContacts', () => {
  it('names the technician and the overlapping shifts with dialable numbers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          technician: person('44444444-4444-4444-8444-444444444444', 'Verwaltung', '+49 30 23125 001'),
          overlapping: [
            {
              id: '55555555-5555-4555-8555-555555555555',
              poolName: 'Elektro-Notdienst',
              state: 'CONFIRMED',
              startsAt: new Date().toISOString(),
              endsAt: new Date(Date.now() + 3600_000).toISOString(),
              technician: person('66666666-6666-4666-8666-666666666666', 'Elektro', null),
            },
          ],
        }),
      ),
    )

    renderContacts()

    const phone = await screen.findByRole('link', { name: '+49 30 23125 001' })

    expect(phone.getAttribute('href')).toBe('tel:+493023125001')
    expect(screen.getByText('Elektro-Notdienst')).toBeDefined()
    expect(screen.getByText('keine Handynummer hinterlegt')).toBeDefined()
  })

  it('says when no shift overlaps', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ technician: null, overlapping: [] })),
    )

    renderContacts()

    expect(await screen.findByText('Keine andere Schicht überlappt diese Schicht.')).toBeDefined()
  })
})
