import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'

import { useMe, usePermission } from '../auth/usePermission'
import { ApiError, apiFetch } from '../lib/api'

import type {
  BackgroundGradient,
  BrandingResponse,
  HistorySortDirection,
  UpdateBrandingRequest,
} from '@stoerdesk/shared'
import { DEFAULT_ACCENT_COLOR, DEFAULT_HISTORY_SORT_DIRECTION } from '@stoerdesk/shared'
import { AdminLayout } from '../components/admin-layout'
import { HelpPopover } from '../components/help-popover'
import { helpTriggerClass } from '../components/help-trigger'

/**
 * Administration page for the public branding (WP-M2-30). An administrator
 * configures the company name and an optional company logo that is shown next
 * to the name in the shell header (WP-M2-31, WP-M4-09). The logo travels as a
 * base64 data URL inside the `branding` settings row, so every branded view
 * (header, PDF, e-mail) can render it without an extra round trip.
 *
 * Since WP-M14-149e the page also carries the colour of the internal comment,
 * and since WP-M16-02 the **accent colour of the interface** (ADR-0036): both
 * are values of the instance under „Darstellung“, and one save writes the whole
 * row. Since WP-M16-06 each colour also has a **colour picker** beside its hex
 * field: the browser picker of `input type="color"` writes the picked tone into
 * the same state as the hex field, so the colour that was changed last is the
 * colour that is saved. The shell reads the accent colour from the branding
 * request and paints the active menu entry, the links of the settings menu, the
 * focus ring and the unread badge with it.
 */

const handledErrorCodes = ['session_invalid', 'forbidden', 'invalid_request'] as const

const jsonHeaders = { 'content-type': 'application/json' }

/** At most 500 kB of logo payload (mirrors the server cap). */
const MAX_LOGO_BYTES = 500 * 1024

/** A colour of the form `#rrggbb` — the value of the internal comment. */
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

/** The default colour of the internal comment: a dark red (ADR-0034). */
const DEFAULT_INTERNAL_COMMENT_COLOR = '#7f1d1d'

/** At most 200 kB of app icon payload (mirrors the server cap, WP-M54-03). */
const MAX_ICON_BYTES = 200 * 1024

/** The gradient kinds offered under „Darstellung“ (WP-M54-03). */
const GRADIENTS: BackgroundGradient[] = ['none', 'linear', 'radial']

/** One section of the page: a heading over a group of fields (WP-M54-03). */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 panel p-3 sm:p-4">
      <legend className="px-1 text-base font-semibold">{title}</legend>
      {children}
    </fieldset>
  )
}

/**
 * One colour of the page (WP-M54-03): the hex field and the picker stand in one
 * row with a swatch — the picker is 44 px, so a thumb hits it on a phone. Both
 * write the same state, the value changed last is the value that is saved
 * (WP-M16-06). `allowEmpty` offers „Zurücksetzen“ for an optional colour.
 */
function ColorField(props: {
  name: string
  label: string
  pickerLabel: string
  help: string
  value: string
  fallback: string
  disabled: boolean
  error: string | null
  testId?: string
  onChange: (value: string) => void
  onReset?: () => void
  resetLabel?: string
}) {
  const { t } = useTranslation('common')
  const shown = props.value === '' ? props.fallback : props.value

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          {props.label}
          <input
            name={props.name}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="rounded bg-slate-950 p-2 font-mono text-slate-100"
            value={props.value}
            placeholder={props.fallback}
            disabled={props.disabled}
            onChange={(event) => props.onChange(event.target.value.trim())}
          />
        </label>
        <input
          aria-label={props.pickerLabel}
          name={`${props.name}Picker`}
          type="color"
          className="h-11 w-11 shrink-0 cursor-pointer rounded border border-slate-700 bg-transparent"
          value={HEX_COLOR.test(shown) ? shown : props.fallback}
          disabled={props.disabled}
          onChange={(event) => props.onChange(event.target.value)}
        />
        <span
          aria-hidden="true"
          className="h-11 w-11 shrink-0 rounded border border-slate-700"
          style={{ backgroundColor: HEX_COLOR.test(shown) ? shown : props.fallback }}
          data-testid={props.testId}
        />
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: props.pickerLabel })}
          text={`${props.help} ${t('branding.hintPicker')}`}
        />
      </div>
      {props.onReset !== undefined && props.value !== '' ? (
        <button
          type="button"
          className="self-start rounded px-2 py-1 text-xs text-slate-300 underline"
          disabled={props.disabled}
          onClick={props.onReset}
        >
          {props.resetLabel}
        </button>
      ) : null}
      {props.error !== null ? (
        <p role="alert" className="text-xs text-rose-400">{props.error}</p>
      ) : null}
    </div>
  )
}

/** Reads an image file as a data URL after the type and size checks. */
function pickImage(
  file: File | null,
  types: string[],
  maxBytes: number,
  onValue: (value: string | null) => void,
  onError: () => void,
) {
  if (file === null) {
    onValue(null)
    return
  }
  if (!types.includes(file.type) || file.size > maxBytes) {
    onError()
    onValue(null)
    return
  }
  void readAsDataUrl(file).then(onValue)
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function errorMessage(t: TFunction<'common'>, error: unknown): string {
  const code =
    error instanceof ApiError &&
    error.code !== undefined &&
    (handledErrorCodes as readonly string[]).includes(error.code)
      ? error.code
      : 'unknown'

  const fields =
    error instanceof ApiError && error.params && Array.isArray(error.params.fields)
      ? (error.params.fields as string[])
      : []

  if (code === 'invalid_request' && fields.includes('icon')) {
    return t('branding.errors.iconInvalid')
  }

  if (code === 'invalid_request' && fields.includes('logo')) {
    return t('branding.errors.logoInvalid')
  }

  return t(`branding.errors.${code}`)
}

export function BrandingPage() {
  const { t } = useTranslation('common')
  const me = useMe()
  const mayWrite = usePermission('settings.write')
  const queryClient = useQueryClient()
  const [saved, setSaved] = useState(false)
  const [titleEnabled, setTitleEnabled] = useState<boolean | null>(null)
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null)
  const [logoError, setLogoError] = useState<string | null>(null)
  const [iconDataUrl, setIconDataUrl] = useState<string | null>(null)
  const [iconError, setIconError] = useState<string | null>(null)
  const [color, setColor] = useState<string | null>(null)
  const [accent, setAccent] = useState<string | null>(null)
  const [background, setBackground] = useState<string | null>(null)
  const [gradient, setGradient] = useState<BackgroundGradient | null>(null)
  const [gradientColor, setGradientColor] = useState<string | null>(null)
  const [panel, setPanel] = useState<string | null>(null)
  const [colorErrors, setColorErrors] = useState<Record<string, string>>({})
  const [historySortDirection, setHistorySortDirection] = useState<HistorySortDirection | null>(null)

  const branding = useQuery({
    queryKey: ['branding'],
    queryFn: () => apiFetch<BrandingResponse>('/v1/settings/branding'),
    retry: false,
  })

  const data = branding.data
  const currentLogo = data?.logo ?? ''
  const currentIcon = data?.icon ?? ''
  const currentColor = color ?? data?.internalCommentColor ?? DEFAULT_INTERNAL_COMMENT_COLOR
  const currentAccent = accent ?? data?.accentColor ?? DEFAULT_ACCENT_COLOR
  const currentBackground = background ?? data?.backgroundColor ?? ''
  const currentGradient = gradient ?? data?.backgroundGradient ?? 'none'
  const currentGradientColor = gradientColor ?? data?.gradientColor ?? ''
  const currentPanel = panel ?? data?.panelColor ?? ''
  const currentHistorySortDirection =
    historySortDirection ?? data?.historySortDirection ?? DEFAULT_HISTORY_SORT_DIRECTION
  const shownLogo = logoDataUrl ?? currentLogo
  const shownIcon = iconDataUrl ?? currentIcon

  const mutation = useMutation({
    mutationFn: (body: UpdateBrandingRequest) =>
      apiFetch<BrandingResponse>('/v1/settings/branding', {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['branding'] })
      setSaved(true)
      setTitleEnabled(null)
      setLogoDataUrl(null)
      setLogoError(null)
      setIconDataUrl(null)
      setIconError(null)
      setAccent(null)
      setBackground(null)
      setGradient(null)
      setGradientColor(null)
      setPanel(null)
      setColorErrors({})
      setHistorySortDirection(null)
    },
  })

  if (me.isPending) {
    return <p>{t('auth.loading')}</p>
  }

  if (me.isError) {
    return (
      <p role="alert" className="mt-4 text-sm text-red-400">
        {t('auth.errors.session_invalid')}
      </p>
    )
  }

  const disabled = !mayWrite || mutation.isPending
  const previewStyle = {
    '--brand-accent': HEX_COLOR.test(currentAccent) ? currentAccent : DEFAULT_ACCENT_COLOR,
    ...(HEX_COLOR.test(currentBackground) ? { '--brand-bg': currentBackground } : {}),
    ...(HEX_COLOR.test(currentGradientColor) ? { '--brand-gradient': currentGradientColor } : {}),
    ...(HEX_COLOR.test(currentPanel)
      ? { '--brand-panel': currentPanel, '--panel-tint': '14%', '--panel-border-tint': '55%' }
      : {}),
  } as CSSProperties

  return (
    <AdminLayout>
      <Link
        className="mt-6 inline-block rounded bg-slate-800 px-3 py-2 text-sm transition-colors hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        to="/settings"
      >
        {t('branding.back')}
      </Link>

      <div className="mt-2 flex items-center gap-1">
        <h1 className="text-2xl font-semibold">{t('branding.title')}</h1>
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: t('branding.title') })}
          text={t('branding.hint')}
        />
      </div>

      {branding.isError ? (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {errorMessage(t, branding.error)}
        </p>
      ) : null}

      {saved ? <p className="mt-4 text-sm text-emerald-400">{t('branding.saved')}</p> : null}

      <form
        className="mt-6 flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)

          // A colour that is no hex value never leaves the browser; an optional
          // colour may stay empty.
          const errors: Record<string, string> = {}
          const invalid = t('branding.errors.colorInvalid')
          if (!HEX_COLOR.test(currentColor)) errors.internalCommentColor = invalid
          if (!HEX_COLOR.test(currentAccent)) errors.accentColor = invalid
          if (currentBackground !== '' && !HEX_COLOR.test(currentBackground)) errors.backgroundColor = invalid
          if (currentGradientColor !== '' && !HEX_COLOR.test(currentGradientColor)) errors.gradientColor = invalid
          if (currentPanel !== '' && !HEX_COLOR.test(currentPanel)) errors.panelColor = invalid
          setColorErrors(errors)
          if (Object.keys(errors).length > 0) {
            return
          }

          mutation.mutate({
            companyName: String(form.get('companyName') ?? ''),
            titleEnabled: form.get('titleEnabled') === 'on',
            logo: shownLogo,
            internalCommentColor: currentColor,
            accentColor: currentAccent,
            historySortDirection: currentHistorySortDirection,
            icon: shownIcon,
            backgroundColor: currentBackground,
            backgroundGradient: currentGradient,
            gradientColor: currentGradientColor,
            panelColor: currentPanel,
          })
        }}
      >
        {/* Marke: name, logo and the app icon of the instance. */}
        <Section title={t('branding.section.brand')}>
          <label className="flex flex-col gap-1 text-sm">
            {t('branding.field.companyName')}
            <input
              name="companyName"
              className="rounded bg-slate-950 p-2 text-slate-100"
              defaultValue={data?.companyName ?? ''}
              disabled={!mayWrite}
            />
          </label>

          <div className="flex items-end gap-1">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
              {t('branding.field.logo')}
              <input
                accept="image/jpeg,image/png"
                className="text-sm file:mr-2 file:min-h-11 file:rounded file:border-0 file:bg-slate-700 file:px-3 file:text-slate-100"
                disabled={disabled}
                onChange={(event) => {
                  setLogoError(null)
                  pickImage(
                    event.target.files?.[0] ?? null,
                    ['image/jpeg', 'image/png'],
                    MAX_LOGO_BYTES,
                    setLogoDataUrl,
                    () => setLogoError(t('branding.errors.logoInvalid')),
                  )
                }}
                type="file"
              />
            </label>
            <HelpPopover
              className={helpTriggerClass}
              label={t('help:triggerFor', { name: t('branding.field.logo') })}
              text={t('branding.hintLogo')}
            />
          </div>
          {shownLogo !== '' ? (
            <div className="flex items-center gap-2">
              <img
                src={shownLogo}
                alt={t('branding.field.logo')}
                className={`h-10 w-auto rounded border bg-slate-800 ${logoDataUrl ? 'border-sky-500' : 'border-slate-700'}`}
              />
              <button
                type="button"
                disabled={disabled}
                className="min-h-11 rounded bg-slate-700 px-3 text-xs text-slate-200 hover:bg-slate-600 disabled:opacity-50"
                onClick={() => {
                  setLogoError(null)
                  setLogoDataUrl('')
                }}
              >
                {t('branding.logoRemove')}
              </button>
            </div>
          ) : null}
          {logoError !== null ? <p role="alert" className="text-xs text-rose-400">{logoError}</p> : null}

          <div className="flex items-end gap-1">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
              {t('branding.field.icon')}
              <input
                accept="image/png"
                className="text-sm file:mr-2 file:min-h-11 file:rounded file:border-0 file:bg-slate-700 file:px-3 file:text-slate-100"
                disabled={disabled}
                onChange={(event) => {
                  setIconError(null)
                  pickImage(
                    event.target.files?.[0] ?? null,
                    ['image/png'],
                    MAX_ICON_BYTES,
                    setIconDataUrl,
                    () => setIconError(t('branding.errors.iconInvalid')),
                  )
                }}
                type="file"
              />
            </label>
            <HelpPopover
              className={helpTriggerClass}
              label={t('help:triggerFor', { name: t('branding.field.icon') })}
              text={t('branding.hintIcon')}
            />
          </div>
          {shownIcon !== '' ? (
            <div className="flex items-center gap-2">
              <img
                src={shownIcon}
                alt={t('branding.field.icon')}
                className="h-11 w-11 rounded-lg border border-slate-700 bg-slate-800 object-cover"
              />
              <button
                type="button"
                disabled={disabled}
                className="min-h-11 rounded bg-slate-700 px-3 text-xs text-slate-200 hover:bg-slate-600 disabled:opacity-50"
                onClick={() => {
                  setIconError(null)
                  setIconDataUrl('')
                }}
              >
                {t('branding.iconRemove')}
              </button>
            </div>
          ) : null}
          {iconError !== null ? <p role="alert" className="text-xs text-rose-400">{iconError}</p> : null}
        </Section>

        {/* Farben: accent, background and gradient, with a live preview. */}
        <Section title={t('branding.section.colors')}>
          <ColorField
            name="accentColor"
            label={t('branding.field.accentColor')}
            pickerLabel={t('branding.picker.accentColor')}
            help={t('branding.hintAccentColor')}
            value={currentAccent}
            fallback={DEFAULT_ACCENT_COLOR}
            disabled={!mayWrite}
            error={colorErrors.accentColor ?? null}
            testId="branding-accent-swatch"
            onChange={setAccent}
          />
          <ColorField
            name="backgroundColor"
            label={t('branding.field.backgroundColor')}
            pickerLabel={t('branding.picker.backgroundColor')}
            help={t('branding.hintBackgroundColor')}
            value={currentBackground}
            fallback="#020617"
            disabled={!mayWrite}
            error={colorErrors.backgroundColor ?? null}
            onChange={setBackground}
            onReset={() => setBackground('')}
            resetLabel={t('branding.reset')}
          />
          <div className="flex items-end gap-1">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
              {t('branding.field.backgroundGradient')}
              <select
                name="backgroundGradient"
                className="min-h-11 rounded bg-slate-950 p-2 text-slate-100"
                value={currentGradient}
                disabled={!mayWrite}
                onChange={(event) => setGradient(event.target.value as BackgroundGradient)}
              >
                {GRADIENTS.map((kind) => (
                  <option key={kind} value={kind}>
                    {t(`branding.gradient.${kind}`)}
                  </option>
                ))}
              </select>
            </label>
            <HelpPopover
              className={helpTriggerClass}
              label={t('help:triggerFor', { name: t('branding.field.backgroundGradient') })}
              text={t('branding.hintBackgroundGradient')}
            />
          </div>
          {currentGradient !== 'none' ? (
            <ColorField
              name="gradientColor"
              label={t('branding.field.gradientColor')}
              pickerLabel={t('branding.picker.gradientColor')}
              help={t('branding.hintGradientColor')}
              value={currentGradientColor}
              fallback={HEX_COLOR.test(currentAccent) ? currentAccent : DEFAULT_ACCENT_COLOR}
              disabled={!mayWrite}
              error={colorErrors.gradientColor ?? null}
              onChange={setGradientColor}
              onReset={() => setGradientColor('')}
              resetLabel={t('branding.reset')}
            />
          ) : null}
          <ColorField
            name="panelColor"
            label={t('branding.field.panelColor')}
            pickerLabel={t('branding.picker.panelColor')}
            help={t('branding.hintPanelColor')}
            value={currentPanel}
            fallback="#334155"
            disabled={!mayWrite}
            error={colorErrors.panelColor ?? null}
            onChange={setPanel}
            onReset={() => setPanel('')}
            resetLabel={t('branding.reset')}
          />

          <p className="text-sm text-slate-300">{t('branding.preview')}</p>
          <div className="grid grid-cols-2 gap-2" data-testid="branding-preview">
            {(['dark', 'light'] as const).map((theme) => (
              <div
                key={theme}
                className={`theme-${theme} shell-bg shell-gradient-${currentGradient} flex h-24 flex-col justify-between rounded-lg border border-slate-700 p-2 text-slate-100`}
                style={previewStyle}
              >
                <span className="text-xs">{t(`branding.previewTheme.${theme}`)}</span>
                <span className="self-start rounded bg-accent-600/10 px-2 py-1 text-xs text-accent-300">
                  {t('app.nav.tickets')}
                </span>
                <span className="panel px-2 py-0.5 text-2xs">{t('branding.field.panelColor')}</span>
              </div>
            ))}
          </div>
        </Section>

        {/* Ticketansicht: the title switch, the internal comment and the history. */}
        <Section title={t('branding.section.ticket')}>
          <div className="flex items-center gap-1">
            <label className="flex min-h-11 flex-1 items-center gap-2 text-sm">
              <input
                name="titleEnabled"
                className="h-5 w-5"
                checked={titleEnabled ?? data?.titleEnabled === true}
                disabled={!mayWrite}
                onChange={(event) => setTitleEnabled(event.target.checked)}
                type="checkbox"
              />
              {t('branding.field.titleEnabled')}
            </label>
            <HelpPopover
              className={helpTriggerClass}
              label={t('help:triggerFor', { name: t('branding.field.titleEnabled') })}
              text={t('branding.hintTitleEnabled')}
            />
          </div>

          <ColorField
            name="internalCommentColor"
            label={t('branding.field.internalCommentColor')}
            pickerLabel={t('branding.picker.internalCommentColor')}
            help={t('branding.hintInternalCommentColor')}
            value={currentColor}
            fallback={DEFAULT_INTERNAL_COMMENT_COLOR}
            disabled={!mayWrite}
            error={colorErrors.internalCommentColor ?? null}
            testId="branding-color-swatch"
            onChange={setColor}
          />

          <div className="flex items-center gap-1">
            <label className="flex min-h-11 flex-1 items-center gap-2 text-sm">
              <input
                name="historySortDirection"
                className="h-5 w-5"
                checked={currentHistorySortDirection === 'desc'}
                disabled={disabled}
                onChange={(event) => setHistorySortDirection(event.target.checked ? 'desc' : 'asc')}
                type="checkbox"
              />
              {t('branding.field.historySortDirection')}
            </label>
            <HelpPopover
              className={helpTriggerClass}
              label={t('help:triggerFor', { name: t('branding.field.historySortDirection') })}
              text={t('branding.hintHistorySortDirection')}
            />
          </div>
        </Section>

        {mutation.isError ? (
          <p role="alert" className="text-sm text-red-400">
            {errorMessage(t, mutation.error)}
          </p>
        ) : null}

        {/* The save stays in reach of the thumb on a phone (WP-M54-03). */}
        <div className="sticky bottom-0 -mx-3 border-t border-slate-800 bg-slate-950/90 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
          <button
            className="min-h-11 w-full rounded bg-accent-600 px-4 py-2 font-medium text-white disabled:opacity-50 sm:w-auto"
            disabled={disabled}
            type="submit"
          >
            {t('branding.save')}
          </button>
        </div>
      </form>
    </AdminLayout>
  )
}
