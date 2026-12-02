import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../i18n'
import { EscalationPage, newRule } from '../escalation-page'

/** The display condition of a stage and the rules of a stage (WP-M50-01). */

const STAGES = [
  {
    key: 'new',
    names: { de: 'Neu', en: 'New' },
    position: 1,
    active: true,
    predecessor: null,
    reachedBy: [],
    condition: { all: [] },
  },
  {
    key: 'review',
    names: { de: 'Prüfung', en: 'Review' },
    position: 2,
    active: true,
    predecessor: 'new',
    reachedBy: ['review_started'],
    condition: { all: [] },
  },
]

const RULE = {
  key: 'review#1',
  stageKey: 'review',
  condition: { all: [] },
  actions: [],
  active: true,
}

function renderPage() {
  const writes: { url: string; body: Record<string, unknown> }[] = []

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input)

      if (path.includes('/v1/me')) {
        return Response.json({
          user: {
            id: 'u1',
            email: 'admin@example.invalid',
            permissions: ['settings.read', 'settings.write'],
          },
        })
      }

      if (init?.method === 'PUT') {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>

        writes.push({ url: path.replace(/^.*\/v1/, '/v1'), body })

        return Response.json({ stages: STAGES, rules: [RULE], ...body })
      }

      if (path.includes('/v1/escalation/config')) {
        return Response.json({ stages: STAGES, rules: [RULE] })
      }

      return Response.json({
        webhooks: [],
        channels: [],
        pools: [],
        groups: [],
        users: [],
        statuses: [],
      })
    }),
  )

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

  return writes
}

describe('the display condition of a workflow stage', () => {
  beforeEach(() => {
    void i18n.changeLanguage('de')
  })

  it('names the first stage without a display condition', async () => {
    renderPage()

    const first = await screen.findByTestId('escalation-display-new')

    expect(first.textContent).toContain('Anzeigebedingung')
    expect(first.textContent).toContain('wirkt sofort beim Erstellen')
    expect(within(first).queryByRole('button', { name: 'Bedingung hinzufügen' })).toBeNull()
  })

  it('saves the display condition of a later stage with the stage chain', async () => {
    const writes = renderPage()
    const review = await screen.findByTestId('escalation-display-review')

    fireEvent.click(within(review).getByRole('button', { name: 'Bedingung hinzufügen' }))

    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]?.url).toBe('/v1/escalation/stages')

    const stages = writes[0]?.body.stages as { key: string; condition: unknown }[]

    expect(stages.find((stage) => stage.key === 'review')?.condition).toEqual({
      all: [{ field: 'priority', operator: 'eq', value: 'normal' }],
    })
    expect(stages.find((stage) => stage.key === 'new')?.condition).toEqual({ all: [] })
  })

  it('names the condition of a rule the trigger condition', async () => {
    renderPage()

    const rule = await screen.findByTestId('escalation-rule-review#1')

    expect(rule.textContent).toContain('Regel 1')
    expect(rule.textContent).toContain('Auslösebedingung')
  })

  it('adds an inactive rule to a stage', async () => {
    const writes = renderPage()

    fireEvent.click(await screen.findByTestId('escalation-rule-add-new'))

    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]?.url).toBe('/v1/escalation/config')
    expect(writes[0]?.body.rules).toEqual([
      RULE,
      { key: 'new#1', stageKey: 'new', condition: { all: [] }, actions: [], active: false },
    ])
  })

  it('numbers a new rule after the rules of its stage', () => {
    expect(newRule('review', [RULE]).key).toBe('review#2')
    expect(newRule('night', [RULE]).key).toBe('night#1')
  })
})
