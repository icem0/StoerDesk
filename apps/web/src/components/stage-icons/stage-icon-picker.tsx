import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { StageIcon, useStageIconCatalog } from './stage-icon'

/** How many matches the grid draws at once; the search narrows the rest. */
const VISIBLE_LIMIT = 120

/**
 * The selection of the symbol of a stage. A button shows the
 * chosen symbol; it opens a panel with a search field and a grid of the
 * matching symbols of the set. The search knows the English names of the set
 * and common German words („Telefon“, „Werkzeug“). „Kein Symbol“ clears it.
 */
export function StageIconPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: string | null | undefined
  onChange: (icon: string | null) => void
  disabled?: boolean
}) {
  const { t } = useTranslation('settings')
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const catalog = useStageIconCatalog(open)
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const matches = useMemo(
    () => (catalog === null ? [] : catalog.searchStageIcons(query)),
    [catalog, query],
  )

  useEffect(() => {
    if (!open) {
      return
    }

    searchRef.current?.focus()

    function onPointer(event: PointerEvent) {
      if (rootRef.current !== null && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener('pointerdown', onPointer)

    return () => document.removeEventListener('pointerdown', onPointer)
  }, [open])

  function choose(icon: string | null) {
    onChange(icon)
    setOpen(false)
    setQuery('')
  }

  const current = value ?? ''

  return (
    <div
      className="relative flex flex-col text-xs text-slate-400"
      ref={rootRef}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          setOpen(false)
        }
      }}
    >
      <span>{t('admin.escalation.stage.icon')}</span>
      <button
        aria-controls={open ? panelId : undefined}
        aria-expanded={open}
        className="flex min-h-11 w-56 items-center gap-2 rounded-md border border-[var(--field-border)] bg-slate-950 p-2 text-left text-sm text-slate-100 disabled:opacity-60"
        data-testid="escalation-stage-icon"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        type="button"
      >
        {current === '' ? (
          <span className="text-slate-400">{t('admin.escalation.stage.iconNone')}</span>
        ) : (
          <>
            <StageIcon className="h-5 w-5 shrink-0" name={current} />
            <span className="truncate font-mono text-xs">{current}</span>
          </>
        )}
      </button>

      {open ? (
        <div
          className="absolute left-0 top-full z-30 mt-1 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-2 shadow-xl"
          id={panelId}
          role="dialog"
          aria-label={t('admin.escalation.stage.icon')}
        >
          <input
            aria-label={t('admin.escalation.stage.iconSearch')}
            className="min-h-11 rounded bg-slate-950 p-2 text-sm text-slate-100"
            data-testid="escalation-stage-icon-search"
            placeholder={t('admin.escalation.stage.iconSearch')}
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            className="min-h-9 rounded px-2 text-left text-sm text-slate-300 hover:bg-slate-800"
            data-testid="escalation-stage-icon-none"
            onClick={() => choose(null)}
            type="button"
          >
            {t('admin.escalation.stage.iconNone')}
          </button>
          {catalog === null ? (
            <p className="p-2 text-sm text-slate-400">{t('admin.escalation.stage.iconLoading')}</p>
          ) : matches.length === 0 ? (
            <p className="p-2 text-sm text-slate-400">{t('admin.escalation.stage.iconNoMatch')}</p>
          ) : (
            <>
              <div
                className="grid max-h-64 grid-cols-6 gap-1 overflow-y-auto"
                data-testid="escalation-stage-icon-grid"
              >
                {matches.slice(0, VISIBLE_LIMIT).map((entry) => (
                  <button
                    aria-label={entry.name}
                    aria-pressed={entry.name === current}
                    className={`flex h-11 items-center justify-center rounded text-slate-200 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 ${
                      entry.name === current ? 'bg-accent-600/40 ring-1 ring-accent-400' : ''
                    }`}
                    data-testid={`escalation-stage-icon-option-${entry.name}`}
                    key={entry.name}
                    onClick={() => choose(entry.name)}
                    title={entry.name}
                    type="button"
                  >
                    <StageIcon className="h-5 w-5" name={entry.name} />
                  </button>
                ))}
              </div>
              <p className="px-1 text-xs text-slate-500">
                {matches.length > VISIBLE_LIMIT
                  ? t('admin.escalation.stage.iconMore', {
                      shown: VISIBLE_LIMIT,
                      count: matches.length,
                    })
                  : t('admin.escalation.stage.iconCount', { count: matches.length })}
              </p>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}
