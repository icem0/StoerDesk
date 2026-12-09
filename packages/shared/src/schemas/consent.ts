import { z } from 'zod'

import { legalLanguageSchema } from './legal.js'

/**
 * The service register of the consent banner (ADR-0084, WP-M58-01).
 *
 * The operator names every third-party system the instance uses; a visitor
 * chooses per category and per service, and nothing that is not strictly
 * necessary runs before that choice (Art. 5(3) Directive 2002/58/EC, Art. 4(11),
 * 7 Regulation (EU) 2016/679). The `necessary` category is not part of the
 * register: it is the storage inventory of `docs/COMPLIANCE.md`.
 */

export const CONSENT_CATEGORIES = ['functional', 'statistics', 'marketing'] as const
export const consentCategorySchema = z.enum(CONSENT_CATEGORIES)
export type ConsentCategory = z.infer<typeof consentCategorySchema>

/** What the web app stores itself and always needs — shown read-only in the banner. */
export const CONSENT_NECESSARY = ['session', 'language', 'consent', 'alarm', 'pwa'] as const

/** Months a choice stays valid; supervisory authorities accept 6 to 13. */
export const CONSENT_RENEWAL_MONTHS = { min: 1, max: 13, default: 12 } as const

const line = (max: number) => z.string().trim().max(max)
const optionalUrl = z.union([
  z.literal(''),
  z
    .string()
    .trim()
    .max(500)
    .pipe(z.url({ protocol: /^https?$/ })),
])
/** A script the web app loads after consent: https only, so it never runs mixed content. */
const scriptUrl = z.union([
  z.literal(''),
  z
    .string()
    .trim()
    .max(500)
    .pipe(z.url({ protocol: /^https$/ })),
])

const bilingual = z.object({ de: line(1000), en: line(1000) })

export const consentServiceSchema = z.object({
  /** Stable key of the choice; lower-case letters, digits and hyphens. */
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
  name: line(100).min(1),
  category: consentCategorySchema,
  /** The company behind the service (the recipient under Art. 13(1)(e) GDPR). */
  provider: line(200),
  purpose: bilingual,
  /** Cookies and storage keys the service sets, as the visitor should read them. */
  storage: line(300),
  retention: line(100),
  privacyUrl: optionalUrl,
  /** The provider processes data outside the EU/EEA (Chapter V GDPR). */
  thirdCountry: z.boolean(),
  scriptUrl,
  enabled: z.boolean(),
})

export type ConsentService = z.infer<typeof consentServiceSchema>

export const consentRegisterSchema = z
  .object({
    /** Show the banner although no non-necessary service is enabled. */
    forceBanner: z.boolean(),
    renewalMonths: z.number().int().min(CONSENT_RENEWAL_MONTHS.min).max(CONSENT_RENEWAL_MONTHS.max),
    services: z.array(consentServiceSchema).max(30),
  })
  .refine((r) => new Set(r.services.map((s) => s.id)).size === r.services.length, {
    path: ['services'],
    message: 'duplicate_id',
  })

export type ConsentRegister = z.infer<typeof consentRegisterSchema>

export const DEFAULT_CONSENT_REGISTER: ConsentRegister = {
  forceBanner: false,
  renewalMonths: CONSENT_RENEWAL_MONTHS.default,
  services: [],
}

/**
 * The banner is shown when at least one enabled service needs consent, or when
 * the operator forces it. It cannot be switched off while such a service runs.
 */
export function consentBannerRequired(register: ConsentRegister): boolean {
  return register.forceBanner || register.services.some((s) => s.enabled)
}

export const consentAdminResponseSchema = z.object({
  data: consentRegisterSchema,
  version: z.number().int().nonnegative(),
  updatedAt: z.iso.datetime().nullable(),
  required: z.boolean(),
})

export type ConsentAdminResponse = z.infer<typeof consentAdminResponseSchema>

export const consentPublicQuerySchema = z.object({ lang: legalLanguageSchema.default('de') })

/** A service as the banner shows it: the texts of one language. */
export const consentPublicServiceSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: consentCategorySchema,
  provider: z.string(),
  purpose: z.string(),
  storage: z.string(),
  retention: z.string(),
  privacyUrl: z.string(),
  thirdCountry: z.boolean(),
  scriptUrl: z.string(),
})

export type ConsentPublicService = z.infer<typeof consentPublicServiceSchema>

/** What `GET /api/v1/public/consent` answers. */
export const consentPublicResponseSchema = z.object({
  lang: legalLanguageSchema,
  /** Changes with every save of the register: a new version asks the visitor again. */
  version: z.number().int().nonnegative(),
  required: z.boolean(),
  renewalMonths: z.number().int(),
  necessary: z.array(z.object({ id: z.string(), text: z.string() })),
  services: z.array(consentPublicServiceSchema),
})

export type ConsentPublicResponse = z.infer<typeof consentPublicResponseSchema>

/** The anonymous proof of one choice (ADR-0084 §5): no IP address, no user id. */
export const consentEventSchema = z.object({
  /** The version of the register the visitor chose against. */
  version: z.number().int().nonnegative(),
  lang: legalLanguageSchema,
  /** `true` = granted, `false` = refused, per service id. */
  choices: z.record(z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/), z.boolean()),
})

export type ConsentEventInput = z.infer<typeof consentEventSchema>

/** Consent proofs are deleted after this many months (3 years). */
export const CONSENT_EVENT_RETENTION_MONTHS = 36
