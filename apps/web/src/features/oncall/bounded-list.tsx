import { Fragment, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { INITIAL_ROWS, useBoundedList } from './use-bounded-list'

/**
 * A long list of the readiness that does not push the rest of the page away
 * (WP-M69-01).
 *
 * The readiness page gathers the own shifts, the offers, the open shifts and
 * the plan. A technician with a year of history or an office with many pools
 * would otherwise have to scroll past every row before reaching the next
 * section. The lists show a few rows, name the number that is left and open
 * the rest on demand — in both directions, so the page returns to its short
 * form.
 */

export function ShowMoreButton(props: {
  total: number
  expanded: boolean
  limited: boolean
  onToggle: () => void
  initial?: number
}) {
  const { t } = useTranslation('oncall')
  const initial = props.initial ?? INITIAL_ROWS

  if (!props.limited) {
    return null
  }

  return (
    <button
      className="mt-2 self-start rounded border border-slate-600 px-3 py-1 text-sm text-slate-200 hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
      onClick={props.onToggle}
      type="button"
    >
      {props.expanded
        ? t('readiness.list.showLess')
        : t('readiness.list.showAll', { count: props.total - initial })}
    </button>
  )
}

export function BoundedList<T>(props: {
  items: T[]
  keyOf: (item: T) => string
  children: (item: T) => ReactNode
  initial?: number
  className?: string
}) {
  const list = useBoundedList(props.items, props.initial)

  return (
    <>
      <div className={props.className ?? 'flex flex-col gap-2'}>
        {list.visible.map((item) => (
          <Fragment key={props.keyOf(item)}>{props.children(item)}</Fragment>
        ))}
      </div>
      <ShowMoreButton
        expanded={list.expanded}
        initial={props.initial}
        limited={list.limited}
        onToggle={list.toggle}
        total={list.total}
      />
    </>
  )
}
