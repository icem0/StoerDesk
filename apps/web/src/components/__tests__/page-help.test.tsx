import { describe, expect, it } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { I18nextProvider } from 'react-i18next'

import { i18n } from '../../i18n'
import { HelpPopover } from '../help-popover'
import { HelpRegistryProvider } from '../help-registry'
import { PageHelp } from '../page-help'
import { pageHelpKey } from '../page-help-map'

/**
 * The explanation of the page (`specs/13-ui.md` §14.13, ADR-0060).
 *
 * Every guarded page carries one ⓘ in the shell; a page that explains itself
 * carries none.
 */

function renderAt(pathname: string) {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={[pathname]}>
        <PageHelp />
      </MemoryRouter>
    </I18nextProvider>,
  )
}

describe('pageHelpKey', () => {
  it('names the explanation of the page', () => {
    expect(pageHelpKey('/tickets')).toBe('page.tickets')
    expect(pageHelpKey('/stats')).toBe('page.stats')
    expect(pageHelpKey('/settings')).toBe('page.settings')
  })

  it('takes the longest route, so a sub-page inherits its list', () => {
    expect(pageHelpKey('/tickets/create')).toBe('page.ticketsCreate')
    expect(pageHelpKey('/tickets/4711')).toBe('page.tickets')
    expect(pageHelpKey('/admin/users/new')).toBe('page.adminUsers')
  })

  it('gives a page that explains itself no symbol', () => {
    expect(pageHelpKey('/help/web-push')).toBeNull()
    expect(pageHelpKey('/settings/notifications')).toBeNull()
  })

  it('names every explanation of the map in both languages', () => {
    for (const key of [
      'page.tickets',
      'page.ticketsCreate',
      'page.stats',
      'page.oncall',
      'page.notifications',
      'page.settings',
      'page.settingsMe',
      'page.objects',
      'page.objectCreate',
      'page.objectImport',
      'page.stickers',
      'page.adminUsers',
      'page.adminRoles',
      'page.adminGroups',
      'page.adminApiKeys',
      'page.adminEmail',
      'page.adminChannels',
      'page.adminDelivery',
      'page.adminStatuses',
      'page.adminWebhooks',
      'page.adminBmaSync',
      'page.adminDeadlines',
      'page.adminEscalation',
      'page.adminDefaults',
      'page.adminDetectedErrors',
      'page.adminOncall',
      'page.adminTextTemplates',
      'page.adminBranding',
      'page.adminStickerTemplate',
      'page.adminDashboard',
      'page.adminUpdate',
    ]) {
      expect(i18n.t(key, { ns: 'help' })).not.toBe(key)
    }
  })
})

describe('PageHelp', () => {
  it('opens the explanation of the page from the labeled help button', () => {
    renderAt('/tickets')

    expect(screen.queryByRole('note')).toBeNull()

    const trigger = screen.getByRole('button', { name: 'Hilfe zu dieser Seite' })
    expect(trigger.textContent).toContain('Hilfe')

    fireEvent.click(trigger)

    const panel = screen.getByRole('note')

    expect(panel.textContent).toContain('Hilfe zu dieser Seite')
    expect(panel.textContent).toContain('Die Meldungen der Installation.')
  })

  it('renders no symbol on a page that explains itself', () => {
    renderAt('/help/web-push')

    expect(screen.queryByRole('button', { name: 'Hilfe zu dieser Seite' })).toBeNull()
  })

  it('gathers the explanations of the fields into the panel, in the order of the page', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/admin/email']}>
          <HelpRegistryProvider enabled>
            <PageHelp />
            <form>
              <label>
                <HelpPopover topic="Server" text="Der Name des Mailservers." />
              </label>
              <label>
                <HelpPopover topic="Port" text="Meist 587." />
              </label>
              <label>
                <HelpPopover topic="Port" text="Meist 587." />
              </label>
            </form>
          </HelpRegistryProvider>
        </MemoryRouter>
      </I18nextProvider>,
    )

    // the form itself carries no symbol any more (WP-M60-17)
    expect(screen.queryByRole('button', { name: 'Erklärung zu Server' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Hilfe zu dieser Seite' }))

    const panel = screen.getByRole('note')
    const text = panel.textContent ?? ''

    expect(text).toContain('Felder und Bereiche')
    expect(text.indexOf('Der Name des Mailservers.')).toBeLessThan(text.indexOf('Meist 587.'))
    // the same explanation in every row is listed once
    expect(text.split('Meist 587.').length).toBe(2)
    expect(screen.getByRole('button', { name: 'Port' })).toBeTruthy()
  })

  it('shows the button on a self-explained page when a field carries an explanation', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <MemoryRouter initialEntries={['/help/web-push']}>
          <HelpRegistryProvider enabled>
            <PageHelp />
            <HelpPopover topic="Schlüssel" text="Der öffentliche Schlüssel." />
          </HelpRegistryProvider>
        </MemoryRouter>
      </I18nextProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Hilfe zu dieser Seite' }))

    expect(screen.getByRole('note').textContent).toContain('Der öffentliche Schlüssel.')
  })
})
