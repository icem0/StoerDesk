/**
 * Mail over Microsoft 365 (ADR-0069): Microsoft Graph `sendMail` with the
 * client-credentials flow of an app registration. Exchange Online ends the
 * password login of SMTP AUTH, so this way needs no SMTP at all: two HTTPS
 * calls, no interactive login, no refresh token.
 */

export interface GraphConfig {
  /** Directory (tenant) ID of the Microsoft 365 tenant. */
  tenantId: string
  /** Application (client) ID of the app registration. */
  clientId: string
  /** Client secret of the app registration — never logged, never in an error. */
  clientSecret: string
  /** The sender mailbox the app sends as (`/users/{from}/sendMail`). */
  from: string
  /**
   * The way the app signs in (ADR-0070): `application` (default) uses the client
   * credentials and the application permission `Mail.Send`; `delegated` sends
   * as the user who signed in once — `clientSecret` then holds the refresh
   * token of that user and the mail goes over `/me/sendMail`.
   */
  auth?: 'application' | 'delegated'
  /** Delegated only: stores the refresh token Microsoft hands back at a refresh. */
  onRefreshToken?: (token: string) => Promise<void>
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

interface CachedToken {
  token: string
  expiresAt: number
}

/** One token per tenant, client and secret until shortly before it expires. */
const tokenCache = new Map<string, CachedToken>()

/** Empties the token cache — for tests. */
export const clearGraphTokenCache = (): void => tokenCache.clear()

const SAFETY_MS = 60_000

const DELEGATED_SCOPE = 'https://graph.microsoft.com/Mail.Send offline_access'

const errorCodeOf = (status: number): string => {
  if (status === 401) return 'm365_auth_failed'
  if (status === 403) return 'm365_forbidden'
  if (status === 404) return 'm365_sender_unknown'
  if (status === 429) return 'm365_throttled'
  return 'm365_send_failed'
}

/** Never lets the secret into a message, even if a server echoes it back. */
const scrub = (text: string, secret: string): string =>
  secret === '' ? text : text.split(secret).join('***')

async function readToken(config: GraphConfig, fetchImpl: FetchImpl, now: number): Promise<string> {
  const delegated = config.auth === 'delegated'
  const key = `${config.auth ?? 'application'}|${config.tenantId}|${config.clientId}|${delegated ? config.clientSecret.slice(0, 24) : config.clientSecret}`
  const cached = tokenCache.get(key)

  if (cached !== undefined && cached.expiresAt > now) {
    return cached.token
  }

  const response = await fetchImpl(
    `https://login.microsoftonline.com/${encodeURIComponent(config.tenantId)}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(
        delegated
          ? {
              grant_type: 'refresh_token',
              client_id: config.clientId,
              refresh_token: config.clientSecret,
              scope: DELEGATED_SCOPE,
            }
          : {
              grant_type: 'client_credentials',
              client_id: config.clientId,
              client_secret: config.clientSecret,
              scope: 'https://graph.microsoft.com/.default',
            },
      ).toString(),
    },
  )

  if (!response.ok) {
    const failed = delegated ? await response.clone().text().catch(() => '') : ''

    // A refresh token that Microsoft no longer accepts: the user has to sign in again.
    if (delegated && failed.includes('invalid_grant')) {
      throw new GraphError('m365_signin_expired', `Sign-in expired (${response.status})`)
    }

    const detail = scrub(await response.text().catch(() => ''), config.clientSecret)

    throw new GraphError('m365_auth_failed', `Token request failed (${response.status}) ${detail.slice(0, 300)}`.trim())
  }

  const body = (await response.json()) as {
    access_token?: string
    expires_in?: number
    refresh_token?: string
  }

  // Microsoft rotates the refresh token: the new one keeps the sign-in alive.
  if (
    delegated &&
    typeof body.refresh_token === 'string' &&
    body.refresh_token !== '' &&
    body.refresh_token !== config.clientSecret
  ) {
    await config.onRefreshToken?.(body.refresh_token).catch(() => undefined)
  }

  if (typeof body.access_token !== 'string' || body.access_token === '') {
    throw new GraphError('m365_auth_failed', 'Token request returned no access token')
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
    throw new GraphError(
      config.auth === 'delegated' ? 'm365_signin_missing' : 'm365_incomplete',
      'Tenant, client or secret is missing',
    )
  }

  const token = await readToken(config, fetchImpl, now)

  const response = await fetchImpl(
    config.auth === 'delegated'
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

    throw new GraphError(errorCodeOf(response.status), `Send failed (${response.status}) ${detail.slice(0, 300)}`.trim())
  }
}

/** The code a user types at `microsoft.com/devicelogin` (ADR-0070). */
export interface DeviceLogin {
  deviceCode: string
  userCode: string
  verificationUri: string
  expiresIn: number
  interval: number
}

const loginUrl = (tenantId: string, path: string): string =>
  `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/${path}`

/**
 * Starts the one-time sign-in of the delegated way (device code flow): no
 * redirect address, no secret — the app registration only has to allow public
 * client flows. The user opens the link, types the code and consents himself.
 */
export async function startDeviceLogin(
  tenantId: string,
  clientId: string,
  fetchImpl: FetchImpl = fetch,
): Promise<DeviceLogin> {
  const response = await fetchImpl(loginUrl(tenantId, 'devicecode'), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      scope: `openid profile ${DELEGATED_SCOPE}`,
    }).toString(),
  })

  if (!response.ok) {
    throw new GraphError('m365_signin_failed', `Device code request failed (${response.status})`)
  }

  const body = (await response.json()) as {
    device_code?: string
    user_code?: string
    verification_uri?: string
    expires_in?: number
    interval?: number
  }

  if (!body.device_code || !body.user_code || !body.verification_uri) {
    throw new GraphError('m365_signin_failed', 'Device code request returned no code')
  }

  return {
    deviceCode: body.device_code,
    userCode: body.user_code,
    verificationUri: body.verification_uri,
    expiresIn: body.expires_in ?? 900,
    interval: body.interval ?? 5,
  }
}

/** The result of one poll of the device login. */
export type DeviceLoginResult =
  | { status: 'pending' }
  | { status: 'signed_in'; refreshToken: string; account: string }

/** Reads the account name out of the id token (display only, it came over TLS from Microsoft). */
const accountOf = (idToken: unknown): string => {
  if (typeof idToken !== 'string') {
    return ''
  }

  try {
    const payload = JSON.parse(Buffer.from(idToken.split('.')[1] ?? '', 'base64url').toString('utf8')) as {
      preferred_username?: string
      upn?: string
      email?: string
    }

    return payload.preferred_username ?? payload.upn ?? payload.email ?? ''
  } catch {
    return ''
  }
}

/** Asks once whether the user finished the sign-in. */
export async function pollDeviceLogin(
  tenantId: string,
  clientId: string,
  deviceCode: string,
  fetchImpl: FetchImpl = fetch,
): Promise<DeviceLoginResult> {
  const response = await fetchImpl(loginUrl(tenantId, 'token'), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      client_id: clientId,
      device_code: deviceCode,
    }).toString(),
  })

  const body = (await response.json().catch(() => ({}))) as {
    error?: string
    error_description?: string
    refresh_token?: string
    id_token?: string
  }

  if (response.ok && typeof body.refresh_token === 'string' && body.refresh_token !== '') {
    return { status: 'signed_in', refreshToken: body.refresh_token, account: accountOf(body.id_token) }
  }

  if (body.error === 'authorization_pending' || body.error === 'slow_down') {
    return { status: 'pending' }
  }

  // AADSTS7000218: the app registration does not allow public client flows.
  if (body.error_description?.includes('AADSTS7000218') || body.error === 'invalid_client') {
    throw new GraphError('m365_public_client_required', 'The app does not allow public client flows')
  }

  if (body.error === 'expired_token') {
    throw new GraphError('m365_signin_expired', 'The sign-in code expired')
  }

  throw new GraphError('m365_signin_failed', `Sign-in failed (${body.error ?? response.status})`)
}
