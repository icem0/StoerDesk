/**
 * The one look of an info symbol beside a heading or a label (`specs/13-ui.md`
 * §14.13, ADR-0060). Every ⓘ of the interface wears this class, so the symbols
 * stand the same way on every page: a visible circle with a border and the
 * background of the surface, inline in the line of the thing they explain,
 * never a bare glyph and never a block of its own. The circle stays a 44 px
 * touch target; the accent ring marks the focus.
 */
export const helpTriggerClass =
  'flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-slate-600/80 bg-slate-800/60 text-slate-300 transition-colors hover:border-slate-500 hover:bg-slate-700/70 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'
