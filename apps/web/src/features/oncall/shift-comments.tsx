import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toZonedTime } from 'date-fns-tz'
import { ONCALL_TIMEZONE } from '@stoerdesk/shared'

import { apiFetch } from '../../lib/api'

/**
 * The comments of one shift (`specs/04-oncall.md` §4a.11.3, ADR-0076,
 * WP-M51-05).
 *
 * The parties of a shift talk from the moment it is planned — an unstaffed
 * and a drafted shift take comments as well. A comment notifies nobody: only a
 * user named with `@` receives a message. Typing `@` opens the list of the
 * users of the readiness; the arrow keys move in it, Enter or Tab takes a
 * user, Escape closes it. A taken user stands as a chip under the field and
 * stays mentioned while his `@Name` stays in the text. Comments are append-only
 * like the comments of a ticket.
 *
 * The names are a right of their own (`oncall.read_names`): without it the
 * list after `@` does not open and the author of a comment is not named.
 */

type Person = { id: string; givenName: string; familyName: string; email: string }

type Comment = {
  id: string
  body: string
  createdAt: string
  author: Person | null
  mentions: Person[]
}

/** The number of entries the list after `@` shows. */
const MAX_SUGGESTIONS = 8

function nameOf(person: Person): string {
  const name = `${person.givenName} ${person.familyName}`.trim()

  return name === '' ? person.email : name
}

function formatLocal(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: ONCALL_TIMEZONE,
  }).format(toZonedTime(new Date(value), ONCALL_TIMEZONE))
}

/** The open `@` query in front of the caret, or null when none is open. */
function mentionQueryAt(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret)
  const match = /(^|\s)@([^\s@]{0,40})$/.exec(before)

  if (match === null) {
    return null
  }

  return { start: caret - match[2]!.length - 1, query: match[2]! }
}

/** The text of a comment with every `@Name` of a mentioned user marked. */
function renderBody(body: string, mentions: Person[]): ReactNode[] {
  const names = mentions.map((person) => `@${nameOf(person)}`)

  if (names.length === 0) {
    return [body]
  }

  const escaped = names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const parts = body.split(new RegExp(`(${escaped.join('|')})`, 'g'))

  return parts.map((part, index) =>
    names.includes(part) ? (
      <span className="rounded bg-accent-900/50 px-1 text-accent-200" key={index}>
        {part}
      </span>
    ) : (
      part
    ),
  )
}

export function ShiftComments(props: { shiftId: string; showNames: boolean }) {
  const { t, i18n } = useTranslation('oncall')
  const queryClient = useQueryClient()
  const field = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<Person[]>([])
  const [query, setQuery] = useState<{ start: number; query: string } | null>(null)
  const [highlight, setHighlight] = useState(0)

  const commentsKey = ['oncall', 'shift-comments', props.shiftId]
  const comments = useQuery({
    queryKey: commentsKey,
    queryFn: async () => {
      const answer = await apiFetch<{ comments?: Comment[] }>(
        `/v1/oncall/shifts/${props.shiftId}/comments`,
      )

      return Array.isArray(answer.comments) ? answer.comments : []
    },
    retry: false,
  })

  const mentionable = useQuery({
    queryKey: ['oncall', 'mentionable'],
    queryFn: async () => {
      const answer = await apiFetch<{ users?: Person[] }>('/v1/oncall/mentionable')

      return Array.isArray(answer.users) ? answer.users : []
    },
    retry: false,
    enabled: props.showNames,
    staleTime: 5 * 60 * 1000,
  })

  const suggestions = useMemo(() => {
    if (query === null) {
      return []
    }

    const needle = query.query.toLowerCase()

    return (mentionable.data ?? [])
      .filter(
        (person) =>
          nameOf(person).toLowerCase().includes(needle) ||
          person.email.toLowerCase().startsWith(needle),
      )
      .slice(0, MAX_SUGGESTIONS)
  }, [query, mentionable.data])

  // A user stays mentioned while his `@Name` stands in the text.
  const mentioned = picked.filter((person) => text.includes(`@${nameOf(person)}`))

  const post = useMutation({
    mutationFn: () =>
      apiFetch<Comment>(`/v1/oncall/shifts/${props.shiftId}/comments`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          body: text.trim(),
          mentions: mentioned.map((person) => person.id),
        }),
      }),
    onSuccess: () => {
      setText('')
      setPicked([])
      setQuery(null)
      void queryClient.invalidateQueries({ queryKey: commentsKey })
    },
  })

  function updateText(value: string, caret: number) {
    setText(value)

    const open = props.showNames ? mentionQueryAt(value, caret) : null

    setQuery(open)
    setHighlight(0)
  }

  function take(person: Person) {
    if (query === null) {
      return
    }

    const name = `@${nameOf(person)} `
    const caret = query.start + 1 + query.query.length
    const next = text.slice(0, query.start) + name + text.slice(caret)

    setText(next)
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
        // The list closes, the dialog stays open.
        event.preventDefault()
        event.stopPropagation()
        setQuery(null)

        return
      }
    }

    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && text.trim() !== '') {
      event.preventDefault()
      post.mutate()
    }
  }

  const listId = `shift-comment-mentions-${props.shiftId}`

  return (
    <section className="mt-6">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
        {t('comments.title')}
      </h3>
      <p className="mt-1 text-xs text-slate-400">
        {props.showNames ? t('comments.intro') : t('comments.introWithoutNames')}
      </p>

      {comments.isError ? (
        <p className="mt-2 text-sm text-rose-400" role="alert">
          {t('comments.loadError')}
        </p>
      ) : null}
      {comments.data?.length === 0 ? (
        <p className="mt-2 text-sm text-slate-400">{t('comments.empty')}</p>
      ) : null}
      {comments.data && comments.data.length > 0 ? (
        <ol className="mt-2 flex flex-col gap-2">
          {comments.data.map((comment) => (
            <li
              className="rounded border border-slate-800 bg-slate-950/60 p-2 text-sm"
              key={comment.id}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-400">
                <span className="font-medium text-slate-200">
                  {props.showNames && comment.author !== null
                    ? nameOf(comment.author)
                    : t('comments.someone')}
                </span>
                <span>{formatLocal(comment.createdAt, i18n.language)}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-slate-100">
                {props.showNames ? renderBody(comment.body, comment.mentions) : comment.body}
              </p>
            </li>
          ))}
        </ol>
      ) : null}

      <form
        className="relative mt-3 flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault()

          if (text.trim() !== '') {
            post.mutate()
          }
        }}
      >
        <label className="sr-only" htmlFor={`shift-comment-${props.shiftId}`}>
          {t('comments.label')}
        </label>
        <textarea
          aria-autocomplete="list"
          aria-controls={query !== null && suggestions.length > 0 ? listId : undefined}
          aria-expanded={query !== null && suggestions.length > 0}
          className="min-h-20 rounded border border-slate-700 bg-slate-950 p-2 text-sm text-slate-100"
          id={`shift-comment-${props.shiftId}`}
          maxLength={2000}
          onChange={(event) =>
            updateText(event.target.value, event.target.selectionStart ?? event.target.value.length)
          }
          onKeyDown={onKeyDown}
          placeholder={props.showNames ? t('comments.placeholder') : t('comments.placeholderWithoutNames')}
          ref={field}
          role="combobox"
          spellCheck
          value={text}
        />

        {query !== null && suggestions.length > 0 ? (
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
                {nameOf(person)}
              </li>
            ))}
          </ul>
        ) : null}

        {mentioned.length > 0 ? (
          <p className="text-xs text-slate-400">
            {t('comments.notifies')}{' '}
            {mentioned.map((person) => (
              <span
                className="mr-1 inline-block rounded bg-accent-900/50 px-1.5 py-0.5 text-accent-200"
                key={person.id}
              >
                {nameOf(person)}
              </span>
            ))}
          </p>
        ) : (
          <p className="text-xs text-slate-500">{t('comments.notifiesNobody')}</p>
        )}

        {post.isError ? (
          <p className="text-sm text-rose-400" role="alert">
            {t('comments.saveError')}
          </p>
        ) : null}

        <div>
          <button
            className="rounded bg-accent-600 px-3 py-1 text-sm text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 disabled:opacity-50"
            disabled={post.isPending || text.trim() === ''}
            type="submit"
          >
            {t('comments.submit')}
          </button>
        </div>
      </form>
    </section>
  )
}
