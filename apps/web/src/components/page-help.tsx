import { useCallback, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { HelpDropdown } from './help-popover'
import { useHelpEntries, type HelpEntry } from './help-registry'
import { pageHelpKey } from './page-help-map'

/**
 * The help of the page (`specs/13-ui.md` §14.13, ADR-0060).
 *
 * It stands in the header of the shell, next to the version and the settings:
 * every guarded page carries **one** button that names itself with the visible
 * label „Hilfe“ and opens a dropdown (WP-M60-15). Since WP-M60-17 the dropdown
 * holds **every** explanation of the open page: first what the page is for
 * (`page-help-map.ts`), then the explanations of the fields and sections the
 * page shows right now, each under the name of its place, in the order of the
 * page. A name is a button that scrolls to its place and closes the panel. The
 * forms themselves carry no ⓘ any more.
 *
 * A page that explains itself and shows no explanation of a field carries no
 * button.
 */
export function PageHelp() {
  const location = useLocation()
  const { t } = useTranslation('help')
  const key = pageHelpKey(location.pathname)
  const entries = useHelpEntries()
  const close = useRef<() => void>(() => undefined)
  const keepClose = useCallback((next: () => void) => {
    close.current = next
  }, [])

  if (key === null && entries.length === 0) {
    return null
  }

  function show(entry: HelpEntry) {
    const place = entry.anchor?.parentElement

    close.current()

    if (place === null || place === undefined) {
      return
    }

    place.scrollIntoView({ behavior: 'smooth', block: 'center' })
    const field = place.querySelector<HTMLElement>('input, select, textarea, button, a[href]')
    field?.focus({ preventScroll: true })
  }

  return (
    <HelpDropdown
      buttonLabel={t('button')}
      className="flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-slate-600/80 bg-slate-800/60 px-3 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-700/70 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 sm:gap-2"
      label={t('pageHeading')}
      onCloseRef={keepClose}
      showChevron
      width={440}
    >
      {key === null ? null : (
        <section>
          <h2 className="mb-1 text-xs font-semibold tracking-wide text-slate-300 uppercase">
            {t('pageHeading')}
          </h2>
          <p className="whitespace-pre-line text-slate-200">{t(key)}</p>
        </section>
      )}
      {entries.length === 0 ? null : (
        <section className={key === null ? '' : 'mt-4 border-t border-slate-700 pt-3'}>
          <h2 className="mb-2 text-xs font-semibold tracking-wide text-slate-300 uppercase">
            {t('placesHeading')}
          </h2>
          <ul className="flex flex-col gap-3">
            {entries.map((entry) => (
              <li key={entry.id}>
                {entry.topic === undefined ? null : (
                  <button
                    className="rounded text-left font-semibold text-accent-300 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                    onClick={() => show(entry)}
                    type="button"
                  >
                    {entry.topic}
                  </button>
                )}
                <p className="whitespace-pre-line text-slate-200">{entry.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </HelpDropdown>
  )
}
