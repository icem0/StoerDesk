import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { AddShiftForm } from '../add-shift-form'

/** WP-M69-03: one shift by hand, also overlapping another one. */

const poolId = '33333333-3333-4333-8333-333333333333'
const memberId = '44444444-4444-4444-8444-444444444444'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AddShiftForm', () => {
  it('creates a published shift for a technician with Berlin times', async () => {
    const posted: unknown[] = []
    const onCreated = vi.fn()

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)

        if (url.includes('/members')) {
          return Response.json({
            members: [{ id: memberId, givenName: 'Max', familyName: 'Mustermann', email: 'm@x.de' }],
          })
        }

        if (url.endsWith('/v1/oncall/shifts') && init?.method === 'POST') {
          posted.push(JSON.parse(String(init.body)))
          return Response.json(
            { id: '55555555-5555-4555-8555-555555555555', poolId, startsAt: '2026-12-21T17:00:00.000Z' },
            { status: 201 },
          )
        }

        return Response.json({ code: 'not_found' }, { status: 404 })
      }),
    )

    render(
      <QueryClientProvider client={new QueryClient()}>
        <I18nextProvider i18n={i18n}>
          <AddShiftForm
            defaultPoolId={poolId}
            mayAdmin
            onCreated={onCreated}
            pools={[{ id: poolId, name: 'Elektro' }]}
          />
        </I18nextProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getByTestId('planning-add-shift'))
    fireEvent.change(screen.getByLabelText('Beginn'), { target: { value: '2026-12-21T18:00' } })
    fireEvent.change(screen.getByLabelText('Ende'), { target: { value: '2026-12-22T06:00' } })
    await screen.findByRole('option', { name: 'Max Mustermann' })
    fireEvent.change(screen.getByLabelText('Zugewiesen an'), { target: { value: memberId } })
    fireEvent.click(screen.getByRole('button', { name: 'Schicht anlegen' }))

    await vi.waitFor(() => expect(onCreated).toHaveBeenCalled())
    expect(posted).toEqual([
      {
        poolId,
        userId: memberId,
        publish: true,
        startsAt: '2026-12-21T17:00:00.000Z',
        endsAt: '2026-12-22T05:00:00.000Z',
      },
    ])
  })

  it('refuses an end before the start without a request', async () => {
    const fetchMock = vi.fn(async () => Response.json({ members: [] }))
    vi.stubGlobal('fetch', fetchMock)

    render(
      <QueryClientProvider client={new QueryClient()}>
        <I18nextProvider i18n={i18n}>
          <AddShiftForm
            defaultPoolId={poolId}
            mayAdmin
            onCreated={() => undefined}
            pools={[{ id: poolId, name: 'Elektro' }]}
          />
        </I18nextProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getByTestId('planning-add-shift'))
    fireEvent.change(screen.getByLabelText('Beginn'), { target: { value: '2026-12-21T18:00' } })
    fireEvent.change(screen.getByLabelText('Ende'), { target: { value: '2026-12-21T06:00' } })
    fireEvent.submit(screen.getByTestId('planning-add-shift-form'))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(
      fetchMock.mock.calls.some((call) => String((call as unknown[])[0]).endsWith('/v1/oncall/shifts')),
    ).toBe(false)
  })
})
