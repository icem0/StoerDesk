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
  const key = `${config.tenantId}|${config.clientId}|${config.clientSecret}`
  const cached = tokenCache.get(key)

  if (cached !== undefined && cached.expiresAt > now) {
    return cached.token
  }

  const response = await fetchImpl(
    `https://login.microsoftonline.com/${encodeURIComponent(config.tenantId)}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: config.clientId,
        client_secret: config.clientSecret,
        scope: 'https://graph.microsoft.com/.default',
      }).toString(),
    },
  )

  if (!response.ok) {
    const detail = scrub(await response.text().catch(() => ''), config.clientSecret)

    throw new GraphError('m365_auth_failed', `Token request failed (${response.status}) ${detail.slice(0, 300)}`.trim())
  }

  const body = (await response.json()) as { access_token?: string; expires_in?: number }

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
    throw new GraphError('m365_incomplete', 'Tenant, client or secret is missing')
  }

  const token = await readToken(config, fetchImpl, now)

  const response = await fetchImpl(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(config.from)}/sendMail`,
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
