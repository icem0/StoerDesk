import { createHash, randomBytes } from 'node:crypto'

import { and, eq, lte, ne } from 'drizzle-orm'

import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { roles, sessions, userRoles, users } from '../db/schema'

/**
 * Session handling of `specs/01-rbac.md` §3.6.
 *
 * The cookie carries a 256-bit random token; the database holds only its SHA-256
 * hash, so a read copy of `sessions` (backup, log leak, compromised reader) cannot
 * be replayed as a cookie. The token never reaches a log line either.
 */

export const SESSION_COOKIE_NAME = 'session'

/** 256 bits of randomness, base64url encoded in the cookie (ADR-0002 style ids aside). */
const SESSION_TOKEN_BYTES = 32

type SessionDatabase = Database['database']
type SessionTransaction = Parameters<Parameters<Database['database']['transaction']>[0]>[0]

/** The database or a transaction of it — the sessions die with the secret. */
type SessionExecutor = SessionDatabase | SessionTransaction

export type SessionUser = {
  id: string
  email: string
  givenName: string
  familyName: string
  locale: string
  theme: string
  /**
   * The flag of an open password change (`specs/01-rbac.md` §3.9, ADR-0031):
   * `true` while the password of the account is a one-time password.
   */
  mustChangePassword: boolean
}

/** Options for `reply.setCookie` / `reply.clearCookie` of the session cookie. */
export type SessionCookieOptions = {
  httpOnly: true
  sameSite: 'lax' | 'strict' | 'none'
  secure: boolean
  path: string
  maxAge: number
}

export type SessionHandle = {
  token: string
  expiresAt: Date
}

/** New session token. Returned exactly once — only its hash is stored. */
export function generateSessionToken(): string {
  return randomBytes(SESSION_TOKEN_BYTES).toString('base64url')
}

/** SHA-256 of the token in lower case hex, the value of `sessions.token_hash`. */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

/** Creates a session row and hands out the plaintext token for the cookie. */
export async function createSession(
  database: SessionDatabase,
  userId: string,
  ttlHours: number,
): Promise<SessionHandle> {
  const token = generateSessionToken()
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000)

  await database.insert(sessions).values({ userId, tokenHash: hashSessionToken(token), expiresAt })

  return { token, expiresAt }
}

/**
 * Resolves a token to its user.
 *
 * One query over `sessions ⋈ users`: expired rows of that token are removed on
 * read, and a session of a deactivated account is treated as no session at all,
 * so deactivation takes effect without any cleanup job.
 */
export async function loadSession(
  database: SessionDatabase,
  token: string,
): Promise<SessionUser | undefined> {
  return (await loadSessionWithMeta(database, token))?.user
}

export type LoadedSession = {
  user: SessionUser
  expiresAt: Date
  createdAt: Date
}

/** Like `loadSession`, plus the timestamps the sliding renewal needs. */
export async function loadSessionWithMeta(
  database: SessionDatabase,
  token: string,
): Promise<LoadedSession | undefined> {
  if (token === '') {
    return undefined
  }

  const tokenHash = hashSessionToken(token)
  const now = new Date()

  const rows = await database
    .select({
      id: users.id,
      email: users.email,
      givenName: users.givenName,
      familyName: users.familyName,
      locale: users.locale,
      theme: users.theme,
      active: users.active,
      mustChangePassword: users.mustChangePassword,
      expiresAt: sessions.expiresAt,
      createdAt: sessions.createdAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.tokenHash, tokenHash))

  const [current] = rows.filter((row) => row.active === true && row.expiresAt > now)

  if (rows.some((row) => row.expiresAt <= now)) {
    await database
      .delete(sessions)
      .where(and(eq(sessions.tokenHash, tokenHash), lte(sessions.expiresAt, now)))
  }

  if (current === undefined) {
    return undefined
  }

  return {
    expiresAt: current.expiresAt,
    createdAt: current.createdAt,
    user: {
      id: current.id,
      email: current.email,
      givenName: current.givenName,
      familyName: current.familyName,
      locale: current.locale,
      theme: current.theme,
      mustChangePassword: current.mustChangePassword,
    },
  }
}

/**
 * Sliding renewal: a session that is used stays valid. The idle lifetime
 * (`ttlHours`) restarts on use, but never beyond the absolute maximum age
 * (`maxAgeDays` after login), so a stolen cookie cannot live forever. The row
 * is written only once less than half of the idle lifetime is left, which
 * keeps the write load at about one update per session per half lifetime.
 * Returns the new expiry when the session was extended.
 */
export async function renewSession(
  database: SessionDatabase,
  token: string,
  loaded: Pick<LoadedSession, 'expiresAt' | 'createdAt'>,
  ttlHours: number,
  maxAgeDays: number,
): Promise<Date | undefined> {
  const now = Date.now()
  const ttlMs = ttlHours * 60 * 60 * 1000

  if (loaded.expiresAt.getTime() - now > ttlMs / 2) {
    return undefined
  }

  const hardLimit = loaded.createdAt.getTime() + maxAgeDays * 24 * 60 * 60 * 1000
  const next = Math.min(now + ttlMs, hardLimit)

  if (next <= loaded.expiresAt.getTime()) {
    return undefined
  }

  const expiresAt = new Date(next)

  await database
    .update(sessions)
    .set({ expiresAt })
    .where(eq(sessions.tokenHash, hashSessionToken(token)))

  return expiresAt
}

/** Logout: the row is gone, an unknown token is not an error. */
export async function destroySession(database: SessionDatabase, token: string): Promise<void> {
  if (token === '') {
    return
  }

  await database.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(token)))
}

/**
 * Deletes the sessions of a user — the sessions die with the secret
 * (`specs/01-rbac.md` §3.9, ADR-0031): the reset of a password ends every
 * open session of the account, and the change of the own password ends every
 * session except the one of the browser that changed it.
 */
export async function destroyUserSessions(
  database: SessionExecutor,
  userId: string,
  keepTokenHash?: string,
): Promise<void> {
  const scope =
    keepTokenHash === undefined
      ? eq(sessions.userId, userId)
      : and(eq(sessions.userId, userId), ne(sessions.tokenHash, keepTokenHash))

  await database.delete(sessions).where(scope)
}

/**
 * Role keys of a user, read per request so a role change takes effect without a
 * new login (§3.2). Permission resolution itself belongs to WP-M1-08.
 */
export async function loadUserRoleKeys(
  database: SessionDatabase,
  userId: string,
): Promise<string[]> {
  const rows = await database
    .select({ key: roles.key })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, userId))

  return rows.map((row) => row.key)
}

/** Cookie attributes from the environment: `httpOnly` always, `Secure` in production. */
export function sessionCookieOptions(env: Env, expiresAt: Date): SessionCookieOptions {
  return {
    httpOnly: true,
    sameSite: env.COOKIE_SAME_SITE,
    secure: env.COOKIE_SECURE,
    path: '/',
    maxAge: Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
  }
}
