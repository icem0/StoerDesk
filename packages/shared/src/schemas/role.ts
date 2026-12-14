import { z } from 'zod'

/**
 * Admin role API schemas (WP-M1-09b, `specs/01-rbac.md` §3.8).
 *
 * `key` addresses a role: keys are unique in `roles` (§4.1) and are what the seed,
 * the permission guard and the roles UI work with. Permission keys are catalog
 * constants, never translated text.
 */

export const roleKeySchema = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9_]{1,63}$/, 'role keys are lower case slugs')

const permissionKeysSchema = z
  .array(z.string())
  .transform((keys) => [...new Set(keys)])
  .pipe(z.array(z.string()))

/** Bezeichnung einer Rolle in einer Sprache: 1–64 Zeichen, getrimmt (§3.8). */
export const roleLabelSchema = z.string().trim().min(1).max(64)

export const roleSummarySchema = z.object({
  id: z.uuid(),
  key: z.string(),
  labelDe: roleLabelSchema,
  labelEn: roleLabelSchema,
  isSystem: z.boolean(),
  permissionKeys: z.array(z.string()),
  userCount: z.number().int().min(0),
})

export const roleListResponseSchema = z.object({
  roles: z.array(roleSummarySchema),
})

export const createRoleRequestSchema = z.object({
  key: roleKeySchema,
  labelDe: roleLabelSchema,
  labelEn: roleLabelSchema,
  permissionKeys: permissionKeysSchema.default([]),
})

export const updateRoleRequestSchema = z.object({
  labelDe: roleLabelSchema.optional(),
  labelEn: roleLabelSchema.optional(),
  permissionKeys: permissionKeysSchema.optional(),
})

/**
 * The holders of a role (§3.8): the complete list of user ids that carry the
 * role after the call. Writing it needs `role.write` and `user.write`.
 */
export const updateRoleMembersRequestSchema = z.object({
  userIds: z
    .array(z.uuid())
    .transform((ids) => [...new Set(ids)])
    .pipe(z.array(z.uuid())),
})

export type RoleKeyInput = z.infer<typeof roleKeySchema>
export type RoleSummary = z.infer<typeof roleSummarySchema>
export type RoleListResponse = z.infer<typeof roleListResponseSchema>
export type CreateRoleRequest = z.infer<typeof createRoleRequestSchema>
export type UpdateRoleRequest = z.infer<typeof updateRoleRequestSchema>
export type UpdateRoleMembersRequest = z.infer<typeof updateRoleMembersRequestSchema>
