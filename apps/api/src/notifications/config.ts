import { createHash } from 'node:crypto'

import { eq } from 'drizzle-orm'

import type { Database } from '../db/client'
import type { Env } from '../config/env'
import {
  notificationChannels,
  notificationChannelVerifications,
  NOTIFICATION_CHANNEL_KINDS,
} from '../db/schema'

type Db = Database['database']

/** The read capability — enough for the live database and a transaction node. */
type DbSelect = Pick<Db, 'select'>

/** The seven channel kinds of `specs/10-notifications.md` §11.1 (§11.10). */
const kinds = NOTIFICATION_CHANNEL_KINDS

/** The machine key of a channel kind. */
export type ChannelKind = typeof kinds[number]

/** What a channel needs to be configured: §11.1/§11.6 and the phase-7 rules. */
interface KindRule {
  requiredConfig: readonly string[]
  secretRequired: boolean
}

const kindRules: Record<ChannelKind, KindRule> = {
  signal: { requiredConfig: ['cliUrl', 'sourceNumber'], secretRequired: false },
  matrix: { requiredConfig: ['homeserver', 'roomId'], secretRequired: true },
  ntfy: { requiredConfig: ['url', 'topic'], secretRequired: false },
  email: { requiredConfig: ['host', 'from'], secretRequired: false },
  telegram: { requiredConfig: ['chatId'], secretRequired: true },
  webpush: { requiredConfig: ['publicKey', 'subject'], secretRequired: true },
  whatsapp: { requiredConfig: ['baseUrl'], secretRequired: true },
}

/**
 * The settings a channel needs to be configured. The e-mail channel depends on
 * its way to send (ADR-0069): SMTP needs host and sender, Microsoft 365 needs
 * tenant, client and sender (and the secret, see `emailUsable`).
 */
function requiredConfigOf(kind: ChannelKind, config: Record<string, string>): readonly string[] {
  if (kind === 'email' && config.transport === 'm365') {
    // The delegated way needs no secret of the app, but the sign-in (secret) and
    // the account that became the sender (ADR-0070).
    return ['tenantId', 'clientId', 'from']
  }

  return kindRules[kind].requiredConfig
}

/** True while the e-mail settings are complete enough to send (ADR-0069 §5). */
export function emailUsable(config: Record<string, string>, secret: string): boolean {
  return (
    requiredConfigOf('email', config).every((key) => (config[key] ?? '') !== '') &&
    (config.transport !== 'm365' || secret !== '')
  )
}

/**
 * The effective configuration of one channel kind. `secretSet` says whether a
 * secret is present — the secret itself is never part of the answer
 * (ADR-0005 rule, §11.2/§11.13).
 */
export interface ChannelConfiguration {
  kind: ChannelKind
  enabled: boolean
  label: string
  config: Record<string, string>
  secretSet: boolean
  /** True once the target was reached with a one-time code and the code was entered back (§11.2, WP-M14-47). Until then the channel is not "configured", even if all settings are present. */
  verified: boolean
  /**
   * Optional Bearer token for ntfy servers that require authentication
   * (WP-M14-51, ADR-0022): the write-only `secret` of the `ntfy` row with the
   * `NTFY_TOKEN` environment fallback. Sent as the `Authorization` header only,
   * never answered by the API and never part of a public `config`.
   */
  token?: string
}

/**
 * The target a verification belongs to: the required public settings of the
 * kind, in a stable order. A later configuration change produces a different
 * fingerprint, so an old proof no longer counts.
 */
export function channelFingerprint(
  kind: ChannelKind,
  config: Record<string, string>,
): string {
  const keys = [...kindRules[kind].requiredConfig].sort()

  return `${kind}:${keys.map((key) => `${key}=${config[key] ?? ''}`).join('\n')}`
}

/** Public settings and the environment secret of one channel kind. */
interface EnvironmentSettings {
  config: Record<string, string>
  secret: string
}

/**
 * The environment fallback of every kind (§11.2): the same keys the phase-7
 * adapters read. For ntfy the access token of the server is the environment key
 * `NTFY_TOKEN` and plays the role of the secret (ADR-0022, WP-M14-51). WhatsApp
 * Web has no environment keys at all — ADR-0020 keeps the bridge of the operator
 * out of the deployment, so the channel only exists through its row.
 */
function environmentSettings(env: Env): Record<ChannelKind, EnvironmentSettings> {
  return {
    signal: {
      config: {
        cliUrl: env.SIGNAL_CLI_URL,
        sourceNumber: env.SIGNAL_SOURCE_NUMBER,
        recipients: env.SIGNAL_RECIPIENTS,
      },
      secret: '',
    },
    matrix: {
      config: { homeserver: env.MATRIX_HOMESERVER, roomId: env.MATRIX_ROOM_ID },
      secret: env.MATRIX_ACCESS_TOKEN,
    },
    ntfy: {
      config: { url: env.NTFY_URL, topic: env.NTFY_TOPIC },
      secret: env.NTFY_TOKEN,
    },
    email: {
      config: {
        transport: env.MAIL_TRANSPORT,
        tenantId: env.M365_TENANT_ID,
        clientId: env.M365_CLIENT_ID,
        host: env.SMTP_HOST,
        port: String(env.SMTP_PORT),
        secure: env.SMTP_SECURE ? 'true' : 'false',
        user: env.SMTP_USER,
        from: env.SMTP_FROM,
      },
      secret: env.MAIL_TRANSPORT === 'm365' ? env.M365_CLIENT_SECRET : env.SMTP_PASSWORD,
    },
    telegram: {
      config: { chatId: env.TELEGRAM_CHAT_ID },
      secret: env.TELEGRAM_BOT_TOKEN,
    },
    webpush: {
      config: { publicKey: env.VAPID_PUBLIC_KEY, subject: env.VAPID_SUBJECT },
      secret: env.VAPID_PRIVATE_KEY,
    },
    whatsapp: { config: {}, secret: '' },
  }
}

/**
 * The VAPID trio of the web push: the public key, the private key and the
 * subject belong **together**. The row of the administration wins over the
 * environment as a whole (§11.2, WP-M14-158): a row that carries all three
 * values replaces the trio of the environment, a row that carries only a part
 * of it leaves the trio of the environment untouched. A public key of the row
 * beside a private key of the environment is a pair that does not belong
 * together — the browser would subscribe with a key the server cannot sign
 * for, and every send would fail at the push service.
 */
export interface WebPushTrio {
  /** The VAPID public key — the browser subscribes with it. */
  publicKey: string
  /** The VAPID private key — the server signs with it, it never leaves the server. */
  privateKey: string
  /** The VAPID subject — the `sub` claim of the push service. */
  subject: string
}

/** The effective VAPID trio: the row of the administration as a whole, else the environment. */
export function webPushTrio(
  row: { config: Record<string, string>; secret: string } | undefined,
  env: Env,
): WebPushTrio {
  const rowKey = row?.config.publicKey ?? ''
  const rowSubject = row?.config.subject ?? ''
  const rowSecret = row?.secret ?? ''

  if (rowKey !== '' && rowSubject !== '' && rowSecret !== '') {
    return { publicKey: rowKey, privateKey: rowSecret, subject: rowSubject }
  }

  return {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT,
  }
}

/**
 * The effective configuration of the web push: the VAPID trio, whether the
 * administration switched the channel off and whether the trio is complete
 * enough to send. The browser reads the public key of it
 * (`apps/api/src/notifications/web-push-subscriptions.ts`), the channel sends
 * with the trio (`apps/api/src/notifications/channels/index.ts`) — both read
 * this one value, so the key the browser subscribes with and the key the
 * server signs with can never differ (WP-M14-158).
 */
export interface WebPushConfiguration extends WebPushTrio {
  /** False while the administration switched the channel off. */
  enabled: boolean
  /** True while the trio is complete — the channel can send. */
  usable: boolean
}

export async function readWebPushConfiguration(
  database: DbSelect,
  env: Env,
): Promise<WebPushConfiguration> {
  // All rows, the web push picked here — the same read as the mailbox, so
  // the registry of the drain reads both with one query shape (§11.1).
  const rows = await database
    .select({
      kind: notificationChannels.kind,
      enabled: notificationChannels.enabled,
      config: notificationChannels.config,
      secret: notificationChannels.secret,
    })
    .from(notificationChannels)
  const row = rows.find((entry) => entry.kind === 'webpush')

  const trio = webPushTrio(
    row === undefined ? undefined : { config: publicSettings(row.config), secret: row.secret },
    env,
  )

  return {
    ...trio,
    enabled: row?.enabled ?? true,
    usable: trio.publicKey !== '' && trio.privateKey !== '' && trio.subject !== '',
  }
}

/**
 * The effective configuration of one kind with its secret: the row of the
 * administration wins over the environment (§11.2, ADR-0022) — the same rule
 * the effective VAPID trio and the ntfy token follow. The secret stays inside
 * the server: it never enters an answer, a log or an event (§11.13, ADR-0005).
 *
 * An **empty** value of the row does not override the environment: a field that
 * was cleared in the administration falls back to the environment instead of
 * becoming an empty address — a send to an empty host fails with an error the
 * user cannot explain.
 *
 * WhatsApp Web has no environment keys at all (ADR-0020): its bridge exists
 * only through its row.
 */
export interface EffectiveChannel {
  /** The public settings of the kind — the row wins over the environment. */
  config: Record<string, string>
  /** The write-only secret of the kind — the row wins over the environment. */
  secret: string
}

export async function readEffectiveChannel(
  database: Db,
  env: Env,
  kind: ChannelKind,
): Promise<EffectiveChannel> {
  const [row] = await database
    .select({
      config: notificationChannels.config,
      secret: notificationChannels.secret,
    })
    .from(notificationChannels)
    .where(eq(notificationChannels.kind, kind))
    .limit(1)

  const effective =
    kind === 'email'
      ? effectiveEmail(row, env)
      : effectiveSettings(row, environmentSettings(env)[kind])

  // The VAPID trio is one value: the row of the administration wins over the
  // environment as a whole (WP-M14-158) — the same rule as in
  // `readWebPushConfiguration`.
  if (kind === 'webpush') {
    const trio = webPushTrio(
      row === undefined
        ? undefined
        : { config: publicSettings(row.config), secret: row.secret },
      env,
    )

    effective.config.publicKey = trio.publicKey
    effective.config.subject = trio.subject
    effective.secret = trio.privateKey
  }

  return effective
}

/**
 * Merges the row of the administration over the environment of the kind: a
 * value of the row wins, an **empty** value of the row does not override the
 * environment (a field that was cleared in the administration falls back to
 * the environment instead of becoming an empty address), and the write-only
 * secret of the row wins over the secret of the environment (§11.2).
 */
function effectiveSettings(
  row: { config: unknown; secret: string } | undefined,
  fallback: EnvironmentSettings,
): EffectiveChannel {
  const config: Record<string, string> = { ...fallback.config }

  for (const [key, value] of Object.entries(row === undefined ? {} : publicSettings(row.config))) {
    if (value !== '') {
      config[key] = value
    }
  }

  return {
    config,
    secret: row === undefined || row.secret === '' ? fallback.secret : row.secret,
  }
}

/**
 * The effective e-mail settings (ADR-0069): the way to send is the row's, else
 * the environment's; with the row on `m365` and no secret in the row the secret
 * of the environment's Microsoft 365 key counts, never the SMTP password.
 */
function effectiveEmail(
  row: { config: unknown; secret: string } | undefined,
  env: Env,
): EffectiveChannel {
  const effective = effectiveSettings(row, environmentSettings(env).email)

  if (effective.config.transport === 'm365' && (row === undefined || row.secret === '')) {
    effective.secret = env.M365_CLIENT_SECRET
  }

  return effective
}

/**
 * The effective configuration of the e-mail channel with its state (ADR-0046,
 * §11.2): the row of the administration wins over the environment — the SMTP
 * connection, the sender and the templates live in the row — and the state
 * says whether the channel may send at all.
 *
 * A channel that the administration switched off is not enabled, and a channel
 * without a host or without a sender cannot send: both leave the e-mail
 * channel out of the registry of the channels (WP-M41-01).
 */
export interface EmailChannelConfiguration extends EffectiveChannel {
  /** False while the administration switched the channel off. */
  enabled: boolean
  /** True while the channel can send: a host and a sender are there. */
  usable: boolean
  /**
   * True while the **current** connection was proven by a delivered test send:
   * a changed host, port, login, sender or secret makes the proof void. The
   * channel is used only while this is true — never before.
   */
  verified: boolean
}

/**
 * The target an e-mail proof belongs to: every value that decides whether a
 * mail reaches its recipient — the way to send, the server, the login, the
 * sender — and a digest of the write-only secret (never the secret itself).
 * A later change of one of them produces another fingerprint, so the old proof
 * no longer counts.
 */
export function emailFingerprint(config: Record<string, string>, secret: string): string {
  const keys = [
    'transport',
    'tenantId',
    'clientId',
    'host',
    'port',
    'secure',
    'user',
    'from',
    'm365Auth',
    'account',
  ]
  // The secret of the delegated way is a refresh token that Microsoft rotates at
  // every refresh: the account of the sign-in stands for it (ADR-0070).
  const delegated = config.m365Auth === 'delegated'
  const digest = delegated ? 'delegated' : createHash('sha256').update(secret).digest('hex')

  return `email:${keys.map((key) => `${key}=${config[key] ?? ''}`).join('\n')}\nsecret=${digest}`
}

/** True while the stored proof of the e-mail channel matches the connection. */
async function emailProven(database: DbSelect, effective: EffectiveChannel): Promise<boolean> {
  // The table holds one row per kind — few rows, read without a filter.
  const proofs = await database
    .select({
      kind: notificationChannelVerifications.kind,
      fingerprint: notificationChannelVerifications.fingerprint,
      verifiedAt: notificationChannelVerifications.verifiedAt,
    })
    .from(notificationChannelVerifications)
  const proof = proofs.find((entry) => entry.kind === 'email')

  return (
    proof?.verifiedAt != null &&
    proof.fingerprint === emailFingerprint(effective.config, effective.secret)
  )
}

/**
 * Stores the refresh token that Microsoft rotated at a refresh of the delegated
 * way (ADR-0070): it is the write-only secret of the row, the proof stays valid.
 */
export async function storeRefreshToken(database: DbSelect & Pick<Db, 'update'>, token: string): Promise<void> {
  await database
    .update(notificationChannels)
    .set({ secret: token, updatedAt: new Date() })
    .where(eq(notificationChannels.kind, 'email'))
}

/**
 * Stores or withdraws the proof of the e-mail connection: a delivered test
 * send proves the current connection, a failed one withdraws every earlier
 * proof — a connection that does not deliver is not green.
 */
export async function recordEmailProof(database: Db, env: Env, delivered: boolean): Promise<void> {
  const effective = await readEffectiveChannel(database, env, 'email')
  const now = new Date()
  const fingerprint = emailFingerprint(effective.config, effective.secret)
  const verifiedAt = delivered ? now : null

  await database
    .insert(notificationChannelVerifications)
    .values({ kind: 'email', fingerprint, code: '', expiresAt: null, verifiedAt })
    .onConflictDoUpdate({
      target: notificationChannelVerifications.kind,
      set: { fingerprint, code: '', expiresAt: null, verifiedAt, updatedAt: now },
    })
}


/**
 * Reads the effective configuration of the e-mail channel (ADR-0046, §11.2):
 * the row of the administration wins over the environment of the SMTP keys.
 * The row is read without a filter of the database — the table holds one row
 * per kind, so the rows are few and the answer of the query is the row of the
 * e-mail channel.
 */
export async function readEmailChannelConfiguration(
  database: DbSelect,
  env: Env,
  options: { requireVerified?: boolean } = {},
): Promise<EmailChannelConfiguration> {
  const rows = await database
    .select({
      kind: notificationChannels.kind,
      enabled: notificationChannels.enabled,
      config: notificationChannels.config,
      secret: notificationChannels.secret,
    })
    .from(notificationChannels)

  const row = rows.find((entry) => entry.kind === 'email')
  const effective = effectiveEmail(row, env)
  const usable = emailUsable(effective.config, effective.secret)
  const verified = usable && (await emailProven(database, effective))
  // Only a proven connection is used. The test send of the administration is
  // the one caller that reads with `requireVerified: false` — it is the proof.
  const allowed = verified || options.requireVerified === false

  return {
    ...effective,
    enabled: (row?.enabled ?? true) && usable && allowed,
    usable,
    verified,
  }
}

/** Narrows a stored kind to one of the seven kinds of §11.1. */
function asKind(value: string): ChannelKind | undefined {
  for (const kind of kinds) {
    if (kind === value) {
      return kind
    }
  }

  return undefined
}

/** Reads the public `config` jsonb as a flat map of string settings. */
export function publicSettings(value: unknown): Record<string, string> {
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
 * Reads the effective configuration of the channels: the row of
 * `notification_channels` with that kind wins over the environment (§11.2),
 * a kind without a row keeps its values of the environment and a kind with a
 * row is only configured while its merged settings are usable and `enabled`
 * is on. WhatsApp Web never falls back to the environment (ADR-0020). The
 * answer carries `secretSet` instead of the secret (§11.2, ADR-0005). For
 * ntfy, `verified` is only true after the target was reached with a one-time
 * code and that code was entered back (WP-M14-47); the other kinds have no
 * verification flow yet and count as verified. For `ntfy` the secret is the
 * access token of the server: it is carried as `token` (ADR-0022, WP-M14-51)
 * so the test send, the verification code and the outbox can put it into the
 * `Authorization` header — it never joins the public `config` and never reaches
 * an answer (`channelConfigurationSchema` has no `token`).
 */
export async function readChannelConfiguration(
  database: Db,
  env: Env,
): Promise<ChannelConfiguration[]> {
  const rows = await database
    .select({
      kind: notificationChannels.kind,
      enabled: notificationChannels.enabled,
      label: notificationChannels.label,
      config: notificationChannels.config,
      secret: notificationChannels.secret,
    })
    .from(notificationChannels)

  const verifications = await database
    .select({
      kind: notificationChannelVerifications.kind,
      fingerprint: notificationChannelVerifications.fingerprint,
      verifiedAt: notificationChannelVerifications.verifiedAt,
    })
    .from(notificationChannelVerifications)

  const verificationsByKind = new Map(
    verifications.map((verification) => [verification.kind, verification]),
  )

  const rowsByKind = new Map<ChannelKind, {
    enabled: boolean
    label: string
    config: Record<string, string>
    secret: string
  }>()

  for (const row of rows) {
    const kind = asKind(row.kind)

    if (kind === undefined) {
      continue
    }

    rowsByKind.set(kind, {
      enabled: row.enabled,
      label: row.label,
      config: publicSettings(row.config),
      secret: row.secret,
    })
  }

  const fallbacks = environmentSettings(env)
  const configurations: ChannelConfiguration[] = []

  for (const kind of kinds) {
  const fallback = fallbacks[kind]
  const row = rowsByKind.get(kind)
  const rule = kindRules[kind]

  // Required keys start empty so the checks below only compare real values.
  const emptyRequired: Record<string, string> = {}
  for (const key of rule.requiredConfig) {
    emptyRequired[key] = ''
  }

  const config = { ...emptyRequired, ...fallback.config, ...(row?.config ?? {}) }
  let secret = row === undefined || row.secret === '' ? fallback.secret : row.secret

  if (kind === 'email' && config.transport === 'm365' && (row === undefined || row.secret === '')) {
    secret = env.M365_CLIENT_SECRET
  }

  // The VAPID trio is one value: the row of the administration wins over the
  // environment as a whole, so the public key of the administration never
  // travels beside the private key of the environment (WP-M14-158).
  if (kind === 'webpush') {
    const trio = webPushTrio(
      row === undefined ? undefined : { config: row.config, secret: row.secret },
      env,
    )

    config.publicKey = trio.publicKey
    config.subject = trio.subject
    secret = trio.privateKey
  }

  const usable =
    kind === 'email'
      ? emailUsable(config, secret)
      : rule.requiredConfig.every((key) => config[key] !== '') &&
        (!rule.secretRequired || secret !== '')

    if (row === undefined && !usable) {
      continue
    }

    const verification = verificationsByKind.get(kind)
    const verified =
      kind === 'email'
        ? usable &&
          (await emailProven(
            database,
            effectiveEmail(
              row === undefined ? undefined : { config: row.config, secret: row.secret },
              env,
            ),
          ))
        : kind !== 'ntfy' ||
      (verification?.verifiedAt != null &&
        verification.fingerprint === channelFingerprint(kind, config))

    configurations.push({
      kind,
      enabled: (row?.enabled ?? true) && usable,
      label: row === undefined || row.label === '' ? kind : row.label,
      config,
      secretSet: secret !== '',
      verified,
      ...(kind === 'ntfy' ? { token: secret } : {}),
    })
  }

  return configurations
}
