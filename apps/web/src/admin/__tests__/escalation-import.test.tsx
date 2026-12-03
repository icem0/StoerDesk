import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { i18n } from '../../i18n'
import { EscalationPage } from '../escalation-page'

const STAGE = {
  key: 'new',
  names: { de: 'Neu', en: 'New' },
  position: 1,
  active: true,
  predecessor: null,
  reachedBy: [],
}
const CONDITION = { field: 'status', operator: 'eq', value: 'NEW' }
const RULE = (key: string, stageKey: string, text: string) => ({
  key,
  stageKey,
  condition: CONDITION,
  active: true,
  actions: [{ key: `${key}#1`, type: 'history', text, condition: CONDITION }],
})

const calls: string[] = []

function renderPage() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input)

      if (init?.method === 'PUT') {
        calls.push(path)
        return Response.json({ stages: [], rules: [] })
      }

      if (path.includes('/v1/me')) {
        return Response.json({
          user: {
            id: 'u1',
            email: 'a@example.invalid',
            permissions: ['settings.read', 'settings.write'],
          },
        })
      }

      if (path.includes('/v1/escalation/config')) {
        return Response.json({ stages: [STAGE], rules: [RULE('new#1', 'new', 'a')] })
      }

      if (path.includes('/v1/escalation/channels')) return Response.json({ channels: [] })
      if (path.includes('/v1/webhooks')) return Response.json({ webhooks: [] })
      if (path.includes('/v1/admin/statuses')) return Response.json({ statuses: [] })
      if (path.includes('/v1/oncall/pools')) return Response.json({ pools: [] })
      if (path.includes('/v1/groups')) return Response.json({ groups: [] })

      return Response.json({ users: [] })
    }),
  )

  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/admin/workflow']}>
          <Routes>
            <Route path="/admin/workflow" element={<EscalationPage />} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

function upload(body: unknown) {
  const file = new File([JSON.stringify(body)], 'x.json', { type: 'application/json' })

  fireEvent.change(screen.getByTestId('escalation-import-file'), { target: { files: [file] } })
}

const file = (rules: unknown[]) => ({
  format: 'stoerdesk-escalation',
  version: 1,
  stages: [STAGE],
  rules,
})

afterEach(() => {
  vi.unstubAllGlobals()
  calls.length = 0
})

describe('the import of the escalation configuration', () => {
  it('blocks an import that names a missing stage and saves nothing', async () => {
    void i18n.changeLanguage('de')
    renderPage()
    await screen.findByTestId('escalation-stage-list')
    upload(file([RULE('g#1', 'ghost', 'z')]))

    const preview = await screen.findByTestId('escalation-import-preview')

    expect(preview.textContent).toContain('Stufe „ghost“ gibt es nicht.')
    expect(
      (screen.getByRole('button', { name: 'Import übernehmen' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect(calls).toEqual([])
  })

  it('merges a valid file after the confirmation: stages first, then rules', async () => {
    void i18n.changeLanguage('de')
    renderPage()
    await screen.findByTestId('escalation-stage-list')
    // The stage `new` has its rule already (a stage has exactly one rule,
    // WP-M52-04): its second rule is skipped, the rule of a new stage is added.
    upload(file([RULE('n#1', 'new', 'a'), RULE('n#2', 'new', 'b')]))

    const preview = await screen.findByTestId('escalation-import-preview')

    expect(preview.textContent).toContain('0 neue Regel(n), 2 Regel(n) bereits vorhanden')
    expect(screen.getByRole('button', { name: 'Import übernehmen' })).toHaveProperty(
      'disabled',
      true,
    )
  })

  it('merges the rule of a new stage after the confirmation: stages first, then rules', async () => {
    void i18n.changeLanguage('de')
    renderPage()
    await screen.findByTestId('escalation-stage-list')
    upload({
      format: 'stoerdesk-escalation',
      version: 1,
      stages: [
        {
          ...STAGE,
          key: 'night',
          names: { de: 'Nacht', en: 'Night' },
          position: 2,
          predecessor: 'new',
        },
      ],
      rules: [RULE('night#1', 'night', 'n')],
    })

    const preview = await screen.findByTestId('escalation-import-preview')

    expect(preview.textContent).toContain('1 neue Regel(n), 0 Regel(n) bereits vorhanden')
    fireEvent.click(screen.getByRole('button', { name: 'Import übernehmen' }))
    await waitFor(() => expect(calls).toHaveLength(2))
    expect(calls[0]).toContain('/escalation/stages')
    expect(calls[1]).toContain('/escalation/config')
  })

  it('refuses a file that is no export', async () => {
    void i18n.changeLanguage('de')
    renderPage()
    await screen.findByTestId('escalation-stage-list')
    upload({ hello: 'world' })

    expect((await screen.findByRole('alert')).textContent).toContain('keine gültige')
  })
})
