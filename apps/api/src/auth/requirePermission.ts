import { eq } from 'drizzle-orm'
import type { FastifyReply, FastifyRequest, preHandlerHookHandler } from 'fastify'
import fp from 'fastify-plugin'
import {
  isPermissionKey,
  PERMISSION_KEYS,
  type ApiKeyScope,
  type PermissionKey,
} from '@stoerdesk/shared'

import type { Database } from '../db/client'
import { permissions, rolePermissions, roles, userPermissions, userRoles } from '../db/schema'
import { rejectPendingPasswordChange } from './sessionPlugin'

/**
 * Effective permissions and the only enforcement point of the API
 * (`specs/01-rbac.md` §3.2, §3.7).
 *
 * Rights are resolved per request, never stored in the session or in a cookie:
 * a role change or an explicit denial takes effect on the next request without
 * a new login. Within one request the resolution happens once — several guards
 * on the same route share the cached promise.
 */

type PermissionDatabase = Database['database']

declare module 'fastify' {
  interface FastifyRequest {
    /** Effective permission keys of this request, resolved at most once. */
    effectivePermissions?: Promise<PermissionKey[]>
  }
}

/**
 * Effective permission keys of a user: the union of the role permissions plus the
 * explicit `allow` rows, minus every key with an explicit `deny` row — a denial
 * always wins. Two queries, sorted catalog keys, never translated text.
 */
export async function loadEffectivePermissions(
  database: PermissionDatabase,
  userId: string,
): Promise<PermissionKey[]> {
  const granted = await database
    .selectDistinct({ key: permissions.key, roleKey: roles.key })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(userRoles.userId, userId))

  // `admin` always holds every right of the catalog (`specs/01-rbac.md` §3.5):
  // neither the grants of the role nor an explicit denial can take one away.
  // The seed keeps every catalog key on `admin`, so the role shows up here.
  if (granted.some((row) => row.roleKey === 'admin')) {
    return [...PERMISSION_KEYS].sort()
  }

  const overrides = await database
    .select({ key: permissions.key, effect: userPermissions.effect })
    .from(userPermissions)
    .innerJoin(permissions, eq(permissions.id, userPermissions.permissionId))
    .where(eq(userPermissions.userId, userId))

  const denied = new Set(overrides.filter((row) => row.effect === 'deny').map((row) => row.key))
  const allowed = new Set([
    ...granted.map((row) => row.key),
    ...overrides.filter((row) => row.effect === 'allow').map((row) => row.key),
  ])

  return [...allowed]
    .filter((key) => denied.has(key) === false)
    .filter(isPermissionKey)
    .sort()
}

/** Same resolution as `loadEffectivePermissions`, cached on the request (§3.7). */
export function effectivePermissions(
  request: FastifyRequest,
  database: PermissionDatabase,
): Promise<PermissionKey[]> {
  const cached = request.effectivePermissions

  if (cached !== undefined) {
    return cached
  }

  // An anonymous request has no rights at all; the guards answer 401 before this
  // helper is ever reached, so the empty id only covers a direct call.
  const resolved = loadEffectivePermissions(database, request.user?.id ?? '')
  request.effectivePermissions = resolved

  return resolved
}

/**
 * The users with a right (`specs/01-rbac.md` §3.2): the union of the rights of
 * their roles and the explicit allows, minus the explicit denials — the same
 * resolution as `loadEffectivePermissions`, but for a group of users instead of
 * one.
 *
 * The group of the alarm of a failed delivery (§11.18, ADR-0052) is the group
 * of the users with `notification.read_all`: they are the ones who may read the
 * messages of the other users — the administration of the reach.
 */
export async function usersWithPermission(
  database: Pick<PermissionDatabase, 'select'>,
  key: PermissionKey,
): Promise<string[]> {
  const [permission] = await database
    .select({ id: permissions.id })
    .from(permissions)
    .where(eq(permissions.key, key))

  if (permission === undefined) {
    return []
  }

  const viaRole = await database
    .select({ userId: userRoles.userId })
    .from(userRoles)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, userRoles.roleId))
    .where(eq(rolePermissions.permissionId, permission.id))
    .groupBy(userRoles.userId)

  const overrides = await database
    .select({ userId: userPermissions.userId, effect: userPermissions.effect })
    .from(userPermissions)
    .where(eq(userPermissions.permissionId, permission.id))

  const denied = new Set(
    overrides.filter((row) => row.effect === 'deny').map((row) => row.userId),
  )
  const allowed = new Set(
    overrides.filter((row) => row.effect === 'allow').map((row) => row.userId),
  )

  const users = new Set<string>()

  for (const row of viaRole) {
    users.add(row.userId)
  }

  for (const userId of allowed) {
    users.add(userId)
  }

  // `admin` holds every right, an explicit denial included (`specs/01-rbac.md` §3.5).
  const admins = await database
    .select({ userId: userRoles.userId })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(roles.key, 'admin'))

  for (const row of admins) {
    users.add(row.userId)
  }

  const adminIds = new Set(admins.map((row) => row.userId))

  return [...users].filter((userId) => adminIds.has(userId) || denied.has(userId) === false)
}

/**
 * The check behind every guard: `401` without a session (authentication before
 * authorization), `403 { code: 'forbidden' }` without a matching key. Keys are
 * OR-linked, an unknown key is never held.
 */
async function checkPermission(
  database: PermissionDatabase,
  keys: readonly PermissionKey[],
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (request.user === undefined) {
    await reply.code(401).send({ code: 'session_invalid', params: {} })

    return
  }

  // The account whose password is a one-time password may not work before the
  // user sets a password of their own (`specs/01-rbac.md` §3.9).
  await rejectPendingPasswordChange(request, reply)

  if (reply.sent) {
    return
  }

  const held = await effectivePermissions(request, database)

  if (keys.some((key) => held.includes(key))) {
    return
  }

  // Keys are catalog constants, no PII — they help to spot a wrong guard.
  request.log.debug({ code: 'forbidden', required: keys })

  await reply.code(403).send({ code: 'forbidden', params: {} })
}

/**
 * Dual guard of the external routes (`specs/08-objects-api.md` §9.5, WP-M10-05):
 * a valid bearer key needs the scope, a session needs the permission. A key
 * without its scope answers `403 forbidden` and never falls back to a session.
 */
export function requireScopeOrPermission(
  database: PermissionDatabase,
  scope: ApiKeyScope,
  permission: PermissionKey,
): preHandlerHookHandler {
  return async (request, reply) => {
    if (request.apiKey !== undefined) {
      if (request.apiKey.scopes.includes(scope)) {
        return
      }

      request.log.debug({ code: 'forbidden', requiredScope: scope })
      await reply.code(403).send({ code: 'forbidden', params: {} })

      return
    }

    return checkPermission(database, [permission], request, reply)
  }
}

/** preHandler factory around `checkPermission`, used by every guarded route. */
export function requirePermission(
  database: PermissionDatabase,
  ...keys: PermissionKey[]
): preHandlerHookHandler {
  return async (request, reply) => checkPermission(database, keys, request, reply)
}

export type PermissionProbeOptions = {
  database: PermissionDatabase
}

/**
 * Probe routes for the guard, registered only when `NODE_ENV=test` (§3.7): the
 * comma-separated keys of `:keys` run through the same check the guards use, so
 * the tests exercise the real route chain instead of calling a preHandler by hand.
 */
export const permissionProbeRoutes = fp<PermissionProbeOptions>(
  async (app, { database }) => {
    app.get<{ Params: { keys: string } }>(
      '/api/v1/_test/require-permission/:keys',
      {
        preHandler: async (request, reply) => {
          const requested = request.params.keys
            .split(',')
            .map((key) => key.trim())
            .filter(isPermissionKey)

          await checkPermission(database, requested, request, reply)
        },
      },
      async () => ({ allowed: true }),
    )
  },
  { name: 'stoerdesk-permission-probe' },
)
