import { eq } from 'drizzle-orm'
import { z } from 'zod'
import {
  t,
  type ChannelConfiguration,
  type UpdateChannelConfigurationRequest,
} from '@stoerdesk/shared'
import type { preHandlerHookHandler } from 'fastify'
import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { notificationChannels } from '../db/schema'
import { type NotificationChannel } from './channels'
import { readChannelConfiguration } from './config'
import { MatrixLinkingError, type MatrixLinkingErrorCode } from './matrix-linking'
import {
  WhatsAppLinkingError,
  type BridgeConfig,
  type WhatsAppLinkingErrorCode,
} from './whatsapp-linking'
import { TelegramLinkingError, type TelegramLinkingErrorCode } from './telegram-linking'

/**
 * The helpers of the notification routes, split out of `routes.ts` (WP-M60-11):
 * the channel patch and its save, the test send, the session guard, the ntfy
 * subscription, the refusals of the account linking and the bridge of WhatsApp
 * Web. `routes.ts` keeps the plugin with the routes themselves.
 */

export type Db = Database['database']

export type NotificationChannelRoutesOptions = {
  database: Db
  env: Env
  /** Test seam: the adapters of the registry; defaults to `configuredChannels(env)`. */
  channels?: readonly NotificationChannel[]
  /** Test seam: the transport of the Bot API `getUpdates`; defaults to `fetch`. */
  telegramFetch?: typeof fetch
  /** Test seam: the transport of the homeserver `whoami`; defaults to `fetch`. */
  matrixFetch?: typeof fetch
  /** Test seam: the transport of the bridge `GET /status`; defaults to `fetch`. */
  whatsappFetch?: typeof fetch
  /** Test seam: the transport of the ntfy verification code; defaults to `fetch`. */
  ntfyFetch?: typeof fetch
}

/** The body of a `PATCH`: only a non-empty secret replaces the stored one. */
export function channelPatch(
  kind: string,
  input: UpdateChannelConfigurationRequest,
): {
  values: typeof notificationChannels.$inferInsert & { kind: string; name: string }
  set: Partial<typeof notificationChannels.$inferInsert>
} {
  const values: typeof notificationChannels.$inferInsert & { kind: string; name: string } = {
    kind,
    name: kind,
    updatedAt: new Date(),
  }
  const set: Partial<typeof notificationChannels.$inferInsert> = { updatedAt: values.updatedAt }

  if (input.enabled !== undefined) {
    values.enabled = input.enabled
    set.enabled = input.enabled
  }

  if (input.label !== undefined) {
    values.label = input.label
    set.label = input.label
  }

  if (input.config !== undefined) {
    values.config = input.config
    set.config = input.config
  }

  if (input.secret !== undefined && input.secret !== '') {
    values.secret = input.secret
    set.secret = input.secret
  }

  return { values, set }
}

/** The `authMode` of a stored e-mail configuration, if it names one. */
export function publicConfigMode(config: unknown): string | undefined {
  if (typeof config !== 'object' || config === null || Array.isArray(config)) {
    return undefined
  }

  const mode = (config as Record<string, unknown>).authMode

  return typeof mode === 'string' ? mode : undefined
}

/** Upserts the row of a kind keyed by `kind`; an empty secret stays untouched. */
export async function saveChannelConfiguration(
  database: Db,
  kind: string,
  input: UpdateChannelConfigurationRequest,
): Promise<void> {
  const { values, set } = channelPatch(kind, input)

  // A secret belongs to its way (ADR-0072): the client secret of the app way is no
  // refresh token of the delegated way. Switching the way without a new secret drops
  // the old one, so a stale value is never taken for a credential of the other way.
  if (kind === 'email' && input.config?.authMode !== undefined && (input.secret ?? '') === '') {
    const [stored] = await database
      .select({ config: notificationChannels.config })
      .from(notificationChannels)
      .where(eq(notificationChannels.kind, 'email'))
      .limit(1)
    const storedMode = stored === undefined ? 'app' : (publicConfigMode(stored.config) ?? 'app')

    if (storedMode !== input.config.authMode) {
      values.secret = ''
      set.secret = ''
    }
  }

  await database
    .insert(notificationChannels)
    .values(values)
    .onConflictDoUpdate({ target: notificationChannels.kind, set })
}

/** The machine-readable code of an adapter failure — never its message or secret. */
export function failureCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code

    if (typeof code === 'string' && code !== '') {
      return code
    }
  }

  return 'send_failed'
}

/**
 * Builds the test message and hands it to the adapter of the kind. A missing
 * adapter and a failing adapter are both a `delivered: false` with a code.
 * `testTopic` is an optional target override (for example an ntfy test topic)
 * that is handed to the adapter through the send options. `locale` is the
 * language of the sender (`PLAN.md` §3.1): the title and the body of the test
 * message reach the inbox of the user, so they come from `notification.test_*`
 * in `server.{de,en}.json` and not from a literal.
 */
/**
 * The recipient of a delivery in the log of the administration (§11.8,
 * ADR-0046): the address of a user is masked — the log of the mailbox never
 * carries a contact value in full (§11.13).
 */
export const maskRecipient = (target: Record<string, unknown>): string => {
  const recipient = typeof target.recipientTarget === 'string' ? target.recipientTarget : ''

  if (recipient === '') {
    return '—'
  }

  const at = recipient.indexOf('@')

  if (at < 1) {
    return `${recipient.slice(0, 2)}…`
  }

  return `${recipient.slice(0, 1)}…${recipient.slice(at)}`
}

export async function sendTestMessage(
  channels: readonly NotificationChannel[],
  kind: string,
  testTopic?: string,
  locale?: string,
  testAddress?: string,
): Promise<{ delivered: boolean; code?: string }> {
  const channel = channels.find((candidate) => candidate.name === kind)

  if (channel === undefined) {
    return { delivered: false, code: 'channel_not_configured' }
  }

  const lng = locale === 'en' ? 'en' : 'de'

  try {
    await channel.send(
      { title: t(lng, 'notification.test_title'), body: t(lng, 'notification.test_body') },
      testTopic || testAddress === undefined
        ? testTopic === undefined
          ? undefined
          : { topic: testTopic }
        : { recipientTarget: testAddress },
    )

    return { delivered: true }
  } catch (error) {
    return { delivered: false, code: failureCode(error) }
  }
}

export function fieldPaths(error: z.ZodError) {
  return [...new Set(error.issues.map((issue) => issue.path.join('.')))]
}

/**
 * A number of the query of the inbox (WP-M14-120c): a value that is missing or
 * that is not a number falls back to the default, a value below the minimum
 * rises to it and a value above the maximum falls to it.
 */
export function boundedNumber(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
) {
  if (value === undefined || value.trim() === '') {
    return fallback
  }

  const parsed = Number(value)

  if (!Number.isFinite(parsed)) {
    return fallback
  }

  return Math.min(Math.max(Math.trunc(parsed), min), max)
}

export async function channelAfterWrite(
  database: Db,
  env: Env,
  kind: string,
): Promise<ChannelConfiguration | undefined> {
  const configurations = await readChannelConfiguration(database, env)

  return configurations.find((configuration) => configuration.kind === kind)
}

/**
 * The guard of the session-only routes of §11.11: a session is enough, no
 * permission key — the code is bound to the user of that session.
 */
export const requireSession: preHandlerHookHandler = async (request, reply) => {
  if (request.user !== undefined) {
    return
  }

  await reply.code(401).send({ code: 'session_invalid', params: {} })
}

/**
 * The subscription of the user (WP-M14-13, deep link corrected by WP-M14-33):
 * the public address of the ntfy server with the topic of the user and the
 * `ntfy://<host>/<topic>` deep link of the app — the ntfy docs state that a
 * deep link only opens the app and subscribes when it carries the host
 * (`https://<host>/<topic>/subscribe` is not possible on Android), and an
 * `http://` server takes the documented `?secure=false` suffix. The topic is
 * the stored `external_id` of the ntfy account of the session user — a user
 * without an account is provisioned with a fresh random topic from
 * `storeAccount` (WP-M14-72b, ADR-0024 point 6: the server creates the topic,
 * the derived `stoerdesk-<userId>` name is no longer a valid subscription) —
 * and the answer is empty when the ntfy server is not configured (no row and
 * no usable environment fallback). No credential ever enters the link: ntfy
 * offers no URL-login scheme and ADR-0005 keeps every secret write-only.
 */
export function ntfySubscriptionOf(
  configuredUrl: string,
  topic: string,
): {
  publicUrl: string
  topic: string
  subscriptionUrl: string
  deepLink: string
} {
  const base = configuredUrl.replace(/\/+$/, '')

  return {
    publicUrl: base,
    topic,
    subscriptionUrl: `${base}/${topic}`,
    deepLink: ntfyDeepLink(base, topic),
  }
}

/** The ntfy app deep link `ntfy://<host>/<topic>` — host = the base without scheme (WP-M14-33). */
export function ntfyDeepLink(base: string, topic: string): string {
  const insecure = /^http:\/\//i.test(base)
  const host = base.replace(/^https?:\/\//i, '')

  return `ntfy://${host}/${topic}${insecure ? '?secure=false' : ''}`
}

/** Empty answer when the ntfy server is not configured (§11.1, WP-M14-13). */
export const EMPTY_NTFY_SUBSCRIPTION = {
  publicUrl: '',
  topic: '',
  subscriptionUrl: '',
  deepLink: '',
}

/** A refused exchange (wrong, expired or unknown code, wrong user) answers 422. */
export const LINKING_REFUSALS: readonly TelegramLinkingErrorCode[] = [
  'invalid_code',
  'code_expired',
  'wrong_user',
]

export function telegramLinkingRefusal(error: unknown): boolean {
  return error instanceof TelegramLinkingError && LINKING_REFUSALS.includes(error.code)
}

/** A refused Matrix verification (refused pair); a transport failure stays a server error. */
export const MATRIX_LINKING_REFUSALS: readonly MatrixLinkingErrorCode[] = [
  'invalid_homeserver',
  'homeserver_error',
  'invalid_answer',
  'account_mismatch',
]

export function matrixLinkingRefusal(error: unknown): boolean {
  return error instanceof MatrixLinkingError && MATRIX_LINKING_REFUSALS.includes(error.code)
}

/** A refused WhatsApp Web chat (a chat the bridge does not know); the bearer never answers. */
export const WHATSAPP_LINKING_REFUSALS: readonly WhatsAppLinkingErrorCode[] = ['unknown_chat']

export function whatsappLinkingRefusal(error: unknown): boolean {
  return (
    error instanceof WhatsAppLinkingError &&
    (WHATSAPP_LINKING_REFUSALS as readonly string[]).includes(error.code)
  )
}

/** The public `config` jsonb of a channel row as a flat map of string values. */
export function bridgeSettings(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {}
  }

  const settings: Record<string, string> = {}

  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string') {
      settings[key] = entry
    }
  }

  return settings
}

/**
 * The bridge config of the WhatsApp Web channel: the row `whatsapp` of
 * `notification_channels` wins over the environment (§11.2, ADR-0020) — its
 * public `config.baseUrl` and its write-only `secret` fall back to the
 * `WHATSAPP_BRIDGE_URL` / `WHATSAPP_BRIDGE_TOKEN` keys. The bearer stays inside
 * the config the caller hands to the bridge, it is never answered (§11.13).
 */
export async function whatsappBridgeConfig(database: Db, env: Env): Promise<BridgeConfig> {
  const [row] = await database
    .select({
      config: notificationChannels.config,
      secret: notificationChannels.secret,
    })
    .from(notificationChannels)
    .where(eq(notificationChannels.kind, 'whatsapp'))
    .limit(1)

  const settings = row === undefined ? {} : bridgeSettings(row.config)
  const token = row === undefined || row.secret === '' ? env.WHATSAPP_BRIDGE_TOKEN : row.secret

  return {
    baseUrl: settings.baseUrl ?? env.WHATSAPP_BRIDGE_URL,
    token,
  }
}
