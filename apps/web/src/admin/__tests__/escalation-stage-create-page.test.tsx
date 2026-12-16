import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '../../i18n'
import { EscalationStageCreatePage } from '../escalation-stage-create-page'

const adminMarker = 'Eskalationsadministration'

const STAGES = [
  {
    key: 'review',
    names: { de: 'Prüfung', en: 'Review' },
    position: 1,
    active: true,
    predecessor: null,
    reachedBy: ['review_started'],
  },
  {
    key: 'work_order',
    names: { de: 'Auftrag angelegt', en: 'Work order created' },
    position: 2,
    active: true,
    predecessor: 'review',
    reachedBy: ['work_order_set'],
  },
]

const RULE = {
  key: 'review',
  stageKey: 'review',
  reference: null,
  minutes: { low: 15, normal: 15, high: 15, critical: 5 },
  percent: null,
  condition: { all: [] },
  actions: [],
  active: true,
}

function renderPage() {
  const writes: { url: string; body: unknown }[] = []

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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

    if (path.includes('/v1/escalation/stages')) {
      if (init?.method === 'PUT') {
        writes.push({ url: '/v1/escalation/stages', body: JSON.parse(String(init.body)) })
      }

      return Response.json({ stages: STAGES, rules: [RULE] })
    }

    if (path.includes('/v1/escalation/config')) {
      return Response.json({ stages: STAGES, rules: [RULE] })
    }

    return Response.json({ webhooks: [] })
  })

  vi.stubGlobal('fetch', fetchMock)

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/admin/workflow/stages/new']}>
          <Routes>
            <Route path="/admin/workflow/stages/new" element={<EscalationStageCreatePage />} />
            <Route path="/admin/workflow" element={<p>{adminMarker}</p>} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )

  return writes
}

describe('EscalationStageCreatePage', () => {
  it('shows the form of a new stage on its own page', async () => {
    void i18n.changeLanguage('de')
    renderPage()

    const add = await screen.findByTestId('escalation-stage-add')

    expect(within(add).getByLabelText('ID')).toBeTruthy()
    // No position and no predecessor: the stages have no hierarchy (WP-M52-03).
    expect(within(add).queryByLabelText('Position')).toBeNull()
    expect(within(add).queryByLabelText('Vorgänger')).toBeNull()
    expect(within(add).getByLabelText('Name (Deutsch)')).toBeTruthy()
    expect(within(add).getByLabelText('Name (Englisch)')).toBeTruthy()
  })

  it('suggests the ID from the German name until the ID is edited', async () => {
    void i18n.changeLanguage('de')
    renderPage()

    const add = await screen.findByTestId('escalation-stage-add')
    const id = within(add).getByLabelText('ID') as HTMLInputElement

    fireEvent.change(within(add).getByLabelText('Name (Deutsch)'), {
      target: { value: 'Prüfung Büro' },
    })
    expect(id.value).toBe('pruefung_buero')

    fireEvent.change(id, { target: { value: 'office' } })
    fireEvent.change(within(add).getByLabelText('Name (Deutsch)'), { target: { value: 'Büro' } })
    expect(id.value).toBe('office')
  })

  it('does not send a stage set while the key is empty', async () => {
    void i18n.changeLanguage('de')
    const writes = renderPage()

    const add = await screen.findByTestId('escalation-stage-add')

    fireEvent.change(within(add).getByLabelText('Name (Englisch)'), { target: { value: 'Office' } })
    fireEvent.submit(add)

    await waitFor(() =>
      expect(
        screen.getByText(
          'Eine ID (Kleinbuchstaben, Ziffern, _) und beide Namen sind erforderlich.',
        ),
      ).toBeTruthy(),
    )
    expect(writes).toHaveLength(0)
  })

  it('writes the chain with the new stage and returns to the administration', async () => {
    void i18n.changeLanguage('de')
    const writes = renderPage()

    const add = await screen.findByTestId('escalation-stage-add')

    fireEvent.change(within(add).getByLabelText('Name (Deutsch)'), { target: { value: 'Büro' } })
    fireEvent.change(within(add).getByLabelText('ID'), { target: { value: 'office' } })
    fireEvent.change(within(add).getByLabelText('Name (Englisch)'), { target: { value: 'Office' } })
    fireEvent.submit(add)

    await waitFor(() => expect(writes).toHaveLength(1))

    const added = (
      writes[0]?.body as { stages: { key: string; predecessor: string | null }[] }
    ).stages.at(-1)

    expect(added?.key).toBe('office')
    // The new stage hangs at the start stage — the entry of the ticket.
    expect(added?.predecessor).toBe(
      (writes[0]?.body as { stages: { key: string; predecessor: string | null }[] }).stages.find(
        (stage) => stage.predecessor === null,
      )?.key,
    )
    expect(await screen.findByText(adminMarker)).toBeTruthy()
  })

  it('gives the new stage the action „Ablehnen“ of the workflow (WP-M65-01)', async () => {
    void i18n.changeLanguage('de')
    const writes = renderPage()

    const add = await screen.findByTestId('escalation-stage-add')
    const action = within(add).getByLabelText('Workflow-Aktion') as HTMLSelectElement

    expect(Array.from(action.options).map((option) => option.textContent)).toContain('Ablehnen')

    fireEvent.change(within(add).getByLabelText('Name (Deutsch)'), {
      target: { value: 'Ablehnen' },
    })
    fireEvent.change(within(add).getByLabelText('Name (Englisch)'), {
      target: { value: 'Decline' },
    })
    fireEvent.change(action, { target: { value: 'declined' } })
    fireEvent.submit(add)

    await waitFor(() => expect(writes).toHaveLength(1))

    const added = (
      writes[0]?.body as { stages: { key: string; reachedBy: string[] }[] }
    ).stages.at(-1)

    expect(added?.key).toBe('ablehnen')
    expect(added?.reachedBy).toEqual(['declined'])
  })
})
