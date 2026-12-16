import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nextProvider } from 'react-i18next'

import { i18n } from '../../../i18n'
import { ConsentBanner } from '../consent-banner'
import { ConsentGate } from '../consent-gate'
import {
  CONSENT_STORAGE_KEY,
  isConsentCurrent,
  openConsentSettings,
  parseConsent,
} from '../consent-store'

/** The consent store, the banner and the gate (ADR-0084, WP-M58-03). */

const service = {
  id: 'matomo',
  name: 'Matomo',
  category: 'statistics',
  provider: 'Muster GmbH',
  purpose: 'Reichweitenmessung.',
  storage: '_pk_id',
  retention: '13 Monate',
  privacyUrl: '',
  thirdCountry: false,
  scriptUrl: '',
}

function stubRegister(over: Record<string, unknown> = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({
        lang: 'de',
        version: 2,
        required: true,
        renewalMonths: 12,
        necessary: [{ id: 'session', text: 'Anmeldung' }],
        services: [service],
        ...over,
      }),
    ),
  )
}

function renderAll() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <ConsentBanner />
        <ConsentGate service="matomo" fallback={<p>{'gesperrt'}</p>}>
          <p>{'Inhalt von Matomo'}</p>
        </ConsentGate>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => window.localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('consent store', () => {
  it('holds a choice only for the same version and inside the renewal time', () => {
    const stored = { version: 2, at: '2026-01-15T00:00:00.000Z', services: {} }
    expect(isConsentCurrent(stored, 2, 12, new Date('2026-12-01'))).toBe(true)
    expect(isConsentCurrent(stored, 3, 12, new Date('2026-12-01'))).toBe(false)
    expect(isConsentCurrent(stored, 2, 6, new Date('2026-12-01'))).toBe(false)
    expect(isConsentCurrent(null, 2, 12)).toBe(false)
  })

  it('treats damaged storage as no choice', () => {
    expect(parseConsent('{nope')).toBeNull()
    expect(parseConsent('{"version":"x"}')).toBeNull()
  })
})

describe('consent banner', () => {
  it('asks first, keeps the service off and offers equal accept and reject', async () => {
    stubRegister()
    renderAll()

    expect(await screen.findByTestId('consent-banner')).toBeTruthy()
    expect(screen.getByText('gesperrt')).toBeTruthy()
    const accept = screen.getByRole('button', { name: 'Alle akzeptieren' })
    const reject = screen.getByRole('button', { name: 'Alle ablehnen' })
    expect(accept.className).toBe(reject.className)
    expect(window.localStorage.getItem(CONSENT_STORAGE_KEY)).toBeNull()
  })

  it('grants the service after „Alle akzeptieren“ and stores the choice with the version', async () => {
    stubRegister()
    renderAll()

    fireEvent.click(await screen.findByRole('button', { name: 'Alle akzeptieren' }))

    expect(await screen.findByText('Inhalt von Matomo')).toBeTruthy()
    expect(screen.queryByTestId('consent-banner')).toBeNull()
    expect(parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY))).toMatchObject({
      version: 2,
      services: { matomo: true },
    })
  })

  it('sends an anonymous proof with the version and the choice only', async () => {
    stubRegister()
    renderAll()

    fireEvent.click(await screen.findByRole('button', { name: 'Alle akzeptieren' }))

    await screen.findByText('Inhalt von Matomo')
    const calls = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls as [
      string,
      RequestInit?,
    ][]
    const post = calls.find(([url]) => String(url).endsWith('/v1/public/consent-events'))
    expect(post?.[1]?.method).toBe('POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      version: 2,
      lang: 'de',
      choices: { matomo: true },
    })
  })

  it('refuses everything with „Alle ablehnen“ and lets the footer link reopen the choice', async () => {
    stubRegister()
    renderAll()

    fireEvent.click(await screen.findByRole('button', { name: 'Alle ablehnen' }))
    expect(screen.queryByTestId('consent-banner')).toBeNull()
    expect(screen.getByText('gesperrt')).toBeTruthy()

    act(() => openConsentSettings())
    const box = await screen.findByRole('checkbox', { name: 'Matomo' })
    expect((box as HTMLInputElement).checked).toBe(false)
    fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: 'Auswahl speichern' }))

    expect(await screen.findByText('Inhalt von Matomo')).toBeTruthy()
  })

  it('asks again when the register version changed', async () => {
    window.localStorage.setItem(
      CONSENT_STORAGE_KEY,
      JSON.stringify({ version: 1, at: new Date().toISOString(), services: { matomo: true } }),
    )
    stubRegister()
    renderAll()

    expect(await screen.findByTestId('consent-banner')).toBeTruthy()
    expect(screen.getByText('gesperrt')).toBeTruthy()
  })

  it('shows no banner when no service needs consent', async () => {
    stubRegister({ required: false, services: [] })
    renderAll()

    await screen.findByText('gesperrt')
    expect(screen.queryByTestId('consent-banner')).toBeNull()
  })

  it('opens the settings from the footer link also when no service needs consent', async () => {
    stubRegister({ required: false, services: [] })
    renderAll()

    await screen.findByText('gesperrt')
    act(() => openConsentSettings())
    expect(await screen.findByTestId('consent-banner')).toBeTruthy()
    expect(screen.getByText('Anmeldung')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Alle akzeptieren' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }))
    expect(screen.queryByTestId('consent-banner')).toBeNull()
  })
})
