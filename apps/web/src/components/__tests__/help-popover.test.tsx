import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { I18nextProvider } from 'react-i18next'

import { i18n } from '../../i18n'
import { HelpDropdown, HelpPopover } from '../help-popover'
import { HelpRegistryProvider } from '../help-registry'

/**
 * The help popover (`specs/13-ui.md` §14.13, ADR-0060).
 *
 * The explanation of a place is a panel that opens beside the place — never a
 * hover: the app is a mobile-first PWA, so a `title=` tooltip would not exist
 * for a finger, for a keyboard or for a screen reader.
 */

function renderPopover(text = 'Die Erklärung der Stelle.', options: { topic?: string } = {}) {
  return render(
    <I18nextProvider i18n={i18n}>
      <HelpPopover text={text} {...options} />
    </I18nextProvider>,
  )
}

describe('HelpPopover', () => {
  it('shows the symbol with the name of the trigger and no panel', () => {
    renderPopover()

    const trigger = screen.getByRole('button', { name: 'Erklärung anzeigen' })

    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('note')).toBeNull()
  })

  it('opens the panel with the explanation on a click', () => {
    renderPopover('Die Erklärung der Stelle.')

    fireEvent.click(screen.getByRole('button', { name: 'Erklärung anzeigen' }))

    const panel = screen.getByRole('note')

    expect(panel.textContent).toContain('Die Erklärung der Stelle.')
    expect(
      screen.getByRole('button', { name: 'Erklärung schließen' }).getAttribute('aria-expanded'),
    ).toBe('true')
  })

  it('opens the panel with the keyboard and closes it on Escape', () => {
    renderPopover()

    const trigger = screen.getByRole('button', { name: 'Erklärung anzeigen' })

    trigger.focus()
    fireEvent.click(trigger)
    fireEvent.keyDown(document, { key: 'Escape' })

    expect(screen.queryByRole('note')).toBeNull()
  })

  it('closes the panel on a click beside it', () => {
    renderPopover()

    fireEvent.click(screen.getByRole('button', { name: 'Erklärung anzeigen' }))
    fireEvent.mouseDown(document.body)

    expect(screen.queryByRole('note')).toBeNull()
  })

  it('carries no explanation in a title attribute', () => {
    renderPopover('Die Erklärung der Stelle.')

    const trigger = screen.getByRole('button', { name: 'Erklärung anzeigen' })

    expect(trigger.getAttribute('title')).toBeNull()

    fireEvent.click(trigger)

    expect(screen.getByRole('note').getAttribute('title')).toBeNull()
  })

  it('hangs in the body of the document, so no scroll container clips it', () => {
    renderPopover()

    fireEvent.click(screen.getByRole('button', { name: 'Erklärung anzeigen' }))

    expect(screen.getByRole('note').parentElement).toBe(document.body)
  })

  it('names the trigger after the topic of the place', () => {
    renderPopover('Die Erklärung.', { topic: 'Port' })

    expect(screen.getByRole('button', { name: 'Erklärung zu Port' })).toBeTruthy()
  })

  it('renders no symbol inside the shell, only an invisible anchor (WP-M60-17)', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <HelpRegistryProvider enabled>
          <HelpPopover text="Die Erklärung." topic="Port" />
        </HelpRegistryProvider>
      </I18nextProvider>,
    )

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows a visible label and a heading when the caller names the help', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <HelpDropdown
          buttonLabel="Hilfe"
          heading="Hilfe zu dieser Seite"
          label="Hilfe zu dieser Seite"
          showChevron
        >
          {'Die Erklärung der Seite.'}
        </HelpDropdown>
      </I18nextProvider>,
    )

    const trigger = screen.getByRole('button', { name: 'Hilfe zu dieser Seite' })

    expect(trigger.textContent).toContain('Hilfe')

    fireEvent.click(trigger)

    expect(screen.getByRole('note').textContent).toContain('Hilfe zu dieser Seite')
    expect(screen.getByRole('button', { name: 'Hilfe zu dieser Seite schließen' })).toBeTruthy()
  })
})
