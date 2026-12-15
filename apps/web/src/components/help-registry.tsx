import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

/**
 * The collection of the explanations of the open page (`specs/13-ui.md`
 * §14.13, ADR-0060, WP-M60-17).
 *
 * The office found the ⓘ beside every field and section badly placed: they
 * break the line of a form and stand wherever the markup put them. Since
 * WP-M60-17 the shell gathers every explanation the page renders and shows
 * them **at one place**, in the panel of the „Hilfe“ button in the header.
 * A `HelpPopover` inside the provider renders no symbol any more — it hands
 * its topic and text to this registry and leaves an invisible anchor, so the
 * panel lists the explanations in the order of the page and can jump to the
 * place each one belongs to.
 *
 * The collection follows what is on the screen: a tab, an editor or a row
 * that is not rendered registers nothing, so the panel always explains what
 * the user sees right now. Outside the provider (the public report form, the
 * customer portal before the login, a component test) `HelpPopover` falls
 * back to its own inline panel.
 */

export interface HelpEntry {
  /** A unique id of the registration. */
  id: string
  /** The name of the field or section the explanation belongs to. */
  topic: string | undefined
  /** The explanation itself. */
  text: string
  /** The invisible anchor at the place of the explanation. */
  anchor: HTMLElement | null
}

interface HelpRegistry {
  register: (entry: HelpEntry) => void
  unregister: (id: string) => void
}

const RegistryContext = createContext<HelpRegistry | null>(null)
const EntriesContext = createContext<readonly HelpEntry[]>([])

export function HelpRegistryProvider({
  enabled,
  children,
}: {
  /** Gather only while the shell shows the help button — otherwise fall back inline. */
  enabled: boolean
  children: ReactNode
}) {
  const [entries, setEntries] = useState<readonly HelpEntry[]>([])

  const register = useCallback((entry: HelpEntry) => {
    setEntries((current) => {
      const index = current.findIndex((candidate) => candidate.id === entry.id)

      if (index === -1) {
        return [...current, entry]
      }

      const existing = current[index]

      if (
        existing !== undefined &&
        existing.topic === entry.topic &&
        existing.text === entry.text &&
        existing.anchor === entry.anchor
      ) {
        return current
      }

      const next = [...current]
      next[index] = entry

      return next
    })
  }, [])

  const unregister = useCallback((id: string) => {
    setEntries((current) =>
      current.some((candidate) => candidate.id === id)
        ? current.filter((candidate) => candidate.id !== id)
        : current,
    )
  }, [])

  const registry = useMemo(() => ({ register, unregister }), [register, unregister])

  return (
    <RegistryContext.Provider value={enabled ? registry : null}>
      <EntriesContext.Provider value={enabled ? entries : []}>{children}</EntriesContext.Provider>
    </RegistryContext.Provider>
  )
}

/** The registry of the shell — `null` outside it, so the caller shows its own panel. */
export function useHelpRegistry(): HelpRegistry | null {
  return useContext(RegistryContext)
}

/**
 * The explanations of the open page in the order of the page: the anchors are
 * sorted by their position in the document, and an explanation that repeats
 * itself (the same topic and text in every row of a table) is listed once.
 */
export function useHelpEntries(): HelpEntry[] {
  const entries = useContext(EntriesContext)

  return useMemo(() => orderHelpEntries(entries), [entries])
}

export function orderHelpEntries(entries: readonly HelpEntry[]): HelpEntry[] {
  const seen = new Set<string>()
  const unique: HelpEntry[] = []

  for (const entry of entries) {
    const key = `${entry.topic ?? ''}\u0000${entry.text}`

    if (entry.text.trim() === '' || seen.has(key)) {
      continue
    }

    seen.add(key)
    unique.push(entry)
  }

  return unique.sort((left, right) => {
    if (left.anchor === null || right.anchor === null || left.anchor === right.anchor) {
      return 0
    }

    return left.anchor.compareDocumentPosition(right.anchor) & Node.DOCUMENT_POSITION_FOLLOWING
      ? -1
      : 1
  })
}
