import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '../../i18n'
import { BrandingPage } from '../branding-page'

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/admin/branding']}>
          <Routes>
            <Route path="/admin/branding" element={<BrandingPage />} />
          </Routes>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  )
}

function stubSessionAndBranding(
  permissions: string[],
  branding: {
    companyName: string
    titleEnabled: boolean
    internalCommentColor?: string
    accentColor?: string
  },
) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)

    if (url.endsWith('/v1/me')) {
      return Response.json({
        user: { email: 'admin@example.com', roles: ['admin'], permissions },
      })
    }

    if (url.endsWith('/settings/branding')) {
      const request = input as Request

      if (request.method === 'PUT') {
        const body = (await request.json()) as {
          companyName?: string
          titleEnabled?: boolean
          internalCommentColor?: string
        }
        return Response.json({
          companyName: body.companyName ?? '',
          titleEnabled: body.titleEnabled ?? false,
          internalCommentColor: body.internalCommentColor ?? '#7f1d1d',
        })
      }

      return Response.json(branding)
    }

    return Response.json({ code: 'not_found', params: {} }, { status: 404 })
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('BrandingPage', () => {
  it('prefills the company name from the API and saves the typed value', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: false },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const input = (await screen.findByLabelText(/Firmenname|Company name/i)) as HTMLInputElement
    expect(input.value).toBe('Beispiel GmbH')

    const checkbox = (await screen.findByLabelText(
      /Titel bei Ticket erfassen|Ticket title/i
    , { selector: 'input, select' })) as HTMLInputElement
    expect(checkbox.checked).toBe(false)

    fireEvent.change(input, { target: { value: 'Neue GmbH' } })
    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    await expect(
      screen.findByText(/Gespeichert\.|Saved\./i),
    ).resolves.toBeTruthy()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/settings/branding',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ companyName: 'Neue GmbH', titleEnabled: false, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', icon: '', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', panelColor: '', gradientAngle: 160, cornerRadius: 12 }),
      }),
    )
  })

  it('saves a checked title switch as titleEnabled true', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: true },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const checkbox = (await screen.findByLabelText(
      /Titel bei Ticket erfassen|Ticket title/i
    , { selector: 'input, select' })) as HTMLInputElement
    expect(checkbox.checked).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    await expect(
      screen.findByText(/Gespeichert\.|Saved\./i),
    ).resolves.toBeTruthy()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/settings/branding',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ companyName: 'Beispiel GmbH', titleEnabled: true, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', icon: '', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', panelColor: '', gradientAngle: 160, cornerRadius: 12 }),
      }),
    )
  })

  it('toggles the title switch and saves the new value', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: false },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const checkbox = (await screen.findByLabelText(
      /Titel bei Ticket erfassen|Ticket title/i
    , { selector: 'input, select' })) as HTMLInputElement
    expect(checkbox.checked).toBe(false)

    fireEvent.click(checkbox)
    expect(checkbox.checked).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    await expect(
      screen.findByText(/Gespeichert\.|Saved\./i),
    ).resolves.toBeTruthy()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/settings/branding',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ companyName: 'Beispiel GmbH', titleEnabled: true, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', icon: '', backgroundColor: '', backgroundGradient: 'none', gradientColor: '', panelColor: '', gradientAngle: 160, cornerRadius: 12 }),
      }),
    )
  })

  it('disables the save button without settings.write', async () => {
    const fetchMock = stubSessionAndBranding(['settings.read'], {
      companyName: 'Beispiel GmbH',
      titleEnabled: true,
    })
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const button = (await screen.findByRole('button', { name: /Speichern|Save/i })) as HTMLButtonElement
    expect(button.disabled).toBe(true)
  })

  it('shows the session error when the user is not signed in', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).endsWith('/v1/me')) {
          return Response.json(
            { code: 'session_invalid', params: {} },
            { status: 401 },
          )
        }
        return Response.json({ code: 'not_found', params: {} }, { status: 404 })
      }),
    )

    renderPage()

    expect(await screen.findByText(/Die Sitzung ist abgelaufen|Your session has expired/i)).toBeTruthy()
  })

  it('shows the stored colour of the internal comment in the swatch', async () => {
    vi.stubGlobal(
      'fetch',
      stubSessionAndBranding(['settings.read', 'settings.write'], {
        companyName: 'Beispiel GmbH',
        titleEnabled: false,
        internalCommentColor: '#450a0a',
      }),
    )

    renderPage()

    const field = (await screen.findByLabelText(
      /Farbe des internen Kommentars|Colour of the internal comment/i,
    )) as HTMLInputElement
    expect(field.value).toBe('#450a0a')

    const swatch = await screen.findByTestId('branding-color-swatch')
    expect((swatch as HTMLElement).style.backgroundColor).toBe('rgb(69, 10, 10)')
  })

  it('saves a changed colour of the internal comment', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: false },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const field = (await screen.findByLabelText(
      /Farbe des internen Kommentars|Colour of the internal comment/i,
    )) as HTMLInputElement

    fireEvent.change(field, { target: { value: '#450a0a' } })
    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    await expect(
      screen.findByText(/Gespeichert\.|Saved\./i),
    ).resolves.toBeTruthy()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/settings/branding',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          companyName: 'Beispiel GmbH',
          titleEnabled: false,
          logo: '',
          internalCommentColor: '#450a0a',
          accentColor: '#0ea5e9',
          historySortDirection: 'desc',
          icon: '',
          backgroundColor: '',
          backgroundGradient: 'none',
          gradientColor: '',
          panelColor: '',
          gradientAngle: 160,
          cornerRadius: 12,
        }),
      }),
    )
  })

  it('keeps a colour that is no hex value in the browser', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: false },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const field = (await screen.findByLabelText(
      /Farbe des internen Kommentars|Colour of the internal comment/i,
    )) as HTMLInputElement

    fireEvent.change(field, { target: { value: 'darkred' } })
    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    expect(
      await screen.findByText(/Die Farbe muss ein Hex-Wert sein|colour must be a hex value/i),
    ).toBeTruthy()

    const puts = fetchMock.mock.calls.filter(
      (call) => (call as unknown as [RequestInfo | URL, RequestInit?])[1]?.method === 'PUT',
    )
    expect(puts).toHaveLength(0)
  })

  it('prefills the accent colour from the API and saves the typed value', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      {
        companyName: 'Beispiel GmbH',
        titleEnabled: false,
        internalCommentColor: '#450a0a',
        accentColor: '#1d4ed8',
      },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const field = (await screen.findByLabelText(
      /Akzentfarbe|Accent colour/i,
    )) as HTMLInputElement
    expect(field.value).toBe('#1d4ed8')

    fireEvent.change(field, { target: { value: '#0f766e' } })
    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    await expect(
      screen.findByText(/Gespeichert\.|Saved\./i),
    ).resolves.toBeTruthy()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/settings/branding',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          companyName: 'Beispiel GmbH',
          titleEnabled: false,
          logo: '',
          internalCommentColor: '#450a0a',
          accentColor: '#0f766e',
          historySortDirection: 'desc',
          icon: '',
          backgroundColor: '',
          backgroundGradient: 'none',
          gradientColor: '',
          panelColor: '',
          gradientAngle: 160,
          cornerRadius: 12,
        }),
      }),
    )
  })

  it('shows the stored accent colour of the instance in the accent swatch', async () => {
    vi.stubGlobal(
      'fetch',
      stubSessionAndBranding(['settings.read', 'settings.write'], {
        companyName: 'Beispiel GmbH',
        titleEnabled: false,
        accentColor: '#1d4ed8',
      }),
    )

    renderPage()

    const swatch = await screen.findByTestId('branding-accent-swatch')
    expect((swatch as HTMLElement).style.backgroundColor).toBe('rgb(29, 78, 216)')
  })

  it('shows the blue of the instance while no accent colour is configured', async () => {
    vi.stubGlobal(
      'fetch',
      stubSessionAndBranding(['settings.read'], {
        companyName: 'Beispiel GmbH',
        titleEnabled: false,
      }),
    )

    renderPage()

    const field = (await screen.findByLabelText(
      /Akzentfarbe|Accent colour/i,
    )) as HTMLInputElement
    expect(field.value).toBe('#0ea5e9')

    const swatch = await screen.findByTestId('branding-accent-swatch')
    expect((swatch as HTMLElement).style.backgroundColor).toBe('rgb(14, 165, 233)')
  })

  it('keeps an accent colour that is no hex value in the browser', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: false },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const field = (await screen.findByLabelText(
      /Akzentfarbe|Accent colour/i,
    )) as HTMLInputElement

    fireEvent.change(field, { target: { value: 'teal' } })
    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    expect(
      await screen.findByText(/Die Farbe muss ein Hex-Wert sein|colour must be a hex value/i),
    ).toBeTruthy()

    const puts = fetchMock.mock.calls.filter(
      (call) => (call as unknown as [RequestInfo | URL, RequestInit?])[1]?.method === 'PUT',
    )
    expect(puts).toHaveLength(0)
  })

  it('picks the accent colour with the picker and saves it', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: false, accentColor: '#1d4ed8' },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const picker = (await screen.findByLabelText(
      /Farbwähler \(Oberfläche\)|Picker \(interface\)/i, { selector: 'input, select' }
    )) as HTMLInputElement
    expect(picker.value).toBe('#1d4ed8')

    fireEvent.change(picker, { target: { value: '#0f766e' } })
    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    await expect(screen.findByText(/Gespeichert\.|Saved\./i)).resolves.toBeTruthy()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/settings/branding',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          companyName: 'Beispiel GmbH',
          titleEnabled: false,
          logo: '',
          internalCommentColor: '#7f1d1d',
          accentColor: '#0f766e',
          historySortDirection: 'desc',
          icon: '',
          backgroundColor: '',
          backgroundGradient: 'none',
          gradientColor: '',
          panelColor: '',
          gradientAngle: 160,
          cornerRadius: 12,
        }),
      }),
    )
  })

  it('picks the colour of the internal comment with its picker', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: false },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const picker = (await screen.findByLabelText(
      /Farbwähler \(interner Kommentar\)|Picker \(internal comment\)/i, { selector: 'input, select' }
    )) as HTMLInputElement
    expect(picker.value).toBe('#7f1d1d')

    fireEvent.change(picker, { target: { value: '#450a0a' } })
    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    await expect(screen.findByText(/Gespeichert\.|Saved\./i)).resolves.toBeTruthy()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/settings/branding',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          companyName: 'Beispiel GmbH',
          titleEnabled: false,
          logo: '',
          internalCommentColor: '#450a0a',
          accentColor: '#0ea5e9',
          historySortDirection: 'desc',
          icon: '',
          backgroundColor: '',
          backgroundGradient: 'none',
          gradientColor: '',
          panelColor: '',
          gradientAngle: 160,
          cornerRadius: 12,
        }),
      }),
    )
  })

  it('saves both colours when both pickers were used', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: false },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const commentPicker = (await screen.findByLabelText(
      /Farbwähler \(interner Kommentar\)|Picker \(internal comment\)/i, { selector: 'input, select' }
    )) as HTMLInputElement
    const accentPicker = (await screen.findByLabelText(
      /Farbwähler \(Oberfläche\)|Picker \(interface\)/i, { selector: 'input, select' }
    )) as HTMLInputElement

    fireEvent.change(commentPicker, { target: { value: '#450a0a' } })
    fireEvent.change(accentPicker, { target: { value: '#0f766e' } })
    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    await expect(screen.findByText(/Gespeichert\.|Saved\./i)).resolves.toBeTruthy()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/settings/branding',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          companyName: 'Beispiel GmbH',
          titleEnabled: false,
          logo: '',
          internalCommentColor: '#450a0a',
          accentColor: '#0f766e',
          historySortDirection: 'desc',
          icon: '',
          backgroundColor: '',
          backgroundGradient: 'none',
          gradientColor: '',
          panelColor: '',
          gradientAngle: 160,
          cornerRadius: 12,
        }),
      }),
    )
  })

  it('disables the pickers without settings.write', async () => {
    const fetchMock = stubSessionAndBranding(['settings.read'], {
      companyName: 'Beispiel GmbH',
      titleEnabled: true,
      accentColor: '#1d4ed8',
    })
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const commentPicker = (await screen.findByLabelText(
      /Farbwähler \(interner Kommentar\)|Picker \(internal comment\)/i, { selector: 'input, select' }
    )) as HTMLInputElement
    const accentPicker = (await screen.findByLabelText(
      /Farbwähler \(Oberfläche\)|Picker \(interface\)/i, { selector: 'input, select' }
    )) as HTMLInputElement

    expect(commentPicker.disabled).toBe(true)
    expect(accentPicker.disabled).toBe(true)
  })

  it('names the history of a ticket in the label and in the hint of the switch', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: false },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const label = await screen.findByLabelText(/Verlauf: Neuestes zuerst|History: Newest first/i, { selector: 'input, select' })
    expect((label as HTMLInputElement).checked).toBe(true)

    // The hint of the switch stands in the panel of its ⓘ, not inline.
    fireEvent.click(screen.getByRole('button', { name: /Erklärung zu Verlauf: Neuestes zuerst/ }))
    expect(screen.getByRole('note').textContent).toMatch(
      /Schalter gilt für die Ereignisse|switch applies to the events/i,
    )
  })

  it('switches the gradient on, picks a swatch, the kind and the direction', async () => {
    const fetchMock = stubSessionAndBranding(
      ['settings.read', 'settings.write'],
      { companyName: 'Beispiel GmbH', titleEnabled: false },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const toggle = (await screen.findByRole('switch', {
      name: /Farbverlauf im Hintergrund|Background gradient/i,
    })) as HTMLInputElement
    expect(toggle.checked).toBe(false)
    expect(screen.queryByRole('radiogroup')).toBeNull()

    fireEvent.click(toggle)
    expect(toggle.checked).toBe(true)

    const accent = screen.getByRole('radio', { name: /^(Akzentfarbe|Accent colour)$/i })
    expect(accent.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(screen.getByRole('radio', { name: /#8b5cf6/i }))
    expect(
      screen.getByRole('radio', { name: /#8b5cf6/i }).getAttribute('aria-checked'),
    ).toBe('true')

    const slider = document.querySelector<HTMLInputElement>('input[name="gradientAngle"]')!
    expect(slider.value).toBe('160')
    fireEvent.change(slider, { target: { value: '45' } })
    expect(screen.getByTestId('gradient-angle-arrow').style.transform).toBe('rotate(45deg)')

    fireEvent.click(screen.getByRole('button', { name: /^(Kreisförmig|Radial)$/i }))
    expect(document.querySelector('input[name="gradientAngle"]')).toBeNull()

    // The rounding of the tiles (WP-M75-01) is saved with the look.
    const corner = document.querySelector<HTMLInputElement>('input[name="cornerRadius"]')!
    expect(corner.value).toBe('12')
    fireEvent.change(corner, { target: { value: '4' } })
    expect(screen.getByTestId('branding-corner-value').textContent).toBe('4 px')

    fireEvent.click(screen.getByRole('button', { name: /Speichern|Save/i }))

    await expect(screen.findByText(/Gespeichert\.|Saved\./i)).resolves.toBeTruthy()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/settings/branding',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ companyName: 'Beispiel GmbH', titleEnabled: false, logo: '', internalCommentColor: '#7f1d1d', accentColor: '#0ea5e9', historySortDirection: 'desc', icon: '', backgroundColor: '', backgroundGradient: 'radial', gradientColor: '#8b5cf6', panelColor: '', gradientAngle: 45, cornerRadius: 4 }),
      }),
    )
  })

  it('rates the readability of a colour while it is picked, before the save', async () => {
    const fetchMock = stubSessionAndBranding(['settings.read', 'settings.write'], {
      companyName: 'Beispiel GmbH',
      titleEnabled: false,
      accentColor: '#1d4ed8',
    })
    vi.stubGlobal('fetch', fetchMock)

    renderPage()

    const field = (await screen.findByLabelText(/^(Akzentfarbe|Accent colour)/i)) as HTMLInputElement
    const button = screen.getByTestId('readability-light-button')
    expect(button.textContent).toMatch(/Sehr gut|Very good/)

    fireEvent.change(field, { target: { value: '#ffff00' } })
    expect(button.textContent).toMatch(/Schlecht|Poor/)
    expect(screen.getByRole('status').textContent).toMatch(/Schlecht|Poor/)
  })
})
