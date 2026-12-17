import { eq } from 'drizzle-orm'
import type { FastifyPluginAsync } from 'fastify'
import {
  changeMyPasswordRequestSchema,
  loginRequestSchema,
  meResponseSchema,
  updateMyUserRequestSchema,
  userSummarySchema,
} from '@stoerdesk/shared'

import { roles, userRoles, users } from '../db/schema'
import { readCustomerPortalSwitches } from '../settings/customers'
import type { Env } from '../config/env'
import { hashPassword, verifyPassword } from './password'
import { effectivePermissions, loadEffectivePermissions } from './requirePermission'
import {
  createSession,
  destroySession,
  destroyUserSessions,
  hashSessionToken,
  loadUserRoleKeys,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from './session'
import type { AuthPluginOptions } from './sessionPlugin'
import { requireUser } from './sessionPlugin'

/**
 * Login attempts per minute and IP (`PLAN.md` §15, `specs/01-rbac.md` §3.6).
 * Configurable via `LOGIN_RATE_LIMIT_MAX` / `LOGIN_RATE_LIMIT_WINDOW`; the
 * production default is 5/min. The throwaway E2E API raises it so the
 * sequential sign-ins of the E2E suite never trip `rate_limited`.
 */
function loginRateLimit(env: Env) {
  return {
    max: env.LOGIN_RATE_LIMIT_MAX,
    timeWindow: env.LOGIN_RATE_LIMIT_WINDOW,
  } as const
}

/**
 * Real Argon2id hash of a throw-away value. A login for an unknown e-mail verifies
 * against it, so the response time does not tell whether the account exists — the
 * status code already does not.
 */
const DECOY_HASH =
  '$argon2id$v=19$m=65536,p=4,t=3$unzo0GQ7sK3GbZK+7Cav5g$0U9hoGjgtOcnK1NfNTJPT9Iv9Etv3EcqNf78npyaXZk'

/**
 * Login, logout and `me` (`specs/01-rbac.md` §3.6). Errors are always
 * `{ code, params }`; the session cookie is the only credential and never carries
 * a user id.
 */
export const authRoutes: FastifyPluginAsync<AuthPluginOptions> = async (app, { database, env }) => {
  app.post(
    '/api/v1/auth/login',
    { config: { rateLimit: loginRateLimit(env) } },
    async (request, reply) => {
      const parsed = loginRequestSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.code(400).send({
          code: 'invalid_request',
          params: { fields: parsed.error.issues.map((issue) => issue.path.join('.')) },
        })
      }

      const { email, password } = parsed.data

      const [account] = await database
        .select({
          id: users.id,
          email: users.email,
          givenName: users.givenName,
          familyName: users.familyName,
          locale: users.locale,
          theme: users.theme,
          passwordHash: users.passwordHash,
          active: users.active,
          mustChangePassword: users.mustChangePassword,
          mobilePhone: users.mobilePhone,
          historyShowInternal: users.historyShowInternal,
        })
        .from(users)
        .where(eq(users.email, email))
        .limit(1)

      // One 401 for unknown account, wrong password and deactivated account.
      const passwordMatches = await verifyPassword(account?.passwordHash ?? DECOY_HASH, password)

      if (account === undefined || account.active !== true || passwordMatches !== true) {
        // No e-mail in the log line: a failed login is PII, only the code is logged.
        request.log.warn({ code: 'login_failed' })
        await app.auditLog.event({
          level: 'warn',
          source: 'auth',
          action: 'auth.login_failed',
          actorId: account?.id ?? null,
          code: 'invalid_credentials',
          requestId: request.id,
          details: {
            reason:
              account === undefined
                ? 'unknown_account'
                : account.active !== true
                  ? 'inactive_account'
                  : 'wrong_password',
          },
        })

        return reply.code(401).send({ code: 'invalid_credentials', params: {} })
      }

      const roleKeys = await loadUserRoleKeys(database, account.id)

      // §19.13 (ADR-0062): the customer portal is switched off in many
      // installations — a customer may then not sign in at all.
      if (roleKeys.includes('customer')) {
        const switches = await readCustomerPortalSwitches(database)

        if (!switches.portalEnabled) {
          request.log.warn({ code: 'customer_portal_disabled' })

          return reply.code(403).send({ code: 'customer_portal_disabled', params: {} })
        }
      }

      const session = await createSession(database, account.id, env.SESSION_TTL_HOURS)

      reply.setCookie(
        SESSION_COOKIE_NAME,
        session.token,
        sessionCookieOptions(env, session.expiresAt),
      )

      await app.auditLog.event({
        level: 'info',
        source: 'auth',
        action: 'auth.login',
        actorId: account.id,
        requestId: request.id,
        details: { roles: roleKeys },
      })

      const roles = roleKeys
      const permissions = await loadEffectivePermissions(database, account.id)

      return reply.code(200).send(
        meResponseSchema.parse({
          user: {
            id: account.id,
            email: account.email,
            givenName: account.givenName,
            familyName: account.familyName,
            locale: account.locale,
            theme: account.theme,
            roles,
            permissions,
            mustChangePassword: account.mustChangePassword,
            mobilePhone: account.mobilePhone,
            historyShowInternal: account.historyShowInternal,
          },
        }),
      )
    },
  )

  // „Auf allen Geräten abmelden“: revokes every session (= remembered device) of
  // the account, including the current one.
  app.post('/api/v1/auth/logout-all', { preHandler: requireUser }, async (request, reply) => {
    const userId = request.user?.id

    if (userId !== undefined) {
      await destroyUserSessions(database, userId)
      await app.auditLog.event({
        level: 'info',
        source: 'auth',
        action: 'auth.logout_all',
        actorId: userId,
        requestId: request.id,
      })
    }

    reply.clearCookie(SESSION_COOKIE_NAME, {
      path: '/',
      sameSite: env.COOKIE_SAME_SITE,
      secure: env.COOKIE_SECURE,
    })

    return reply.code(204).send()
  })

  app.post('/api/v1/auth/logout', async (request, reply) => {
    // SEC-006: without the session cookie there is nothing to destroy; answering 204
    // keeps the response shape stable so a cross-site POST (which browsers drop
    // cookies for under SameSite) can never force a logout on another origin.
    const token = request.cookies[SESSION_COOKIE_NAME]

    if (token !== undefined && token !== '') {
      await destroySession(database, token)
      await app.auditLog.event({
        level: 'info',
        source: 'auth',
        action: 'auth.logout',
        actorId: request.user?.id ?? null,
        requestId: request.id,
      })
    }

    reply.clearCookie(SESSION_COOKIE_NAME, {
      path: '/',
      sameSite: env.COOKIE_SAME_SITE,
      secure: env.COOKIE_SECURE,
    })

    return reply.code(204).send()
  })

  // `requireUser` already answered 401 for an anonymous request, so `request.user`
  // is set here; the permissions come from the same request-scoped resolution the
  // guards use (`specs/01-rbac.md` §3.7).
  //
  // The route stays readable while the account carries an open password change
  // (§3.9): the client needs the flag to show the form of the own password.
  app.get(
    '/api/v1/me',
    { preHandler: [requireUser], config: { allowPendingPasswordChange: true } },
    async (request) => {
      const permissions = await effectivePermissions(request, database)
      // The own mobile number (ADR-0078) is read here and not carried by the
      // session: only the own profile needs it.
      const [own] = await database
        .select({
          mobilePhone: users.mobilePhone,
          historyShowInternal: users.historyShowInternal,
        })
        .from(users)
        .where(eq(users.id, request.user?.id ?? ''))
        .limit(1)

      return meResponseSchema.parse({
        user: {
          ...request.user,
          permissions,
          mustChangePassword: request.user?.mustChangePassword,
          mobilePhone: own?.mobilePhone ?? null,
          historyShowInternal: own?.historyShowInternal ?? true,
        },
      })
    },
  )

  // Self-service: every authenticated user may edit their own profile. Roles,
  // active state and e-mail stay admin-only (`PATCH /api/v1/users/:id`,
  // WP-M1-09). Password is optional — left unset means "keep the current one".
  //
  // The route stays reachable while the account carries an open password change
  // (§3.9): it is the way to set the own password. A written password clears
  // the flag and ends the sessions of the other devices.
  app.patch(
    '/api/v1/users/me',
    { preHandler: [requireUser], config: { allowPendingPasswordChange: true } },
    async (request, reply) => {
      const user = request.user

      if (user === undefined) {
        return reply.code(401).send({ code: 'session_invalid', params: {} })
      }

      const userId = user.id
      const parsed = updateMyUserRequestSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.code(400).send({
          code: 'invalid_request',
          params: {
            fields: [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))],
          },
        })
      }

      const { givenName, familyName, locale, theme, password, mobilePhone, historyShowInternal } =
        parsed.data
      const passwordHash = password === undefined ? undefined : await hashPassword(password)

      const targetRows = await database
        .select({
          id: users.id,
          email: users.email,
          givenName: users.givenName,
          familyName: users.familyName,
          locale: users.locale,
          theme: users.theme,
          active: users.active,
          mustChangePassword: users.mustChangePassword,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1)

      const [target] = targetRows

      if (target === undefined) {
        return reply.code(404).send({ code: 'user_not_found', params: { fields: ['id'] } })
      }

      const roleRows = await database
        .select({ key: roles.key })
        .from(userRoles)
        .innerJoin(roles, eq(roles.id, userRoles.roleId))
        .where(eq(userRoles.userId, userId))
      const currentRoleKeys = roleRows.map((row) => row.key).sort()

      await database
        .update(users)
        .set({
          givenName: givenName ?? target.givenName,
          familyName: familyName ?? target.familyName,
          locale: locale ?? target.locale,
          theme: theme ?? target.theme,
          // `undefined` keeps the number, `null` clears it (ADR-0078).
          ...(mobilePhone === undefined ? {} : { mobilePhone }),
          ...(historyShowInternal === undefined ? {} : { historyShowInternal }),
          updatedAt: new Date(),
          ...(passwordHash === undefined ? {} : { passwordHash, mustChangePassword: false }),
        })
        .where(eq(users.id, userId))

      if (passwordHash !== undefined) {
        // The sessions die with the secret (§3.9): the session of this browser
        // stays alive, the sessions of the other devices do not.
        const token = request.cookies[SESSION_COOKIE_NAME]

        await destroyUserSessions(
          database,
          userId,
          token === undefined || token === '' ? undefined : hashSessionToken(token),
        )
      }

      return reply.code(200).send(
        userSummarySchema.parse({
          id: target.id,
          email: target.email,
          givenName: givenName ?? target.givenName,
          familyName: familyName ?? target.familyName,
          locale: locale ?? target.locale,
          theme: theme ?? target.theme,
          active: target.active,
          roleKeys: currentRoleKeys,
          mustChangePassword: passwordHash === undefined ? target.mustChangePassword : false,
        }),
      )
    },
  )

  // Self-service: the colleague replaces their own password. The old password is
  // verified against the stored hash, so a stolen session alone is not enough.
  // A written password clears the one-time-password flag and ends the sessions
  // of the other devices (§3.9).
  app.post(
    '/api/v1/users/me/password',
    { preHandler: [requireUser], config: { allowPendingPasswordChange: true } },
    async (request, reply) => {
      const user = request.user

      if (user === undefined) {
        return reply.code(401).send({ code: 'session_invalid', params: {} })
      }

      const parsed = changeMyPasswordRequestSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.code(400).send({
          code: 'invalid_request',
          params: {
            fields: [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))],
          },
        })
      }

      const { oldPassword, newPassword } = parsed.data

      const [account] = await database
        .select({ id: users.id, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1)

      if (account === undefined) {
        return reply.code(404).send({ code: 'user_not_found', params: { fields: ['id'] } })
      }

      const passwordMatches = await verifyPassword(account.passwordHash, oldPassword)

      if (passwordMatches !== true) {
        return reply.code(400).send({ code: 'password_wrong', params: { fields: ['oldPassword'] } })
      }

      const passwordHash = await hashPassword(newPassword)

      await database
        .update(users)
        .set({ passwordHash, mustChangePassword: false, updatedAt: new Date() })
        .where(eq(users.id, user.id))

      // The sessions die with the secret: the session of this browser stays
      // alive, the sessions of the other devices do not.
      const token = request.cookies[SESSION_COOKIE_NAME]

      await destroyUserSessions(
        database,
        user.id,
        token === undefined || token === '' ? undefined : hashSessionToken(token),
      )

      return reply.code(200).send({ ok: true })
    },
  )
}
