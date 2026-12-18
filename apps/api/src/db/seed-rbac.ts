import { count, eq } from 'drizzle-orm'

import {
  DEFAULT_ROLES,
  PERMISSION_KEYS,
  SYSTEM_ROLE_KEYS,
  SYSTEM_ROLE_LABELS,
  type PermissionKey,
  type SystemRoleKey,
} from '@stoerdesk/shared'

import { loadDotEnvFile } from '../config/env'
import { createDatabase, type Database } from './client'
import * as schema from './schema'

export type RbacSeedResult = {
  roles: number
  permissions: number
  rolePermissions: number
}

type RbacDatabase = Database['database']

function onlyValue<T>(rows: T[], what: string): T {
  const [row] = rows

  if (!row) {
    throw new Error(`seed-rbac: expected one ${what}`)
  }

  return row
}

function requireId(ids: Map<string, string>, key: string, what: string): string {
  const id = ids.get(key)

  if (id === undefined) {
    throw new Error(`seed-rbac: missing ${what} ${key}`)
  }

  return id
}

/**
 * Idempotent seed of the RBAC catalog (`specs/01-rbac.md` §3.5).
 *
 * The permission catalog is upserted on every run. The default roles of
 * `DEFAULT_ROLES` are a bootstrap only: they are created with their permission
 * set on the first run of an installation (no `admin` role yet) and belong to
 * the administration afterwards — a later run neither rewrites their rights nor
 * brings back a role the administration deleted. Only `admin` is ensured on
 * every run: it exists and holds every catalog permission, a new key of an
 * update included. Custom roles and all `user_permissions` rows stay untouched,
 * so running the seed twice changes nothing.
 */
export async function seedRbac(database: RbacDatabase): Promise<RbacSeedResult> {
  return database.transaction(async (tx) => {
    for (const key of PERMISSION_KEYS) {
      await tx
        .insert(schema.permissions)
        .values({ key })
        .onConflictDoNothing({ target: schema.permissions.key })
    }

    const adminBefore = await tx
      .select({ id: schema.roles.id })
      .from(schema.roles)
      .where(eq(schema.roles.key, 'admin'))
      .limit(1)
    const firstRun = adminBefore.length === 0

    // On an installed system only `admin` is ensured; the other default roles
    // are the administration's (`specs/01-rbac.md` §3.5).
    const roleKeys: readonly SystemRoleKey[] = firstRun ? SYSTEM_ROLE_KEYS : ['admin']

    const permissionRows = await tx
      .select({ id: schema.permissions.id, key: schema.permissions.key })
      .from(schema.permissions)
    const permissionIds = new Map(permissionRows.map((row) => [row.key, row.id]))

    for (const roleKey of roleKeys) {
      const inserted = await tx
        .insert(schema.roles)
        .values({
          key: roleKey,
          labelDe: SYSTEM_ROLE_LABELS[roleKey].de,
          labelEn: SYSTEM_ROLE_LABELS[roleKey].en,
          isSystem: true,
        })
        // The labels are set once: a label the administration changed survives the seed.
        .onConflictDoNothing({ target: schema.roles.key })
        .returning({ id: schema.roles.id })

      const [created] = inserted

      if (roleKey !== 'admin' && created === undefined) {
        // A custom role of the same key existed before the bootstrap: it is
        // left as the administration made it.
        continue
      }

      const roleId =
        created?.id ??
        onlyValue(
          await tx
            .select({ id: schema.roles.id })
            .from(schema.roles)
            .where(eq(schema.roles.key, roleKey)),
          'admin role',
        ).id

      if (roleKey === 'admin') {
        // `admin` always holds every right of the catalog.
        await tx
          .update(schema.roles)
          .set({ isSystem: true, updatedAt: new Date() })
          .where(eq(schema.roles.id, roleId))
      }

      const wanted = wantedPermissionIds(roleKey, permissionIds)

      if (wanted.length > 0) {
        await tx
          .insert(schema.rolePermissions)
          .values(wanted.map((permissionId) => ({ roleId, permissionId })))
          .onConflictDoNothing()
      }
    }

    const [roleCount, permissionCount, rolePermissionCount] = await Promise.all([
      tx.select({ value: count() }).from(schema.roles),
      tx.select({ value: count() }).from(schema.permissions),
      tx.select({ value: count() }).from(schema.rolePermissions),
    ])

    return {
      roles: Number(onlyValue(roleCount, 'role count').value),
      permissions: Number(onlyValue(permissionCount, 'permission count').value),
      rolePermissions: Number(onlyValue(rolePermissionCount, 'role permission count').value),
    }
  })
}

function wantedPermissionIds(roleKey: SystemRoleKey, permissionIds: Map<string, string>): string[] {
  return DEFAULT_ROLES[roleKey].map((key: PermissionKey) =>
    requireId(permissionIds, key, 'permission'),
  )
}

const invokedDirectly =
  process.argv[1]?.endsWith('seed-rbac.ts') === true ||
  process.argv[1]?.endsWith('seed-rbac.js') === true

if (invokedDirectly) {
  loadDotEnvFile()

  const { client, database } = createDatabase()

  try {
    const result = await seedRbac(database)

    process.stdout.write(
      `${JSON.stringify({
        seed: 'rbac',
        roles: result.roles,
        permissions: result.permissions,
        rolePermissions: result.rolePermissions,
      })}\n`,
    )
  } finally {
    await client.end()
  }
}
