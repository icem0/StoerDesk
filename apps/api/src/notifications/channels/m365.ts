/**
 * Mail over Microsoft 365 (ADR-0069, ADR-0072): Microsoft Graph `sendMail`.
 * Exchange Online ends the password login of SMTP AUTH, so this way needs no
 * SMTP at all. Two ways to authenticate:
 *
 * - `app` — the client-credentials flow with the application permission
 *   `Mail.Send` and a client secret: no person signs in.
 * - `delegated` — the delegated permission `Mail.Send` of one signed-in user:
 *   the admin signs in once with the device code, the server keeps the
 *   refresh token (the write-only secret of the channel) and sends as that user.
 */

import { CHANNEL_TIMEOUT_MS, withDeadline } from './deadline'

export type GraphMode = 'app' | 'delegated'

export interface GraphConfig {
  /** Directory (tenant) ID of the Microsoft 365 tenant. */
  tenantId: string
  /** Application (client) ID of the app registration. */
  clientId: string
  /**
   * The write-only secret — never logged, never in an error: the client secret
   * of the app registration (`app`) or the refresh token of the signed-in user
   * (`delegated`).
   */
  clientSecret: string
  /** The sender mailbox the app sends as (`/users/{from}/sendMail`); unused when `delegated`. */
  from: string
  /** How the token is obtained; `app` is the default. */
  mode?: GraphMode
  /**
   * `delegated` only: called with a rotated refresh token so the caller can keep
   * it (the sliding window of the refresh token starts anew with every use).
   */
  onRefreshToken?: (refreshToken: string) => Promise<void>
}

export interface GraphMail {
  to: string[]
  subject: string
  html: string
}

/** The machine codes of ADR-0069 §6, each with a text in `settings.json`. */
export class GraphError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'GraphError'
    this.code = code
  }
}

type FetchImpl = typeof fetch

/** Microsoft 365 did not answer in time (WP-M60-01). */
const graphTimeout = (): GraphError =>
  new GraphError('http_timeout', `Microsoft 365 did not answer within ${CHANNEL_TIMEOUT_MS} ms`)

interface CachedToken {
  token: string
  expiresAt: number
}

/** One token per tenant, client and secret until shortly before it expires. */
const tokenCache = new Map<string, CachedToken>()

/** Empties the token cache — for tests. */
export const clearGraphTokenCache = (): void => tokenCache.clear()

const SAFETY_MS = 60_000

const errorCodeOf = (status: number, mode: GraphMode): string => {
  if (status === 401) return mode === 'delegated' ? 'm365_login_expired' : 'm365_auth_failed'
  if (status === 403) return mode === 'delegated' ? 'm365_forbidden_delegated' : 'm365_forbidden'
  if (status === 404) return 'm365_sender_unknown'
  if (status === 429) return 'm365_throttled'
  return 'm365_send_failed'
}

/** Never lets the secret into a message, even if a server echoes it back. */
const scrub = (text: string, secret: string): string =>
  secret === '' ? text : text.split(secret).join('***')

const DELEGATED_SCOPE = 'https://graph.microsoft.com/Mail.Send offline_access'

/**
 * The scope of the sign-in: the mail right, the lasting sign-in and the ID token
 * that names the account (`openid profile email`). The account comes from the ID
 * token — `GET /me` would need `User.Read`, which the app may not have.
 */
const LOGIN_SCOPE = `openid profile email ${DELEGATED_SCOPE}`

const tokenUrl = (tenantId: string): string =>
  `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`

async function readToken(config: GraphConfig, fetchImpl: FetchImpl, now: number): Promise<string> {
  const mode = config.mode ?? 'app'
  const key = `${mode}|${config.tenantId}|${config.clientId}|${config.clientSecret}`
  const cached = tokenCache.get(key)

  if (cached !== undefined && cached.expiresAt > now) {
    return cached.token
  }

  // `delegated` is a public client: the refresh token is the credential, no client secret.
  const form =
    mode === 'delegated'
      ? new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: config.clientId,
          refresh_token: config.clientSecret,
          scope: DELEGATED_SCOPE,
        })
      : new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: config.clientId,
          client_secret: config.clientSecret,
          scope: 'https://graph.microsoft.com/.default',
        })

  const response = await withDeadline(fetchImpl, graphTimeout)(tokenUrl(config.tenantId), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  })

  if (!response.ok) {
    const detail = scrub(await response.text().catch(() => ''), config.clientSecret)

    throw new GraphError(
      mode === 'delegated' ? 'm365_login_expired' : 'm365_auth_failed',
      `Token request failed (${response.status}) ${detail.slice(0, 300)}`.trim(),
    )
  }

  const body = (await response.json()) as {
    access_token?: string
    expires_in?: number
    refresh_token?: string
  }

  if (typeof body.access_token !== 'string' || body.access_token === '') {
    throw new GraphError(
      mode === 'delegated' ? 'm365_login_expired' : 'm365_auth_failed',
      'Token request returned no access token',
    )
  }

  if (
    mode === 'delegated' &&
    typeof body.refresh_token === 'string' &&
    body.refresh_token !== '' &&
    body.refresh_token !== config.clientSecret
  ) {
    // Keeping the new token is best effort: the old one stays valid, so a failing
    // write must never fail the send.
    await config.onRefreshToken?.(body.refresh_token).catch(() => undefined)
    tokenCache.set(`${mode}|${config.tenantId}|${config.clientId}|${body.refresh_token}`, {
      token: body.access_token,
      expiresAt: now + Math.max(0, (body.expires_in ?? 300) * 1000 - SAFETY_MS),
    })
  }

  tokenCache.set(key, {
    token: body.access_token,
    expiresAt: now + Math.max(0, (body.expires_in ?? 300) * 1000 - SAFETY_MS),
  })

  return body.access_token
}

/**
 * Sends one mail over Graph. `fetchImpl` and `now` are injectable so a test
 * never reaches Microsoft. The mail is not copied into the Sent Items.
 */
export async function sendViaGraph(
  config: GraphConfig,
  mail: GraphMail,
  fetchImpl: FetchImpl = fetch,
  now: number = Date.now(),
): Promise<void> {
  if (config.tenantId === '' || config.clientId === '' || config.clientSecret === '') {
    throw new GraphError('m365_incomplete', 'Tenant, client or secret is missing')
  }

  const token = await readToken(config, fetchImpl, now)

  const mode = config.mode ?? 'app'
  const response = await withDeadline(fetchImpl, graphTimeout)(
    mode === 'delegated'
      ? 'https://graph.microsoft.com/v1.0/me/sendMail'
      : `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(config.from)}/sendMail`,
    {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        message: {
          subject: mail.subject,
          body: { contentType: 'HTML', content: mail.html },
          toRecipients: mail.to.map((address) => ({ emailAddress: { address } })),
        },
        saveToSentItems: false,
      }),
    },
  )

  if (!response.ok) {
    if (response.status === 401) {
      tokenCache.clear()
    }

    const detail = scrub(await response.text().catch(() => ''), config.clientSecret)

    throw new GraphError(errorCodeOf(response.status, mode), `Send failed (${response.status}) ${detail.slice(0, 300)}`.trim())
  }
}

/** What the admin shows the user to sign in: the page and the code to type there. */
export interface DeviceLogin {
  userCode: string
  verificationUri: string
  expiresIn: number
  /** Seconds between two polls. */
  interval: number
  /** Kept on the server; never leaves it. */
  deviceCode: string
}

/** The answer of one poll of the device code. */
export type DevicePoll =
  | { state: 'pending' }
  | { state: 'done'; refreshToken: string; account: string }
  /** `detail` is the AADSTS number of Microsoft, if it named one — never a secret. */
  | { state: 'failed'; code: string; detail?: string }

/** The `AADSTS…` number of an answer of Microsoft, e.g. `AADSTS7000218`. */
const aadstsOf = (body: { error_codes?: unknown; error_description?: unknown }): string | undefined => {
  if (Array.isArray(body.error_codes) && typeof body.error_codes[0] === 'number') {
    return `AADSTS${body.error_codes[0]}`
  }

  const match =
    typeof body.error_description === 'string' ? /AADSTS\d+/.exec(body.error_description) : null

  return match?.[0]
}

/** The claims of an ID token that name the account — the payload only, no check. */
function accountOfIdToken(idToken: string | undefined): string {
  if (idToken === undefined) {
    return ''
  }

  try {
    // The token comes straight from the token endpoint over TLS; only its
    // payload is read to name the account, it grants nothing here.
    const payload = JSON.parse(
      Buffer.from(idToken.split('.')[1] ?? '', 'base64url').toString('utf8'),
    ) as { email?: unknown; preferred_username?: unknown; upn?: unknown }

    for (const value of [payload.email, payload.preferred_username, payload.upn]) {
      if (typeof value === 'string' && value.includes('@')) {
        return value
      }
    }
  } catch {
    // An unreadable token names no account; the caller falls back to `GET /me`.
  }

  return ''
}

const deviceCodeUrl = (tenantId: string): string =>
  `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/devicecode`

/** Starts the sign-in of the delegated way (device code flow — no redirect URI needed). */
export async function startDeviceLogin(
  tenantId: string,
  clientId: string,
  fetchImpl: FetchImpl = fetch,
): Promise<DeviceLogin> {
  if (tenantId === '' || clientId === '') {
    throw new GraphError('m365_incomplete', 'Tenant or client is missing')
  }

  const response = await withDeadline(fetchImpl, graphTimeout)(deviceCodeUrl(tenantId), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, scope: LOGIN_SCOPE }).toString(),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')

    throw new GraphError('m365_login_start_failed', `Device code request failed (${response.status}) ${detail.slice(0, 300)}`.trim())
  }

  const body = (await response.json()) as {
    device_code?: string
    user_code?: string
    verification_uri?: string
    expires_in?: number
    interval?: number
  }

  if (
    typeof body.device_code !== 'string' ||
    typeof body.user_code !== 'string' ||
    typeof body.verification_uri !== 'string'
  ) {
    throw new GraphError('m365_login_start_failed', 'Device code answer is incomplete')
  }

  return {
    deviceCode: body.device_code,
    userCode: body.user_code,
    verificationUri: body.verification_uri,
    expiresIn: body.expires_in ?? 900,
    interval: body.interval ?? 5,
  }
}

/**
 * Asks once whether the user finished the sign-in. On success the account —
 * the sender of the delegated way — comes from the ID token, else from `GET /me`.
 */
export async function pollDeviceLogin(
  tenantId: string,
  clientId: string,
  deviceCode: string,
  fetchImpl: FetchImpl = fetch,
): Promise<DevicePoll> {
  const response = await withDeadline(fetchImpl, graphTimeout)(tokenUrl(tenantId), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      client_id: clientId,
      device_code: deviceCode,
    }).toString(),
  })

  const body = (await response.json().catch(() => ({}))) as {
    access_token?: string
    refresh_token?: string
    id_token?: string
    error?: string
    error_codes?: unknown
    error_description?: unknown
  }

  if (!response.ok) {
    if (body.error === 'authorization_pending' || body.error === 'slow_down') {
      return { state: 'pending' }
    }

    if (body.error === 'expired_token') {
      return { state: 'failed', code: 'm365_login_expired_code' }
    }

    if (body.error === 'authorization_declined') {
      return { state: 'failed', code: 'm365_login_declined' }
    }

    const detail = aadstsOf(body)

    // „Allow public client flows“ is off: the token endpoint asks for a client secret.
    if (body.error === 'invalid_client' || detail === 'AADSTS7000218') {
      return { state: 'failed', code: 'm365_login_public_client', ...(detail === undefined ? {} : { detail }) }
    }

    return { state: 'failed', code: 'm365_login_failed', ...(detail === undefined ? {} : { detail }) }
  }

  if (typeof body.access_token !== 'string' || typeof body.refresh_token !== 'string') {
    // No refresh token means `offline_access` was not granted — the server could not stay signed in.
    return { state: 'failed', code: 'm365_login_no_refresh' }
  }

  let account = accountOfIdToken(body.id_token)

  if (account === '') {
    // Without an ID token `GET /me` names the account — it needs `User.Read`.
    const me = await withDeadline(fetchImpl, graphTimeout)('https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName', {
      headers: { authorization: `Bearer ${body.access_token}` },
    })
    const profile = me.ok
      ? ((await me.json().catch(() => ({}))) as { mail?: string | null; userPrincipalName?: string })
      : {}
    account = profile.mail ?? profile.userPrincipalName ?? ''
  }

  if (account === '') {
    return { state: 'failed', code: 'm365_login_no_account' }
  }

  return { state: 'done', refreshToken: body.refresh_token, account }
}
