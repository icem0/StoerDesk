import { z } from 'zod'

/**
 * The legal data of the instance (ADR-0081, WP-M56-01): the provider of the
 * imprint, the controller of the privacy notice, the data protection officer
 * and the supervisory authority. **Nothing is built into the code** — every
 * value, every extra imprint row and every text of the two public pages is
 * entered or replaced by the operator in the administration.
 *
 * The defaults follow EU law (Directive 2000/31/EC Art. 5, Regulation (EU)
 * 2016/679 Art. 13/14, Directive 2002/58/EC Art. 5(3)); the national specifics
 * of the member state of the operator are entered as data (`extra` rows, free
 * text, or a full replacement of a page).
 */

export const LEGAL_LANGUAGES = ['de', 'en'] as const
export const legalLanguageSchema = z.enum(LEGAL_LANGUAGES)
export type LegalLanguage = z.infer<typeof legalLanguageSchema>

const line = (max: number) => z.string().trim().max(max)
/** An e-mail address or the empty string. */
const optionalEmail = z.union([z.literal(''), z.string().trim().max(320).pipe(z.email())])
/** A web address or the empty string. */
const optionalUrl = z.union([
  z.literal(''),
  z.string().trim().max(500).pipe(z.url({ protocol: /^https?$/ })),
])

export const legalProviderSchema = z.object({
  name: line(200),
  legalForm: line(100),
  street: line(200),
  postalCode: line(20),
  city: line(100),
  country: line(100),
  representedBy: line(300),
  phone: line(60),
  email: optionalEmail,
  website: optionalUrl,
  /** A second fast way to reach the provider besides the e-mail address. */
  contactFormUrl: optionalUrl,
  registerCourt: line(200),
  registerNumber: line(100),
  vatId: line(40),
  supervisoryAuthority: line(300),
  shareCapital: line(100),
})

export const legalControllerSchema = z.object({
  /** `true`: the controller is the provider — the other fields are ignored. */
  sameAsProvider: z.boolean(),
  name: line(200),
  street: line(200),
  postalCode: line(20),
  city: line(100),
  country: line(100),
  email: optionalEmail,
  phone: line(60),
})

export const legalDpoSchema = z.object({
  appointed: z.boolean(),
  name: line(200),
  email: optionalEmail,
  phone: line(60),
})

/** The supervisory authority a data subject may complain to (Art. 77 GDPR). */
export const legalAuthoritySchema = z.object({
  name: line(300),
  url: optionalUrl,
})

/** An open row of the imprint: a label and a value the operator chooses. */
export const legalExtraRowSchema = z.object({
  label: line(120),
  value: line(1000),
})

/**
 * The text of one page in one language. `addition` is appended to the
 * generated sections; a non-empty `override` **replaces the whole page**.
 * Both are plain text, paragraphs separated by a blank line — no markup.
 */
export const legalTextSchema = z.object({
  addition: z.string().trim().max(20000),
  override: z.string().trim().max(50000),
})

const legalTextsSchema = z.object({ de: legalTextSchema, en: legalTextSchema })

export const legalDataSchema = z.object({
  provider: legalProviderSchema,
  controller: legalControllerSchema,
  dpo: legalDpoSchema,
  authority: legalAuthoritySchema,
  extra: z.array(legalExtraRowSchema).max(20),
  imprint: legalTextsSchema,
  privacy: legalTextsSchema,
})

export type LegalData = z.infer<typeof legalDataSchema>

const emptyText = { addition: '', override: '' }

export const DEFAULT_LEGAL_DATA: LegalData = {
  provider: {
    name: '',
    legalForm: '',
    street: '',
    postalCode: '',
    city: '',
    country: '',
    representedBy: '',
    phone: '',
    email: '',
    website: '',
    contactFormUrl: '',
    registerCourt: '',
    registerNumber: '',
    vatId: '',
    supervisoryAuthority: '',
    shareCapital: '',
  },
  controller: {
    sameAsProvider: true,
    name: '',
    street: '',
    postalCode: '',
    city: '',
    country: '',
    email: '',
    phone: '',
  },
  dpo: { appointed: false, name: '', email: '', phone: '' },
  authority: { name: '', url: '' },
  extra: [],
  imprint: { de: { ...emptyText }, en: { ...emptyText } },
  privacy: { de: { ...emptyText }, en: { ...emptyText } },
}

/** What `GET /api/v1/admin/legal` answers: the stored data and its state. */
export const legalAdminResponseSchema = z.object({
  data: legalDataSchema,
  version: z.number().int().nonnegative(),
  updatedAt: z.iso.datetime().nullable(),
  complete: z.boolean(),
  missing: z.array(z.string()),
  /** `true` while the ntfy channel points at the public service `ntfy.sh` (a third country). */
  publicNtfy: z.boolean(),
})

export type LegalAdminResponse = z.infer<typeof legalAdminResponseSchema>

/**
 * The fields without which the imprint or the privacy notice would be
 * incomplete under EU law: name, address and e-mail of the provider and a
 * second fast way of contact (phone or contact form), the controller when it
 * is not the provider, the data protection officer when one is appointed, and
 * the supervisory authority of Art. 13(2)(d) GDPR. The commercial register and
 * the VAT ID are optional — not every operator has them.
 */
export function legalCompleteness(data: LegalData): { complete: boolean; missing: string[] } {
  const missing: string[] = []
  const provider = data.provider

  for (const field of ['name', 'street', 'postalCode', 'city', 'country', 'email'] as const) {
    if (provider[field] === '') {
      missing.push(`provider.${field}`)
    }
  }

  if (provider.phone === '' && provider.contactFormUrl === '') {
    missing.push('provider.phone')
  }

  if (!data.controller.sameAsProvider) {
    for (const field of ['name', 'street', 'postalCode', 'city', 'country', 'email'] as const) {
      if (data.controller[field] === '') {
        missing.push(`controller.${field}`)
      }
    }
  }

  if (data.dpo.appointed) {
    for (const field of ['name', 'email'] as const) {
      if (data.dpo[field] === '') {
        missing.push(`dpo.${field}`)
      }
    }
  }

  if (data.authority.name === '') {
    missing.push('authority.name')
  }

  return { complete: missing.length === 0, missing }
}

/** A row of a rendered section. */
export const legalRowSchema = z.object({ label: z.string(), value: z.string() })

/** A rendered section: plain text only, so the page never carries markup of the operator. */
export const legalSectionSchema = z.object({
  id: z.string(),
  heading: z.string(),
  paragraphs: z.array(z.string()),
  items: z.array(z.string()),
  rows: z.array(legalRowSchema),
})

export const legalDocumentSchema = z.object({
  title: z.string(),
  sections: z.array(legalSectionSchema),
})

export const legalPublicQuerySchema = z.object({
  lang: legalLanguageSchema.default('de'),
})

/** What `GET /api/v1/public/legal` answers. */
export const legalPublicResponseSchema = z.object({
  lang: legalLanguageSchema,
  complete: z.boolean(),
  version: z.number().int().nonnegative(),
  updatedAt: z.iso.datetime().nullable(),
  imprint: legalDocumentSchema,
  privacy: legalDocumentSchema,
})

export type LegalSection = z.infer<typeof legalSectionSchema>
export type LegalDocument = z.infer<typeof legalDocumentSchema>
export type LegalPublicResponse = z.infer<typeof legalPublicResponseSchema>
