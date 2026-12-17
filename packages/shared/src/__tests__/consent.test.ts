import { describe, expect, it } from 'vitest'

import { renderPrivacy, renderConsentPublic } from '../legal-render'
import {
  DEFAULT_CONSENT_REGISTER,
  consentBannerRequired,
  consentRegisterSchema,
  type ConsentRegister,
} from '../schemas/consent'
import { DEFAULT_LEGAL_DATA } from '../schemas/legal'

const service: ConsentRegister['services'][number] = {
  id: 'map',
  name: 'Karte',
  category: 'functional',
  provider: 'Kartenanbieter',
  purpose: { de: 'Zeigt eine Karte.', en: 'Shows a map.' },
  storage: 'keine',
  retention: 'Sitzung',
  privacyUrl: '',
  thirdCountry: true,
  scriptUrl: '',
  enabled: true,
}

describe('consent register', () => {
  it('needs no banner while nothing runs and cannot hide a running service', () => {
    expect(consentBannerRequired(DEFAULT_CONSENT_REGISTER)).toBe(false)
    expect(consentBannerRequired({ ...DEFAULT_CONSENT_REGISTER, forceBanner: true })).toBe(true)
    expect(consentBannerRequired({ ...DEFAULT_CONSENT_REGISTER, services: [service] })).toBe(true)
    expect(
      consentBannerRequired({
        ...DEFAULT_CONSENT_REGISTER,
        services: [{ ...service, enabled: false }],
      }),
    ).toBe(false)
  })

  it('accepts only https scripts, unique ids and a renewal of 1 to 13 months', () => {
    const base = { ...DEFAULT_CONSENT_REGISTER, services: [service] }
    expect(consentRegisterSchema.safeParse(base).success).toBe(true)
    expect(
      consentRegisterSchema.safeParse({
        ...base,
        services: [{ ...service, scriptUrl: 'http://a.example' }],
      }).success,
    ).toBe(false)
    expect(consentRegisterSchema.safeParse({ ...base, services: [service, service] }).success).toBe(
      false,
    )
    expect(consentRegisterSchema.safeParse({ ...base, renewalMonths: 14 }).success).toBe(false)
  })

  it('publishes enabled services only, in the language asked', () => {
    const view = renderConsentPublic(
      {
        ...DEFAULT_CONSENT_REGISTER,
        services: [service, { ...service, id: 'off', enabled: false }],
      },
      3,
      'en',
    )
    expect(view.services.map((s) => s.id)).toEqual(['map'])
    expect(view.services[0]?.purpose).toBe('Shows a map.')
    expect(view.necessary.map((n) => n.id)).toEqual([
      'session',
      'language',
      'consent',
      'alarm',
      'pwa',
    ])
  })

  it('writes the cookie section from the register and drops the „no banner“ claim', () => {
    const live = {
      contactRetentionMonths: 24,
      photoRetentionMonths: 12,
      locationRetentionMonths: 3,
      logRetentionDays: 90,
      auditRetentionDays: 365,
      throttleRetentionDays: 30,
      channels: [],
    }
    const storage = (consentServices?: ConsentRegister['services']) =>
      renderPrivacy(DEFAULT_LEGAL_DATA, { ...live, consentServices }, 'de').sections.find(
        (s) => s.id === 'storage',
      )!
    expect(storage().paragraphs.join(' ')).toContain('kein Einwilligungsbanner')
    const withService = storage([service])
    expect(withService.paragraphs.join(' ')).not.toContain('kein Einwilligungsbanner')
    expect(withService.items.join(' ')).toContain('Kartenanbieter')
    expect(withService.items.join(' ')).toContain('Drittland')
  })
})
