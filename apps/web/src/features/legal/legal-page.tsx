import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { LegalDocument, LegalPublicResponse } from '@stoerdesk/shared'

import { apiFetch } from '../../lib/api'
import { LegalFooter } from './legal-footer'

/**
 * The public pages `/impressum` and `/datenschutz` (ADR-0081 §2, WP-M56-03).
 * Both are rendered by the server from the stored legal data and the live
 * configuration; the page shows the date of the last change („Stand“) and, while
 * the data is incomplete, says so.
 */
export function PublicLegalPage({ kind }: { kind: 'imprint' | 'privacy' }) {
  const { t, i18n } = useTranslation('common')
  const lang = i18n.language === 'en' ? 'en' : 'de'
  const query = useQuery({
    queryKey: ['public-legal', lang],
    queryFn: () => apiFetch<LegalPublicResponse>(`/v1/public/legal?lang=${lang}`),
    retry: false,
  })

  const document: LegalDocument | undefined = query.data?.[kind]

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-4 p-6">
      <nav className="text-sm">
        <Link className="min-h-11 inline-flex items-center text-accent-300 hover:underline" to="/">
          {t('legalPage.back')}
        </Link>
      </nav>

      {query.isPending ? <p className="text-slate-400">{t('legalPage.loading')}</p> : null}
      {query.isError || (query.isSuccess && document === undefined) ? (
        <p role="alert" className="text-sm text-amber-300">{t('legalPage.unavailable')}</p>
      ) : null}

      {document ? (
        <article className="flex flex-col gap-4">
          <h1 className="text-xl font-semibold">{document.title}</h1>
          {query.data?.updatedAt ? (
            <p className="text-xs text-slate-400">
              {t('legalPage.updated', {
                date: new Date(query.data.updatedAt).toLocaleDateString(lang),
              })}
            </p>
          ) : null}
          {query.data && !query.data.complete ? (
            <p role="alert" className="rounded border border-amber-400 bg-amber-950/80 p-3 text-sm text-amber-50">
              {t('legalPage.incomplete')}
            </p>
          ) : null}
          {document.sections.map((section) => (
            <section key={section.id} className="flex flex-col gap-2">
              {section.heading ? <h2 className="font-semibold">{section.heading}</h2> : null}
              {section.paragraphs.map((text) => (
                <p key={text} className="text-sm text-slate-200">{text}</p>
              ))}
              {section.items.length > 0 ? (
                <ul className="list-disc pl-5 text-sm text-slate-200">
                  {section.items.map((text) => <li key={text}>{text}</li>)}
                </ul>
              ) : null}
              {section.rows.length > 0 ? (
                <dl className="grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1 text-sm">
                  {section.rows.map((row) => (
                    <div key={row.label + row.value} className="contents">
                      <dt className="text-slate-400">{row.label}</dt>
                      <dd className="break-words text-slate-200">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </section>
          ))}
        </article>
      ) : null}

      <LegalFooter />
    </main>
  )
}
