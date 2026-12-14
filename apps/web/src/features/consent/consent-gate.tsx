import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { openConsentSettings, useConsent } from './consent-store'

/**
 * Renders third-party content only after the visitor granted the service
 * (ADR-0084 §4). Without consent the fallback shows — by default a notice with
 * a button that opens the settings, never the content itself.
 */
export function ConsentGate({
  service,
  children,
  fallback,
}: {
  service: string
  children: ReactNode
  fallback?: ReactNode
}) {
  const { t } = useTranslation('common')
  const consent = useConsent()

  if (consent.isGranted(service)) {
    return <>{children}</>
  }

  return (
    <>
      {fallback ?? (
        <div className="rounded border border-slate-600 p-3 text-sm text-slate-300">
          <p>{t('consent.gate.blocked')}</p>
          <button
            className="mt-2 min-h-11 rounded bg-slate-800 px-3"
            type="button"
            onClick={openConsentSettings}
          >
            {t('consent.footerLink')}
          </button>
        </div>
      )}
    </>
  )
}

/**
 * Loads the `scriptUrl` of every granted service once and removes the script
 * again after a withdrawal. A loaded script cannot be unloaded, so a withdrawal
 * reloads the page (ADR-0084 §4).
 */
export function ConsentScripts() {
  const consent = useConsent()
  const { register } = consent

  useEffect(() => {
    if (register === null) return
    const wanted = new Map(
      register.services
        .filter((s) => s.scriptUrl !== '' && consent.isGranted(s.id))
        .map((s) => [s.id, s.scriptUrl]),
    )
    let withdrawn = false

    document.querySelectorAll<HTMLScriptElement>('script[data-consent-service]').forEach((el) => {
      if (!wanted.has(el.dataset.consentService ?? '')) {
        el.remove()
        withdrawn = true
      }
    })
    if (withdrawn) {
      window.location.reload()
      return
    }

    for (const [id, src] of wanted) {
      if (document.querySelector(`script[data-consent-service="${id}"]`) === null) {
        const el = document.createElement('script')
        el.src = src
        el.async = true
        el.dataset.consentService = id
        document.head.appendChild(el)
      }
    }
  }, [consent, register])

  return null
}
