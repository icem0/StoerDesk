import 'fake-indexeddb/auto'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { toZonedTime, fromZonedTime } from 'date-fns-tz'
import { ONCALL_TIMEZONE } from '@stoerdesk/shared'

import { i18n } from '../../../i18n'
import { MyShiftsPage } from '../../../features/oncall/my-shifts-page'

const techId = '11111111-1111-4111-8111-111111111111'
const shiftId = '22222222-2222-4222-8222-222222222222'
const poolId = '33333333-3333-4333-8333-333333333333'
const memberId = '44444444-4444-4444-8444-444444444444'

const now = new Date()
const plannedIso = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString()
const pastIso = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString()

/** A shift in the middle of the current calendar week — the week the readiness
 *  calendar shows (WP-M10-34). */
function currentWeekIso(): string {
  const zoned = toZonedTime(now, ONCALL_TIMEZONE)
  const weekday = zoned.getUTCDay()
  const offset = (weekday + 6) % 7
  const monday = new Date(
    Date.UTC(zoned.getUTCFullYear(), zoned.getUTCMonth(), zoned.getUTCDate() - offset),
  )
  const wednesday = new Date(monday.getTime() + 2 * 24 * 60 * 60 * 1000)
  const day = [
    wednesday.getUTCFullYear().toString().padStart(4, '0'),
    (wednesday.getUTCMonth() + 1).toString().padStart(2, '0'),
    wednesday.getUTCDate().toString().padStart(2, '0'),
  ].join('-')

  return fromZonedTime(`${day}T08:00:00`, ONCALL_TIMEZONE).toISOString()
}

const calendarIso = currentWeekIso()

/** Shifts a single test adds to the stubbed plan (WP-M53-15). */
let extraShifts: Record<string, unknown>[] = []
/** The inbox a single test answers (WP-M69-02); `null` answers 404. */
let inboxBody: Record<string, unknown> | null = null
const accepted: string[] = []

function stubRoutes(permissions: string[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)

      if (url.includes('/v1/me')) {
        return Response.json({
          user: {
            id: techId,
            email: 'tech@example.com',
            locale: 'de',
            roles: ['oncall'],
            permissions,
          },
        })
      }

      if (url.includes('/v1/oncall/inbox')) {
        return inboxBody === null
          ? Response.json({ code: 'not_found', params: {} }, { status: 404 })
          : Response.json(inboxBody)
      }

      if (url.includes('/v1/oncall/swaps/') && url.endsWith('/accept')) {
        accepted.push(url)
        return Response.json({ swap: {}, shiftChanged: true })
      }

      if (url.includes('/history')) {
        return Response.json({
          events: [
            {
              id: '77777777-7777-4777-8777-777777777777',
              type: 'shift_created',
              createdAt: '2024-05-01T08:00:00.000Z',
              actor: {
                id: techId,
                givenName: 'Erika',
                familyName: 'Example',
                email: 'erika@example.com',
              },
              person: null,
              fromState: null,
              toState: null,
              reason: null,
            },
          ],
        })
      }

      if (url.includes('/v1/oncall/shifts')) {
        return Response.json({
          shifts: [
            {
              id: shiftId,
              poolId,
              userId: techId,
              state: 'CONFIRMED',
              startsAt: plannedIso,
              endsAt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString(),
              createdAt: plannedIso,
              updatedAt: plannedIso,
              technician: {
                id: techId,
                givenName: 'Erika',
                familyName: 'Example',
                email: 'erika@example.com',
              },
            },
            {
              id: '66666666-6666-4666-8666-666666666666',
              poolId,
              userId: memberId,
              state: 'CONFIRMED',
              startsAt: calendarIso,
              endsAt: new Date(new Date(calendarIso).getTime() + 8 * 60 * 60 * 1000).toISOString(),
              createdAt: calendarIso,
              updatedAt: calendarIso,
              technician: {
                id: memberId,
                givenName: 'Max',
                familyName: 'Mustermann',
                email: 'max@example.com',
              },
            },
            {
              id: '55555555-5555-4555-8555-555555555555',
              poolId,
              userId: techId,
              state: 'PLANNED',
              startsAt: pastIso,
              endsAt: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString(),
              createdAt: pastIso,
              updatedAt: pastIso,
              technician: {
                id: techId,
                givenName: 'Erika',
                familyName: 'Example',
                email: 'erika@example.com',
              },
            },
            ...extraShifts,
          ],
        })
      }

      if (url.includes('/v1/oncall/pools')) {
        if (url.includes('/members')) {
          return Response.json({
            members: [
              { id: memberId, givenName: 'Max', familyName: 'Mustermann', email: 'max@example.com' },
              { id: techId, givenName: 'Erika', familyName: 'Example', email: 'erika@example.com' },
            ],
          })
        }
        return Response.json({ pools: [{ id: poolId, name: 'Bereitschaft, Nord' }] })
      }

      if (url.includes('/v1/oncall/ical-url')) {
        return Response.json({ url: '/api/v1/oncall/ical/token.ics' })
      }

      if (url.includes('/v1/settings/oncall')) {
        return Response.json({
          weekStartWeekday: 1,
          startTime: '07:00',
          durationDays: 7,
          swapRequiresAdminApproval: true,
          escalateToGroupAfterMin: 10,
          reminderUnconfirmedH: 24,
          unfilledWarningDays: 14,
          defaultPoolId: null,
        })
      }

      if (url.includes('/confirm') || url.includes('/decline') || url.includes('/swap') || url.includes('/cancel')) {
        if (url.includes('/decline')) {
          const body = await (input as Request).clone().text()
          const parsed = JSON.parse(body || '{}')
          if (parsed.reason && parsed.reason.trim().length < 5) {
            return Response.json({ code: 'oncall_decline_reason_required' }, { status: 422 })
          }
        }
        return Response.json({ ok: true })
      }

      return Response.json({ code: 'not_found', params: {} }, { status: 404 })
    }),
  )
}

function renderPage(permissions: string[]) {
  stubRoutes(permissions)

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/oncall']}>
          <Routes>
            <Route path="/oncall" element={<MyShiftsPage />} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

async function waitForText(text: string, timeout = 10000): Promise<void> {
  const start = Date.now()

  for (;;) {
    try {
      screen.getAllByText(text)
      return
    } catch {
      if (Date.now() - start >= timeout) {
        const body = document.body.innerHTML
        throw new Error(`timed out waiting for text "${text}"; body: ${body.slice(0, 500)}`)
      }
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
  }
}

async function waitForCount(text: string, count: number, timeout = 10000): Promise<void> {
  const start = Date.now()

  for (;;) {
    try {
      expect(screen.getAllByText(text, { exact: false }).length).toBeGreaterThanOrEqual(count)
      return
    } catch {
      if (Date.now() - start >= timeout) {
        throw new Error(`timed out waiting for ${count}x text "${text}"`)
      }
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  extraShifts = []
  inboxBody = null
  accepted.length = 0
})

describe('MyShiftsPage', () => {
  it('shows upcoming and past shifts with local times and state labels', async () => {
    renderPage(['oncall.read', 'oncall.confirm', 'oncall.swap'])
    await waitForText('Meine Schichten')
    await waitForText('Kommende Schichten')
    await waitForText('Bisherige Schichten')
    await waitForCount('Bereitschaft, Nord', 3)
    // the state labels may repeat on the calendar row of the week (WP-M10-34)
    await waitForCount('Geplant', 1)
    // The state label is on the shift of the own readiness and on the row of
    // the readiness calendar (WP-M10-34).
    await waitForCount('Bestätigt', 2)
    await waitForText('Tausch anfragen')
    await waitForText('Ablehnen')
  })

  it('opens the details of an own shift with its history (WP-M14-154b)', async () => {
    renderPage(['oncall.read', 'oncall.confirm', 'oncall.swap', 'oncall.read_names'])

    await waitForText('Meine Schichten')
    fireEvent.click(screen.getAllByText('Details / Verlauf')[0]!)

    await waitForText('Schichtdetails')
    await waitForText('Angelegt')
    await waitForText('Verlauf')
  })

  it('declines a shift with a reason and shows the error inline', async () => {
    renderPage(['oncall.read', 'oncall.confirm'])

    await waitForCount('Bestätigt', 1)
    fireEvent.click(screen.getAllByText('Ablehnen')[0]!)

    const reason = screen.getByLabelText('Grund')
    fireEvent.change(reason, { target: { value: 'kr' } })
    const submitButtons = screen.getAllByRole('button', { name: 'Ablehnen' })
    fireEvent.click(submitButtons[submitButtons.length - 1]!)

    await waitForText('Bitte einen Grund von mindestens 5 Zeichen angeben.')
  })

  it('hides confirm and decline for roles without oncall.confirm', async () => {
    renderPage(['oncall.read'])

    await waitForCount('Bestätigt', 1)
    expect(screen.queryByText('Bestätigen')).toBeNull()
    expect(screen.queryByText('Ablehnen')).toBeNull()
  })

  it('shows the readiness calendar of everybody who has the readiness', async () => {
    renderPage(['oncall.read', 'oncall.confirm', 'oncall.swap', 'oncall.read_names'])

    await waitForText('Bereitschaftskalender')
    await waitForCount('Max Mustermann', 1)
    await waitForCount('Bestätigt', 2)
  })

  it('hides the names of the technicians without oncall.read_names (WP-M14-132)', async () => {
    renderPage(['oncall.read', 'oncall.confirm', 'oncall.swap'])

    await waitForText('Bereitschaftskalender')
    await waitForCount('besetzt', 1)
    expect(screen.queryByText('Max Mustermann')).toBeNull()
  })

  it('shows the button to the readiness settings only for admins', async () => {
    renderPage(['oncall.read', 'oncall.confirm', 'oncall.swap'])

    await waitForText('Bereitschaftskalender')
    expect(screen.queryByText('Einstellungen der Bereitschaft')).toBeNull()
  })

  it('links an admin to the readiness settings', async () => {
    renderPage(['oncall.read', 'oncall.admin'])

    await waitForText('Bereitschaftskalender')

    const link = screen.getByRole('link', { name: 'Einstellungen der Bereitschaft' })
    expect(link.getAttribute('href')).toBe('/admin/oncall')
  })

  it('shows the weekly plan to an admin of the readiness', async () => {
    renderPage(['oncall.read', 'oncall.admin', 'oncall.plan'])

    await waitForText('Wochenplan')
    await waitForText('Schichten erzeugen')
    // the column names whom the shift is assigned to (WP-M53-16)
    await waitForText('Zugewiesen an')
  })

  it('hides the weekly plan for a role without oncall.admin and oncall.plan', async () => {
    renderPage(['oncall.read'])

    await waitForText('Bereitschaftskalender')
    expect(screen.queryByText('Wochenplan')).toBeNull()
  })

  it('shows the open shifts to an admin of the readiness', async () => {
    renderPage(['oncall.read', 'oncall.admin', 'oncall.plan'])

    await waitForText('Offene Schichten')
    await waitForText('Wochenplan')
  })

  it('hides the open shifts for a role without oncall.admin', async () => {
    renderPage(['oncall.read'])

    await waitForText('Bereitschaftskalender')
    expect(screen.queryByText('Offene Schichten')).toBeNull()
  })

  it('copies the iCal URL with the share button of the calendar', async () => {
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    renderPage(['oncall.read', 'oncall.confirm', 'oncall.swap'])

    await waitForText('Bereitschaftskalender')

    // the section with the URL is gone — the frame of the calendar carries the
    // share button
    expect(screen.queryByText('Kalender-URL')).toBeNull()

    const button = screen.getByRole('button', { name: 'Kalender-URL teilen' })

    fireEvent.click(button)

    await waitForText('Kalender-URL kopiert')

    // the complete address, not the path of the API (WP-M23-04)
    expect(writeText).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/oncall/ical/token.ics',
    )

    // the panel names the address, so the link can be read and copied by hand
    // the explanation of the address sits behind the info symbol of its heading
    fireEvent.click(screen.getByRole('button', { name: 'Erklärung zu Kalender-URL' }))

    expect(screen.getByRole('note').textContent).toBe(
      'Die Adresse deines persönlichen Kalender-Feeds.',
    )

    const field = screen.getByLabelText('Kalender-URL') as HTMLInputElement

    expect(field.value).toBe('http://localhost:3000/api/v1/oncall/ical/token.ics')
  })

  it('puts an own planned shift on top and lets the dialog confirm it (WP-M53-15)', async () => {
    const startsAt = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000).toISOString()

    extraShifts = [
      {
        id: '88888888-8888-4888-8888-888888888888',
        poolId,
        userId: techId,
        state: 'PLANNED',
        startsAt,
        endsAt: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        createdAt: startsAt,
        updatedAt: startsAt,
        technician: {
          id: techId,
          givenName: 'Erika',
          familyName: 'Example',
          email: 'erika@example.com',
        },
      },
    ]
    renderPage(['oncall.read', 'oncall.confirm', 'oncall.swap'])

    await waitForText('Zu erledigen')
    const top = screen.getByTestId('my-shifts-todo')

    expect(top.textContent).toContain('Bestätigen')

    const details = Array.from(top.querySelectorAll('button')).find(
      (button) => button.textContent === 'Details / Verlauf',
    )!

    fireEvent.click(details)

    await waitForText('Diese Schicht ist dir zugewiesen und wartet auf deine Bestätigung.')
  })

  it('shows no answer block without a shift that waits (WP-M53-15)', async () => {
    renderPage(['oncall.read', 'oncall.confirm'])

    await waitForText('Kommende Schichten')
    expect(screen.queryByText('Zu erledigen')).toBeNull()
  })
  it('puts „Meine Schichten“ before the readiness calendar (WP-M69-02)', async () => {
    renderPage(['oncall.read', 'oncall.confirm', 'oncall.swap'])

    await waitForText('Bereitschaftskalender')
    const mine = screen.getByTestId('my-shifts')
    const calendar = screen.getByText('Bereitschaftskalender')

    expect(mine.compareDocumentPosition(calendar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByTestId('my-shifts-nothing-todo')).toBeTruthy()
  })

  it('offers the swap of a colleague with „Übernehmen“ on top (WP-M69-02)', async () => {
    const swapId = '99999999-9999-4999-8999-999999999999'
    inboxBody = {
      awaiting: [],
      offers: [],
      swapOffers: [
        {
          id: swapId,
          shiftId: '66666666-6666-4666-8666-666666666666',
          status: 'PENDING',
          requestedByUserId: memberId,
          targetUserId: techId,
          acceptedByUserId: null,
          acceptedAt: null,
          approvedByUserId: null,
          approvedAt: null,
          createdAt: plannedIso,
          updatedAt: plannedIso,
          shift: {
            id: '66666666-6666-4666-8666-666666666666',
            poolId,
            poolName: 'Bereitschaft, Nord',
            startsAt: plannedIso,
            endsAt: plannedIso,
          },
          requestedBy: { givenName: 'Max', familyName: 'Mustermann', email: 'max@example.com' },
        },
      ],
      mySwaps: [],
    }
    renderPage(['oncall.read', 'oncall.confirm', 'oncall.swap'])

    await waitForText('Tauschanfrage von Max Mustermann an dich')
    const top = screen.getByTestId('my-shifts-todo')
    expect(top.textContent).toContain('1')

    const take = Array.from(top.querySelectorAll('button')).find(
      (button) => button.textContent === 'Übernehmen',
    )!
    fireEvent.click(take)

    await waitForText('Schicht übernommen.')
    expect(accepted).toEqual([expect.stringContaining(`/v1/oncall/swaps/${swapId}/accept`)])
  })

  it('shows five upcoming shifts and the rest behind „Alle anzeigen“ (WP-M69-02)', async () => {
    extraShifts = Array.from({ length: 6 }, (_, index) => {
      const startsAt = new Date(now.getTime() + (10 + index) * 24 * 60 * 60 * 1000).toISOString()

      return {
        id: `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa${(10 + index).toString()}`,
        poolId,
        userId: techId,
        state: 'CONFIRMED',
        startsAt,
        endsAt: new Date(new Date(startsAt).getTime() + 8 * 60 * 60 * 1000).toISOString(),
        createdAt: startsAt,
        updatedAt: startsAt,
        technician: null,
      }
    })
    renderPage(['oncall.read', 'oncall.confirm', 'oncall.swap'])

    await waitForText('Alle 7 anzeigen')
    const mine = screen.getByTestId('my-shifts')
    const swapsBefore = Array.from(mine.querySelectorAll('button')).filter(
      (button) => button.textContent === 'Tausch anfragen',
    ).length
    expect(swapsBefore).toBe(5)

    fireEvent.click(screen.getByText('Alle 7 anzeigen'))
    await waitForText('Weniger anzeigen')
    expect(
      Array.from(mine.querySelectorAll('button')).filter(
        (button) => button.textContent === 'Tausch anfragen',
      ).length,
    ).toBe(7)
  })
})
