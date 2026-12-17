import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '../../i18n'
import { EscalationPage } from '../escalation-page'

/**
 * The action „Standort teilen“ (`specs/20-location-sharing.md` §20.2, ADR-0089,
 * WP-M71-01): the administration offers the action in the rule of **every**
 * stage (like `capture_text`, ADR-0087), with the target of the colleagues who
 * are asked and the visibility of the position.
 */

const POOL_ID = '7a1b2c3d-5555-4a55-9555-555555555555'
const GROUP_ID = '8b2c3d4e-6666-4b66-9666-666666666666'
const USER_ID = '9c3d4e5f-7777-4c77-8777-777777777777'

const CONFIG = {
  stages: [
    {
      key: 'review',
      names: { de: 'Prüfung', en: 'Review' },
      position: 1,
      active: true,
      predecessor: null,
      reachedBy: ['review_started'],
    },
    {
      key: 'night',
      names: { de: 'Nachtdienst', en: 'Night' },
      position: 2,
      active: true,
      predecessor: 'review',
      reachedBy: [],
    },
  ],
  rules: [
    {
      key: 'review#1',
      stageKey: 'review',
      condition: { all: [] },
      actions: [
        {
          key: 'notify_office',
          type: 'notify',
          channels: ['ntfy'],
          condition: { all: [] },
        },
      ],
      active: true,
    },
  ],
}

function renderPage() {
  const saved: unknown[] = []

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input)

    if (path.includes('/v1/me')) {
      return Response.json({
        user: { id: 'u1', email: 'admin@example.invalid', permissions: ['settings.read', 'settings.write'] },
      })
    }

    if (path.includes('/v1/escalation/config')) {
      if (init?.method === 'PUT') {
        const body = JSON.parse(String(init.body)) as { rules: unknown[] }

        saved.push(body)

        return Response.json({ ...(CONFIG as object), rules: body.rules })
      }

      return Response.json(CONFIG)
    }

    if (path.includes('/v1/escalation/channels')) {
      return Response.json({ channels: ['ntfy', 'matrix'] })
    }

    if (path.includes('/v1/webhooks')) {
      return Response.json({ webhooks: [] })
    }

    if (path.includes('/v1/oncall/pools')) {
      return Response.json({
        pools: [
          {
            id: POOL_ID,
            name: 'Bereitschaft Alpha',
            groupId: null,
            active: true,
            shiftCount: 0,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      })
    }

    if (path.includes('/v1/users')) {
      return Response.json({
        users: [
          {
            id: USER_ID,
            email: 'nora.location@example.invalid',
            givenName: 'Nora',
            familyName: 'Location',
            locale: 'de',
            theme: 'auto',
            active: true,
            roleKeys: [],
          },
        ],
      })
    }

    if (path.includes('/v1/groups')) {
      return Response.json({
        groups: [{ id: GROUP_ID, name: 'Verteilergruppe', userCount: 0 }],
      })
    }

    if (path.includes('/v1/admin/statuses')) {
      return Response.json({
        statuses: [
          {
            key: 'NEW',
            nameDe: 'Neu',
            nameEn: 'New',
            color: '#6b7280',
            position: 0,
            active: true,
            ticketCount: 0,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      })
    }

    return Response.json({ hours: { low: 168, normal: 72, high: 24, critical: 8 } })
  })

  vi.stubGlobal('fetch', fetchMock)

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/admin/workflow']}>
          <Routes>
            <Route path="/admin/workflow" element={<EscalationPage />} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )

  return saved
}

/** Saves the draft of the page with its save bar (WP-M46-01), if it shows one. */
function saveDraft() {
  const button = screen.queryByRole('button', { name: 'Speichern' })

  if (button !== null) {
    fireEvent.click(button)
  }
}

function typeSelect(): HTMLSelectElement {
  return screen.getByTestId('escalation-action-list').querySelector('select') as HTMLSelectElement
}

describe('the action „Standort teilen“ of the escalation page', () => {
  it('offers the action in the rule of every stage (ADR-0087)', async () => {
    renderPage()

    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const options = Array.from(typeSelect().options).map((option) => option.textContent)

    expect(options).toContain('Standort teilen')
    expect(options).toContain('Text erfassen')
  })

  it('offers no target and saves a course with its minutes (WP-M71-08)', async () => {
    const saved = renderPage()

    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    fireEvent.change(typeSelect(), { target: { value: 'request_location' } })

    // The presser shares his own position — no target to choose.
    expect(screen.queryByTestId('escalation-location-target-kind')).toBeNull()
    expect(screen.queryByTestId('escalation-location-target')).toBeNull()

    const modeSelect = screen.getByTestId('escalation-location-mode') as unknown as HTMLSelectElement

    expect(
      Array.from(modeSelect.options).map((option) => (option as { value: string }).value),
    ).toEqual(['static', 'track'])
    // The minutes belong to a course only.
    expect(screen.queryByTestId('escalation-location-minutes')).toBeNull()

    fireEvent.change(modeSelect, { target: { value: 'track' } })

    const minutes = screen.getByTestId('escalation-location-minutes') as HTMLInputElement

    expect(minutes.value).toBe('30')

    fireEvent.change(minutes, { target: { value: '45' } })

    saveDraft()

    await waitFor(() => expect(saved.length).toBeGreaterThan(0))

    const body = (saved.at(-1) ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }

    expect(rule.actions).toEqual([
      {
        key: 'notify_office',
        type: 'request_location',
        mode: 'track',
        minutes: 45,
        condition: { all: [] },
      },
    ])
  })

  it('saves a fixed point by default', async () => {
    const saved = renderPage()

    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    fireEvent.change(typeSelect(), { target: { value: 'request_location' } })

    saveDraft()

    await waitFor(() => expect(saved.length).toBeGreaterThan(0))

    const body = (saved.at(-1) ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }

    expect(rule.actions).toEqual([
      {
        key: 'notify_office',
        type: 'request_location',
        mode: 'static',
        minutes: 30,
        condition: { all: [] },
      },
    ])
  })
})
