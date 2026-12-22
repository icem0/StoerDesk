import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  CONSENT_CATEGORIES,
  CONSENT_RENEWAL_MONTHS,
  DEFAULT_CONSENT_REGISTER,
  type ConsentAdminResponse,
  type ConsentPublicResponse,
  type ConsentRegister,
  type ConsentService,
} from '@stoerdesk/shared'

import { useMe, usePermission } from '../auth/usePermission'
import { HelpPopover } from '../components/help-popover'
import { ApiError, apiFetch } from '../lib/api'
import { Link } from 'react-router-dom'

/**
 * The service register of the consent banner (`/admin/consent`, ADR-0084,
 * WP-M58-02): the operator names every third-party system the instance uses.
 * Nothing is built in — the presets are editable starting points and start
 * disabled, so adding one never switches anything on by accident.
 */

const input =
  'w-full rounded bg-slate-950 p-2 text-sm text-slate-100 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'
const popoverClass =
  'flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'

const PRESETS = ['statistics', 'map', 'video', 'chat'] as const
const PRESET_CATEGORY: Record<(typeof PRESETS)[number], ConsentService['category']> = {
  statistics: 'statistics',
  map: 'functional',
  video: 'functional',
  chat: 'functional',
}

function uniqueId(base: string, services: ConsentService[]): string {
  const taken = new Set(services.map((s) => s.id))
  let id = base
  for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`
  return id
}

export function ConsentPage() {
  const { t } = useTranslation('settings')
  const me = useMe()
  const canRead = usePermission('settings.read')
  const canWrite = usePermission('settings.write')
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['consent-admin'],
    queryFn: () => apiFetch<ConsentAdminResponse>('/v1/admin/consent'),
    retry: false,
  })
  const [draft, setDraft] = useState<ConsentRegister | null>(null)
  const data = draft ?? query.data?.data ?? DEFAULT_CONSENT_REGISTER

  const preview = useQuery({
    queryKey: ['consent-preview', query.data?.version],
    queryFn: () => apiFetch<ConsentPublicResponse>('/v1/public/consent?lang=de'),
    enabled: query.isSuccess,
    retry: false,
  })

  const save = useMutation({
    mutationFn: (body: ConsentRegister) =>
      apiFetch<ConsentAdminResponse>('/v1/admin/consent', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    onSuccess: (saved) => {
      setDraft(null)
      queryClient.setQueryData(['consent-admin'], saved)
    },
  })

  if (me.isPending || query.isPending) {
    return <p className="text-slate-400">{t('admin.consent.loading')}</p>
  }
  if (me.isError || !canRead) {
    return (
      <p role="alert" className="text-sm text-amber-300">
        {t('admin.consent.forbiddenNotice')}
      </p>
    )
  }

  const update = (patch: Partial<ConsentRegister>) => setDraft({ ...data, ...patch })
  const patchService = (index: number, patch: Partial<ConsentService>) =>
    update({ services: data.services.map((s, i) => (i === index ? { ...s, ...patch } : s)) })

  const addService = (preset: (typeof PRESETS)[number] | null) => {
    const base = preset ?? 'service'
    const service: ConsentService = {
      id: uniqueId(base, data.services),
      name: preset ? t(`admin.consent.presets.${preset}`) : '',
      category: preset ? PRESET_CATEGORY[preset] : 'functional',
      provider: '',
      purpose: { de: '', en: '' },
      storage: '',
      retention: '',
      privacyUrl: '',
      thirdCountry: false,
      scriptUrl: '',
      enabled: false,
    }
    update({ services: [...data.services, service] })
  }

  const text = (
    index: number,
    key: 'name' | 'provider' | 'storage' | 'retention' | 'privacyUrl' | 'scriptUrl',
  ) => (
    <label className="flex flex-col gap-1 text-sm text-slate-300">
      {t(`admin.consent.fields.${key}`)}
      <input
        className={input}
        disabled={!canWrite}
        value={data.services[index]![key]}
        onChange={(event) => patchService(index, { [key]: event.target.value })}
      />
    </label>
  )

  const errorCode =
    save.error instanceof ApiError && save.error.code === 'invalid_request'
      ? 'invalid_request'
      : 'unknown'
  const required = query.data?.required ?? false

  return (
    <section className="page-stack">
      <Link className="back-link" to="/settings">
        {t('admin.back')}
      </Link>
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-semibold">{t('admin.consent.title')}</h1>
        <HelpPopover
          className={popoverClass}
          topic={t('admin.consent.title')}
          text={[t('admin.consent.intro'), t('help:settingsMenu.consentMore')].join('\n\n')}
        />
      </div>
      <p
        data-testid="consent-state"
        className="panel p-4 text-sm text-slate-200"
      >
        {required ? t('admin.consent.bannerOn') : t('admin.consent.bannerOff')}
      </p>

      <fieldset className="grid gap-3 panel p-4 sm:grid-cols-2">
        <legend>{t('admin.consent.groups.general')}</legend>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            checked={data.forceBanner}
            disabled={!canWrite}
            type="checkbox"
            onChange={(event) => update({ forceBanner: event.target.checked })}
          />
          {t('admin.consent.forceBanner')}
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-300">
          {t('admin.consent.renewalMonths')}
          <input
            className={input}
            disabled={!canWrite}
            max={CONSENT_RENEWAL_MONTHS.max}
            min={CONSENT_RENEWAL_MONTHS.min}
            type="number"
            value={data.renewalMonths}
            onChange={(event) => update({ renewalMonths: Number(event.target.value) })}
          />
        </label>
      </fieldset>

      <fieldset className="flex flex-col gap-3 panel p-4">
        <legend>{t('admin.consent.groups.services')}</legend>
        {data.services.length === 0 ? (
          <p className="text-sm text-slate-400">{t('admin.consent.noServices')}</p>
        ) : null}
        {data.services.map((service, index) => (
          <div
            key={service.id}
            data-testid={`consent-service-${service.id}`}
            className="grid gap-3 panel-inset p-3 sm:grid-cols-2"
          >
            {text(index, 'name')}
            <label className="flex flex-col gap-1 text-sm text-slate-300">
              {t('admin.consent.fields.category')}
              <select
                className={input}
                disabled={!canWrite}
                value={service.category}
                onChange={(event) =>
                  patchService(index, {
                    category: event.target.value as ConsentService['category'],
                  })
                }
              >
                {CONSENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {t(`admin.consent.categories.${category}`)}
                  </option>
                ))}
              </select>
            </label>
            {text(index, 'provider')}
            {text(index, 'storage')}
            {text(index, 'retention')}
            {text(index, 'privacyUrl')}
            {text(index, 'scriptUrl')}
            <HelpPopover
              className={popoverClass}
              topic={t('admin.consent.fields.scriptUrl')}
              text={t('admin.consent.scriptHint')}
            />
            {(['de', 'en'] as const).map((lang) => (
              <label key={lang} className="flex flex-col gap-1 text-sm text-slate-300 sm:col-span-2">
                {t('admin.consent.fields.purpose', { lang: lang.toUpperCase() })}
                <textarea
                  className={input}
                  disabled={!canWrite}
                  rows={2}
                  value={service.purpose[lang]}
                  onChange={(event) =>
                    patchService(index, {
                      purpose: { ...service.purpose, [lang]: event.target.value },
                    })
                  }
                />
              </label>
            ))}
            <label className="flex items-center gap-2 text-sm">
              <input
                checked={service.thirdCountry}
                disabled={!canWrite}
                type="checkbox"
                onChange={(event) => patchService(index, { thirdCountry: event.target.checked })}
              />
              {t('admin.consent.fields.thirdCountry')}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                checked={service.enabled}
                disabled={!canWrite}
                type="checkbox"
                onChange={(event) => patchService(index, { enabled: event.target.checked })}
              />
              {t('admin.consent.fields.enabled')}
            </label>
            {canWrite ? (
              <button
                className="min-h-11 w-fit rounded bg-slate-800 px-3 text-sm"
                type="button"
                onClick={() => update({ services: data.services.filter((_, i) => i !== index) })}
              >
                {t('admin.consent.remove')}
              </button>
            ) : null}
          </div>
        ))}
        {canWrite && data.services.length < 30 ? (
          <div className="flex flex-wrap gap-2">
            <button
              className="min-h-11 rounded bg-slate-800 px-3 text-sm"
              type="button"
              onClick={() => addService(null)}
            >
              {t('admin.consent.add')}
            </button>
            {PRESETS.map((preset) => (
              <button
                key={preset}
                className="min-h-11 rounded bg-slate-800 px-3 text-sm"
                type="button"
                onClick={() => addService(preset)}
              >
                {t('admin.consent.addPreset', { name: t(`admin.consent.presets.${preset}`) })}
              </button>
            ))}
          </div>
        ) : null}
      </fieldset>

      {save.isError ? (
        <p role="alert" className="text-sm text-rose-400">
          {t(`admin.consent.errors.${errorCode}`)}
        </p>
      ) : null}
      {!canWrite ? (
        <p className="text-sm text-amber-300">{t('admin.consent.readOnly')}</p>
      ) : (
        <button
          className="min-h-11 w-fit rounded bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          disabled={save.isPending}
          type="button"
          onClick={() => save.mutate(data)}
        >
          {t('admin.consent.save')}
        </button>
      )}

      <div className="flex flex-col gap-2 panel p-4" data-testid="consent-preview">
        <h2 className="text-lg font-semibold">{t('admin.consent.preview')}</h2>
        <ul className="list-disc pl-5 text-sm text-slate-300">
          {preview.data?.necessary.map((item) => (
            <li key={item.id}>{item.text}</li>
          ))}
          {preview.data?.services.map((service) => (
            <li key={service.id}>
              {service.name}: {service.purpose}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
