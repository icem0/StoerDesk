import { z } from 'zod'

/**
 * The contacts of an object (ADR-0076, WP-M51-02): the people a report names as
 * the contact of the installation. A contact has a name and at least one way to
 * reach it — an e-mail address or a phone number.
 */

export const OBJECT_CONTACT_SOURCES = ['report', 'staff', 'bma'] as const
export const objectContactSourceSchema = z.enum(OBJECT_CONTACT_SOURCES)

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional()

/**
 * A contact is entered with first and last name (ADR-0082 §3) — the shape of
 * the Ansprechpartner of BMAcloud. An older client that sends only `name` is
 * still accepted: the server splits it at the last space (`contactNames`).
 */
export const objectContactInputSchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    givenName: z.string().trim().max(80).optional(),
    familyName: z.string().trim().max(80).optional(),
    email: optionalText(320).pipe(z.email().nullable().optional()),
    phone: optionalText(60),
    role: optionalText(80),
  })
  .refine((value) => contactNames(value).name !== '', {
    path: ['familyName'],
    message: 'contact_needs_name',
  })
  .refine((value) => (value.email ?? null) !== null || (value.phone ?? null) !== null, {
    path: ['email'],
    message: 'contact_needs_email_or_phone',
  })

export const objectContactSchema = z.object({
  id: z.uuid(),
  objectId: z.uuid(),
  objectNo: z.string(),
  objectName: z.string(),
  name: z.string(),
  givenName: z.string(),
  familyName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  role: z.string().nullable(),
  source: objectContactSourceSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export const objectContactListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  objectId: z.uuid().optional(),
})

export type ObjectContactInput = z.infer<typeof objectContactInputSchema>
export type ObjectContact = z.infer<typeof objectContactSchema>
export type ObjectContactSource = z.infer<typeof objectContactSourceSchema>

/** Splits a full name at the last space: „Erika Maria Muster“ → „Erika Maria“ / „Muster“. */
export function splitFullName(name: string): { givenName: string; familyName: string } {
  const trimmed = name.trim().replace(/\s+/g, ' ')
  const index = trimmed.lastIndexOf(' ')
  return index < 0
    ? { givenName: '', familyName: trimmed }
    : { givenName: trimmed.slice(0, index), familyName: trimmed.slice(index + 1) }
}

/**
 * The three names of a contact (ADR-0082 §3): first and last name win; a bare
 * `name` is split at the last space. `name` is always „first last“.
 */
export function contactNames(input: {
  name?: string | null
  givenName?: string | null
  familyName?: string | null
}): { name: string; givenName: string; familyName: string } {
  const givenName = (input.givenName ?? '').trim().replace(/\s+/g, ' ')
  const familyName = (input.familyName ?? '').trim().replace(/\s+/g, ' ')
  if (givenName !== '' || familyName !== '') {
    return { name: `${givenName} ${familyName}`.trim(), givenName, familyName }
  }
  const name = (input.name ?? '').trim().replace(/\s+/g, ' ')
  return { name, ...splitFullName(name) }
}

/** The digits of a phone number; a leading `00` or `+` country prefix and a trunk `0` are dropped. */
export function normalisePhone(phone: string | null | undefined): string {
  const digits = (phone ?? '').replace(/\D/g, '')
  return digits.replace(/^00/, '').replace(/^0/, '')
}

const normaliseName = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')

export type ContactLike = {
  name?: string | null
  givenName?: string | null
  familyName?: string | null
  email?: string | null
  phone?: string | null
}

/**
 * Whether two contacts are the same person (ADR-0082 §4): the same e-mail
 * (case-insensitive), else the same phone (the trailing 8 digits, so `+49 171…`
 * and `0171…` match), else the same normalised first and last name.
 */
export function matchContact(a: ContactLike, b: ContactLike): 'email' | 'phone' | 'name' | null {
  const emailA = (a.email ?? '').trim().toLowerCase()
  const emailB = (b.email ?? '').trim().toLowerCase()
  if (emailA !== '' && emailA === emailB) return 'email'

  const phoneA = normalisePhone(a.phone)
  const phoneB = normalisePhone(b.phone)
  if (phoneA.length >= 8 && phoneB.length >= 8 && phoneA.slice(-8) === phoneB.slice(-8)) {
    const shorter = phoneA.length <= phoneB.length ? phoneA : phoneB
    const longer = shorter === phoneA ? phoneB : phoneA
    if (longer.endsWith(shorter)) return 'phone'
  }

  const namesA = contactNames(a)
  const namesB = contactNames(b)
  if (
    namesA.familyName !== '' &&
    normaliseName(namesA.familyName) === normaliseName(namesB.familyName) &&
    normaliseName(namesA.givenName) === normaliseName(namesB.givenName)
  ) {
    return 'name'
  }
  return null
}

/**
 * How a registration at the QR code relates to the Ansprechpartner of the
 * object (ADR-0082 §4): `match` — the same person; `other` — someone else is
 * stored; `none` — nobody is stored. The name of the stored person is never
 * answered on the public route (ADR-0076 §3).
 */
export const CONTACT_MATCH_STATES = ['match', 'other', 'none'] as const
export const contactMatchStateSchema = z.enum(CONTACT_MATCH_STATES)
export type ContactMatchState = z.infer<typeof contactMatchStateSchema>

/** `POST /api/v1/public/m/:token/contact-request` — „Ich bin der neue Ansprechpartner“. */
export const contactChangeProposalSchema = z
  .object({
    givenName: z.string().trim().max(80).default(''),
    familyName: z.string().trim().min(1).max(80),
    email: optionalText(320).pipe(z.email().nullable().optional()),
    phone: optionalText(60),
  })
  .refine((value) => (value.email ?? null) !== null || (value.phone ?? null) !== null, {
    path: ['email'],
    message: 'contact_needs_email_or_phone',
  })
export type ContactChangeProposal = z.infer<typeof contactChangeProposalSchema>

export const CONTACT_REQUEST_STATUSES = ['pending', 'approved', 'rejected', 'superseded'] as const
export const contactRequestStatusSchema = z.enum(CONTACT_REQUEST_STATUSES)

export const contactChangeRequestSchema = z.object({
  id: z.uuid(),
  objectId: z.uuid(),
  objectNo: z.string(),
  objectName: z.string(),
  givenName: z.string(),
  familyName: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  status: contactRequestStatusSchema,
  /** The Ansprechpartner stored now, for the comparison of the office. */
  current: z
    .object({ name: z.string(), email: z.string().nullable(), phone: z.string().nullable() })
    .nullable(),
  /** Whether an approval writes into BMAcloud (the object comes from BMAcloud). */
  bma: z.boolean(),
  createdAt: z.iso.datetime(),
})
export type ContactChangeRequest = z.infer<typeof contactChangeRequestSchema>
