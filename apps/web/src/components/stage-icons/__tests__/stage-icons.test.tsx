import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import '../../../i18n'
import { iconNodeOf, kebabOf, searchStageIcons, STAGE_ICONS } from '../catalog'
import { StageIcon } from '../stage-icon'
import { StageIconPicker } from '../stage-icon-picker'

describe('stage icon catalog', () => {
  it('carries the whole Lucide set, one entry per icon', () => {
    expect(STAGE_ICONS.length).toBeGreaterThan(1500)
    const names = STAGE_ICONS.map((entry) => entry.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it('finds an icon by every one of its names', () => {
    expect(iconNodeOf('house')).toBeDefined()
    expect(iconNodeOf('home')).toBe(iconNodeOf('house'))
    expect(iconNodeOf('phone-call')).toBeDefined()
    expect(iconNodeOf('no-such-icon')).toBeUndefined()
  })

  it('every listed name finds its icon again', () => {
    for (const entry of STAGE_ICONS) {
      expect(iconNodeOf(entry.name)).toBe(entry.node)
    }
  })

  it('names in kebab case', () => {
    expect(kebabOf('PhoneCall')).toBe('phone-call')
    expect(kebabOf('ALargeSmall')).toBe('a-large-small')
    expect(kebabOf('Clock10')).toBe('clock-10')
  })

  it('searches English names and German words', () => {
    expect(searchStageIcons('wrench').map((entry) => entry.name)).toContain('wrench')
    expect(searchStageIcons('Telefon').map((entry) => entry.name)).toContain('phone')
    expect(searchStageIcons('werkzeug').map((entry) => entry.name)).toContain('wrench')
    expect(searchStageIcons('qqqzzz')).toEqual([])
  })
})

describe('StageIcon and StageIconPicker', () => {
  it('draws the stored icon and nothing without one', async () => {
    const { container, rerender } = render(<StageIcon name="truck" />)
    await waitFor(() => expect(container.querySelector('svg[data-icon="truck"] path')).not.toBeNull())
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    rerender(<StageIcon name={null} />)
    expect(container.querySelector('svg')).toBeNull()
  })

  it('picks an icon through the search and clears it again', async () => {
    const onChange = vi.fn()
    render(<StageIconPicker value={null} onChange={onChange} />)

    fireEvent.click(screen.getByTestId('escalation-stage-icon'))
    fireEvent.change(await screen.findByTestId('escalation-stage-icon-search'), {
      target: { value: 'wrench' },
    })
    fireEvent.click(await screen.findByTestId('escalation-stage-icon-option-wrench'))
    expect(onChange).toHaveBeenLastCalledWith('wrench')

    fireEvent.click(screen.getByTestId('escalation-stage-icon'))
    fireEvent.click(await screen.findByTestId('escalation-stage-icon-none'))
    expect(onChange).toHaveBeenLastCalledWith(null)
  })
})
