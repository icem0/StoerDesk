import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  altchaVerificationSchema,
  type AltchaVerification,
} from '@stoerdesk/shared'
import type { MeResponse } from '@stoerdesk/shared'
// The JSX types of the Altcha web component (`<altcha-widget>`).
import type {} from 'altcha/types/react'

import { ApiError, apiFetch } from '../../lib/api'

/**
 * The sign in of the customer portal (`specs/19-customer-portal.md` §19.3,
 * §19.4, ADR-0054): the three tabs „Anmelden“, „Registrieren“ und „Passwort
 * vergessen“.
 *
 * The page lies outside the shell of the app — a customer never sees the menu
 * of the office. The registration exists only when the instance has a mailbox;
 * the page asks the server before it offers the tab.
 *
 * ADR-0081: the two write tabs carry the hidden honeypot of the report form and
 * answer `400 captcha_required` the same way — the Altcha widget only appears
 * after the server asked for a proof of work, a human never sees it.
 */

type Tab = 'login' | 'register' | 'reset'

/** The tab of the link — the default is the sign in. */
function tabOf(value: string | null): Tab {
  return value === 'register' || value === 'reset' ? value : 'login'
}

const jsonHeaders = { 'content-type': 'application/json' }

/**
 * The challenge of the API (`apps/api/src/tickets/altcha.ts`) in the `altcha-lib`
 * v1 format: the widget of the page solves it and answers with the solved payload.
 */
type AltchaChallenge = {
  algorithm: string
  challenge: string
  salt: string
  signature: string
  maxnumber?: number
}

/**
 * Decodes the solved proof of work of the widget into the flat payload of
 * `altchaVerificationSchema` — the same envelope the report form sends.
 */
function verificationOf(payload: string): AltchaVerification | undefined {
  let decoded: unknown

  try {
    decoded = JSON.parse(atob(payload))
  } catch {
    return undefined
  }

  if (typeof decoded !== 'object' || decoded === null) {
    return undefined
  }

  const candidate = decoded as Record<string, unknown>
  const parsed = altchaVerificationSchema.safeParse({
    algorithm: candidate.algorithm,
    challenge: candidate.challenge,
    salt: candidate.salt,
    signature: candidate.signature,
    number: candidate.number,
  })

  return parsed.success ? parsed.data : undefined
}

interface Availability {
  available: boolean
}

/**
 * The Altcha widget of the portal (ADR-0081): the third-party web component the
 * public report form uses as well. It is loaded **only** after the server answered
 * `400 captcha_required`, so a human never downloads it.
 */
function AltchaCaptcha({
  challenge,
  onVerified,
}: {
  challenge: AltchaChallenge
  onVerified: (verification: AltchaVerification) => void
}) {
  const { t, i18n } = useTranslation('customer')
  const widgetRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const widget = widgetRef.current

    if (widget === null) {
      return undefined
    }

    const language = i18n.language === 'en' ? 'en' : 'de'

    void import('altcha').catch(() => undefined)

    if (language === 'en') {
      void import('altcha/i18n/en').catch(() => undefined)
    } else {
      void import('altcha/i18n/de').catch(() => undefined)
    }

    widget.setAttribute('challenge', JSON.stringify(challenge))
    widget.setAttribute('language', language)

    const handleVerified = (event: Event) => {
      const detail = (event as CustomEvent<{ payload?: string }>).detail
      const verification =
        typeof detail?.payload === 'string' ? verificationOf(detail.payload) : undefined

      if (verification !== undefined) {
        onVerified(verification)
      }
    }

    widget.addEventListener('verified', handleVerified)

    return () => {
      widget.removeEventListener('verified', handleVerified)
    }
  }, [challenge, i18n.language, onVerified])

  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm">{t('auth.captcha.hint')}</p>
      <div className="min-h-11">
        <altcha-widget ref={widgetRef} />
      </div>
    </div>
  )
}

export function PortalAuthPage() {
  const { t } = useTranslation('customer')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  // The link of the login page of the homepage opens the registration
  // directly (§19.3): `/portal/auth?tab=register`.
  const [tab, setTab] = useState<Tab>(tabOf(searchParams.get('tab')))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [givenName, setGivenName] = useState('')
  const [familyName, setFamilyName] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  /** ADR-0081: the honeypot is invisible for a human, a bot fills it. */
  const [website, setWebsite] = useState('')
  /** The last solved proof of work, sent with the next attempt. */
  const [verification, setVerification] = useState<AltchaVerification | undefined>(undefined)
  /** The challenge of the API — it exists only after `400 captcha_required`. */
  const [challenge, setChallenge] = useState<AltchaChallenge | null>(null)

  /** ADR-0081: the challenge is fetched after that answer, never before. */
  const requestChallenge = useCallback(
    async () => {
      try {
        setChallenge(
          await apiFetch<AltchaChallenge>('/v1/public/altcha/challenge', { method: 'POST' }),
        )
      } catch {
        setChallenge(null)
      }
    },
    [],
  )

  const availability = useQuery({
    queryKey: ['customer', 'registration'],
    queryFn: () => apiFetch<Availability>('/v1/public/auth/registration'),
    retry: false,
  })

  const login = useMutation({
    mutationFn: () =>
      apiFetch<MeResponse>('/v1/auth/login', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ email, password }),
      }),
    onSuccess: (me) => {
      queryClient.setQueryData(['me'], me)
      void queryClient.invalidateQueries({ queryKey: ['me'] })
      navigate('/portal')
    },
    onError: (known: unknown) => {
      setError(known instanceof ApiError ? (known.code ?? 'internal_error') : 'internal_error')
    },
  })

  const register = useMutation({
    mutationFn: (proof: AltchaVerification | undefined) =>
      apiFetch<unknown>('/v1/public/auth/register', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({
          email,
          givenName,
          familyName,
          website,
          verification: proof,
        }),
      }),
    onSuccess: () => {
      setError(null)
      setNotice(t('auth.register.sent', { email }))
      // ADR-0081: the attempt went through, so the captcha is gone.
      setChallenge(null)
    },
    onError: (known: unknown) => {
      setError(known instanceof ApiError ? (known.code ?? 'internal_error') : 'internal_error')

      if (known instanceof ApiError && known.code === 'captcha_required') {
        // ADR-0081: only a suspicious attempt gets a captcha — the challenge is
        // fetched here and the widget below shows it.
        void requestChallenge()
      }
    },
  })

  const reset = useMutation({
    mutationFn: (proof: AltchaVerification | undefined) =>
      apiFetch<unknown>('/v1/public/auth/password-reset', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ email, website, verification: proof }),
      }),
    onSuccess: () => {
      setError(null)
      setNotice(t('auth.reset.sent'))
      setChallenge(null)
    },
    onError: (known: unknown) => {
      setError(known instanceof ApiError ? (known.code ?? 'internal_error') : 'internal_error')

      if (known instanceof ApiError && known.code === 'captcha_required') {
        void requestChallenge()
      }
    },
  })

  /** The solved captcha is sent right away — the customer does not press twice. */
  const handleVerified = (proof: AltchaVerification) => {
    setVerification(proof)

    if (tab === 'register') {
      register.mutate(proof)
    } else {
      reset.mutate(proof)
    }
  }

  const registerAvailable = availability.data?.available === true

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setNotice(null)

    if (tab === 'login') {
      login.mutate()
      return
    }

    if (tab === 'register') {
      register.mutate(verification)
      return
    }

    reset.mutate(verification)
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-xl font-semibold">{t('auth.title')}</h1>
      <p className="text-sm text-slate-600">{t('auth.hint')}</p>

      <div className="flex gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'login'}
          className={
            tab === 'login'
              ? 'rounded bg-slate-800 px-3 py-1 text-sm text-white'
              : 'rounded border border-slate-300 px-3 py-1 text-sm'
          }
          onClick={() => setTab('login')}
        >
          {t('auth.tabs.login')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'register'}
          disabled={!registerAvailable}
          className={
            tab === 'register'
              ? 'rounded bg-slate-800 px-3 py-1 text-sm text-white'
              : 'rounded border border-slate-300 px-3 py-1 text-sm'
          }
          onClick={() => setTab('register')}
        >
          {t('auth.tabs.register')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'reset'}
          className={
            tab === 'reset'
              ? 'rounded bg-slate-800 px-3 py-1 text-sm text-white'
              : 'rounded border border-slate-300 px-3 py-1 text-sm'
          }
          onClick={() => setTab('reset')}
        >
          {t('auth.tabs.reset')}
        </button>
      </div>

      <form className="flex flex-col gap-3" onSubmit={submit}>
        <label className="flex flex-col gap-1 text-sm">
          {t('auth.fields.email')}
          <input
            type="email"
            autoComplete="email"
            className="rounded border border-slate-300 px-2 py-1"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        {tab === 'login' ? (
          <label className="flex flex-col gap-1 text-sm">
            {t('auth.fields.password')}
            <input
              type="password"
              autoComplete="current-password"
              className="rounded border border-slate-300 px-2 py-1"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        ) : null}

        {tab === 'register' ? (
          <>
            <label className="flex flex-col gap-1 text-sm">
              {t('auth.fields.givenName')}
              <input
                autoComplete="given-name"
                className="rounded border border-slate-300 px-2 py-1"
                value={givenName}
                onChange={(event) => setGivenName(event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t('auth.fields.familyName')}
              <input
                autoComplete="family-name"
                className="rounded border border-slate-300 px-2 py-1"
                value={familyName}
                onChange={(event) => setFamilyName(event.target.value)}
              />
            </label>
            <p className="text-xs text-slate-500">{t('auth.register.hint')}</p>
          </>
        ) : null}

        {tab === 'login' ? null : (
          <>
            {/* ADR-0081: the honeypot is invisible for a human — no label, no tab stop. */}
            <input
              aria-hidden="true"
              autoComplete="off"
              className="sr-only"
              name="website"
              tabIndex={-1}
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </>
        )}

        <button
          type="submit"
          className="rounded bg-accent-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          disabled={login.isPending || register.isPending || reset.isPending || email === ''}
        >
          {tab === 'login'
            ? login.isPending
              ? t('auth.login.submitting')
              : t('auth.login.submit')
            : tab === 'register'
              ? register.isPending
                ? t('auth.register.submitting')
                : t('auth.register.submit')
              : reset.isPending
                ? t('auth.reset.submitting')
                : t('auth.reset.submit')}
        </button>
      </form>

      {tab !== 'login' && challenge !== null ? (
        <AltchaCaptcha challenge={challenge} onVerified={handleVerified} />
      ) : null}

      {tab === 'register' && !registerAvailable ? (
        <p className="text-sm text-slate-600">{t('auth.register.unavailable')}</p>
      ) : null}

      {notice !== null ? <p className="text-sm text-slate-700">{notice}</p> : null}

      {error !== null ? (
        <p className="text-sm text-red-700" role="alert">
          {t(`auth.errors.${error}`)}
        </p>
      ) : null}
    </main>
  )
}
