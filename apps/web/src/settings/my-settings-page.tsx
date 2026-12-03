import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'

import { ApiError, apiFetch } from '../lib/api'
import { PasswordChangeDialog } from '../auth/password-change-dialog'
import { AdminLayout } from '../components/admin-layout'
import { HelpPopover } from '../components/help-popover'
import { helpTriggerClass } from '../components/help-trigger'

const jsonHeaders = { 'content-type': 'application/json' }

type UserLocale = 'de' | 'en'
type UserTheme = 'auto' | 'light' | 'dark'

interface MySettingsFormValues {
  givenName: string
  familyName: string
  locale: UserLocale
  theme: UserTheme
  /** The own mobile number (ADR-0077); empty clears it. */
  mobilePhone: string
}

/** The characters of a mobile number (`specs/04-oncall.md` §4a.11.2). */
const MOBILE_PHONE_PATTERN = /^[0-9+()/ -]{3,32}$/

const handledErrorCodes = [
  'session_invalid',
  'forbidden',
  'invalid_request',
  'unknown',
] as const

function errorMessage(t: TFunction<'common'>, error: unknown): string {
  const code =
    error instanceof ApiError &&
    error.code !== undefined &&
    (handledErrorCodes as readonly string[]).includes(error.code)
      ? error.code
      : 'unknown'

  return t(`my.errors.${code}`)
}

export function MySettingsPage() {
  const { t } = useTranslation('common')
  const me = useQuery({
    queryKey: ['me'],
    queryFn: () =>
      apiFetch<{
        user: {
          id: string
          email: string
          givenName: string
          familyName: string
          locale: UserLocale
          theme: UserTheme
          mobilePhone?: string | null
        }
      }>('/v1/me'),
    retry: false,
  })

  const [values, setValues] = useState<MySettingsFormValues>({
    givenName: me.data?.user.givenName ?? '',
    familyName: me.data?.user.familyName ?? '',
    locale: me.data?.user.locale ?? 'de',
    theme: me.data?.user.theme ?? 'auto',
    mobilePhone: me.data?.user.mobilePhone ?? '',
  })
  const [mobilePhoneTouched, setMobilePhoneTouched] = useState(false)
  const mobilePhoneValid =
    values.mobilePhone.trim() === '' || MOBILE_PHONE_PATTERN.test(values.mobilePhone.trim())

  const mutation = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {}

      if (values.givenName !== '') {
        body.givenName = values.givenName
      }
      if (values.familyName !== '') {
        body.familyName = values.familyName
      }
      body.locale = values.locale
      body.theme = values.theme
      // The number is written only when the user edited it: a form that was
      // filled before `/me` answered must not clear a stored number.
      if (mobilePhoneTouched) {
        body.mobilePhone = values.mobilePhone.trim() === '' ? null : values.mobilePhone.trim()
      }

      return apiFetch<{ user: { id: string } }>('/v1/users/me', {
        method: 'PATCH',
        headers: jsonHeaders,
        body: JSON.stringify(body),
      })
    },
  })

  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false)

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

  return (
    <AdminLayout>
      <Link
        className="mt-6 inline-block rounded bg-slate-800 px-3 py-2 text-sm transition-colors hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
        to="/settings"
      >
        {t('branding.back')}
      </Link>

      <h1 className="mt-2 text-2xl font-semibold">{t('my.title')}</h1>
      <p className="mt-1 text-sm text-slate-400">
        {t('auth.signedInAs', { email: me.data?.user.email ?? '' })}
      </p>

      {mutation.isError ? (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {errorMessage(t, mutation.error)}
        </p>
      ) : null}

      <form
        className="mt-6 flex flex-col gap-3 rounded border border-slate-700 bg-slate-900 p-4"
        onSubmit={(event) => {
          event.preventDefault()
          mutation.mutate()
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          {t('my.fields.givenName')}
          <input
            className="rounded bg-slate-950 p-2 text-slate-100"
            type="text"
            maxLength={64}
            value={values.givenName}
            onChange={(event) =>
              setValues({ ...values, givenName: event.target.value.trim() })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('my.fields.familyName')}
          <input
            className="rounded bg-slate-950 p-2 text-slate-100"
            type="text"
            maxLength={64}
            value={values.familyName}
            onChange={(event) =>
              setValues({ ...values, familyName: event.target.value.trim() })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="flex items-center gap-1">
            {t('my.fields.mobilePhone')}
            <HelpPopover
              className={helpTriggerClass}
              label={t('help:triggerFor', { name: t('my.fields.mobilePhone') })}
              text={t('my.mobilePhoneHelp')}
            />
          </span>
          <input
            aria-invalid={!mobilePhoneValid}
            autoComplete="tel"
            className="rounded bg-slate-950 p-2 text-slate-100"
            inputMode="tel"
            maxLength={32}
            name="mobilePhone"
            placeholder={t('my.mobilePhonePlaceholder')}
            type="tel"
            value={values.mobilePhone}
            onChange={(event) => {
              setMobilePhoneTouched(true)
              setValues({ ...values, mobilePhone: event.target.value })
            }}
          />
          {mobilePhoneValid ? null : (
            <span className="text-xs text-red-400" role="alert">
              {t('my.mobilePhoneInvalid')}
            </span>
          )}
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('my.fields.locale')}
          <select
            className="rounded bg-slate-950 p-2 text-slate-100"
            value={values.locale}
            onChange={(event) =>
              setValues({ ...values, locale: event.target.value as UserLocale })}
          >
            <option value="de">{t('my.locales.de')}</option>
            <option value="en">{t('my.locales.en')}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('my.fields.theme')}
          <select
            className="rounded bg-slate-950 p-2 text-slate-100"
            name="theme"
            value={values.theme}
            onChange={(event) =>
              setValues({ ...values, theme: event.target.value as UserTheme })}
          >
            <option value="auto">{t('my.themeValues.auto')}</option>
            <option value="light">{t('my.themeValues.light')}</option>
            <option value="dark">{t('my.themeValues.dark')}</option>
          </select>
        </label>
        <div className="flex gap-2">
          <button
            className="rounded border border-slate-600 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
            onClick={() => setPasswordDialogOpen(true)}
            type="button"
          >
            {t('auth.changePassword.title')}
          </button>
          <button
            className="rounded bg-accent-700 px-4 py-2 font-medium text-white disabled:opacity-50"
            type="submit"
            disabled={mutation.isPending || !mobilePhoneValid}
          >
            {t('my.save')}
          </button>
          {mutation.isSuccess ? (
            <p className="mt-1 text-sm text-emerald-400">{t('my.saved')}</p>
          ) : null}
        </div>
      </form>

      <PasswordChangeDialog
        open={passwordDialogOpen}
        onClose={() => setPasswordDialogOpen(false)}
        onChange={() => {
          void me.refetch()
        }}
      />
    </AdminLayout>
  )
}
