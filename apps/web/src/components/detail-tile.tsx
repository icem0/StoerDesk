import type { ReactNode } from 'react'

/**
 * The tile of a section of the ticket view (WP-M72-01): a frame with the name
 * of its content in the header row and the content below it. Every part of the
 * ticket view stands in such a tile, so the page reads as one row of tiles
 * instead of a mixture of tiles and loose blocks.
 *
 * The header carries the name of the content alone; a control of the section
 * (the switch of the internal entries of the history) sits beside it.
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
      className={`overflow-hidden rounded-lg border border-slate-700 bg-slate-900/50 ${
        className ?? ''
      }`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-700 bg-slate-800/50 px-3 py-2">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
          {label}
        </span>
        {actions}
      </div>
      <div className={bodyClassName ?? 'px-3 py-2'}>{children}</div>
    </section>
  )
}
