import { randomBytes } from 'node:crypto'
import { lt } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import type { AuditChange } from '@stoerdesk/shared'

import type { Database } from '../db/client'
import { auditEvents } from '../db/schema'

/**
 * The recorder of the protocol (ADR-0071, `specs/14-nfr.md` §15.4).
 *
 * Every writing request (`POST`, `PUT`, `PATCH`, `DELETE`) of `/api/v1` writes
 * one row into `audit_events` — who, from which address, which route, which
 * target, the outcome and the changed fields. The routes whose history the
 * instance already keeps elsewhere (tickets → `ticket_events`, shifts →
 * `oncall_events`) and the noise of a user's own inbox stay out.
 *
 * **Before and after.** A `PUT`, `PATCH` or `DELETE` reads the same address
 * with `GET` before the handler runs and — for a write — once more after it,
 * as the signed-in user: the protocol stores the fields that differ. The read
 * goes through the guards of the route, so the protocol never holds more than
 * the user could see, and the answers of the API carry no secret. Fields whose
 * name says secret (password, token, secret, hash …) read `***` regardless.
 * A `POST` stores the fields of its request body (redacted the same way).
 *
 * The row is written in `onSend`, before the answer leaves. The recorder never fails a request: an error while writing the row is logged
 * with its code only.
 */

type Db = Database['database']

type AuditState = {
  route: string
  before: unknown
  payload: string | undefined
}

declare module 'fastify' {
  interface FastifyRequest {
    auditState?: AuditState
  }
}

/** The days a row of `audit_events` is kept (ADR-0071); migration 0071 enforces it. */
export const AUDIT_RETENTION_DAYS = 365

/**
 * The header that marks the snapshot read of the recorder. Its value is a
 * random token of the process, so a client cannot forge it; the global rate
 * limit lets these reads pass (`index.ts`).
 */
export const AUDIT_SNAPSHOT_HEADER = 'x-stoerdesk-audit-snapshot'
export const AUDIT_SNAPSHOT_TOKEN = randomBytes(24).toString('hex')

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** Routes whose history lives elsewhere or that are noise of a single user. */
const EXCLUDED_PREFIXES = [
  '/api/v1/tickets',
  '/api/v1/public/tickets',
  '/api/v1/public/objects',
  '/api/v1/public/altcha',
  '/api/v1/customer/tickets',
  '/api/v1/notifications/items',
  '/api/v1/notifications/mute',
  '/api/v1/notifications/accounts/webpush/check',
  '/api/v1/oncall/shifts',
  '/api/v1/oncall/swaps',
]

/** Anonymous routes that are recorded all the same: sign-in and password reset. */
const ANONYMOUS_ROUTES = new Set([
  '/api/v1/auth/login',
  '/api/v1/public/auth/password-reset',
  '/api/v1/public/auth/token/:token/password',
  '/api/v1/public/auth/register',
])

const SECRET_FIELD = /pass(word)?|secret|token|credential|private|hash|cookie|authorization|signing|vapid/i
const MAX_CHANGES = 80
const MAX_VALUE_LENGTH = 300
const MAX_PAYLOAD_LENGTH = 256 * 1024
const LABEL_FIELDS = ['name', 'label', 'email', 'title', 'key', 'objectNo', 'ticketNo']

export function isAuditedRoute(method: string, route: string | undefined): route is string {
  if (!WRITE_METHODS.has(method) || route === undefined || !route.startsWith('/api/v1/')) {
    return false
  }

  return !EXCLUDED_PREFIXES.some((prefix) => route === prefix || route.startsWith(`${prefix}/`))
}

/** The area of a route: `/api/v1/admin/statuses/:key` → `statuses`. */
export function areaOf(route: string): string {
  const segments = route.replace(/^\/api\/v1\//, '').split('/')

  if (segments[0] === 'public' && segments[1] === 'auth') {
    return 'auth'
  }

  if ((segments[0] === 'admin' || segments[0] === 'settings') && segments[1] !== undefined) {
    return segments[0] === 'settings' ? 'settings' : (segments[1] ?? 'admin')
  }

  return segments[0] ?? 'unknown'
}

/** The machine key of the action of a route. */
export function actionOf(method: string, route: string, statusCode: number): string {
  if (route === '/api/v1/auth/login') {
    return statusCode < 400 ? 'login' : 'login_failed'
  }

  if (route === '/api/v1/auth/logout') {
    return 'logout'
  }

  if (route.endsWith('/password') || route.endsWith('/password-reset')) {
    return route.includes('/public/') ? 'password_reset' : 'password_change'
  }

  if (method === 'DELETE') {
    return 'delete'
  }

  if (method === 'PUT' || method === 'PATCH') {
    return 'update'
  }

  const segments = route.replace(/^\/api\/v1\//, '').split('/')
  const rest = segments[0] === 'admin' || segments[0] === 'settings' ? segments.slice(2) : segments.slice(1)
  const literal = [...rest].reverse().find((segment) => !segment.startsWith(':'))

  return rest.length === 0 || literal === undefined ? 'create' : literal
}

function outcomeOf(statusCode: number): 'ok' | 'denied' | 'failed' {
  if (statusCode < 400) return 'ok'
  if (statusCode === 401 || statusCode === 403) return 'denied'
  return 'failed'
}

function truncate(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.length > MAX_VALUE_LENGTH ? `${value.slice(0, MAX_VALUE_LENGTH)}…` : value
  }

  if (value !== null && typeof value === 'object') {
    const text = JSON.stringify(value)
    return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : value
  }

  return value
}

/** Flattens a JSON value into dotted paths (depth 4); arrays stay one value. */
export function flatten(value: unknown, prefix = '', depth = 0, out = new Map<string, unknown>()) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value) && depth < 4) {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      flatten(child, prefix === '' ? key : `${prefix}.${key}`, depth + 1, out)
    }

    if (Object.keys(value as Record<string, unknown>).length === 0 && prefix !== '') {
      out.set(prefix, value)
    }

    return out
  }

  if (prefix !== '') {
    out.set(prefix, value)
  }

  return out
}

function isSecret(path: string): boolean {
  return path.split('.').some((segment) => SECRET_FIELD.test(segment))
}

/** The fields that differ between `before` and `after`, secrets redacted. */
export function diff(before: unknown, after: unknown): AuditChange[] {
  const left = flatten(before)
  const right = flatten(after)
  const fields = new Set([...left.keys(), ...right.keys()])
  const changes: AuditChange[] = []

  for (const field of fields) {
    const a = left.get(field)
    const b = right.get(field)

    if (JSON.stringify(a) === JSON.stringify(b)) {
      continue
    }

    const secret = isSecret(field)
    const change: AuditChange = { field }

    if (left.has(field)) change.before = secret ? '***' : truncate(a)
    if (right.has(field)) change.after = secret ? '***' : truncate(b)

    changes.push(change)

    if (changes.length >= MAX_CHANGES) break
  }

  return changes
}

function parseJson(text: string | undefined): unknown {
  if (text === undefined || text === '') return undefined

  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

/** A readable name of the target from a snapshot: its name, e-mail, key … */
function labelOf(value: unknown): string | undefined {
  const fields = flatten(value)

  for (const name of LABEL_FIELDS) {
    for (const [path, field] of fields) {
      if ((path === name || path.endsWith(`.${name}`)) && typeof field === 'string' && field !== '' && !isSecret(path)) {
        return field.slice(0, 120)
      }
    }
  }

  return undefined
}

function targetOf(request: FastifyRequest, before: unknown, after: unknown): string | null {
  const params = Object.values((request.params ?? {}) as Record<string, unknown>)
    .filter((value): value is string => typeof value === 'string' && value !== '')
    .filter((_, index) => !request.routeOptions.url?.includes(':token') || index > 0)
  const label = labelOf(before) ?? labelOf(after)
  const parts = [params.join('/'), label].filter((part): part is string => part !== undefined && part !== '')

  if (parts.length === 0) return null
  if (parts.length === 2 && parts[0] === parts[1]) return parts[0] ?? null

  return parts.length === 2 ? `${parts[0]} (${parts[1]})` : (parts[0] ?? null)
}

/** Finds the item whose id, key … equals `value` in any list of a collection answer. */
export function findItem(collection: unknown, value: string): unknown {
  if (Array.isArray(collection)) {
    for (const item of collection) {
      if (item !== null && typeof item === 'object') {
        const record = item as Record<string, unknown>
        if (['id', 'key', 'kind', 'objectNo', 'ticketNo', 'channel'].some((name) => record[name] === value)) {
          return item
        }
      }
    }

    return undefined
  }

  if (collection !== null && typeof collection === 'object') {
    for (const child of Object.values(collection as Record<string, unknown>)) {
      const found = findItem(child, value)
      if (found !== undefined) return found
    }
  }

  return undefined
}

/**
 * The state of the target as the signed-in user reads it: the same address
 * with `GET`, or — where the API has no single read — the item of the parent
 * list whose id or key is the last parameter of the route.
 */
async function snapshot(app: FastifyInstance, request: FastifyRequest): Promise<unknown> {
  const headers: Record<string, string> = { [AUDIT_SNAPSHOT_HEADER]: AUDIT_SNAPSHOT_TOKEN }

  if (typeof request.headers.cookie === 'string') headers.cookie = request.headers.cookie
  if (typeof request.headers.authorization === 'string') {
    headers.authorization = request.headers.authorization
  }

  const direct = await app.inject({ method: 'GET', url: request.url, headers })

  if (direct.statusCode === 200) {
    return parseJson(direct.body)
  }

  const route = request.routeOptions.url ?? ''
  const last = route.split('/').at(-1) ?? ''

  if (!last.startsWith(':')) {
    return undefined
  }

  const value = (request.params as Record<string, unknown>)[last.slice(1)]
  const path = request.url.split('?')[0] ?? ''
  const parent = path.slice(0, path.lastIndexOf('/'))

  if (typeof value !== 'string' || parent === '') {
    return undefined
  }

  const list = await app.inject({ method: 'GET', url: parent, headers })

  // A list past the payload limit is not searched (WP-M60-09): the entry then
  // carries the body of the request, as a `POST` does.
  if (list.statusCode !== 200 || list.body.length > MAX_PAYLOAD_LENGTH) {
    return undefined
  }

  return findItem(parseJson(list.body), value)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Whether the answer of a write is the target itself, in the shape its read had
 * before (WP-M60-09): an object with exactly the keys of the snapshot. Then the
 * answer is the state after the write and no second read is needed.
 */
export function answerIsTheTarget(before: unknown, answered: unknown): boolean {
  if (!isPlainObject(before) || !isPlainObject(answered)) return false

  const keys = Object.keys(before)

  return keys.length > 0 && keys.length === Object.keys(answered).length && keys.every((key) => key in answered)
}

function actorOf(request: FastifyRequest, payload: unknown) {
  if (request.user !== undefined) {
    const name = `${request.user.givenName} ${request.user.familyName}`.trim()
    return {
      actorKind: 'user',
      actorUserId: request.user.id,
      actorLabel: name === '' ? request.user.email : `${name} <${request.user.email}>`,
    }
  }

  if (request.apiKey !== undefined) {
    return { actorKind: 'api_key', actorUserId: null, actorLabel: request.apiKey.id }
  }

  // The sign-in: the answer names the account, a failed one only the address typed.
  const body = (request.body ?? {}) as Record<string, unknown>
  const answered = flatten(payload)
  const userId = answered.get('user.id')
  const email = typeof body.email === 'string' ? body.email.slice(0, 254) : null

  return {
    actorKind: 'anonymous',
    actorUserId: typeof userId === 'string' ? userId : null,
    actorLabel: email,
  }
}

let lastRetentionRun = 0

/** Drops the rows older than the retention, at most once an hour. */
export async function deleteExpiredAuditEvents(database: Db, now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000)
  const deleted = await database
    .delete(auditEvents)
    .where(lt(auditEvents.at, cutoff))
    .returning({ id: auditEvents.id })

  return deleted.length
}

export const auditPlugin = fp<{ database: Db }>(
  async (app, { database }) => {
    app.addHook('preHandler', async (request) => {
      const route = request.routeOptions.url

      if (!isAuditedRoute(request.method, route)) return
      if (request.user === undefined && request.apiKey === undefined && !ANONYMOUS_ROUTES.has(route)) {
        return
      }

      const state: AuditState = { route, before: undefined, payload: undefined }
      request.auditState = state

      if (request.method !== 'POST') {
        try {
          state.before = await snapshot(app, request)
        } catch {
          state.before = undefined
        }
      }
    })

    // The row is written before the answer leaves (`onSend`), so a client that
    // reads the protocol right after its write finds the row.
    app.addHook('onSend', async (request, reply, payload) => {
      const state = request.auditState

      if (state === undefined) return payload

      request.auditState = undefined

      if (typeof payload === 'string' && payload.length <= MAX_PAYLOAD_LENGTH) {
        state.payload = payload
      }

      try {
        const statusCode = reply.statusCode
        const answered = parseJson(state.payload)
        let after: unknown

        if (statusCode < 400 && request.method !== 'DELETE' && state.before !== undefined) {
          after = answerIsTheTarget(state.before, answered) ? answered : await snapshot(app, request)
        }

        let changes: AuditChange[] = []

        if (request.method === 'POST' || state.before === undefined) {
          changes = statusCode < 400 || request.method === 'POST' ? diff(undefined, request.body ?? {}) : []
        } else if (request.method === 'DELETE') {
          changes = statusCode < 400 ? diff(state.before, undefined) : []
        } else if (after !== undefined) {
          changes = diff(state.before, after)
        }

        // A sign-in stores no field of its body: the e-mail is the actor, the password never.
        if (ANONYMOUS_ROUTES.has(state.route) || state.route === '/api/v1/auth/logout') {
          changes = []
        }

        const details: Record<string, unknown> = {}
        const code = flatten(answered).get('code')
        if (statusCode >= 400 && typeof code === 'string') details.code = code

        await database.insert(auditEvents).values({
          area: areaOf(state.route),
          action: actionOf(request.method, state.route, statusCode),
          ...actorOf(request, answered),
          ip: request.ip ?? null,
          method: request.method,
          route: state.route,
          target: state.route.includes(':token')
            ? null
            : state.route.startsWith('/api/v1/settings/')
              ? state.route.slice('/api/v1/settings/'.length)
              : targetOf(request, state.before, after ?? answered),
          statusCode,
          outcome: outcomeOf(statusCode),
          changes,
          details,
        })

        if (Date.now() - lastRetentionRun > 60 * 60 * 1000) {
          lastRetentionRun = Date.now()
          await deleteExpiredAuditEvents(database)
        }
      } catch (error) {
        request.log.warn({ code: 'audit_write_failed', err: (error as Error).message })
      }

      return payload
    })
  },
  { name: 'audit-recorder' },
)
