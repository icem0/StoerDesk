import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  DEFAULT_LEGAL_DATA,
  LOCATION_RETENTION_MONTHS_DEFAULT,
  LEGAL_LANGUAGES,
  type LegalAdminWithRetention,
  type LegalData,
  type LegalDocument,
  type LegalLanguage,
  type LegalPublicResponse,
} from '@stoerdesk/shared'

import { useMe, usePermission } from '../auth/usePermission'
import { HelpPopover } from '../components/help-popover'
import { ApiError, apiFetch } from '../lib/api'
import { Link } from 'react-router-dom'

/**
 * The legal data of the instance (`/admin/legal`, ADR-0081, WP-M56-02): the
 * operator enters provider, controller, data protection officer, authority,
 * extra imprint rows and the free text per language — nothing is built in.
 * The preview shows both generated pages from the stored data.
 *
 * The page carries the window of the positions of the colleagues
 * (`specs/20-location-sharing.md` §20.9): the administration sets the deadline
 * of the positions here, the clock starts at the closing of the ticket.
 */

const input =
  'w-full rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'
const popoverClass =
  'flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'

type Group = 'provider' | 'controller' | 'dpo' | 'authority'
const PROVIDER_FIELDS = [
  'name',
  'legalForm',
  'street',
  'postalCode',
  'city',
  'country',
  'representedBy',
  'phone',
  'email',
  'website',
  'contactFormUrl',
  'registerCourt',
  'registerNumber',
  'vatId',
  'shareCapital',
  'supervisoryAuthority',
] as const
const CONTROLLER_FIELDS = [
  'name',
  'street',
  'postalCode',
  'city',
  'country',
  'email',
  'phone',
] as const
const DPO_FIELDS = ['name', 'email', 'phone'] as const
const AUTHORITY_FIELDS = ['name', 'url'] as const

function PreviewDocument({ document }: { document: LegalDocument }) {
  return (
    <article className="flex flex-col gap-3 rounded bg-slate-950 p-3 text-sm">
      <h3 className="text-base font-semibold">{document.title}</h3>
      {document.sections.map((section) => (
        <div key={section.id} className="flex flex-col gap-1">
          {section.heading ? <h4 className="font-medium">{section.heading}</h4> : null}
          {section.paragraphs.map((text) => (
            <p key={text} className="text-slate-300">
              {text}
            </p>
          ))}
          {section.items.length > 0 ? (
            <ul className="list-disc pl-5 text-slate-300">
              {section.items.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          ) : null}
          {section.rows.length > 0 ? (
            <dl className="grid grid-cols-[max-content_1fr] gap-x-3 text-slate-300">
              {section.rows.map((row) => (
                <div key={row.label + row.value} className="contents">
                  <dt className="text-slate-400">{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      ))}
    </article>
  )
}

export function LegalPage() {
  const { t } = useTranslation('settings')
  const me = useMe()
  const canRead = usePermission('settings.read')
  const canWrite = usePermission('settings.write')
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['legal-admin'],
    queryFn: () => apiFetch<LegalAdminWithRetention>('/v1/admin/legal'),
    retry: false,
  })
  const [draft, setDraft] = useState<LegalData | null>(null)
  const [previewLang, setPreviewLang] = useState<LegalLanguage>('de')
  const data = draft ?? query.data?.data ?? DEFAULT_LEGAL_DATA

  /**
   * The window of the positions of the colleagues (§20.9): the administration
   * sets it here, the colleague reads the effective value in his confirmation.
   * The answer of the legal settings carries the effective value.
   */
  const [monthsDraft, setMonthsDraft] = useState<string | null>(null)
  const effectiveMonths = query.data?.retention.locationMonths ?? LOCATION_RETENTION_MONTHS_DEFAULT
  const monthsText = monthsDraft ?? String(effectiveMonths)
  const months = Number(monthsText)
  /** A typed window that is no whole number of months blocks the save. */
  const monthsInvalid = monthsDraft !== null && (!Number.isInteger(months) || months < 1)

  const preview = useQuery({
    queryKey: ['legal-preview', previewLang, query.data?.version],
    queryFn: () => apiFetch<LegalPublicResponse>(`/v1/public/legal?lang=${previewLang}`),
    enabled: query.isSuccess,
    retry: false,
  })

  const save = useMutation({
    mutationFn: (body: LegalData) =>
      apiFetch<LegalAdminWithRetention>('/v1/admin/legal', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        // The window travels with the legal data (§20.9) — but only when the
        // administration typed it: an untouched field keeps the stored window.
        body: JSON.stringify(
          monthsDraft === null ? { ...body } : { ...body, retention: { locationMonths: months } },
        ),
      }),
    onSuccess: (saved) => {
      setDraft(null)
      setMonthsDraft(null)
      queryClient.setQueryData(['legal-admin'], saved)
    },
  })

  if (me.isPending || query.isPending) {
    return <p className="text-slate-400">{t('admin.legal.loading')}</p>
  }
  if (me.isError || !canRead) {
    return (
      <p role="alert" className="text-sm text-amber-300">
        {t('admin.legal.forbiddenNotice')}
      </p>
    )
  }

  const update = (patch: Partial<LegalData>) => setDraft({ ...data, ...patch })
  const setField = (group: Group, key: string, value: string) =>
    update({ [group]: { ...data[group], [key]: value } } as Partial<LegalData>)
  const setText = (
    page: 'imprint' | 'privacy',
    lang: LegalLanguage,
    key: 'addition' | 'override',
    value: string,
  ) =>
    update({
      [page]: { ...data[page], [lang]: { ...data[page][lang], [key]: value } },
    } as Partial<LegalData>)

  const field = (group: Group, key: string) => (
    <label key={`${group}.${key}`} className="text-xs text-slate-400">
      {t(`admin.legal.fields.${group}.${key}`)}
      <input
        className={input}
        disabled={!canWrite}
        value={(data[group] as Record<string, string | boolean>)[key] as string}
        onChange={(event) => setField(group, key, event.target.value)}
      />
    </label>
  )

  const errorCode =
    save.error instanceof ApiError && save.error.code === 'invalid_request'
      ? 'invalid_request'
      : 'unknown'
  const missing = query.data?.missing ?? []

  return (
    <section className="page-stack">
      <Link className="back-link" to="/settings">
        {t('admin.back')}
      </Link>
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-semibold">{t('admin.legal.title')}</h1>
        <HelpPopover
          className={popoverClass}
          topic={t('admin.legal.title')}
          text={[t('admin.legal.intro'), t('help:settingsMenu.legalMore')].join('\n\n')}
        />
      </div>

      {query.data && !query.data.complete ? (
        <div
          role="alert"
          data-testid="legal-incomplete"
          className="tile-radius border border-amber-400 bg-amber-950/80 p-3 text-sm text-amber-50"
        >
          <p className="font-semibold">{t('admin.legal.incomplete')}</p>
          <p>
            {missing
              .map((key) => t(`admin.legal.fields.${key.split('.')[0]}.${key.split('.')[1]}`))
              .join(', ')}
          </p>
        </div>
      ) : null}
      {query.data?.publicNtfy ? (
        <p
          role="alert"
          data-testid="legal-ntfy-warning"
          className="tile-radius border border-amber-400 bg-amber-950/80 p-3 text-sm text-amber-50"
        >
          {t('admin.legal.publicNtfy')}
        </p>
      ) : null}

      <fieldset className="grid gap-3 panel p-4 sm:grid-cols-2">
        <legend>{t('admin.legal.groups.provider')}</legend>
        {PROVIDER_FIELDS.map((key) => field('provider', key))}
      </fieldset>

      <fieldset className="grid gap-3 panel p-4 sm:grid-cols-2">
        <legend>{t('admin.legal.groups.controller')}</legend>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            checked={data.controller.sameAsProvider}
            disabled={!canWrite}
            type="checkbox"
            onChange={(event) =>
              update({ controller: { ...data.controller, sameAsProvider: event.target.checked } })
            }
          />
          {t('admin.legal.sameAsProvider')}
        </label>
        {data.controller.sameAsProvider
          ? null
          : CONTROLLER_FIELDS.map((key) => field('controller', key))}
      </fieldset>

      <fieldset className="grid gap-3 panel p-4 sm:grid-cols-2">
        <legend>{t('admin.legal.groups.dpo')}</legend>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            checked={data.dpo.appointed}
            disabled={!canWrite}
            type="checkbox"
            onChange={(event) => update({ dpo: { ...data.dpo, appointed: event.target.checked } })}
          />
          {t('admin.legal.dpoAppointed')}
        </label>
        {data.dpo.appointed ? DPO_FIELDS.map((key) => field('dpo', key)) : null}
      </fieldset>

      <fieldset className="grid gap-3 panel p-4 sm:grid-cols-2">
        <legend>{t('admin.legal.groups.authority')}</legend>
        {AUTHORITY_FIELDS.map((key) => field('authority', key))}
      </fieldset>

      <fieldset className="flex flex-col gap-3 panel p-4">
        <legend>{t('admin.legal.groups.retention')}</legend>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          {t('admin.legal.fields.retention.locationMonths')}
          <input
            className={input}
            data-testid="legal-location-retention"
            disabled={!canWrite}
            min={1}
            step={1}
            type="number"
            value={monthsText}
            onChange={(event) => setMonthsDraft(event.target.value)}
          />
        </label>
        {monthsInvalid ? (
          <p role="alert" className="text-sm text-rose-400">
            {t('admin.legal.errors.invalidRetention')}
          </p>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-3 panel p-4">
        <legend>{t('admin.legal.groups.extra')}</legend>
        {data.extra.map((row, index) => (
          <div key={index} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
            <input
              aria-label={t('admin.legal.extraLabel')}
              className={input}
              disabled={!canWrite}
              placeholder={t('admin.legal.extraLabel')}
              value={row.label}
              onChange={(event) =>
                update({
                  extra: data.extra.map((r, i) =>
                    i === index ? { ...r, label: event.target.value } : r,
                  ),
                })
              }
            />
            <input
              aria-label={t('admin.legal.extraValue')}
              className={input}
              disabled={!canWrite}
              placeholder={t('admin.legal.extraValue')}
              value={row.value}
              onChange={(event) =>
                update({
                  extra: data.extra.map((r, i) =>
                    i === index ? { ...r, value: event.target.value } : r,
                  ),
                })
              }
            />
            <button
              className="min-h-11 rounded bg-slate-800 px-3 text-sm"
              disabled={!canWrite}
              type="button"
              onClick={() => update({ extra: data.extra.filter((_, i) => i !== index) })}
            >
              {t('admin.legal.removeRow')}
            </button>
          </div>
        ))}
        {canWrite && data.extra.length < 20 ? (
          <button
            className="min-h-11 w-fit rounded bg-slate-800 px-3 text-sm"
            type="button"
            onClick={() => update({ extra: [...data.extra, { label: '', value: '' }] })}
          >
            {t('admin.legal.addRow')}
          </button>
        ) : null}
      </fieldset>

      {(['imprint', 'privacy'] as const).map((page) => (
        <fieldset key={page} className="flex flex-col gap-3 panel p-4">
          <legend>{t(`admin.legal.texts.${page}`)}</legend>
          <HelpPopover
            className={popoverClass}
            topic={t('admin.legal.texts.imprint')}
            text={t('admin.legal.textsHint')}
          />
          {LEGAL_LANGUAGES.map((lang) => (
            <div key={lang} className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm text-slate-300">
                {t('admin.legal.addition', { lang: lang.toUpperCase() })}
                <textarea
                  className={input}
                  disabled={!canWrite}
                  rows={4}
                  value={data[page][lang].addition}
                  onChange={(event) => setText(page, lang, 'addition', event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm text-slate-300">
                {t('admin.legal.override', { lang: lang.toUpperCase() })}
                <textarea
                  className={input}
                  disabled={!canWrite}
                  rows={4}
                  value={data[page][lang].override}
                  onChange={(event) => setText(page, lang, 'override', event.target.value)}
                />
              </label>
            </div>
          ))}
        </fieldset>
      ))}

      {save.isError ? (
        <p role="alert" className="text-sm text-rose-400">
          {t(`admin.legal.errors.${errorCode}`)}
        </p>
      ) : null}
      {!canWrite ? (
        <p className="text-sm text-amber-300">{t('admin.legal.readOnly')}</p>
      ) : (
        <button
          className="min-h-11 w-fit rounded bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          disabled={save.isPending || monthsInvalid}
          type="button"
          onClick={() => save.mutate(data)}
        >
          {t('admin.legal.save')}
        </button>
      )}

      <div className="flex flex-col gap-3 panel p-4" data-testid="legal-preview">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">{t('admin.legal.preview')}</h2>
          {LEGAL_LANGUAGES.map((lang) => (
            <button
              key={lang}
              aria-pressed={previewLang === lang}
              className="min-h-11 rounded bg-slate-800 px-3 text-sm aria-pressed:bg-accent-600"
              type="button"
              onClick={() => setPreviewLang(lang)}
            >
              {lang.toUpperCase()}
            </button>
          ))}
        </div>
        <HelpPopover
          className={popoverClass}
          topic={t('admin.legal.preview')}
          text={t('admin.legal.previewHint')}
        />
        {preview.data ? (
          <>
            <PreviewDocument document={preview.data.imprint} />
            <PreviewDocument document={preview.data.privacy} />
          </>
        ) : null}
      </div>
    </section>
  )
}
