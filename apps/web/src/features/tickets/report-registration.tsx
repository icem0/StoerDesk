import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { qrRegisterRequestSchema, type ContactMatchState } from '@stoerdesk/shared'

import { ApiError, apiFetch } from '../../lib/api'
import { HelpPopover } from '../../components/help-popover'
import { helpTriggerClass } from '../../components/help-trigger'

/**
 * The registration after the report (ADR-0082 §1, §2, WP-M57-01): the reporter
 * ticked „Konto anlegen“ in the form; after the report this short form follows,
 * prefilled from the report. The server links the account to the object of the
 * QR code in the same step.
 */

const input =
  'w-full rounded bg-slate-950 p-2 text-sm text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400'

/** Splits a full name at the last space: „Erika Maria Muster“ → „Erika Maria“ / „Muster“. */
function splitName(name: string): { givenName: string; familyName: string } {
  const trimmed = name.trim().replace(/\s+/g, ' ')
  const index = trimmed.lastIndexOf(' ')
  return index < 0
    ? { givenName: '', familyName: trimmed }
    : { givenName: trimmed.slice(0, index), familyName: trimmed.slice(index + 1) }
}

export function ReportRegistration({
  qrToken,
  prefill,
}: {
  qrToken: string
  prefill: { name: string; email: string; phone?: string }
}) {
  const { t } = useTranslation('ticket')
  const initial = splitName(prefill.name)
  const [givenName, setGivenName] = useState(initial.givenName)
  const [familyName, setFamilyName] = useState(initial.familyName)
  const [email, setEmail] = useState(prefill.email)
  const [phone, setPhone] = useState(prefill.phone ?? '')
  const [declined, setDeclined] = useState(false)
  const [password, setPassword] = useState('')
  const [privacyRead, setPrivacyRead] = useState(false)
  const [invalid, setInvalid] = useState<string[]>([])

  const register = useMutation({
    mutationFn: () =>
      apiFetch<{ status: string; ansprechpartner?: ContactMatchState }>(
        `/v1/public/m/${encodeURIComponent(qrToken)}/register`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            givenName,
            familyName,
            email,
            password,
            privacyAccepted: true,
            phone: phone.trim() || undefined,
          }),
        },
      ),
  })

  // ADR-0082 §4, §5: someone else is stored as the Ansprechpartner — the
  // reporter may propose himself; the office decides.
  const propose = useMutation({
    mutationFn: () =>
      apiFetch<unknown>(`/v1/public/m/${encodeURIComponent(qrToken)}/contact-request`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ givenName, familyName, email, phone: phone.trim() || undefined }),
      }),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = qrRegisterRequestSchema.safeParse({
      givenName,
      familyName,
      email,
      password,
      privacyAccepted: privacyRead,
    })
    const fields = parsed.success
      ? []
      : parsed.error.issues.map((issue) =>
          issue.path[0] === 'privacyAccepted' ? 'privacy' : String(issue.path[0]),
        )
    setInvalid(fields)
    if (fields.length === 0) register.mutate()
  }

  if (register.isSuccess) {
    const other = register.data?.ansprechpartner === 'other'
    return (
      <div className="flex flex-col gap-3">
        <section
          className="flex flex-col gap-2 rounded border border-emerald-700 bg-emerald-950/60 p-4"
          data-testid="report-registration-sent"
        >
          <h2 className="font-semibold">{t('report.registration.sentTitle')}</h2>
          <p className="text-sm">{t('report.registration.sent', { email })}</p>
        </section>
        {other && !declined ? (
          <section
            className="flex flex-col gap-2 rounded border border-amber-600 p-4"
            data-testid="report-registration-ansprechpartner"
          >
            {propose.isSuccess ? (
              <p className="text-sm">{t('report.registration.proposed')}</p>
            ) : (
              <>
                <p className="text-sm">{t('report.registration.otherContact')}</p>
                {propose.isError ? (
                  <p role="alert" className="text-sm text-rose-400">
                    {t('report.registration.errors.unknown')}
                  </p>
                ) : null}
                <div className="flex gap-2">
                  <button
                    className="min-h-11 flex-1 rounded bg-accent-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
                    disabled={propose.isPending}
                    type="button"
                    onClick={() => propose.mutate()}
                  >
                    {t('report.registration.yesNewContact')}
                  </button>
                  <button
                    className="min-h-11 flex-1 rounded border border-slate-600 px-3 py-2 text-sm"
                    type="button"
                    onClick={() => setDeclined(true)}
                  >
                    {t('report.registration.noNewContact')}
                  </button>
                </div>
              </>
            )}
          </section>
        ) : null}
      </div>
    )
  }

  const knownCode = register.error instanceof ApiError ? register.error.code : undefined
  const errorCode =
    knownCode === 'registration_unavailable' || knownCode === 'legal_incomplete'
      ? knownCode
      : 'unknown'

  return (
    <form
      className="flex flex-col gap-3 rounded border border-slate-700 p-4"
      onSubmit={submit}
      data-testid="report-registration"
    >
      <div className="flex items-center gap-1">
        <h2 className="font-semibold">{t('report.registration.title')}</h2>
        <HelpPopover
          className={helpTriggerClass}
          label={t('help:triggerFor', { name: t('report.registration.title') })}
          text={t('report.registration.intro')}
        />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs text-slate-400">
          {t('report.registration.givenName')}
          <input
            className={input}
            autoComplete="given-name"
            value={givenName}
            onChange={(e) => setGivenName(e.target.value)}
          />
        </label>
        <label className="text-xs text-slate-400">
          {t('report.registration.familyName')}
          <input
            className={input}
            autoComplete="family-name"
            value={familyName}
            onChange={(e) => setFamilyName(e.target.value)}
          />
        </label>
      </div>
      <label className="text-xs text-slate-400">
        {t('report.registration.email')}
        <input
          className={input}
          name="email"
          autoComplete="username"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="text-xs text-slate-400">
        {t('report.registration.phone')}
        <input
          className={input}
          autoComplete="tel"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </label>
      <label className="text-xs text-slate-400">
        {t('report.registration.password')}
        <input
          className={input}
          name="password"
          autoComplete="new-password"
          type="password"
          required
          minLength={12}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input
          className="mt-1"
          type="checkbox"
          checked={privacyRead}
          onChange={(e) => setPrivacyRead(e.target.checked)}
        />
        <span>
          {t('report.registration.privacy')}{' '}
          <Link className="text-accent-300 underline" target="_blank" to="/datenschutz">
            {t('report.registration.privacyLink')}
          </Link>
        </span>
      </label>
      {invalid.length > 0 ? (
        <p role="alert" className="text-sm text-rose-400">
          {invalid.map((field) => t(`report.registration.invalid.${field}`)).join(' ')}
        </p>
      ) : null}
      {register.isError ? (
        <p role="alert" className="text-sm text-rose-400">
          {t(`report.registration.errors.${errorCode}`)}
        </p>
      ) : null}
      <button
        className="min-h-11 rounded bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-700 disabled:opacity-60"
        disabled={register.isPending}
        type="submit"
      >
        {t('report.registration.submit')}
      </button>
    </form>
  )
}
