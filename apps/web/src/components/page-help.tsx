import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { HelpPopover } from './help-popover'
import { pageHelpKey } from './page-help-map'

/**
 * The help of the page (`specs/13-ui.md` §14.13, ADR-0060).
 *
 * It stands in the header of the shell, next to the version and the settings:
 * every guarded page carries **one** button that names itself with the visible
 * label „Hilfe“ and opens the panel of the page in a dropdown (WP-M60-15).
 * Before, the page help was a bare glyph beside the version, and the office
 * did not find it. A page that explains itself carries none
 * (`page-help-map.ts`).
 */
export function PageHelp() {
  const location = useLocation()
  const { t } = useTranslation('help')
  const key = pageHelpKey(location.pathname)

  if (key === null) {
    return null
  }

  return (
    <HelpPopover
      buttonLabel={t('button')}
      className="flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-slate-600/80 bg-slate-800/60 px-3 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-700/70 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 sm:gap-2"
      heading={t('pageHeading')}
      label={t('pageHeading')}
      showChevron
      text={t(key)}
    />
  )
}
