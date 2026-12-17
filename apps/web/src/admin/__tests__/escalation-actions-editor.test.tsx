import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { escalationActionConfigSchema } from '@stoerdesk/shared'
import { i18n } from '../../i18n'
import { freeActionKey } from '../escalation-action-editor'
import { EscalationPage } from '../escalation-page'

const ENDPOINT_ID = '6f1d2c3b-4444-4a44-9444-444444444444'
const POOL_ID = '7a1b2c3d-5555-4a55-9555-555555555555'
const GROUP_ID = '8b2c3d4e-6666-4b66-9666-666666666666'
const USER_ID = '9c3d4e5f-7777-4c77-8777-777777777777'

const NOTIFY_ACTION = {
  key: 'notify_office',
  type: 'notify',
  channels: ['ntfy'],
  condition: { all: [] },
}

const RULE = {
  key: 'review',
  stageKey: 'review',
  reference: 'received_at',
  minutes: { low: 15, normal: 15, high: 15, critical: 5 },
  percent: null,
  condition: { all: [] },
  actions: [NOTIFY_ACTION],
  active: true,
}

const SECOND_ACTION = {
  key: 'notify_management',
  type: 'notify',
  channels: ['ntfy'],
  condition: { all: [] },
}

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
  rules: [RULE],
}

const TWO_ACTIONS_CONFIG = {
  stages: CONFIG.stages,
  rules: [{ ...RULE, actions: [NOTIFY_ACTION, SECOND_ACTION] }],
}

/**
 * A rule with a notification to the assigner (WP-M19-07): the target replaces
 * the broadcast, so the action carries no channel.
 */
const ASSIGNER_CONFIG = {
  stages: CONFIG.stages,
  rules: [
    {
      ...RULE,
      actions: [
        {
          key: 'notify_assigner',
          type: 'notify',
          target: { kind: 'assigner' },
          condition: { all: [] },
        },
      ],
    },
  ],
}

function renderPage(permissions: string[], config: unknown = CONFIG) {
  const saved: unknown[] = []

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input)

    if (path.includes('/v1/me')) {
      return Response.json({
        user: { id: 'u1', email: 'admin@example.invalid', permissions },
      })
    }

    if (path.includes('/v1/escalation/config')) {
      if (init?.method === 'PUT') {
        const body = JSON.parse(String(init.body)) as { rules: unknown[] }

        saved.push(body)

        return Response.json({ ...(config as object), rules: body.rules })
      }

      return Response.json(config)
    }

    if (path.includes('/v1/escalation/channels')) {
      return Response.json({ channels: ['ntfy', 'matrix'] })
    }

    if (path.includes('/v1/webhooks')) {
      return Response.json({ webhooks: [{ id: ENDPOINT_ID }] })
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
          {
            id: '00000000-0000-4000-8000-000000000000',
            name: '  ',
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
            email: 'nora.notify@example.invalid',
            givenName: 'Nora',
            familyName: 'Notify',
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
        groups: [
          { id: GROUP_ID, name: 'Verteilergruppe', userCount: 0 },
          { id: '00000000-0000-4000-8000-000000000001', name: '', userCount: 0 },
        ],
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
          {
            key: 'IN_REVIEW',
            nameDe: 'In Prüfung',
            nameEn: 'In Review',
            color: '#6b7280',
            position: 1,
            active: true,
            ticketCount: 0,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            key: 'DORMANT',
            nameDe: 'Inaktive',
            nameEn: 'Dormant',
            color: '#6b7280',
            position: 2,
            active: false,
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

function openStagesTab() {}

/** Saves the draft of the page with its save bar (WP-M46-01), if it shows one. */
function saveDraft() {
  const button = screen.queryByRole('button', { name: 'Speichern' })

  if (button !== null) {
    fireEvent.click(button)
  }
}

describe('the action editor of the escalation page', () => {
  it('changes an action to a webhook action and saves it', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'webhook' } })

    const endpoints = screen
      .getByTestId('escalation-action-list')
      .querySelector('select[multiple]') as HTMLSelectElement
    fireEvent.change(endpoints, { target: { value: [ENDPOINT_ID] } })

    saveDraft()

    await waitFor(() => expect(saved).toHaveLength(1))
    const firstBody = (saved[0] ?? {}) as { rules?: unknown[] }
    const firstRule = { ...(((firstBody.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(firstRule.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'webhook',
        endpointIds: [ENDPOINT_ID],
        condition: { all: [] },
      },
    ])
  })

  it('changes an action to a status_change action and saves it with its target status (WP-M68-01)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'status_change' } })

    const targetSelect = screen.getByTestId(
      'escalation-action-status-target',
    ) as unknown as HTMLSelectElement
    const offered = Array.from(targetSelect.options).map((option) => [
      (option as { value: string }).value,
      option.textContent,
    ])
    // The active statuses of the status administration (WP-M68-01).
    expect(offered).toEqual([
      ['', 'Status wählen …'],
      ['NEW', 'Neu'],
      ['IN_REVIEW', 'In Prüfung'],
    ])
    fireEvent.change(targetSelect, { target: { value: 'IN_REVIEW' } })

    saveDraft()

    await waitFor(() => expect(saved).toHaveLength(1))
    const body = (saved[0] ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'status_change',
        toStatus: 'IN_REVIEW',
        condition: { all: [] },
      },
    ])
  })

  it('saves a note action as internal or normal (WP-M52-02)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'history' } })
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'Bitte prüfen' } })

    const visibility = screen.getByTestId('escalation-action-note-visibility') as HTMLSelectElement

    expect(visibility.value).toBe('normal')
    fireEvent.change(visibility, { target: { value: 'internal' } })

    saveDraft()

    await waitFor(() =>
      expect(saved.some((body) => JSON.stringify(body).includes('"internal":true'))).toBe(true),
    )
    const last = (saved.at(-1) ?? {}) as { rules?: { actions?: unknown[] }[] }

    expect(last.rules?.[0]?.actions).toEqual([
      { type: 'history', text: 'Bitte prüfen', internal: true, condition: { all: [] } },
    ])
  })

  it('saves a text field with the name of the field per language (ADR-0087)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement

    // The action is offered in the rule of every stage.
    expect(Array.from(typeSelect.options).map((option) => option.textContent)).toContain(
      'Text erfassen',
    )

    fireEvent.change(typeSelect, { target: { value: 'capture_text' } })

    // Without a name the draft is invalid — the administration writes nothing.
    saveDraft()
    await waitFor(() => expect(saved).toHaveLength(0))

    fireEvent.change(screen.getByLabelText('Name des Feldes (Deutsch)'), {
      target: { value: 'Auftragsnummer' },
    })
    fireEvent.change(screen.getByLabelText('Name des Feldes (Englisch)'), {
      target: { value: 'Work order number' },
    })

    saveDraft()

    await waitFor(() => expect(saved.length).toBeGreaterThan(0))
    const body = (saved.at(-1) ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'capture_text',
        names: { de: 'Auftragsnummer', en: 'Work order number' },
        required: true,
        condition: { all: [] },
      },
    ])
  })

  it('keeps the text of a field internal when the office chooses it (ADR-0087)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'capture_text' } })
    fireEvent.change(screen.getByLabelText('Name des Feldes (Deutsch)'), {
      target: { value: 'Auftragsnummer' },
    })
    fireEvent.change(screen.getByLabelText('Name des Feldes (Englisch)'), {
      target: { value: 'Work order number' },
    })

    const visibility = screen.getByTestId(
      'escalation-action-field-visibility',
    ) as HTMLSelectElement

    expect(visibility.value).toBe('normal')
    fireEvent.change(visibility, { target: { value: 'internal' } })

    saveDraft()

    await waitFor(() =>
      expect(saved.some((entry) => JSON.stringify(entry).includes('"internal":true'))).toBe(true),
    )
    const body = (saved.at(-1) ?? {}) as { rules?: { actions?: unknown[] }[] }
    expect(body.rules?.[0]?.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'capture_text',
        names: { de: 'Auftragsnummer', en: 'Work order number' },
        required: true,
        internal: true,
        condition: { all: [] },
      },
    ])
  })

  it('pins the text of a field to the top of the ticket view when the office chooses it', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'capture_text' } })
    fireEvent.change(screen.getByLabelText('Name des Feldes (Deutsch)'), {
      target: { value: 'Arbeitsauftragsnummer' },
    })
    fireEvent.change(screen.getByLabelText('Name des Feldes (Englisch)'), {
      target: { value: 'Work order number' },
    })

    const pinned = screen.getByLabelText('Anpinnen') as HTMLInputElement

    expect(pinned.checked).toBe(false)
    fireEvent.click(pinned)

    saveDraft()

    await waitFor(() =>
      expect(saved.some((entry) => JSON.stringify(entry).includes('"pinned":true'))).toBe(true),
    )
    const body = (saved.at(-1) ?? {}) as { rules?: { actions?: unknown[] }[] }
    expect(body.rules?.[0]?.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'capture_text',
        names: { de: 'Arbeitsauftragsnummer', en: 'Work order number' },
        required: true,
        pinned: true,
        condition: { all: [] },
      },
    ])
  })

  it('shows the number of an action at the left of its row', async () => {
    renderPage(['settings.read'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const list = screen.getByTestId('escalation-action-list')

    expect(within(list).getByText('Aktion #1')).toBeTruthy()
    expect(within(list).queryByLabelText('Schlüssel')).toBeNull()
    expect(within(list).queryByLabelText('Aktion')).toBeNull()
  })

  it('numbers the conditions of an action after the action, below a separator line (WP-M52-03)', async () => {
    const leaf = { field: 'priority', operator: 'eq', value: 'high' }
    const config = {
      stages: CONFIG.stages,
      rules: [
        {
          ...RULE,
          condition: { all: [leaf] },
          actions: [NOTIFY_ACTION, { ...SECOND_ACTION, condition: { all: [leaf, leaf] } }],
        },
      ],
    }

    renderPage(['settings.read', 'settings.write'], config)

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const numbers = screen
      .getAllByTestId('escalation-condition-number')
      .map((node) => node.textContent)

    // The display condition of the rule counts on its own, the conditions of an action after it.
    expect(numbers).toEqual(['Bedingung #1', 'Bedingung #2#1', 'Bedingung #2#2'])
    expect(screen.getByRole('button', { name: 'Bedingung #2#2 entfernen' })).toBeTruthy()

    const separators = screen.getAllByTestId('escalation-action-conditions')

    expect(separators).toHaveLength(2)
    expect(separators[0]?.className).toContain('border-dashed')
  })

  it('deletes a chosen action and keeps the other one', async () => {
    const saved = renderPage(['settings.read', 'settings.write'], TWO_ACTIONS_CONFIG)

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: 'Aktion #1 entfernen' }))

    saveDraft()

    await waitFor(() => expect(saved).toHaveLength(1))
    const body = (saved[0] ?? {}) as { rules?: { actions?: unknown[] }[] }

    expect(body.rules?.[0]?.actions).toEqual([
      {
        key: SECOND_ACTION.key,
        type: 'notify',
        channels: ['ntfy'],
        condition: { all: [] },
      },
    ])
  })

  it('hides the key of a note action and saves no key', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const list = screen.getByTestId('escalation-action-list')
    const typeSelect = list.querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'history' } })

    expect(within(list).queryByLabelText('Schlüssel')).toBeNull()

    fireEvent.change(within(list).getByLabelText('Text'), {
      target: { value: 'Das Büro wurde informiert.' },
    })

    saveDraft()

    await waitFor(() => {
      const latest = (saved.at(-1) ?? {}) as {
        rules?: { actions?: { type?: string; text?: string }[] }[]
      }
      expect(latest.rules?.[0]?.actions?.[0]?.text).toBe('Das Büro wurde informiert.')
    })
    const body = (saved.at(-1) ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }

    expect(rule.actions).toEqual([
      {
        type: 'history',
        text: 'Das Büro wurde informiert.',
        condition: { all: [] },
      },
    ])
  })

  it('refuses a status_change action without a target status', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'status_change' } })

    saveDraft()

    await waitFor(() => expect(saved).toHaveLength(0))
    expect(
      escalationActionConfigSchema.safeParse({
        key: NOTIFY_ACTION.key,
        type: 'status_change',
        toStatus: '',
        condition: { all: [] },
      }).success,
    ).toBe(false)
  })

  it('saves the readiness note without a configuration (WP-M53-11b)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement

    expect(Array.from(typeSelect.options).map((option) => option.textContent)).toContain(
      'Bereitschaftslage notieren',
    )

    fireEvent.change(typeSelect, { target: { value: 'readiness_note' } })

    expect(screen.getByRole('button', { name: /Bereitschaftslage notieren/ })).toBeTruthy()

    saveDraft()

    await waitFor(() => expect(saved.length).toBeGreaterThan(0))
    const body = (saved[saved.length - 1] ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      { key: NOTIFY_ACTION.key, type: 'readiness_note', condition: { all: [] } },
    ])
  })

  it('assigns the ticket to a target of the installation (WP-M32-04)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'assign' } })

    const kindSelect = screen.getByTestId(
      'escalation-assign-target-kind',
    ) as unknown as HTMLSelectElement
    expect(
      Array.from(kindSelect.options).map((option) => (option as { value: string }).value),
    ).toEqual(['pool', 'group', 'user'])
    expect(kindSelect.value).toBe('pool')

    const targetSelect = screen.getByTestId(
      'escalation-assign-target',
    ) as unknown as HTMLSelectElement
    const offered = Array.from(targetSelect.options).map(
      (option) => (option as { value: string }).value,
    )
    expect(offered).toEqual(['', POOL_ID])
    fireEvent.change(targetSelect, { target: { value: POOL_ID } })

    saveDraft()

    await waitFor(() => expect(saved.length).toBeGreaterThan(0))
    const body = (saved[saved.length - 1] ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'assign',
        target: { kind: 'pool', id: POOL_ID },
        condition: { all: [] },
      },
    ])
  })

  it('saves the target of an assignment as selectable on press (owner 2026-12-17)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'assign' } })
    fireEvent.change(screen.getByTestId('escalation-assign-target'), {
      target: { value: POOL_ID },
    })
    fireEvent.click(screen.getByTestId('escalation-assign-choosable'))

    saveDraft()

    await waitFor(() => expect(saved.length).toBeGreaterThan(0))
    const body = (saved[saved.length - 1] ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'assign',
        target: { kind: 'pool', id: POOL_ID },
        choosable: true,
        condition: { all: [] },
      },
    ])
  })

  it('assigns the ticket to one named technician (WP-M32-04)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'assign' } })

    const kindSelect = screen.getByTestId(
      'escalation-assign-target-kind',
    ) as unknown as HTMLSelectElement
    fireEvent.change(kindSelect, { target: { value: 'user' } })

    const userSelect = screen.getByTestId(
      'escalation-assign-target',
    ) as unknown as HTMLSelectElement
    const offered = Array.from(userSelect.options).map(
      (option) => (option as { value: string }).value,
    )
    expect(offered).toEqual(['', USER_ID])
    fireEvent.change(userSelect, { target: { value: USER_ID } })

    saveDraft()

    await waitFor(() => expect(saved.length).toBeGreaterThan(0))
    const body = (saved[saved.length - 1] ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'assign',
        target: { kind: 'user', id: USER_ID },
        condition: { all: [] },
      },
    ])
  })

  it('notifies the technician of the ticket with the target assigned', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const kindSelect = screen.getByTestId(
      'escalation-notify-target-kind',
    ) as unknown as HTMLSelectElement
    const kinds = Array.from(kindSelect.options).map(
      (option) => (option as { value: string }).value,
    )
    expect(kinds).toEqual(['user', 'pool', 'assigned', 'assigner'])
    fireEvent.change(kindSelect, { target: { value: 'assigned' } })

    saveDraft()

    await waitFor(() => expect(saved).toHaveLength(1))
    const body = (saved[0] ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'notify',
        target: { kind: 'assigned' },
        condition: { all: [] },
      },
    ])
  })

  it('notifies the assigner with the target assigner (WP-M19-07)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    // A new action carries no channel — the target replaces the broadcast
    // (ADR-0037), so the action must not name a channel of the installation.
    fireEvent.click(screen.getByRole('button', { name: 'Aktion hinzufügen' }))

    const kindSelects = screen.getAllByTestId('escalation-notify-target-kind')
    fireEvent.change(kindSelects[1] as HTMLSelectElement, { target: { value: 'assigner' } })

    saveDraft()

    await waitFor(() => expect(saved).toHaveLength(1))
    const body = (saved[0] ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'notify',
        channels: ['ntfy'],
        condition: { all: [] },
      },
      {
        key: 'action_1',
        type: 'notify',
        target: { kind: 'assigner' },
        condition: { all: [] },
      },
    ])
  })

  it('saves a rule again that carries a notification to the assigner (WP-M19-07)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'], ASSIGNER_CONFIG)

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    // The change of the action — the editor writes the action again.
    const priority = screen.getByTestId(
      'escalation-notify-priority',
    ) as unknown as HTMLSelectElement
    fireEvent.change(priority, { target: { value: 'high' } })

    saveDraft()

    await waitFor(() => expect(saved).toHaveLength(1))
    const body = (saved[0] ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      {
        key: 'notify_assigner',
        type: 'notify',
        target: { kind: 'assigner' },
        priority: 'high',
        condition: { all: [] },
      },
    ])
  })

  it('separates the target of a notification from the way (ADR-0037)', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const list = screen.getByTestId('escalation-action-list')

    // Without a target the action is the broadcast of the installation.
    expect(
      within(list).getByText('Kein Ziel — Rundsendung an die Kanäle der Installation'),
    ).toBeTruthy()
    expect(list.querySelector('select[multiple]')).toBeTruthy()

    const target = screen.getByTestId('escalation-notify-target') as unknown as HTMLSelectElement
    fireEvent.change(target, { target: { value: USER_ID } })

    // With a target the channels of the installation disappear and the ⓘ of the
    // recipient names the way of the message.
    await waitFor(() => expect(list.querySelector('select[multiple]')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Erklärung zu Ziel' }))
    expect(screen.getByRole('note').textContent).toContain(
      'die Kanäle, die es selbst ausgewählt hat',
    )

    saveDraft()

    await waitFor(() => expect(saved).toHaveLength(1))
    const body = (saved[0] ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'notify',
        target: { kind: 'user', id: USER_ID },
        condition: { all: [] },
      },
    ])
  })

  it('refuses an assign action without a target', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const typeSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select') as HTMLSelectElement
    fireEvent.change(typeSelect, { target: { value: 'assign' } })

    saveDraft()

    await waitFor(() => expect(saved).toHaveLength(0))
    expect(
      escalationActionConfigSchema.safeParse({
        key: NOTIFY_ACTION.key,
        type: 'assign',
        target: { kind: 'pool', id: '' },
        condition: { all: [] },
      }).success,
    ).toBe(false)
  })

  it('refuses a notify action without a channel', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const channelsSelect = screen
      .getByTestId('escalation-action-list')
      .querySelector('select[multiple]') as HTMLSelectElement
    fireEvent.change(channelsSelect, { target: { value: [] } })

    saveDraft()

    await waitFor(() => expect(saved).toHaveLength(0))
    expect(escalationActionConfigSchema.safeParse({ ...NOTIFY_ACTION, channels: [] }).success).toBe(
      false,
    )
  })

  it('notifies a user with the selected ntfy priority', async () => {
    const saved = renderPage(['settings.read', 'settings.write'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    const target = screen.getByTestId('escalation-notify-target') as unknown as HTMLSelectElement
    const offered = Array.from(target.options).map((option) => (option as { value: string }).value)
    expect(offered).toContain(USER_ID)
    fireEvent.change(target, { target: { value: USER_ID } })

    const priority = screen.getByTestId(
      'escalation-notify-priority',
    ) as unknown as HTMLSelectElement
    const levels = Array.from(priority.options).map((option) => (option as { value: string }).value)
    expect(levels).toEqual(['', 'min', 'low', 'default', 'high', 'urgent'])
    fireEvent.change(priority, { target: { value: 'urgent' } })

    saveDraft()

    await waitFor(() => {
      const latest = (saved.at(-1) ?? {}) as { rules?: { actions?: { priority?: string }[] }[] }
      expect(latest.rules?.[0]?.actions?.[0]?.priority).toBe('urgent')
    })
    const body = (saved.at(-1) ?? {}) as { rules?: unknown[] }
    const rule = { ...(((body.rules ?? [])[0] ?? {}) as Record<string, unknown>) }
    expect(rule.actions).toEqual([
      {
        key: NOTIFY_ACTION.key,
        type: 'notify',
        target: { kind: 'user', id: USER_ID },
        priority: 'urgent',
        condition: { all: [] },
      },
    ])
  })

  it('stays read-only without settings.write', async () => {
    const saved = renderPage(['settings.read'])

    await waitFor(() => expect(screen.getByTestId('escalation-tabs')).toBeTruthy())
    openStagesTab()
    await waitFor(() => expect(screen.getByTestId('escalation-action-list')).toBeTruthy())

    expect(screen.queryByRole('button', { name: 'Action add' })).toBeNull()
    expect(saved).toHaveLength(0)
  })
})

describe('the keys of new actions (WP-M46-01)', () => {
  it('gives the smallest free key and never a duplicate', () => {
    expect(freeActionKey([])).toBe('action_1')
    expect(freeActionKey([{ key: 'action_1' }, { key: 'action_3' }])).toBe('action_2')
    expect(freeActionKey([{ key: 'action_2' }, { key: 'action_1' }])).toBe('action_3')
  })
})
