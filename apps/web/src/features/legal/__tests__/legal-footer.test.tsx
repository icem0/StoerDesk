import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { I18nextProvider } from 'react-i18next'
import { MemoryRouter } from 'react-router-dom'

import { i18n } from '../../../i18n'
import { LegalFooter, TvLegalLinks, WithLegalFooter } from '../legal-footer'

/** The legal footer on the pages that had none (ADR-0084, WP-M58-05). */

function wrap(node: React.ReactNode) {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>{node}</MemoryRouter>
    </I18nextProvider>,
  )
}

describe('legal footer', () => {
  it('links the imprint and the privacy notice and reopens the cookie settings', () => {
    const opened = vi.fn()
    window.addEventListener('stoerdesk:consent-open', opened)
    wrap(<LegalFooter />)

    expect(screen.getByRole('link', { name: 'Impressum' }).getAttribute('href')).toBe('/impressum')
    expect(screen.getByRole('link', { name: 'Datenschutz' }).getAttribute('href')).toBe(
      '/datenschutz',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Cookie-Einstellungen' }))
    expect(opened).toHaveBeenCalledTimes(1)
    window.removeEventListener('stoerdesk:consent-open', opened)
  })

  it('puts the footer below a public page', () => {
    wrap(
      <WithLegalFooter>
        <p>{'Seite'}</p>
      </WithLegalFooter>,
    )

    expect(screen.getByText('Seite')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Impressum' })).toBeTruthy()
  })

  it('shows only the two links on the wall display, no consent button', () => {
    wrap(<TvLegalLinks />)

    expect(screen.getByRole('link', { name: 'Datenschutz' })).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
