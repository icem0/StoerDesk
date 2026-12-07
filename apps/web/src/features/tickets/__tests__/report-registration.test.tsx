import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nextProvider } from 'react-i18next'

import { i18n } from '../../../i18n'
import { ReportRegistration } from '../report-registration'

const TOKEN = 'abcdefghijklmnopqrstuv'

function renderForm() {
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <ReportRegistration
            qrToken={TOKEN}
            prefill={{ name: 'Erika Maria Muster', email: 'erika@example.org' }}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </I18nextProvider>,
  )
}

describe('the registration after the report (WP-M57-01)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('prefills the names and posts to the QR route of the object', async () => {
    await i18n.changeLanguage('de')
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ status: 'accepted' }), { status: 202 }))
    renderForm()

    expect((screen.getByLabelText('Vorname') as HTMLInputElement).value).toBe('Erika Maria')
    expect((screen.getByLabelText('Nachname') as HTMLInputElement).value).toBe('Muster')

    fireEvent.change(screen.getByLabelText(/Passwort/), {
      target: { value: 'ein-langes-passwort' },
    })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Konto anlegen' }))

    await waitFor(() => expect(screen.queryByTestId('report-registration-sent')).not.toBeNull())
    const [url, init] = fetchMock.mock.calls[0]!
    expect(String(url)).toContain(`/v1/public/m/${TOKEN}/register`)
    expect(JSON.parse(String((init as RequestInit).body))).toMatchObject({
      givenName: 'Erika Maria',
      familyName: 'Muster',
      email: 'erika@example.org',
    })
  })

  it('asks for the privacy notice before it sends', async () => {
    await i18n.changeLanguage('de')
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    renderForm()
    fireEvent.change(screen.getByLabelText(/Passwort/), {
      target: { value: 'ein-langes-passwort' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Konto anlegen' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Datenschutzerklärung')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('asks whether the reporter is the new Ansprechpartner and sends the proposal (WP-M57-03b)', async () => {
    await i18n.changeLanguage('de')
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'accepted', ansprechpartner: 'other' }), {
          status: 202,
        }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'accepted' }), { status: 202 }))
    renderForm()
    fireEvent.change(screen.getByLabelText(/Passwort/), {
      target: { value: 'ein-langes-passwort' },
    })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Konto anlegen' }))

    const yes = await screen.findByRole('button', { name: 'Ja, ich bin der neue Ansprechpartner' })
    fireEvent.click(yes)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    const sent = JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body)) as {
      privacyAccepted?: boolean
    }
    expect(sent.privacyAccepted).toBe(true)
    expect(String(fetchMock.mock.calls[1]![0])).toContain(`/v1/public/m/${TOKEN}/contact-request`)
    expect(
      (await screen.findByTestId('report-registration-ansprechpartner')).textContent,
    ).toContain('Büro prüft')
  })

  it('does not ask when the reporter already is the Ansprechpartner', async () => {
    await i18n.changeLanguage('de')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'accepted', ansprechpartner: 'match' }), {
        status: 202,
      }),
    )
    renderForm()
    fireEvent.change(screen.getByLabelText(/Passwort/), {
      target: { value: 'ein-langes-passwort' },
    })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Konto anlegen' }))
    await waitFor(() => expect(screen.queryByTestId('report-registration-sent')).not.toBeNull())
    expect(screen.queryByTestId('report-registration-ansprechpartner')).toBeNull()
  })
})
