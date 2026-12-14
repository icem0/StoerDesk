import type { ReactNode } from 'react'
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

/**
 * A page of the public routes with the legal footer below it (ADR-0081 §3,
 * ADR-0084, WP-M58-05): the history, the status page, the ticket views and the
 * portal pages that had none.
 */
export function WithLegalFooter({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <div className="mx-auto w-full max-w-5xl px-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
        <LegalFooter />
      </div>
    </>
  )
}

/**
 * The wall display fills the screen, so its footer floats in the corner: only
 * the two links, small, and no consent button (nobody chooses on a wall).
 */
export function TvLegalLinks() {
  const { t } = useTranslation('common')

  return (
    <nav className="fixed bottom-1 right-2 z-10 flex gap-2 text-[10px] text-slate-500">
      <Link className="hover:text-slate-200" to="/impressum">
        {t('legalFooter.imprint')}
      </Link>
      <Link className="hover:text-slate-200" to="/datenschutz">
        {t('legalFooter.privacy')}
      </Link>
    </nav>
  )
}
