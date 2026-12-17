import { z } from 'zod'

import { t } from './i18n/t.js'
import {
  CONSENT_NECESSARY,
  consentBannerRequired,
  type ConsentPublicResponse,
  type ConsentRegister,
} from './schemas/consent.js'
import {
  legalAdminResponseSchema,
  legalDataSchema,
  type LegalData,
  type LegalDocument,
  type LegalLanguage,
  type LegalSection,
} from './schemas/legal.js'

/** What the instance really does — read live, so the notice never lies. */
export interface LegalLive {
  contactRetentionMonths: number
  photoRetentionMonths: number
  /**
   * The window of the positions of the colleagues
   * (`specs/20-location-sharing.md` §20.9, ADR-0089 decision 8): the months a
   * position is kept after the **closing** of its ticket.
   */
  locationRetentionMonths: number
  logRetentionDays: number
  auditRetentionDays: number
  throttleRetentionDays: number
  /** Enabled notification channels; `host` for ntfy, `provider` for e-mail. */
  channels: { kind: string; host?: string; provider?: 'm365' | 'own' }[]
  /** The enabled services of the consent register (ADR-0084); none when absent. */
  consentServices?: ConsentRegister['services']
}

/**
 * The retention window of the positions (`specs/20-location-sharing.md` §20.9,
 * ADR-0089 decision 8): the administration sets it under `/admin/legal`, the
 * clock starts at the closing of the ticket. The answer of the settings route
 * and the body of the administration carry the effective value.
 */
export const legalRetentionSchema = z.object({
  /** The months a position is kept after the closing of its ticket. */
  locationMonths: z.number().int().positive(),
})

export type LegalRetention = z.infer<typeof legalRetentionSchema>

/**
 * The legal answer of the administration with the retention window of the
 * positions (§20.9): the page under `/admin/legal` reads the effective value
 * from it and writes it back with the legal data.
 */
export const legalAdminResponseWithRetentionSchema = legalAdminResponseSchema.extend({
  retention: legalRetentionSchema,
})

export type LegalAdminWithRetention = z.infer<typeof legalAdminResponseWithRetentionSchema>

/**
 * The body of `PUT /api/v1/admin/legal`: the legal data of the instance and the
 * retention window of the positions. The window is optional — an administration
 * that saves the legal data alone keeps the window it has.
 */
export const legalAdminUpdateSchema = legalDataSchema.extend({
  retention: legalRetentionSchema.optional(),
})

const section = (id: string, heading: string, extra: Partial<LegalSection> = {}): LegalSection => ({
  id,
  heading,
  paragraphs: [],
  items: [],
  rows: [],
  ...extra,
})

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p !== '')
}

function overrideDocument(title: string, text: string): LegalDocument {
  return { title, sections: [section('override', '', { paragraphs: splitParagraphs(text) })] }
}

function addition(lang: LegalLanguage, text: string): LegalSection[] {
  const paragraphs = splitParagraphs(text)
  return paragraphs.length === 0
    ? []
    : [section('addition', t(lang, 'legal.privacy.section.more'), { paragraphs })]
}

export function renderImprint(data: LegalData, lang: LegalLanguage): LegalDocument {
  const title = t(lang, 'legal.imprint.title')
  const text = data.imprint[lang]
  if (text.override !== '') {
    return overrideDocument(title, text.override)
  }
  const p = data.provider
  const label = (key: string) => t(lang, `legal.label.${key}`)
  const rows = (pairs: [string, string][]) =>
    pairs.filter(([, v]) => v !== '').map(([l, value]) => ({ label: l, value }))
  const address = [p.street, [p.postalCode, p.city].filter(Boolean).join(' '), p.country]
    .filter(Boolean)
    .join(', ')

  const sections: LegalSection[] = [
    section('provider', t(lang, 'legal.imprint.section.provider'), {
      paragraphs: [t(lang, 'legal.imprint.basis')],
      rows: rows([
        [label('name'), p.name],
        [label('legalForm'), p.legalForm],
        [label('address'), address],
        [label('representedBy'), p.representedBy],
        [label('phone'), p.phone],
        [label('email'), p.email],
        [label('contactForm'), p.contactFormUrl],
        [label('website'), p.website],
      ]),
    }),
  ]
  const register = rows([
    [label('registerCourt'), p.registerCourt],
    [label('registerNumber'), p.registerNumber],
    [label('vatId'), p.vatId],
    [label('shareCapital'), p.shareCapital],
    [label('supervisoryAuthority'), p.supervisoryAuthority],
  ])
  if (register.length > 0) {
    sections.push(
      section('register', t(lang, 'legal.imprint.section.register'), { rows: register }),
    )
  }
  const extra = data.extra.filter((r) => r.label !== '' && r.value !== '')
  if (extra.length > 0) {
    sections.push(section('extra', t(lang, 'legal.imprint.section.extra'), { rows: extra }))
  }
  const add = splitParagraphs(text.addition)
  if (add.length > 0) {
    sections.push(section('addition', t(lang, 'legal.imprint.section.more'), { paragraphs: add }))
  }
  return { title, sections }
}

const THIRD_COUNTRY = new Set(['telegram', 'webpush'])

export function renderPrivacy(
  data: LegalData,
  live: LegalLive,
  lang: LegalLanguage,
): LegalDocument {
  const title = t(lang, 'legal.privacy.title')
  const text = data.privacy[lang]
  if (text.override !== '') {
    return overrideDocument(title, text.override)
  }
  const c = data.controller.sameAsProvider
    ? { ...data.provider }
    : { ...data.provider, ...data.controller }
  const label = (key: string) => t(lang, `legal.label.${key}`)
  const rows = (pairs: [string, string][]) =>
    pairs.filter(([, v]) => v !== '').map(([l, value]) => ({ label: l, value }))
  const p = (key: string, params?: Record<string, string | number>) =>
    t(lang, `legal.privacy.${key}`, params)

  const sections: LegalSection[] = [
    section('intro', '', { paragraphs: [p('intro')] }),
    section('controller', p('section.controller'), {
      rows: rows([
        [label('name'), c.name],
        [
          label('address'),
          [c.street, [c.postalCode, c.city].filter(Boolean).join(' '), c.country]
            .filter(Boolean)
            .join(', '),
        ],
        [label('email'), c.email],
        [label('phone'), c.phone],
      ]),
    }),
  ]
  if (data.dpo.appointed) {
    sections.push(
      section('dpo', p('section.dpo'), {
        rows: rows([
          [label('name'), data.dpo.name],
          [label('email'), data.dpo.email],
          [label('phone'), data.dpo.phone],
        ]),
      }),
    )
  }
  sections.push(
    section('data', p('section.data'), {
      items: [
        p('data.report'),
        p('data.contact'),
        p('data.account'),
        p('data.logs', {
          logDays: live.logRetentionDays,
          auditDays: live.auditRetentionDays,
          throttleDays: live.throttleRetentionDays,
        }),
      ],
      paragraphs: [p('data.photos')],
    }),
  )

  const recipients = [p('recipients.base')]
  const items: string[] = []
  let thirdCountry = false
  for (const ch of live.channels) {
    if (ch.kind === 'email') {
      const provider = ch.provider === 'm365' ? p('recipients.emailM365') : p('recipients.emailOwn')
      items.push(p('recipients.email', { provider }))
    } else if (ch.kind === 'ntfy') {
      const host = ch.host ?? ''
      items.push(p('recipients.ntfy', { host }))
      if (host === 'ntfy.sh') thirdCountry = true
    } else if (['telegram', 'webpush', 'signal', 'matrix', 'whatsapp'].includes(ch.kind)) {
      items.push(p(`recipients.${ch.kind}`))
    }
    if (THIRD_COUNTRY.has(ch.kind)) thirdCountry = true
  }
  sections.push(section('recipients', p('section.recipients'), { paragraphs: recipients, items }))
  sections.push(
    section('transfer', p('section.transfer'), {
      paragraphs: [thirdCountry ? p('transfer.some') : p('transfer.none')],
    }),
  )
  sections.push(
    section('retention', p('section.retention'), {
      items: [
        p('retention.contact', { months: live.contactRetentionMonths }),
        p('retention.photos', { months: live.photoRetentionMonths }),
        p('retention.contacts', { months: live.contactRetentionMonths }),
        p('retention.locations', { months: live.locationRetentionMonths }),
      ],
    }),
  )

  const authority = [data.authority.name, data.authority.url].filter(Boolean).join(' – ')
  sections.push(
    section('rights', p('section.rights'), {
      paragraphs: [p('rights.list'), p('rights.complaint'), p('rights.provision')],
      rows: rows([[label('authority'), authority]]),
    }),
  )
  const services = (live.consentServices ?? []).filter((service) => service.enabled)
  const banner = services.length > 0
  sections.push(
    section('storage', p('section.storage'), {
      paragraphs: [p(banner ? 'storage.introConsent' : 'storage.intro')],
      items: [
        p('storage.session'),
        p('storage.language'),
        ...(banner ? [p('storage.consent')] : []),
        p('storage.alarm'),
        p('storage.pwa'),
        ...(live.channels.some((ch) => ch.kind === 'webpush') ? [p('storage.push')] : []),
        ...services.map((service) =>
          p('storage.service', {
            name: service.name,
            provider: service.provider === '' ? '–' : service.provider,
            category: t(lang, `consent.category.${service.category}`),
            purpose: service.purpose[lang],
            storage: service.storage === '' ? '–' : service.storage,
            retention: service.retention === '' ? '–' : service.retention,
            thirdCountry: service.thirdCountry ? p('storage.thirdCountry') : '',
          }),
        ),
      ],
    }),
  )
  sections.push(...addition(lang, text.addition))
  return { title, sections }
}

/**
 * The business-letter footer of the mails of the instance (ADR-0081 §3): the
 * provider with its address and the data of the register, one line per fact.
 * Empty fields are left out; the footer never contains a value the operator
 * did not enter.
 */
export function renderLegalFooterLines(data: LegalData, lang: LegalLanguage): string[] {
  const p = data.provider
  const lines: string[] = []
  const add = (...parts: string[]) => {
    const line = parts.filter((part) => part !== '').join(', ')
    if (line !== '') lines.push(line)
  }
  add(p.name, p.legalForm)
  add(p.street, [p.postalCode, p.city].filter(Boolean).join(' '), p.country)
  add(p.email, p.phone)
  add(p.registerCourt, p.registerNumber)
  if (p.vatId !== '') {
    lines.push(`${t(lang, 'legal.label.vatId')}: ${p.vatId}`)
  }
  return lines
}

/**
 * The banner data of one language (ADR-0084): the read-only inventory of what
 * the app needs anyway and the enabled services of the register. Nothing the
 * operator disabled leaves the server.
 */
export function renderConsentPublic(
  register: ConsentRegister,
  version: number,
  lang: LegalLanguage,
): ConsentPublicResponse {
  return {
    lang,
    version,
    required: consentBannerRequired(register),
    renewalMonths: register.renewalMonths,
    necessary: CONSENT_NECESSARY.map((id) => ({ id, text: t(lang, `consent.necessary.${id}`) })),
    services: register.services
      .filter((service) => service.enabled)
      .map((service) => ({
        id: service.id,
        name: service.name,
        category: service.category,
        provider: service.provider,
        purpose: service.purpose[lang],
        storage: service.storage,
        retention: service.retention,
        privacyUrl: service.privacyUrl,
        thirdCountry: service.thirdCountry,
        scriptUrl: service.scriptUrl,
      })),
  }
}
