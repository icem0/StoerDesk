import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '../../../i18n'
import { MentionTextarea, renderMentions } from '../mention-textarea'

const anna = { id: 'a1', givenName: 'Anna', familyName: 'Elektro', email: 'anna@example.org' }
const bert = { id: 'b2', givenName: 'Bert', familyName: 'Verwaltung', email: 'bert@example.org' }

function Harness(props: { onMentions: (ids: string[]) => void }) {
  const [value, setValue] = useState('')

  return (
    <I18nextProvider i18n={i18n}>
      <MentionTextarea
        id="c"
        onChange={setValue}
        onMentionsChange={props.onMentions}
        people={[anna, bert]}
        value={value}
      />
    </I18nextProvider>
  )
}

describe('MentionTextarea (ADR-0085)', () => {
  it('opens the list after @, takes a user with Enter and reports the mention', () => {
    const onMentions = vi.fn()

    render(<Harness onMentions={onMentions} />)

    const field = screen.getByRole('combobox') as HTMLTextAreaElement

    fireEvent.change(field, { target: { value: 'Hallo @Be', selectionStart: 9 } })
    expect(screen.getByRole('option', { name: 'Bert Verwaltung' })).toBeDefined()
    expect(screen.queryByRole('option', { name: 'Anna Elektro' })).toBeNull()

    fireEvent.keyDown(field, { key: 'Enter' })

    expect(field.value).toBe('Hallo @Bert Verwaltung ')
    expect(onMentions).toHaveBeenLastCalledWith(['b2'])
  })

  it('drops the mention again when the name leaves the text', () => {
    const onMentions = vi.fn()

    render(<Harness onMentions={onMentions} />)

    const field = screen.getByRole('combobox') as HTMLTextAreaElement

    fireEvent.change(field, { target: { value: '@An', selectionStart: 3 } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onMentions).toHaveBeenLastCalledWith(['a1'])

    fireEvent.change(field, { target: { value: 'ohne', selectionStart: 4 } })
    expect(onMentions).toHaveBeenLastCalledWith([])
  })

  it('marks the mentioned names in a saved comment', () => {
    const parts = renderMentions('Bitte @Anna Elektro prüfen', ['Anna Elektro'])

    expect(parts).toHaveLength(3)
  })
})
