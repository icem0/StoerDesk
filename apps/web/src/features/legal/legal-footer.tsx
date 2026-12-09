import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { openConsentSettings } from '../consent/consent-store'

/**
 * The footer „Impressum · Datenschutz“ (ADR-0081 §2, WP-M56-03): every public
 * page of the instance carries it, so the legal notices are one tap away.
 */
export function LegalFooter() {
  const { t } = useTranslation('common')

  return (
    <footer className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-slate-700 pt-4 text-xs text-slate-400">
      <Link className="min-h-11 inline-flex items-center px-1 hover:text-slate-100" to="/impressum">
        {t('legalFooter.imprint')}
      </Link>
      <span aria-hidden="true">·</span>
      <Link
        className="min-h-11 inline-flex items-center px-1 hover:text-slate-100"
        to="/datenschutz"
      >
        {t('legalFooter.privacy')}
      </Link>
      <span aria-hidden="true">·</span>
      <button
        className="min-h-11 inline-flex items-center px-1 hover:text-slate-100"
        type="button"
        onClick={openConsentSettings}
      >
        {t('consent.footerLink')}
      </button>
    </footer>
  )
}
