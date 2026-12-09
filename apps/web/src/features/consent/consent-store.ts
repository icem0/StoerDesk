import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { ConsentPublicResponse } from '@stoerdesk/shared'

import { apiFetch } from '../../lib/api'

/**
 * The visitor's choice and the gate that keeps every non-necessary service off
 * until it is granted (ADR-0084, WP-M58-03; Art. 5(3) Directive 2002/58/EC,
 * Art. 7 GDPR).
 *
 * The choice lives in `localStorage` under `stoerdesk.consent` — strictly
 * necessary, because it remembers the refusal itself (inventory in
 * `docs/COMPLIANCE.md`). Without a valid choice every service is off.
 */

export const CONSENT_STORAGE_KEY = 'stoerdesk.consent'
const CHANGED = 'stoerdesk:consent'
const OPEN = 'stoerdesk:consent-open'

export interface StoredConsent {
  /** Version of the register the choice was made against. */
  version: number
  at: string
  services: Record<string, boolean>
}

export function parseConsent(raw: string | null): StoredConsent | null {
  if (raw === null) return null
  try {
    const value = JSON.parse(raw) as Partial<StoredConsent>
    if (
      typeof value.version === 'number' &&
      typeof value.at === 'string' &&
      value.services !== null &&
      typeof value.services === 'object'
    ) {
      return { version: value.version, at: value.at, services: value.services }
    }
  } catch {
    // A damaged value counts as no choice.
  }
  return null
}

/** A choice holds while the register is unchanged and `renewalMonths` have not passed. */
export function isConsentCurrent(
  stored: StoredConsent | null,
  version: number,
  renewalMonths: number,
  now: Date = new Date(),
): boolean {
  if (stored === null || stored.version !== version) return false
  const made = new Date(stored.at)
  if (Number.isNaN(made.getTime())) return false
  const until = new Date(made)
  until.setMonth(until.getMonth() + renewalMonths)
  return now < until
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY)
  } catch {
    return null
  }
}

export function writeConsent(services: Record<string, boolean>, version: number): StoredConsent {
  const stored: StoredConsent = { version, at: new Date().toISOString(), services }
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(stored))
  } catch {
    // Storage blocked: the choice cannot be kept, every service stays off.
  }
  window.dispatchEvent(new Event(CHANGED))
  return stored
}

/**
 * Sends the anonymous proof of a choice (ADR-0084 §5): register version, language
 * and the choice per service — nothing that identifies the visitor. Best effort:
 * a failure never blocks the choice, which is already stored on the device.
 */
export async function postConsentProof(
  version: number,
  lang: 'de' | 'en',
  choices: Record<string, boolean>,
): Promise<void> {
  try {
    await apiFetch<void>('/v1/public/consent-events', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ version, lang, choices }),
    })
  } catch {
    // The proof is best effort.
  }
}

/** Reopens the settings of the banner — the footer link „Cookie-Einstellungen“. */
export function openConsentSettings(): void {
  window.dispatchEvent(new Event(OPEN))
}

export function subscribeConsentOpen(listener: () => void): () => void {
  window.addEventListener(OPEN, listener)
  return () => window.removeEventListener(OPEN, listener)
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(CHANGED, listener)
    window.removeEventListener('storage', listener)
  }
}

export interface ConsentState {
  /** The register has been read; until then nothing non-necessary runs. */
  ready: boolean
  /** The instance runs a service that needs consent (or the operator forces the banner). */
  required: boolean
  /** A valid choice exists. */
  decided: boolean
  register: ConsentPublicResponse | null
  stored: StoredConsent | null
  /** `true` only for an enabled service the visitor granted with a valid choice. */
  isGranted: (serviceId: string) => boolean
}

export function useConsent(): ConsentState {
  const { i18n } = useTranslation()
  const lang = i18n.language?.startsWith('en') ? 'en' : 'de'
  const query = useQuery({
    queryKey: ['consent-public', lang],
    queryFn: () => apiFetch<ConsentPublicResponse>(`/v1/public/consent?lang=${lang}`),
    retry: false,
    staleTime: 60_000,
  })
  const raw = useSyncExternalStore(subscribe, readRaw, () => null)
  const stored = useMemo(() => parseConsent(raw), [raw])
  const register = query.data ?? null
  const decided =
    register !== null && isConsentCurrent(stored, register.version, register.renewalMonths)
  const isGranted = useCallback(
    (serviceId: string) =>
      decided &&
      register !== null &&
      register.services.some((s) => s.id === serviceId) &&
      stored?.services[serviceId] === true,
    [decided, register, stored],
  )

  return {
    ready: register !== null,
    required: register?.required ?? false,
    decided,
    register,
    stored,
    isGranted,
  }
}
