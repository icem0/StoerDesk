import { inArray } from 'drizzle-orm'
import { PERMISSIONS, type PermissionKey } from '@stoerdesk/shared'

import type { Database } from '../../client'
import { permissions, rolePermissions, roles, userPermissions } from '../../schema'

type Db = Pick<Database['database'], 'insert' | 'select'>

/**
 * The rights of the former default role `manager` (Leitung): read access,
 * statistics and export. Since 2026-12-18 the role is no longer part of the
 * bootstrap (`specs/01-rbac.md` §3.1); tests that need such a reader create it
 * as a custom role.
 */
export const LEGACY_MANAGER_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.ticket.read,
  PERMISSIONS.ticket.reopen,
  PERMISSIONS.ticket.comment,
  PERMISSIONS.ticket.photoRead,
  PERMISSIONS.object.read,
  PERMISSIONS.oncall.read,
  PERMISSIONS.user.read,
  PERMISSIONS.settings.read,
  PERMISSIONS.stats.read,
  PERMISSIONS.stats.export,
  PERMISSIONS.notification.read,
  PERMISSIONS.notification.write,
]

/**
 * The object maintenance of the former `office` role: since 2026-12-18 the
 * default role `office` is the on-call distribution and objects belong to the
 * admin (`specs/01-rbac.md` §3.3). Tests of the object routes create this
 * maintainer as a custom role.
 */
export const OBJECT_OFFICE_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.ticket.read,
  PERMISSIONS.object.read,
  PERMISSIONS.object.write,
  PERMISSIONS.object.import,
  PERMISSIONS.user.read,
  PERMISSIONS.settings.read,
]

/** Creates a custom role with the given rights, as the role API would. */
export async function createCustomRole(
  db: Db,
  key: string,
  permissionKeys: readonly PermissionKey[],
): Promise<string> {
  const [role] = await db
    .insert(roles)
    .values({ key, labelDe: key, labelEn: key, isSystem: false })
    .returning({ id: roles.id })

  if (role === undefined) {
    throw new Error(`createCustomRole: ${key} not created`)
  }

  if (permissionKeys.length > 0) {
    const rows = await db
      .select({ id: permissions.id })
      .from(permissions)
      .where(inArray(permissions.key, [...permissionKeys]))

    await db
      .insert(rolePermissions)
      .values(rows.map((row) => ({ roleId: role.id, permissionId: row.id })))
  }

  return role.id
}

/** Denies one right to one user, as the user administration would (§3.10). */
export async function denyPermission(db: Db, userId: string, key: PermissionKey): Promise<void> {
  const [permission] = await db
    .select({ id: permissions.id })
    .from(permissions)
    .where(inArray(permissions.key, [key]))

  if (permission === undefined) {
    throw new Error(`denyPermission: ${key} unknown`)
  }

  await db.insert(userPermissions).values({ userId, permissionId: permission.id, effect: 'deny' })
}
