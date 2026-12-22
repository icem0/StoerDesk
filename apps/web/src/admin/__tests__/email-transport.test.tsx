import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../i18n'
import { EmailPage } from '../email-page'

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <EmailPage />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

function stub(
  emailConfig: Record<string, string>,
  polls: Array<Record<string, unknown>> = [],
  verified = true,
) {
  const patches: unknown[] = []

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)

      if (url.endsWith('/v1/me')) {
        return Response.json({
          user: {
            id: '11111111-1111-4111-8111-111111111111',
            email: 'admin@example.com',
            locale: 'de',
            roles: ['admin'],
            permissions: ['notification.read', 'notification.write'],
          },
        })
      }

      if (url.endsWith('/v1/admin/channels/email/m365/login')) {
        return Response.json({
          userCode: 'ABCD-EFGH',
          verificationUri: 'https://microsoft.com/devicelogin',
          expiresIn: 900,
          interval: 1,
        })
      }

      if (url.endsWith('/v1/admin/channels/email/m365/login/poll')) {
        return Response.json(polls.shift() ?? { state: 'pending' })
      }

      if (url.includes('/v1/admin/channels/email') && init?.method === 'PATCH') {
        patches.push(JSON.parse(String(init.body)))

        return Response.json({ kind: 'email' })
      }

      if (url.includes('/v1/admin/channels')) {
        return Response.json({
          channels: [
            {
              kind: 'email',
              label: 'email',
              config: emailConfig,
              enabled: true,
              secretSet: true,
              verified,
            },
          ],
        })
      }

      if (url.includes('/deliveries')) {
        return Response.json({ deliveries: [] })
      }

      return Response.json({ code: 'not_found', params: {} }, { status: 404 })
    }),
  )

  return patches
}

afterEach(() => vi.unstubAllGlobals())

describe('EmailPage — the way to send (ADR-0069)', () => {
  it('opens on standard SMTP and shows the SMTP fields', async () => {
    stub({ host: 'mail.example.org', from: 'a@example.org' })

    renderPage()

    expect(await screen.findByLabelText(/Standard-SMTP/)).toHaveProperty('checked', true)
    expect(document.getElementById('email-host')).not.toBeNull()
    expect(document.getElementById('email-tenant-id')).toBeNull()
  })

  it('names the state of the mailbox beside the test send (ADR-0077)', async () => {
    stub({ host: 'mail.example.org', from: 'a@example.org' }, [], false)

    renderPage()

    expect((await screen.findByTestId('mailbox-state')).textContent).toMatch(/nicht geprüft/)
  })

  it('shows the Microsoft 365 fields instead of the SMTP fields', async () => {
    stub({ transport: 'm365', tenantId: 't-1', clientId: 'c-1', from: 'a@example.org' })

    renderPage()

    // the radio exists before the channels arrive — wait for the stored way
    await waitFor(() =>
      expect(
        (screen.getByLabelText(/Microsoft 365 \(App-Registrierung\)/) as HTMLInputElement).checked,
      ).toBe(true),
    )
    expect((document.getElementById('email-tenant-id') as HTMLInputElement).value).toBe('t-1')
    expect(document.getElementById('email-host')).toBeNull()
    // the secret is write-only: a password field, never filled with the stored value
    const secret = document.getElementById('email-client-secret') as HTMLInputElement
    expect(secret.type).toBe('password')
    expect(secret.value).toBe('')
  })

  it('saves the way, the tenant and the secret — and only a typed secret', async () => {
    const patches = stub({ host: 'mail.example.org', from: 'a@example.org' })

    renderPage()
    fireEvent.click(await screen.findByLabelText(/Microsoft 365 \(App-Registrierung\)/))
    fireEvent.change(document.getElementById('email-tenant-id') as HTMLInputElement, {
      target: { value: 'tenant-9' },
    })
    fireEvent.change(document.getElementById('email-client-id') as HTMLInputElement, {
      target: { value: 'client-9' },
    })
    fireEvent.change(document.getElementById('email-client-secret') as HTMLInputElement, {
      target: { value: 'typed-secret' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Postfach speichern' }))

    await waitFor(() => expect(patches).toHaveLength(1))
    expect(patches[0]).toMatchObject({
      secret: 'typed-secret',
      config: { transport: 'm365', tenantId: 'tenant-9', clientId: 'client-9' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Postfach speichern' }))
    await waitFor(() => expect(patches).toHaveLength(2))
    expect(patches[1]).not.toHaveProperty('secret')
  })
})

describe('EmailPage — delegated Microsoft 365 (ADR-0072)', () => {
  it('offers the sign-in instead of the client secret', async () => {
    stub({ transport: 'm365', authMode: 'delegated', tenantId: 't-1', clientId: 'c-1' })

    renderPage()

    await waitFor(() =>
      expect((screen.getByLabelText(/Als Benutzer/) as HTMLInputElement).checked).toBe(true),
    )
    expect(document.getElementById('email-login')).not.toBeNull()
    expect(document.getElementById('email-client-secret')).toBeNull()
    expect((document.getElementById('email-from') as HTMLInputElement).readOnly).toBe(true)
  })

  it('shows the code, waits for the sign-in and names the account', async () => {
    stub({ transport: 'm365', authMode: 'delegated', tenantId: 't-1', clientId: 'c-1' }, [
      { state: 'done', account: 'office@example.org' },
    ])

    renderPage()
    await waitFor(() =>
      expect((document.getElementById('email-login') as HTMLButtonElement | null)?.disabled).toBe(
        false,
      ),
    )
    fireEvent.click(document.getElementById('email-login') as HTMLButtonElement)

    expect((await screen.findByText('ABCD-EFGH')).textContent).toBe('ABCD-EFGH')
    expect(
      await screen.findByText('Angemeldet als office@example.org.', {}, { timeout: 4000 }),
    ).toBeTruthy()
  })

  it('names why a sign-in failed', async () => {
    stub({ transport: 'm365', authMode: 'delegated', tenantId: 't-1', clientId: 'c-1' }, [
      { state: 'failed', code: 'm365_login_declined' },
    ])

    renderPage()
    await waitFor(() =>
      expect((document.getElementById('email-login') as HTMLButtonElement | null)?.disabled).toBe(
        false,
      ),
    )
    fireEvent.click(document.getElementById('email-login') as HTMLButtonElement)

    expect(
      await screen.findByText('Die Anmeldung wurde abgelehnt.', {}, { timeout: 4000 }),
    ).toBeTruthy()
  })

  it('names the AADSTS number of Microsoft beside the reason', async () => {
    stub({ transport: 'm365', authMode: 'delegated', tenantId: 't-1', clientId: 'c-1' }, [
      { state: 'failed', code: 'm365_login_public_client', detail: 'AADSTS7000218' },
    ])

    renderPage()
    await waitFor(() =>
      expect((document.getElementById('email-login') as HTMLButtonElement | null)?.disabled).toBe(
        false,
      ),
    )
    fireEvent.click(document.getElementById('email-login') as HTMLButtonElement)

    expect(
      await screen.findByText(
        /Öffentliche Clientflows zulassen.*AADSTS7000218/,
        {},
        { timeout: 4000 },
      ),
    ).toBeTruthy()
  })
})
