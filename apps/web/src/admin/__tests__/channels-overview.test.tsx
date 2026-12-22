import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../i18n'
import { ChannelsPage } from '../channels-page'

/**
 * The overview of the channels (WP-M48-04): who has set up which channel, the
 * channels of the server with their configure button, and the rule of the
 * administration with the channels that are not ready marked „coming soon“.
 */

const email = {
  kind: 'email',
  enabled: true,
  label: 'email',
  config: { host: 'mail.example.org', from: 'desk@example.org' },
  secretSet: true,
  verified: true,
}

const compliance = {
  users: [
    {
      userId: '11111111-1111-4111-8111-111111111111',
      name: 'Anna Office',
      channels: [
        { channel: 'email', state: 'ready' },
        { channel: 'ntfy', state: 'linked' },
      ],
      missing: [],
      channelCount: 1,
      compliant: true,
    },
    {
      userId: '22222222-2222-4222-8222-222222222222',
      name: 'Ben Tech',
      channels: [],
      missing: ['email'],
      channelCount: 0,
      compliant: false,
    },
  ],
}

function stub(permissions: string[], mailbox = email) {
  const puts: unknown[] = []

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)

      if (url.includes('/v1/me')) {
        return Response.json({
          user: {
            id: '33333333-3333-4333-8333-333333333333',
            email: 'admin@example.org',
            locale: 'de',
            roles: ['admin'],
            permissions,
          },
        })
      }
      if (url.includes('/v1/admin/notifications/compliance')) return Response.json(compliance)
      if (url.includes('/v1/admin/channels')) return Response.json({ channels: [mailbox] })
      if (url.includes('/v1/notifications/status')) return Response.json({ channels: [] })
      if (url.includes('/channel-policy')) {
        if (init?.method === 'PUT') {
          puts.push(JSON.parse(String(init.body)))
        }
        return Response.json({ requiredChannels: ['email'], minimumChannelCount: 1 })
      }
      if (url.includes('/alarm')) return Response.json({ toneEnabled: true, repeatSeconds: 60 })

      return Response.json({ code: 'not_found', params: {} }, { status: 404 })
    }),
  )

  return puts
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/admin/channels']}>
          <ChannelsPage />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

const all = ['notification.read', 'notification.write', 'settings.read', 'settings.write']

describe('ChannelsPage — the overview (WP-M48-04)', () => {
  it('names a mailbox without a successful test send as not verified (WP-M48-07)', async () => {
    stub(all, { ...email, verified: false })
    renderPage()

    expect(await screen.findByText('eingerichtet, nicht geprüft')).toBeTruthy()
    expect(screen.queryByText('eingerichtet und aktiv')).toBeNull()
  })

  it('shows which user has set up which channel', async () => {
    stub(all)
    renderPage()

    const anna = (await screen.findByRole('rowheader', { name: 'Anna Office' })).closest(
      'tr',
    ) as HTMLElement
    expect(within(anna).getByRole('img', { name: 'eingerichtet und bestätigt' })).toBeTruthy()
    expect(within(anna).getByRole('img', { name: 'verknüpft, noch nicht bestätigt' })).toBeTruthy()
    expect(within(anna).getByText('erfüllt die Vorgabe')).toBeTruthy()

    const ben = screen.getByRole('rowheader', { name: 'Ben Tech' }).closest('tr') as HTMLElement
    expect(within(ben).getByText(/es fehlen E-Mail/)).toBeTruthy()
  })

  it('renders no form of a channel — each channel has a configure button to its own page', async () => {
    stub(all)
    renderPage()

    const mail = await screen.findByRole('link', { name: 'E-Mail konfigurieren' })
    expect(mail.getAttribute('href')).toBe('/admin/email')
    expect(screen.getByRole('link', { name: 'ntfy konfigurieren' }).getAttribute('href')).toBe(
      '/admin/channels/ntfy',
    )
    expect(screen.getByRole('link', { name: 'Web Push konfigurieren' })).toBeTruthy()
    // the mailbox lives on /admin/email only — no SMTP form on the overview
    expect(document.getElementById('email-host')).toBeNull()
    expect(screen.queryByText('Testnachricht senden')).toBeNull()
  })

  it('marks the channels that are not ready as coming soon, without a configure button', async () => {
    stub(all)
    renderPage()

    await screen.findByRole('link', { name: 'E-Mail konfigurieren' })
    for (const name of ['Signal', 'Telegram', 'Matrix', 'WhatsApp']) {
      expect(screen.queryByRole('link', { name: `${name} konfigurieren` })).toBeNull()
    }
    // the server list and the rule both name the four
    await waitFor(() => expect(screen.getAllByText('folgt bald')).toHaveLength(8))
  })

  it('sets the rule: mandatory channels and the minimum — never a channel that is not ready', async () => {
    const puts = stub(all)
    renderPage()

    const mail = (await screen.findByLabelText('E-Mail', {
      selector: '#policy-required-email',
    })) as HTMLInputElement
    await waitFor(() => expect(mail.checked).toBe(true))
    expect((document.getElementById('policy-required-signal') as HTMLInputElement).disabled).toBe(
      true,
    )

    // The policy is a draft (WP-M46-02): the changes send nothing until „Speichern“.
    fireEvent.click(document.getElementById('policy-required-ntfy') as HTMLInputElement)
    fireEvent.change(document.getElementById('policy-minimum') as HTMLInputElement, {
      target: { value: '2' },
    })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(puts).toHaveLength(0)

    fireEvent.click(screen.getByTestId('policy-save'))
    await waitFor(() => expect(puts).toHaveLength(1))
    expect(puts[0]).toEqual({ requiredChannels: ['email', 'ntfy'], minimumChannelCount: 2 })
  })

  it('shows the forbidden notice without notification.read', async () => {
    stub(['user.read'])
    renderPage()

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})
