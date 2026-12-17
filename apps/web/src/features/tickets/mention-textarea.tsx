import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * The comment field of a ticket with the mention of colleagues (ADR-0085, like
 * the comments of a shift, ADR-0078): typing `@` opens the list of the users
 * who read tickets; the arrow keys move in it, Enter or Tab takes a user,
 * Escape closes it. A taken user stays mentioned while his `@Name` stays in the
 * text, and is notified when the comment is saved — a normal and an internal
 * comment alike.
 */

export type MentionPerson = { id: string; givenName: string; familyName: string; email: string }

/** The number of entries the list after `@` shows. */
const MAX_SUGGESTIONS = 8

export function personName(person: MentionPerson): string {
  const name = `${person.givenName} ${person.familyName}`.trim()

  return name === '' ? person.email : name
}

/** The open `@` query in front of the caret, or null when none is open. */
export function mentionQueryAt(
  text: string,
  caret: number,
): { start: number; query: string } | null {
  const match = /(^|\s)@([^\s@]{0,40})$/.exec(text.slice(0, caret))

  return match === null ? null : { start: caret - match[2]!.length - 1, query: match[2]! }
}

/** The text of a comment with every `@Name` of a mentioned user marked. */
export function renderMentions(text: string, names: readonly string[]): ReactNode[] {
  if (names.length === 0) {
    return [text]
  }

  const marked = names.map((name) => `@${name}`)
  const escaped = marked.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

  return text.split(new RegExp(`(${escaped.join('|')})`, 'g')).map((part, index) =>
    marked.includes(part) ? (
      <span className="rounded bg-accent-900/50 px-1 text-accent-200" key={index}>
        {part}
      </span>
    ) : (
      part
    ),
  )
}

export function MentionTextarea(props: {
  value: string
  onChange: (value: string) => void
  /** The users the text mentions now — reported whenever they change. */
  onMentionsChange: (ids: string[]) => void
  people: readonly MentionPerson[]
  onSubmitShortcut?: () => void
  id?: string
  name?: string
  lang?: string
  rows?: number
  maxLength?: number
  placeholder?: string
  className?: string
  style?: React.CSSProperties
}) {
  const { t } = useTranslation('ticket')
  const field = useRef<HTMLTextAreaElement>(null)
  const [picked, setPicked] = useState<MentionPerson[]>([])
  const [query, setQuery] = useState<{ start: number; query: string } | null>(null)
  const [highlight, setHighlight] = useState(0)

  const suggestions = useMemo(() => {
    if (query === null) {
      return []
    }

    const needle = query.query.toLowerCase()

    return props.people
      .filter(
        (person) =>
          personName(person).toLowerCase().includes(needle) ||
          person.email.toLowerCase().startsWith(needle),
      )
      .slice(0, MAX_SUGGESTIONS)
  }, [query, props.people])

  // A user stays mentioned while his `@Name` stands in the text.
  const mentioned = picked.filter((person) => props.value.includes(`@${personName(person)}`))
  const mentionedKey = mentioned.map((person) => person.id).join(',')
  const { onMentionsChange } = props

  useEffect(() => {
    onMentionsChange(mentionedKey === '' ? [] : mentionedKey.split(','))
  }, [mentionedKey, onMentionsChange])

  function take(person: MentionPerson) {
    if (query === null) {
      return
    }

    const name = `@${personName(person)} `
    const caret = query.start + 1 + query.query.length

    props.onChange(props.value.slice(0, query.start) + name + props.value.slice(caret))
    setPicked((current) =>
      current.some((entry) => entry.id === person.id) ? current : [...current, person],
    )
    setQuery(null)

    // The caret follows the taken name.
    requestAnimationFrame(() => {
      const position = query.start + name.length

      field.current?.focus()
      field.current?.setSelectionRange(position, position)
    })
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (query !== null && suggestions.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setHighlight((index) => (index + 1) % suggestions.length)

        return
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setHighlight((index) => (index - 1 + suggestions.length) % suggestions.length)

        return
      }

      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        take(suggestions[highlight] ?? suggestions[0]!)

        return
      }

      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setQuery(null)

        return
      }
    }

    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && props.onSubmitShortcut) {
      event.preventDefault()
      props.onSubmitShortcut()
    }
  }

  const listId = `${props.id ?? 'mention'}-list`
  const open = query !== null && suggestions.length > 0

  return (
    <div className="relative">
      <textarea
        aria-autocomplete="list"
        aria-controls={open ? listId : undefined}
        aria-expanded={open}
        className={props.className}
        id={props.id}
        lang={props.lang}
        maxLength={props.maxLength}
        name={props.name}
        onChange={(event) => {
          props.onChange(event.target.value)
          setQuery(
            mentionQueryAt(event.target.value, event.target.selectionStart ?? event.target.value.length),
          )
          setHighlight(0)
        }}
        onKeyDown={onKeyDown}
        placeholder={props.placeholder}
        ref={field}
        role="combobox"
        rows={props.rows}
        spellCheck
        style={props.style}
        value={props.value}
      />

      {open ? (
        <ul
          className="absolute left-0 top-full z-10 mt-1 max-h-60 w-full max-w-sm overflow-y-auto rounded border border-slate-600 bg-slate-900 shadow-xl"
          id={listId}
          role="listbox"
        >
          {suggestions.map((person, index) => (
            <li
              aria-selected={index === highlight}
              className={`cursor-pointer px-3 py-1.5 text-sm ${
                index === highlight ? 'bg-accent-700 text-white' : 'text-slate-200 hover:bg-slate-800'
              }`}
              key={person.id}
              onMouseDown={(event) => {
                // The field keeps its focus and its caret.
                event.preventDefault()
                take(person)
              }}
              role="option"
            >
              {personName(person)}
            </li>
          ))}
        </ul>
      ) : null}

      {/* Who the comment notifies; the way to mention someone is explained in
          the help of the page (WP-M75-01), not as grey text under the field. */}
      {mentioned.length > 0 ? (
        <p className="mt-2 text-xs text-slate-500">
          {t('detail.comment.notifies')}{' '}
          {mentioned.map((person) => (
            <span
              className="mr-1 inline-block rounded bg-accent-900/50 px-1.5 py-0.5 text-accent-200"
              key={person.id}
            >
              {personName(person)}
            </span>
          ))}
        </p>
      ) : null}
    </div>
  )
}
