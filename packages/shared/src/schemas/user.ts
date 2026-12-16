import { z } from 'zod'

/**
 * Admin user API schemas (WP-M1-09).
 *
 * The public representation is deliberately minimal: no password hash and no
 * session or permission rows. Role keys are stable identifiers, permission keys
 * belong to `meResponseSchema` and are resolved per request.
 */

export const userLocaleSchema = z.enum(['de', 'en'])

/** Theme of a user: `auto` follows `prefers-color-scheme` (WP-M2-92, `PLAN.md` §14). */
export const userThemeSchema = z.enum(['auto', 'light', 'dark'])

/** Name of a user: `''` means unset, max 64 characters, stored trimmed (WP-M2-93/WP-M2-94). */
export const userNameSchema = z.string().trim().max(64)

const roleKeySchema = z.string().trim().min(1).max(64)

const roleKeysSchema = z
  .array(roleKeySchema)
  .transform((keys) => [...new Set(keys)])
  .pipe(z.array(roleKeySchema))

/**
 * Explicit rights of one user (`specs/01-rbac.md` §3.10): permission keys that
 * are allowed on top of the roles, or denied whatever the roles grant. Keys are
 * validated against the catalog on the server.
 */
const permissionOverrideKeysSchema = z
  .array(z.string().trim().min(1).max(64))
  .transform((keys) => [...new Set(keys)])
  .pipe(z.array(z.string().trim().min(1).max(64)).max(200))

export const userSummarySchema = z.object({
  id: z.uuid(),
  email: z.email(),
  givenName: userNameSchema,
  familyName: userNameSchema,
  locale: userLocaleSchema,
  theme: userThemeSchema,
  active: z.boolean(),
  roleKeys: z.array(z.string()),
  /** Explicit allows of the user (`specs/01-rbac.md` §3.10), catalog keys. */
  permissionAllow: z.array(z.string()).default([]),
  /** Explicit denials of the user; a denial wins over every role (§3.10). */
  permissionDeny: z.array(z.string()).default([]),
  /**
   * The flag of an open password change (`specs/01-rbac.md` §3.9, ADR-0031):
   * `true` while the password of the account is a one-time password. The
   * administration sees it per row of the user list.
   */
  mustChangePassword: z.boolean().default(false),
})

export const userListResponseSchema = z.object({
  users: z.array(userSummarySchema),
})

export const createUserRequestSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(12).max(256),
  givenName: userNameSchema.default(''),
  familyName: userNameSchema.default(''),
  locale: userLocaleSchema.default('de'),
  theme: userThemeSchema.default('auto'),
  active: z.boolean().default(true),
  roleKeys: roleKeysSchema.default([]),
})

export const updateUserRequestSchema = z.object({
  givenName: userNameSchema.optional(),
  familyName: userNameSchema.optional(),
  locale: userLocaleSchema.optional(),
  theme: userThemeSchema.optional(),
  active: z.boolean().optional(),
  roleKeys: roleKeysSchema.optional(),
  permissionAllow: permissionOverrideKeysSchema.optional(),
  permissionDeny: permissionOverrideKeysSchema.optional(),
  password: z.string().min(12).max(256).optional(),
})

/**
 * The mobile number of a user (`specs/04-oncall.md` §4a.11.2, ADR-0078):
 * 3–32 characters of digits, spaces and `+ ( ) / -`. An empty string clears
 * the number, like `null`.
 */
export const mobilePhoneSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z
    .string()
    .trim()
    .regex(/^[0-9+()/ -]{3,32}$/)
    .nullable(),
)

/** A user may only edit their own profile: names, language, theme, password
 * and the mobile number. Roles, active state and e-mail stay admin-only
 * (WP-M1-09). */
export const updateMyUserRequestSchema = z.object({
  mobilePhone: mobilePhoneSchema.optional(),
  givenName: userNameSchema.optional(),
  familyName: userNameSchema.optional(),
  locale: userLocaleSchema.optional(),
  theme: userThemeSchema.optional(),
  password: z.string().min(12).max(256).optional(),
  /** The switch „Intern“ of the ticket history (WP-M64-01). */
  historyShowInternal: z.boolean().optional(),
})

export type UserSummary = z.infer<typeof userSummarySchema>
export type UserListResponse = z.infer<typeof userListResponseSchema>
export type CreateUserRequest = z.infer<typeof createUserRequestSchema>
export type UpdateUserRequest = z.infer<typeof updateUserRequestSchema>
export type UpdateMyUserRequest = z.infer<typeof updateMyUserRequestSchema>
