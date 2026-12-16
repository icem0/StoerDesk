import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CONSENT_CATEGORIES, type ConsentPublicService } from '@stoerdesk/shared'

import { ConsentScripts } from './consent-gate'
import { postConsentProof, subscribeConsentOpen, useConsent, writeConsent } from './consent-store'

/**
 * The consent banner (ADR-0084 §2, WP-M58-03).
 *
 * „Alle akzeptieren“ and „Alle ablehnen“ look alike and sit side by side
 * (EDPB Guidelines 05/2020: refusing is as easy as accepting). The settings
 * start with every switch off; there is no cookie wall — the page stays usable
 * behind the banner. The footer link reopens it, so a withdrawal is as easy as
 * the consent (Art. 7(3) GDPR).
 */

const button =
  'min-h-11 flex-1 rounded border border-slate-500 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-50 hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'

function ServiceRow({
  service,
  checked,
  onChange,
}: {
  service: ConsentPublicService
  checked: boolean
  onChange: (value: boolean) => void
}) {
  const { t } = useTranslation('common')
  return (
    <li className="flex flex-col gap-1 rounded bg-slate-950 p-2">
      <label className="flex min-h-11 items-center gap-2 font-medium">
        <input
          checked={checked}
          type="checkbox"
          onChange={(event) => onChange(event.target.checked)}
        />
        {service.name}
      </label>
      <p className="text-xs text-slate-300">{service.purpose}</p>
      <p className="text-xs text-slate-400">
        {[
          service.provider !== '' ? `${t('consent.provider')}: ${service.provider}` : '',
          service.storage !== '' ? `${t('consent.storage')}: ${service.storage}` : '',
          service.retention !== '' ? `${t('consent.retention')}: ${service.retention}` : '',
          service.thirdCountry ? t('consent.thirdCountry') : '',
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {service.privacyUrl !== '' ? (
        <a
          className="text-xs underline"
          href={service.privacyUrl}
          rel="noreferrer noopener"
          target="_blank"
        >
          {t('consent.providerPrivacy')}
        </a>
      ) : null}
    </li>
  )
}

export function ConsentBanner() {
  const { t, i18n } = useTranslation('common')
  const lang = i18n.language?.startsWith('en') ? 'en' : 'de'
  const consent = useConsent()
  const [reopened, setReopened] = useState(false)
  const [details, setDetails] = useState(false)
  const [draft, setDraft] = useState<Record<string, boolean>>({})

  useEffect(
    () =>
      subscribeConsentOpen(() => {
        setDraft({ ...(consent.stored?.services ?? {}) })
        setDetails(true)
        setReopened(true)
      }),
    [consent.stored],
  )

  const register = consent.register
  // The footer link always opens the settings, also on an instance without a
  // service that needs consent: the visitor then sees what is necessary and
  // that nothing else runs (WP-M58-03 fix: before, the link did nothing there).
  const visible = register !== null && ((register.required && !consent.decided) || reopened)
  const optional = register !== null && register.services.length > 0

  const decide = (services: Record<string, boolean>) => {
    if (register === null) return
    writeConsent(services, register.version)
    void postConsentProof(register.version, lang, services)
    setReopened(false)
    setDetails(false)
  }
  const all = (value: boolean) =>
    Object.fromEntries((register?.services ?? []).map((s) => [s.id, value]))

  return (
    <>
      <ConsentScripts />
      {visible && register !== null ? (
        <section
          aria-label={t('consent.title')}
          aria-modal="false"
          className="fixed inset-x-0 bottom-0 z-50 max-h-[80vh] overflow-y-auto border-t border-slate-600 bg-slate-900 p-4 text-slate-100 shadow-2xl"
          data-testid="consent-banner"
          role="dialog"
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            <h2 className="text-base font-semibold">{t('consent.title')}</h2>
            <p className="text-sm text-slate-300">
              {optional ? t('consent.intro') : t('consent.introNone')}
            </p>

            {details ? (
              <div className="flex flex-col gap-3">
                <div>
                  <h3 className="text-sm font-medium">{t('consent.necessaryTitle')}</h3>
                  <p className="text-xs text-slate-400">{t('consent.necessaryHint')}</p>
                  <ul className="list-disc pl-5 text-xs text-slate-300">
                    {register.necessary.map((item) => (
                      <li key={item.id}>{item.text}</li>
                    ))}
                  </ul>
                </div>
                {CONSENT_CATEGORIES.map((category) => {
                  const services = register.services.filter((s) => s.category === category)
                  if (services.length === 0) return null
                  const every = services.every((s) => draft[s.id] === true)
                  return (
                    <div key={category} className="flex flex-col gap-2">
                      <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                        <input
                          checked={every}
                          type="checkbox"
                          onChange={(event) =>
                            setDraft({
                              ...draft,
                              ...Object.fromEntries(
                                services.map((s) => [s.id, event.target.checked]),
                              ),
                            })
                          }
                        />
                        {t(`consent.categories.${category}`)}
                      </label>
                      <ul className="flex flex-col gap-2">
                        {services.map((service) => (
                          <ServiceRow
                            key={service.id}
                            checked={draft[service.id] === true}
                            service={service}
                            onChange={(value) => setDraft({ ...draft, [service.id]: value })}
                          />
                        ))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            ) : null}

            {optional ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <button className={button} type="button" onClick={() => decide(all(false))}>
                  {t('consent.rejectAll')}
                </button>
                <button className={button} type="button" onClick={() => decide(all(true))}>
                  {t('consent.acceptAll')}
                </button>
                {details ? (
                  <button
                    className={button}
                    type="button"
                    onClick={() =>
                      decide(
                        Object.fromEntries(
                          register.services.map((s) => [s.id, draft[s.id] === true]),
                        ),
                      )
                    }
                  >
                    {t('consent.saveChoice')}
                  </button>
                ) : (
                  <button
                    className={button}
                    type="button"
                    onClick={() => {
                      setDraft({})
                      setDetails(true)
                    }}
                  >
                    {t('consent.settings')}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  className={button}
                  type="button"
                  onClick={() => {
                    setReopened(false)
                    setDetails(false)
                  }}
                >
                  {t('consent.close')}
                </button>
              </div>
            )}
            <p className="text-xs text-slate-400">
              <a className="underline" href="/datenschutz">
                {t('legalFooter.privacy')}
              </a>
              {' · '}
              <a className="underline" href="/impressum">
                {t('legalFooter.imprint')}
              </a>
            </p>
          </div>
        </section>
      ) : null}
    </>
  )
}
