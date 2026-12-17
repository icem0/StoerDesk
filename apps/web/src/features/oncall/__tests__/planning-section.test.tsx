import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { PlanningSection } from '../planning-section'

const poolId = '33333333-3333-4333-8333-333333333333'
const groupId = '77777777-7777-4777-8777-777777777777'
const shiftId = '22222222-2222-4222-8222-222222222222'

function weekShift() {
  // Inside the current week and in the future, so the plan shows it and the
  // offer is open.
  const startsAt = new Date(Date.now() + 2 * 60 * 60 * 1000)

  return {
    id: shiftId,
    poolId,
    userId: null,
    state: 'UNFILLED',
    startsAt: startsAt.toISOString(),
    endsAt: new Date(startsAt.getTime() + 8 * 60 * 60 * 1000).toISOString(),
    createdAt: startsAt.toISOString(),
    updatedAt: startsAt.toISOString(),
    technician: null,
    offeredAt: null,
    offeredGroupId: null,
  }
}

function stub(
  calls: { method: string; url: string; body: unknown }[],
  shift: ReturnType<typeof weekShift> = weekShift(),
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'

      calls.push({
        method,
        url,
        body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
      })

      if (url.includes('/v1/me')) {
        return Response.json({
          user: {
            id: '11111111-1111-4111-8111-111111111111',
            email: 'admin@example.org',
            locale: 'de',
            roles: ['admin'],
            permissions: ['oncall.read', 'oncall.admin', 'oncall.plan', 'oncall.read_names'],
          },
        })
      }

      if (url.includes('/offer-groups')) {
        return Response.json({ groups: [{ id: groupId, name: 'Elektro-Notdienst' }] })
      }

      if (url.includes('/members')) {
        return Response.json({ members: [] })
      }

      if (url.includes('/settings/oncall')) {
        return Response.json({
          weekStartWeekday: 1,
          startTime: '07:00',
          durationDays: 7,
          swapRequiresAdminApproval: true,
          escalateToGroupAfterMin: 10,
          reminderUnconfirmedH: 24,
          reminderRepeatH: 24,
          unfilledWarningDays: 14,
          defaultPoolId: poolId,
        })
      }

      if (url.endsWith('/offer')) {
        return Response.json({ ...shift, offeredAt: new Date().toISOString() })
      }

      if (url.includes('/v1/oncall/shifts?')) {
        return Response.json({ shifts: [shift] })
      }

      return Response.json({ events: [], comments: [], technician: null, overlapping: [] })
    }),
  )
}

function renderPlan() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <PlanningSection
          defaultPoolId={poolId}
          mayAdmin
          mayPlan
          pools={[{ id: poolId, name: 'Verwaltung' }]}
        />
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('PlanningSection — the offer (WP-M53-08)', () => {
  it('offers a shift of the week to a user group from the technician choice', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []

    stub(calls)
    renderPlan()

    const groupOption = await screen.findByRole('option', {
      name: 'Gruppe „Elektro-Notdienst“ anbieten',
    })

    expect(screen.getByRole('option', { name: 'Pool „Verwaltung“ anbieten' })).toBeDefined()

    fireEvent.change(groupOption.closest('select')!, {
      target: { value: `offer:group:${groupId}` },
    })

    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'POST',
        url: `/api/v1/oncall/shifts/${shiftId}/offer`,
        body: { groupId },
      }),
    )
  })

  it('offers a shift whose duty has begun to a user group (ADR-0088)', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []
    // The plan of a pool is one shift per week (ADR-0080): the shift started
    // yesterday and its duty lasts until tomorrow — the week may still be
    // offered to the pool or to a group.
    const running = {
      ...weekShift(),
      startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      endsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    }

    stub(calls, running)
    renderPlan()

    const groupOption = await screen.findByRole('option', {
      name: 'Gruppe „Elektro-Notdienst“ anbieten',
    })

    fireEvent.change(groupOption.closest('select')!, {
      target: { value: `offer:group:${groupId}` },
    })

    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'POST',
        url: `/api/v1/oncall/shifts/${shiftId}/offer`,
        body: { groupId },
      }),
    )
  })

  it('opens the dialog of the shift with its comments', async () => {
    stub([])
    renderPlan()

    fireEvent.click(await screen.findByRole('button', { name: 'Details & Kommentare' }))

    expect(await screen.findByRole('dialog')).toBeDefined()
    expect(screen.getByText('Kommentare')).toBeDefined()
  })

  it('adds a parallel shift by hand so overlapping duties are possible (WP-M69-01)', async () => {
    const calls: { method: string; url: string; body: unknown }[] = []

    stub(calls)
    renderPlan()

    fireEvent.click(await screen.findByRole('button', { name: 'Schicht hinzufügen' }))
    await screen.findByLabelText('Beginn')

    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }))

    await waitFor(() =>
      expect(calls).toContainEqual(
        expect.objectContaining({
          method: 'POST',
          url: '/api/v1/oncall/shifts',
          body: expect.objectContaining({ poolId }),
        }),
      ),
    )
  })
})

describe('PlanningSection — the handling of the planning (WP-M46-11)', () => {
  const technicianId = '44444444-4444-4444-8444-444444444444'
  const otherId = '55555555-5555-4555-8555-555555555555'

  type Call = { method: string; url: string; body: unknown }

  function shiftOf(id: string, state: string, userId: string | null) {
    return {
      ...weekShift(),
      id,
      state,
      userId,
      technician:
        userId === null
          ? null
          : { id: userId, givenName: 'Tina', familyName: 'Technik', email: 'tina@example.org' },
    }
  }

  function stubPlan(calls: Call[], shifts: ReturnType<typeof shiftOf>[]) {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        const method = init?.method ?? 'GET'

        calls.push({
          method,
          url,
          body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
        })

        if (url.includes('/v1/me')) {
          return Response.json({
            user: {
              id: '11111111-1111-4111-8111-111111111111',
              email: 'admin@example.org',
              locale: 'de',
              roles: ['admin'],
              permissions: ['oncall.read', 'oncall.admin', 'oncall.plan', 'oncall.read_names'],
            },
          })
        }

        if (url.includes('/offer-groups')) {
          return Response.json({ groups: [] })
        }

        if (url.includes('/members')) {
          return Response.json({
            members: [
              {
                id: technicianId,
                givenName: 'Tina',
                familyName: 'Technik',
                email: 'tina@example.org',
              },
              { id: otherId, givenName: 'Otto', familyName: 'Ohm', email: 'otto@example.org' },
            ],
          })
        }

        if (url.includes('/settings/oncall')) {
          return Response.json({
            weekStartWeekday: 1,
            startTime: '07:00',
            durationDays: 7,
            swapRequiresAdminApproval: true,
            escalateToGroupAfterMin: 10,
            reminderUnconfirmedH: 24,
            reminderRepeatH: 24,
            unfilledWarningDays: 14,
            defaultPoolId: poolId,
          })
        }

        if (url.includes('/shifts/generate')) {
          return Response.json({ created: 1, skipped: 0, overlapping: 0 })
        }

        if (url.includes('/v1/oncall/shifts?')) {
          return Response.json({ shifts })
        }

        if (method === 'DELETE') {
          return new Response(null, { status: 204 })
        }

        if (method === 'PATCH') {
          return Response.json(shifts[0])
        }

        return Response.json({ events: [], comments: [], technician: null, overlapping: [] })
      }),
    )
  }

  it('asks before it deletes and names the technician who is told', async () => {
    const calls: Call[] = []

    stubPlan(calls, [shiftOf(shiftId, 'CONFIRMED', technicianId)])
    renderPlan()

    fireEvent.click(await screen.findByRole('button', { name: 'Löschen' }))

    const dialog = await screen.findByRole('dialog')

    expect(dialog.textContent).toContain('Tina Technik')
    expect(dialog.textContent).toContain('benachrichtigt')
    expect(document.activeElement?.textContent).toBe('Abbrechen')
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }))
    const confirm = (await screen.findByRole('dialog')).querySelectorAll('button')[1]!
    fireEvent.click(confirm)

    await waitFor(() => expect(calls.some((call) => call.method === 'DELETE')).toBe(true))
  })

  it('keeps a planned shift published when its technician changes, a draft stays a draft', async () => {
    const calls: Call[] = []
    const draftId = '66666666-6666-4666-8666-666666666666'

    stubPlan(calls, [
      shiftOf(shiftId, 'PLANNED', technicianId),
      shiftOf(draftId, 'DRAFT', technicianId),
    ])
    renderPlan()

    await screen.findAllByRole('option', { name: 'Otto Ohm' })
    const selects = screen.getAllByRole('combobox', { name: 'Zugewiesen an' })

    for (const select of selects) {
      fireEvent.change(select, { target: { value: otherId } })
    }

    await waitFor(() => expect(calls.filter((call) => call.method === 'PATCH')).toHaveLength(2))
    const bodies = calls.filter((call) => call.method === 'PATCH')

    expect(bodies.find((call) => call.url.endsWith(shiftId))?.body).toEqual({
      userId: otherId,
      publish: true,
    })
    expect(bodies.find((call) => call.url.endsWith(draftId))?.body).toEqual({ userId: otherId })
  })

  it('publishes every draft of the week with one button', async () => {
    const calls: Call[] = []
    const secondId = '66666666-6666-4666-8666-666666666666'

    stubPlan(calls, [shiftOf(shiftId, 'DRAFT', technicianId), shiftOf(secondId, 'DRAFT', otherId)])
    renderPlan()

    fireEvent.click(
      await screen.findByRole('button', { name: 'Alle Entwürfe veröffentlichen (2)' }),
    )

    expect(await screen.findByText('2 von 2 Entwürfen veröffentlicht.')).toBeTruthy()
    expect(calls.filter((call) => call.method === 'PATCH').map((call) => call.body)).toEqual([
      { publish: true },
      { publish: true },
    ])
  })

  it('offers no technician choice for all pools', async () => {
    stubPlan([], [shiftOf(shiftId, 'PLANNED', technicianId)])
    renderPlan()

    await screen.findByRole('combobox', { name: 'Zugewiesen an' })
    fireEvent.change(screen.getByRole('combobox', { name: 'Pool' }), { target: { value: '' } })

    await waitFor(() =>
      expect(
        (screen.getByRole('combobox', { name: 'Zugewiesen an' }) as HTMLSelectElement).disabled,
      ).toBe(true),
    )
    expect(screen.getByRole('combobox', { name: 'Zugewiesen an' }).getAttribute('title')).toBe(
      'Pool wählen, um zuzuweisen',
    )
  })

  it('snaps a chosen day to the start of its week and names the calendar week', async () => {
    stubPlan([], [])
    const { container } = renderPlan()

    // The settings are read: the week of today is set, then the user chooses.
    await waitFor(() =>
      expect(
        vi
          .mocked(globalThis.fetch)
          .mock.calls.some((call) => String(call[0]).includes('/settings/oncall')),
      ).toBe(true),
    )
    await screen.findByText('Keine Schichten in dieser Woche.')
    const input = container.querySelector('input[type="date"]') as HTMLInputElement

    // Thursday 03.12.2026 belongs to the week of Monday 30.11.
    fireEvent.change(input, { target: { value: '2026-12-03' } })

    expect(input.value).toBe('2026-11-30')
    expect(screen.getByTestId('planning-week-label').textContent).toBe('KW 49 · 30.11.–06.12.')
  })

  it('starts the week on the Berlin Monday also in the first hour after midnight', async () => {
    // Monday 07.12.2026, 00:30 in Berlin is Sunday 23:30 UTC.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-06T23:30:00.000Z'))

    try {
      stubPlan([], [])
      const { container } = renderPlan()

      await waitFor(() =>
        expect((container.querySelector('input[type="date"]') as HTMLInputElement).value).toBe(
          '2026-12-07',
        ),
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it('clears the message of the last action when the week changes', async () => {
    stubPlan([], [])
    renderPlan()

    const generate = await screen.findByRole('button', { name: 'Schichten erzeugen' })
    await waitFor(() => expect((generate as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(generate)

    expect(await screen.findByText(/1 Schichten erzeugt/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Nächste Woche' }))

    expect(screen.queryByText(/1 Schichten erzeugt/)).toBeNull()
  })
})

describe('PlanningSection — pattern and the parallel duty (WP-M46-12, WP-M74-01)', () => {
  const technicianId = '44444444-4444-4444-8444-444444444444'
  const otherPoolId = '88888888-8888-4888-8888-888888888888'

  // Monday 07.12.2026 07:00 to Thursday 10.12.2026 17:00 in Berlin.
  const block = {
    ...weekShift(),
    state: 'PLANNED',
    userId: technicianId,
    technician: {
      id: technicianId,
      givenName: 'Tina',
      familyName: 'Technik',
      email: 'tina@example.org',
    },
    startsAt: '2026-12-07T06:00:00.000Z',
    endsAt: '2026-12-10T16:00:00.000Z',
    patterns: [{ weekdays: [1, 2, 3, 4], dailyStart: '07:00', dailyEnd: '17:00' }],
  }

  function stubWith(otherShift: Record<string, unknown>) {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-06T12:00:00.000Z'))
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)

        if (url.includes('/v1/me')) {
          return Response.json({
            user: {
              id: '11111111-1111-4111-8111-111111111111',
              email: 'admin@example.org',
              locale: 'de',
              roles: ['admin'],
              permissions: ['oncall.read', 'oncall.admin', 'oncall.plan', 'oncall.read_names'],
            },
          })
        }

        if (url.includes('/members')) {
          return Response.json({
            members: [
              {
                id: technicianId,
                givenName: 'Tina',
                familyName: 'Technik',
                email: 'tina@example.org',
              },
            ],
          })
        }

        if (url.includes('/settings/oncall')) {
          return Response.json({ weekStartWeekday: 1, defaultPoolId: poolId })
        }

        if (url.includes('/v1/oncall/shifts?')) {
          return Response.json({
            shifts: url.includes('poolId=')
              ? [block]
              : [block, { ...otherShift, poolId: otherPoolId }],
          })
        }

        return Response.json({ groups: [] })
      }),
    )
  }

  function renderBoth() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    return render(
      <QueryClientProvider client={client}>
        <I18nextProvider i18n={i18n}>
          <PlanningSection
            defaultPoolId={poolId}
            mayAdmin
            mayPlan
            pools={[
              { id: poolId, name: 'Verwaltung' },
              { id: otherPoolId, name: 'Elektro' },
            ]}
          />
        </I18nextProvider>
      </QueryClientProvider>,
    )
  }

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the pattern of a block shift and names the parallel duty as a fact', async () => {
    stubWith({
      ...block,
      id: '99999999-9999-4999-8999-999999999999',
      startsAt: '2026-12-08T11:00:00.000Z',
      endsAt: '2026-12-08T13:00:00.000Z',
      patterns: [],
    })
    renderBoth()

    expect((await screen.findByTestId('planning-pattern')).textContent).toBe(
      'Mo–Do, täglich 07:00–17:00',
    )
    expect((await screen.findByTestId('planning-parallel-duty')).textContent).toBe(
      'Zusätzlich im Pool „Elektro“ im Dienst',
    )
    // The choice of the technician offers the colleague without a marker: the
    // parallel duty is no fault (ADR-0078, WP-M74-01).
    const choices = screen.getAllByRole('option') as HTMLOptionElement[]
    expect(choices.some((choice) => choice.textContent?.includes('Bereits eingeteilt'))).toBe(
      false,
    )
  })

  it('does not name a parallel duty when the daily windows of the two shifts never meet', async () => {
    stubWith({
      ...block,
      id: '99999999-9999-4999-8999-999999999999',
      // The night duty of the other pool: 18:00 to 06:00 every day.
      startsAt: '2026-12-07T17:00:00.000Z',
      endsAt: '2026-12-11T05:00:00.000Z',
      patterns: [{ weekdays: [1, 2, 3, 4], dailyStart: '18:00', dailyEnd: '06:00' }],
    })
    renderBoth()

    await screen.findByTestId('planning-pattern')
    await waitFor(() =>
      expect(
        vi
          .mocked(globalThis.fetch)
          .mock.calls.filter((call) => String(call[0]).includes('/v1/oncall/shifts?')),
      ).toHaveLength(2),
    )
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByTestId('planning-parallel-duty')).toBeNull()
  })
})
