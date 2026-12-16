import { createElement, useEffect, useState } from 'react'

type Catalog = typeof import('./catalog')

let catalogPromise: Promise<Catalog> | null = null
let loadedCatalog: Catalog | null = null

/**
 * Loads the symbol set of the stages once. The set is a chunk of
 * its own: a page that never shows a stage symbol never loads it.
 */
export function loadStageIconCatalog(): Promise<Catalog> {
  catalogPromise ??= import('./catalog').then((module) => {
    loadedCatalog = module
    return module
  })

  return catalogPromise
}

/** The symbol set once it is loaded; it starts the load on first use. */
export function useStageIconCatalog(enabled = true): Catalog | null {
  const [catalog, setCatalog] = useState<Catalog | null>(loadedCatalog)

  useEffect(() => {
    if (!enabled || catalog !== null) {
      return
    }

    let alive = true
    void loadStageIconCatalog().then((module) => {
      if (alive) {
        setCatalog(module)
      }
    })

    return () => {
      alive = false
    }
  }, [enabled, catalog])

  return catalog
}

/**
 * The symbol of a stage. It is decoration — the name of the stage beside it
 * carries the meaning — so it is `aria-hidden`; an unknown or empty name and
 * the time the set is still loading draw nothing but keep the room free, so
 * the button does not jump.
 */
export function StageIcon({
  name,
  className = 'h-4 w-4 shrink-0',
}: {
  name: string | null | undefined
  className?: string
}) {
  const hasName = typeof name === 'string' && name !== ''
  const catalog = useStageIconCatalog(hasName)

  if (!hasName) {
    return null
  }

  const node = catalog?.iconNodeOf(name)

  return (
    <svg
      aria-hidden="true"
      className={className}
      data-icon={name}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      {node?.map(([tag, attrs], index) => createElement(tag, { ...attrs, key: index }))}
    </svg>
  )
}
