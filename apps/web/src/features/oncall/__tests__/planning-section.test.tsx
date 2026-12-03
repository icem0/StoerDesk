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

function stub(calls: { method: string; url: string; body: unknown }[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'

      calls.push({ method, url, body: init?.body === undefined ? undefined : JSON.parse(String(init.body)) })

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
        return Response.json({ ...weekShift(), offeredAt: new Date().toISOString() })
      }

      if (url.includes('/v1/oncall/shifts?')) {
        return Response.json({ shifts: [weekShift()] })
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

describe('PlanningSection — the offer (WP-M51-08)', () => {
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

  it('opens the dialog of the shift with its comments', async () => {
    stub([])
    renderPlan()

    fireEvent.click(await screen.findByRole('button', { name: 'Details & Kommentare' }))

    expect(await screen.findByRole('dialog')).toBeDefined()
    expect(screen.getByText('Kommentare')).toBeDefined()
  })
})
