import { z } from 'zod'

/**
 * The contacts of an object (ADR-0074, WP-M50-02): the people a report names as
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

export const objectContactInputSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: optionalText(320).pipe(z.email().nullable().optional()),
    phone: optionalText(60),
    role: optionalText(80),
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
