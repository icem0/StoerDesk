import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../i18n'
import { apiBaseUrl } from '../../lib/api'
import { playAlarmTone } from '../../lib/alarm-tone'
import { AlarmBanner } from '../alarm-banner'

vi.mock('../../lib/alarm-tone', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/alarm-tone')>()
  return { ...actual, playAlarmTone: vi.fn(), isAlarmToneEnabled: () => true }
})

/**
 * The band of the alarm (`specs/10-notifications.md` §11.17, ADR-0048): it
 * stands while unhandled messages exist, it silences the sound for an hour
 * (the sound only) and it asks for the gesture a browser needs before it may
 * play a tone at all.
 */
function renderBanner() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <AlarmBanner />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

/**
 * The stub of the API of the band. The **write** of the silence is answered
 * with the end of the silence — the server is the authority for it, and the
 * band names the remaining minutes out of that answer.
 */
function stubApi(options: { count: number; toneEnabled: boolean; mutedUntil?: string | null }) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'

    if (url.endsWith('/v1/notifications/items/unread-count')) {
      return Response.json({ count: options.count })
    }

    if (url.endsWith('/v1/notifications/alarm')) {
      return Response.json({ toneEnabled: options.toneEnabled, repeatSeconds: 60 })
    }

    if (url.endsWith('/v1/notifications/mute') && method === 'POST') {
      return Response.json({ mutedUntil: new Date(Date.now() + 60 * 60 * 1000).toISOString() })
    }

    if (url.endsWith('/v1/notifications/mute')) {
      return Response.json({ mutedUntil: options.mutedUntil ?? null })
    }

    return Response.json({ code: 'not_found', params: {} }, { status: 404 })
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AlarmBanner', () => {
  it('shows nothing without unhandled messages', async () => {
    vi.stubGlobal('fetch', stubApi({ count: 0, toneEnabled: true }))

    const { container } = renderBanner()

    await waitFor(() => {
      expect(container.querySelector('[data-testid="alarm-banner"]')).toBeNull()
    })
  })

  it('stands while messages are unhandled and links to the inbox', async () => {
    vi.stubGlobal('fetch', stubApi({ count: 3, toneEnabled: true }))

    renderBanner()

    const band = await screen.findByTestId('alarm-banner')

    expect(band.textContent).toContain('3')
    expect(screen.getByRole('link', { name: 'Zum Postfach' }).getAttribute('href')).toBe(
      '/notifications',
    )
  })

  it('offers the silence of one hour while the sound of the installation is on', async () => {
    vi.stubGlobal('fetch', stubApi({ count: 1, toneEnabled: true }))

    renderBanner()

    expect(await screen.findByRole('button', { name: '1 Stunde stumm' })).toBeTruthy()
  })

  it('names the remaining silence instead of the button', async () => {
    vi.stubGlobal(
      'fetch',
      stubApi({
        count: 1,
        toneEnabled: true,
        mutedUntil: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      }),
    )

    renderBanner()

    expect(await screen.findByText(/Stumm für noch/)).toBeTruthy()
  })

  it('names the silent installation instead of the button', async () => {
    vi.stubGlobal('fetch', stubApi({ count: 1, toneEnabled: false }))

    renderBanner()

    expect(await screen.findByText('Die Instanz spielt keinen Alarmton.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '1 Stunde stumm' })).toBeNull()
  })

  /**
   * The paths of the band carry **no** prefix of the base: `apiFetch` puts the
   * base of the API in front of them. A second prefix would send the request
   * to `/api/api/v1/…` — the API answers `404`, the band never stands and the
   * tone never plays. The stub of the test matched the path with `endsWith`, and
   * a doubled prefix ends with the same path — so the address is asserted
   * exactly here (WP-M25-10).
   *
   * The **write** of the silence is part of it (WP-M25-11): the button did
   * nothing while its write carried a second prefix.
   */
  it('asks the API without a second prefix', async () => {
    const fetchMock = stubApi({ count: 1, toneEnabled: true })

    vi.stubGlobal('fetch', fetchMock)

    renderBanner()

    fireEvent.click(await screen.findByRole('button', { name: '1 Stunde stumm' }))

    await screen.findByText(/Stumm für noch/)

    const urls = fetchMock.mock.calls.map((call) => String(call[0]))

    expect(urls).toContain(`${apiBaseUrl}/v1/notifications/items/unread-count`)
    expect(urls).toContain(`${apiBaseUrl}/v1/notifications/alarm`)
    expect(urls).toContain(`${apiBaseUrl}/v1/notifications/mute`)
    expect(urls.some((url) => url.includes(`${apiBaseUrl}${apiBaseUrl}`))).toBe(false)
  })

  /**
   * The write of the silence must reach the API and the band must answer: the
   * user clicked and the silence of an hour stands (WP-M25-11).
   */
  it('writes the silence to the API and names the remaining minutes', async () => {
    const fetchMock = stubApi({ count: 1, toneEnabled: true })

    vi.stubGlobal('fetch', fetchMock)

    renderBanner()

    fireEvent.click(await screen.findByRole('button', { name: '1 Stunde stumm' }))

    expect(await screen.findByText(/Stumm für noch/)).toBeTruthy()

    const writes = fetchMock.mock.calls
      .filter((call) => (call[1] as RequestInit | undefined)?.method === 'POST')
      .map((call) => String(call[0]))

    expect(writes).toContain(`${apiBaseUrl}/v1/notifications/mute`)
  })

  /**
   * A failed write must not look like a click that does nothing: the band names
   * the failure (WP-M25-11).
   */
  it('names a failed silence instead of swallowing it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        const method = init?.method ?? 'GET'

        if (method === 'POST') {
          return Response.json({ code: 'session_invalid', params: {} }, { status: 401 })
        }

        if (url.endsWith('/v1/notifications/items/unread-count')) {
          return Response.json({ count: 1 })
        }

        if (url.endsWith('/v1/notifications/alarm')) {
          return Response.json({ toneEnabled: true, repeatSeconds: 60 })
        }

        if (url.endsWith('/v1/notifications/mute')) {
          return Response.json({ mutedUntil: null })
        }

        return Response.json({ code: 'not_found', params: {} }, { status: 404 })
      }),
    )

    renderBanner()

    fireEvent.click(await screen.findByRole('button', { name: '1 Stunde stumm' }))

    expect(
      await screen.findByText('Die Sitzung ist abgelaufen. Bitte erneut anmelden.'),
    ).toBeTruthy()
  })

  it('does not sound before the silence of the user is known after a reload (WP-M25-12)', async () => {
    // The server answers the silence late: until then the page knows nothing
    // about the silence and must not play the tone.
    let answerMute: ((value: Response) => void) | undefined
    const pendingMute = new Promise<Response>((resolve) => {
      answerMute = resolve
    })

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        const method = init?.method ?? 'GET'

        if (url.endsWith('/v1/notifications/items/unread-count')) {
          return Response.json({ count: 2 })
        }

        if (url.endsWith('/v1/notifications/alarm')) {
          return Response.json({ toneEnabled: true, repeatSeconds: 60 })
        }

        if (url.endsWith('/v1/notifications/mute') && method === 'GET') {
          return pendingMute
        }

        return Response.json({ code: 'not_found', params: {} }, { status: 404 })
      }),
    )

    vi.mocked(playAlarmTone).mockClear()

    renderBanner()

    await screen.findByTestId('alarm-banner')
    // Give the alarm and the unread count time to settle.
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(playAlarmTone).not.toHaveBeenCalled()

    answerMute?.(Response.json({ mutedUntil: new Date(Date.now() + 60 * 60 * 1000).toISOString() }))

    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(playAlarmTone).not.toHaveBeenCalled()
  })

  it('sounds once the silence is known to be off', async () => {
    vi.stubGlobal('fetch', stubApi({ count: 2, toneEnabled: true, mutedUntil: null }))
    vi.mocked(playAlarmTone).mockClear()

    renderBanner()

    await screen.findByTestId('alarm-banner')

    await waitFor(() => {
      expect(playAlarmTone).toHaveBeenCalled()
    })
  })
})
