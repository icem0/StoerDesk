import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { ReminderSection } from '../reminder-section'

function renderSection() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <ReminderSection />
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ReminderSection', () => {
  it('switches the reminder on with hours and an own priority', async () => {
    const written: unknown[] = []

    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === 'PUT') {
          const body = JSON.parse(String(init.body))

          written.push(body)

          return Response.json(body)
        }

        return Response.json({ enabled: false, leadAmount: 1, leadUnit: 'days', priority: 'normal' })
      }),
    )

    renderSection()

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Erinnerung aktivieren' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Anzahl' }), { target: { value: '6' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Einheit' }), { target: { value: 'hours' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Priorität' }), { target: { value: 'high' } })

    expect(screen.getByText('Du wirst 6 Stunden vorher mit der Priorität „Hoch“ erinnert.')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() =>
      expect(written).toEqual([{ enabled: true, leadAmount: 6, leadUnit: 'hours', priority: 'high' }]),
    )
    expect(await screen.findByText('Gespeichert.')).toBeDefined()
  })

  it('refuses a lead outside 1 to 99', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ enabled: true, leadAmount: 1, leadUnit: 'days', priority: 'normal' })),
    )

    renderSection()

    fireEvent.change(await screen.findByRole('spinbutton', { name: 'Anzahl' }), {
      target: { value: '120' },
    })

    expect(screen.getByRole('alert').textContent).toBe('Bitte eine ganze Zahl von 1 bis 99 eingeben.')
    expect(screen.getByRole('button', { name: 'Speichern' }).hasAttribute('disabled')).toBe(true)
  })
})
