import { useCallback, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { altchaVerificationSchema, qrTokenSchema } from '@stoerdesk/shared'
import type {
  AltchaVerification,
  PublicOpenTickets,
  PublicQrObject,
  QrResolveResponse,
  StandardTextLocale,
} from '@stoerdesk/shared'

import { ApiError, apiFetch } from '../../lib/api'

/**
 * The constants, loaders and pure helpers of the public report form, split out of
 * `report-form-page.tsx` (WP-M60-13): the text limit, the error codes the form
 * answers itself, the Altcha challenge and its decoding, the queries of the QR
 * code, of the open tickets, of the registration and of the legal data, the
 * locale, the address line and the message key of an error.
 */

export const TEXT_MAX_LENGTH = 4000
export const jsonHeaders = { 'content-type': 'application/json' }

/** The `422`/`404`/`400` codes of §7.3.2 the form can answer with its own notice. */
export const handledErrorCodes = [
  'qr_token_not_found',
  'report_text_required',
  'contact_required',
  'system_not_found',
  'invalid_request',
  'rate_limited',
  'photo_limit_exceeded',
  'photo_too_large',
  'photo_type_unsupported',
  'captcha_required',
  // The duplicate hint of §7.8 — the open tickets and the comment on them.
  'ticket_not_found',
  'ticket_closed',
  'ticket_object_mismatch',
  'comment_text_required',
  'comment_status_token_mismatch',
  'duplicate_parent_invalid',
] as const

/**
 * The challenge of the API (`apps/api/src/tickets/altcha.ts`, WP-M2-07b) in the
 * `altcha-lib` v1 format: the widget of the form solves it and answers with the
 * solved payload.
 */
export type AltchaChallenge = {
  algorithm: string
  challenge: string
  salt: string
  signature: string
  maxnumber?: number
}

/**
 * Decodes the solved proof of work of the widget into the flat payload of
 * `altchaVerificationSchema` (§7.6). The widget answers base64; only the fields the
 * server recomputes are sent — the `took` of the widget is a fraction and would not
 * pass the schema.
 */
export function verificationOf(payload: string): AltchaVerification | undefined {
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

/**
 * Fetches a proof-of-work challenge — **only** after the server answered
 * `400 captcha_required` (§7.6). A normal report never loads the widget.
 */
export function useAltchaChallenge() {
  const [challenge, setChallenge] = useState<AltchaChallenge | null>(null)

  const request = useCallback(async () => {
    const answer = await apiFetch<AltchaChallenge>('/v1/public/altcha/challenge', {
      method: 'POST',
    })

    setChallenge(answer)

    return answer
  }, [])

  return { challenge, request }
}

export function usePublicQr(token: string) {
  return useQuery({
    queryKey: ['public-qr', token],
    queryFn: () => apiFetch<QrResolveResponse>(`/v1/public/qr/${token}`),
    enabled: qrTokenSchema.safeParse(token).success,
    retry: false,
  })
}

/**
 * The open tickets of the object (`specs/06-report-form.md` §7.8.1, WP-M2-08).
 *
 * The query key carries the chosen system, so the hint follows the selection of
 * the reporter. The answer of the API never carries a description, a contact
 * or a `status_token` — only the number, the status and the time.
 */
export function useOpenTickets(qrToken: string | undefined) {
  return useQuery({
    queryKey: ['public-open-tickets', qrToken],
    queryFn: () => {
      const params = new URLSearchParams({ qrToken: qrToken ?? '' })

      return apiFetch<PublicOpenTickets>(`/v1/public/tickets/open?${params.toString()}`)
    },
    enabled: qrToken !== undefined,
    retry: false,
  })
}

export function localeOf(language: string): StandardTextLocale {
  return language === 'en' ? 'en' : 'de'
}

export function addressLine(object: PublicQrObject): string {
  const street = [object.street ?? '', object.houseNumber ?? ''].join(' ').trim()
  const place = [object.postalCode ?? '', object.city ?? ''].join(' ').trim()

  return [street, place].filter((part) => part !== '').join(', ')
}

export function errorMessage(error: unknown): string {
  const code =
    error instanceof ApiError &&
    error.code !== undefined &&
    (handledErrorCodes as readonly string[]).includes(error.code)
      ? error.code
      : 'unknown'

  return `report.errors.${code}`
}

/**
 * Whether the instance can register a customer (§19.3): the registration needs a
 * mailbox of the instance. Without one the box „Registrieren“ stays away.
 */
export function useRegistrationAvailable(): boolean {
  const query = useQuery({
    queryKey: ['customer', 'registration'],
    queryFn: () => apiFetch<{ available: boolean }>('/v1/public/auth/registration'),
    retry: false,
  })

  return query.data?.available === true
}

/**
 * Whether the operator filled in the legal data (ADR-0081 §5): without it the
 * server ignores „save contact“ and the registration, so the boxes stay away.
 */
export function useLegalComplete(): boolean {
  const query = useQuery({
    queryKey: ['legal', 'complete'],
    queryFn: () => apiFetch<{ complete: boolean }>('/v1/public/legal'),
    retry: false,
  })

  return query.data?.complete === true
}
