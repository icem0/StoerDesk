import { useState } from 'react'

/** How many rows a list shows before the button opens the rest. */
export const INITIAL_ROWS = 4

/**
 * The state of a bounded list of the readiness page (WP-M69-01): the first
 * rows plus the rest on demand, and back again.
 */
export function useBoundedList<T>(items: T[], initial: number = INITIAL_ROWS) {
  const [expanded, setExpanded] = useState(false)

  return {
    visible: expanded ? items : items.slice(0, initial),
    total: items.length,
    expanded,
    toggle: () => setExpanded((value) => !value),
    limited: items.length > initial,
  }
}
