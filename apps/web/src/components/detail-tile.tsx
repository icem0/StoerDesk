import type { ReactNode } from 'react'

/**
 * The tile of a section of the ticket view (WP-M72-01): a frame with the name
 * of its content in the header row and the content below it. Every part of the
 * ticket view stands in such a tile, so the page reads as one row of tiles
 * instead of a mixture of tiles and loose blocks.
 *
 * The header carries the name of the content alone; a control of the section
 * (the switch of the internal entries of the history) sits beside it.
 *
 * The tile is a `panel` (WP-M75-01): the same surface, shadow and corner as
 * every other tile of the interface, so the ticket view does not mix round
 * and square tiles. The header row is a quiet band inside the tile.
 */
export function DetailTile({
  label,
  actions,
  children,
  className,
  bodyClassName,
  testId,
}: {
  /** The name of the content of the tile — the label of the section. */
  label: string
  /** The controls of the header row, beside the name. */
  actions?: ReactNode
  children: ReactNode
  className?: string
  /** The padding of the body — a list that carries its own padding needs none
   * (`p-0`). The class replaces the padding of the body, it does not stand
   * beside it. */
  bodyClassName?: string
  testId?: string
}) {
  return (
    <section
      data-testid={testId}
      className={`panel ${className ?? ''}`}
    >
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-800 px-4 py-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</h2>
        {actions}
      </div>
      <div className={bodyClassName ?? 'px-4 py-3'}>{children}</div>
    </section>
  )
}

/**
 * One label/value pair inside a tile (WP-M75-01): the label as the small
 * uppercase line, the value below it. Used inside a `<dl>` grid, so the pairs
 * stack on a phone and stand side by side on a wide screen.
 */
export function DetailField({
  label,
  children,
  className,
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`min-w-0 ${className ?? ''}`}>
      <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-slate-200">{children}</dd>
    </div>
  )
}
