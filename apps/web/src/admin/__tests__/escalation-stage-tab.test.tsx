import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '../../i18n'
import { EscalationPage } from '../escalation-page'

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
    key: 'night_shift',
    names: { de: 'Nachtdienst', en: 'Night shift' },
    position: 2,
    active: true,
    predecessor: 'review',
    reachedBy: [],
  },
  {
    key: 'work_order',
    names: { de: 'Auftrag angelegt', en: 'Work order created' },
    position: 3,
    active: true,
    predecessor: 'night_shift',
    reachedBy: ['work_order_set'],
  },
]

const RULE = {
  key: 'night_shift',
  stageKey: 'night_shift',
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
        const body = JSON.parse(String(init.body)) as { stages: unknown[] }

        writes.push({ url: '/v1/escalation/stages', body })

        return Response.json({ stages: body.stages, rules: [RULE] })
      }

      return Response.json({ stages: STAGES, rules: [RULE] })
    }

    if (path.includes('/v1/escalation/config')) {
      if (init?.method === 'PUT') {
        const body = JSON.parse(String(init.body)) as { rules: unknown[] }

        writes.push({ url: '/v1/escalation/config', body })

        return Response.json({ stages: STAGES, rules: body.rules })
      }

      return Response.json({ stages: STAGES, rules: [RULE] })
    }

    if (path.includes('/v1/escalation/channels')) {
      return Response.json({ channels: [] })
    }

    return Response.json({ webhooks: [] })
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

  return writes
}

async function openStagesTab() {
  await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
  await waitFor(() => expect(screen.getByTestId('escalation-stage-list')).toBeTruthy())
}

/** Saves the draft of the page with its save bar (WP-M46-01), if it shows one. */
function saveDraft() {
  const button = screen.queryByRole('button', { name: 'Speichern' })

  if (button !== null) {
    fireEvent.click(button)
  }
}

describe('the stage tab of the escalation administration', () => {
  it('renders the served stages with their IDs and without a numbered hierarchy (WP-M52-03)', async () => {
    void i18n.changeLanguage('de')
    renderPage()
    await openStagesTab()

    const list = screen.getByTestId('escalation-stage-list')
    const items = within(list).getAllByRole('listitem')

    expect(items).toHaveLength(3)
    expect(items[0]?.textContent).toContain('Prüfung')
    expect(items[1]?.textContent).toContain('Nachtdienst')
    expect(items[2]?.textContent).toContain('Auftrag angelegt')
    expect(screen.getByTestId('escalation-stage-id-night_shift').textContent).toBe('night_shift')
    // No predecessor label and no position number in front of a stage.
    expect(list.textContent).not.toContain('nach „')
    expect(within(items[1] as HTMLElement).queryByText('2')).toBeNull()

    // The editor of a stage opens with „Bearbeiten“ (WP-M16-19) — without a predecessor.
    fireEvent.click(within(items[1] as HTMLElement).getByRole('button', { name: 'Aktionen' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Bearbeiten' }))

    expect(within(items[1] as HTMLElement).queryByLabelText('Vorgänger')).toBeNull()
    expect(within(items[1] as HTMLElement).getByLabelText('ID')).toHaveProperty(
      'value',
      'night_shift',
    )

    const first = items[0] as HTMLElement

    // The start stage can neither be dragged nor removed.
    expect(screen.queryByTestId('escalation-stage-drag-review')).toBeNull()
    fireEvent.click(within(first).getByRole('button', { name: 'Aktionen' }))
    expect(screen.queryByRole('menuitem', { name: 'Stufe entfernen' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Nach unten verschieben' })).toBeNull()
  })

  it('shows the one rule of a stage and no way to add or remove rules (WP-M52-04)', async () => {
    void i18n.changeLanguage('de')
    renderPage()
    await openStagesTab()

    const items = within(screen.getByTestId('escalation-stage-list')).getAllByRole('listitem')

    expect(
      within(items[1] as HTMLElement).getAllByTestId('escalation-rules-night_shift'),
    ).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Regel hinzufügen' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Regel .* entfernen/ })).toBeNull()
    expect(screen.queryByText(/^Regel \d/)).toBeNull()
  })

  it('moves a stage through its menu and keeps the start stage on top', async () => {
    void i18n.changeLanguage('de')
    const writes = renderPage()
    await openStagesTab()

    const items = within(screen.getByTestId('escalation-stage-list')).getAllByRole('listitem')

    fireEvent.click(within(items[1] as HTMLElement).getByRole('button', { name: 'Aktionen' }))
    // The stage below the start stage cannot move above it.
    expect(screen.queryByRole('menuitem', { name: 'Nach oben verschieben' })).toBeNull()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Nach unten verschieben' }))

    saveDraft()

    await waitFor(() => expect(writes).toHaveLength(1))

    const stages = (
      writes[0]?.body as { stages: { key: string; position: number; predecessor: string | null }[] }
    ).stages

    expect(stages.map((stage) => [stage.key, stage.position])).toEqual([
      ['review', 1],
      ['work_order', 2],
      ['night_shift', 3],
    ])
    // The predecessors stay as they were: the order is only the view.
    expect(stages.find((stage) => stage.key === 'work_order')?.predecessor).toBe('night_shift')
  })

  it('moves a stage by dragging its handle onto another stage', async () => {
    void i18n.changeLanguage('de')
    const writes = renderPage()
    await openStagesTab()

    const items = within(screen.getByTestId('escalation-stage-list')).getAllByRole('listitem')

    fireEvent.dragStart(screen.getByTestId('escalation-stage-drag-work_order'), {
      dataTransfer: { setData: () => undefined, effectAllowed: '' },
    })
    // A drop onto the start stage does nothing.
    fireEvent.drop(items[0] as HTMLElement)
    expect(writes).toHaveLength(0)

    fireEvent.dragStart(screen.getByTestId('escalation-stage-drag-work_order'), {
      dataTransfer: { setData: () => undefined, effectAllowed: '' },
    })
    fireEvent.drop(items[1] as HTMLElement)

    saveDraft()

    await waitFor(() => expect(writes).toHaveLength(1))
    expect(
      (writes[0]?.body as { stages: { key: string }[] }).stages.map((stage) => stage.key),
    ).toEqual(['review', 'work_order', 'night_shift'])
  })

  it('shows the name of the interface language and the key in the editor', async () => {
    void i18n.changeLanguage('de')
    renderPage()
    await openStagesTab()

    const items = within(screen.getByTestId('escalation-stage-list')).getAllByRole('listitem')

    // The editor is closed until „Bearbeiten“ was chosen.
    expect(within(items[1] as HTMLElement).queryByLabelText('Name (Deutsch)')).toBeNull()

    fireEvent.click(within(items[1] as HTMLElement).getByRole('button', { name: 'Aktionen' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Bearbeiten' }))

    const editor = items[1] as HTMLElement

    expect(within(editor).getByLabelText('ID')).toHaveProperty('value', 'night_shift')
    expect(within(editor).getByLabelText('Name (Deutsch)')).toHaveProperty('value', 'Nachtdienst')
    expect(within(editor).getByLabelText('Name (Englisch)')).toHaveProperty('value', 'Night shift')
  })

  it('offers the button of the own page of a new stage and the remove action with the cascade hint', async () => {
    void i18n.changeLanguage('de')
    renderPage()
    await openStagesTab()

    expect(screen.getByRole('link', { name: 'Stufe hinzufügen' })).toBeTruthy()

    const nightShift = within(screen.getByTestId('escalation-stage-list')).getAllByRole(
      'listitem',
    )[1] as HTMLElement

    fireEvent.click(within(nightShift).getByRole('button', { name: 'Aktionen' }))
    // The menu hangs in the body of the document, not in the row (WP-M16-22).
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stufe entfernen' }))

    const dialog = screen.getByRole('alertdialog')

    expect(dialog.textContent).toContain(
      'Die Stufe wird aus der Kette entfernt; ihre Regeln werden mit entfernt.',
    )
    // The confirmation names the rule by the name of its stage (WP-M46-01).
    expect(dialog.textContent).toContain('Nachtdienst')
  })

  it('names the stage texts in German and English', async () => {
    expect(i18n.getFixedT('de', 'settings')('admin.escalation.stage.key')).toBe('ID')
    expect(i18n.getFixedT('de', 'settings')('admin.escalation.stage.add')).toBe('Stufe hinzufügen')
    expect(i18n.getFixedT('de', 'settings')('admin.escalation.stage.remove')).toBe(
      'Stufe entfernen',
    )
    expect(i18n.getFixedT('de', 'settings')('admin.escalation.errors.stageChainInvalid')).toBe(
      'Die Stufen sind ungültig: die IDs prüfen.',
    )

    expect(i18n.getFixedT('en', 'settings')('admin.escalation.stage.key')).toBe('ID')
    expect(i18n.getFixedT('en', 'settings')('admin.escalation.stage.add')).toBe('Add stage')
    expect(i18n.getFixedT('en', 'settings')('admin.escalation.stage.remove')).toBe('Remove stage')
    expect(i18n.getFixedT('en', 'settings')('admin.escalation.errors.stageChainInvalid')).toBe(
      'The stages are invalid: check the IDs.',
    )
  })
})

describe('the draft of the workflow page (WP-M46-01)', () => {
  function openEditor(index: number): HTMLElement {
    const items = within(screen.getByTestId('escalation-stage-list')).getAllByRole('listitem')
    const item = items[index] as HTMLElement

    fireEvent.click(within(item).getByRole('button', { name: 'Aktionen' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Bearbeiten' }))

    return item
  }

  it('sets the workflow action „Ablehnen“ of a stage in its editor (WP-M65-01)', async () => {
    void i18n.changeLanguage('de')
    const writes = renderPage()
    await openStagesTab()

    const editor = openEditor(1)
    const action = within(editor).getByLabelText('Workflow-Aktion') as HTMLSelectElement

    // A stage without an action has no button in the ticket view.
    expect(action.value).toBe('')
    fireEvent.change(action, { target: { value: 'declined' } })
    saveDraft()

    await waitFor(() => expect(writes.length).toBeGreaterThan(0))
    expect(
      (writes[0]?.body as { stages: { key: string; reachedBy: string[] }[] }).stages.find(
        (stage) => stage.key === 'night_shift',
      )?.reachedBy,
    ).toEqual(['declined'])
  })

  it('sends no request while a stage name is typed', async () => {
    void i18n.changeLanguage('de')
    const writes = renderPage()
    await openStagesTab()

    const editor = openEditor(1)
    const name = within(editor).getByLabelText('Name (Deutsch)')

    for (const value of ['Nachtdiens', 'Nachtdien', 'Nachtdienst 2']) {
      fireEvent.change(name, { target: { value } })
    }

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(writes).toHaveLength(0)
    expect(name).toHaveProperty('value', 'Nachtdienst 2')
    expect(screen.getByTestId('escalation-save-bar')).toBeTruthy()
  })

  it('saves the stages first, then the rules, with one request each', async () => {
    void i18n.changeLanguage('de')
    const writes = renderPage()
    await openStagesTab()

    const editor = openEditor(1)

    fireEvent.change(within(editor).getByLabelText('Name (Deutsch)'), {
      target: { value: 'Nachtbereitschaft' },
    })
    fireEvent.click(within(editor).getByRole('button', { name: 'Bedingung hinzufügen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(() => expect(writes).toHaveLength(2))
    expect(writes.map((write) => write.url)).toEqual([
      '/v1/escalation/stages',
      '/v1/escalation/config',
    ])
    expect(
      (writes[0]?.body as { stages: { key: string; names: { de: string } }[] }).stages.find(
        (stage) => stage.key === 'night_shift',
      )?.names.de,
    ).toBe('Nachtbereitschaft')
    expect((writes[1]?.body as { rules: { condition: unknown }[] }).rules[0]?.condition).toEqual({
      all: [{ field: 'priority', operator: 'eq', value: 'normal' }],
    })
    await waitFor(() => expect(screen.getByText('Gespeichert')).toBeTruthy())
    expect(screen.queryByRole('button', { name: 'Speichern' })).toBeNull()
  })

  it('sends nothing for an invalid draft and marks the stage', async () => {
    void i18n.changeLanguage('de')
    const writes = renderPage()
    await openStagesTab()

    const editor = openEditor(1)

    fireEvent.change(within(editor).getByLabelText('Name (Deutsch)'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(writes).toHaveLength(0)
    expect(screen.getByText('Bitte die markierten Felder prüfen.')).toBeTruthy()
    expect(
      screen.getByTestId('escalation-stage-card-night_shift').getAttribute('aria-invalid'),
    ).toBe('true')
  })

  it('restores the saved state with „Verwerfen“', async () => {
    void i18n.changeLanguage('de')
    const writes = renderPage()
    await openStagesTab()

    const editor = openEditor(1)
    const name = within(editor).getByLabelText('Name (Deutsch)')

    fireEvent.change(name, { target: { value: 'Etwas anderes' } })
    fireEvent.click(within(editor).getByRole('button', { name: 'Bedingung hinzufügen' }))
    expect(within(editor).getAllByLabelText('Feld')).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Verwerfen' }))

    expect(within(editor).getByLabelText('Name (Deutsch)')).toHaveProperty('value', 'Nachtdienst')
    expect(within(editor).queryAllByLabelText('Feld')).toHaveLength(0)
    expect(screen.queryByTestId('escalation-save-bar')).toBeNull()
    expect(writes).toHaveLength(0)
  })

  it('resets operator and value when the field of a condition changes', async () => {
    void i18n.changeLanguage('de')
    renderPage()
    await openStagesTab()

    const editor = openEditor(1)

    fireEvent.click(within(editor).getByRole('button', { name: 'Bedingung hinzufügen' }))
    fireEvent.change(within(editor).getByLabelText('Operator'), { target: { value: 'in' } })
    fireEvent.change(within(editor).getByLabelText('Feld'), { target: { value: 'assigned' } })

    expect(within(editor).getByLabelText('Operator')).toHaveProperty('value', 'eq')
    expect(within(editor).getByLabelText('Wert')).toHaveProperty('value', 'true')
  })
})
