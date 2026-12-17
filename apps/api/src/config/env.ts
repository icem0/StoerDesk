import { config as loadDotenv } from 'dotenv'
import { z } from 'zod'

import { findEnvFile } from './env-file'

const developmentSecret = 'development-only-secret-change-me'

/** `true`/`false` from the environment, defaulting to the given value. */
const booleanValue = (defaultValue: boolean) =>
  z
    .enum(['true', 'false'])
    .default(defaultValue ? 'true' : 'false')
    .transform((value) => value === 'true')

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_HOST: z.string().default('0.0.0.0'),
    API_PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().default('postgres://stoerdesk:stoerdesk@localhost:5432/stoerdesk'),
    /** Database host. Together with the other DATABASE_* parts it replaces DATABASE_URL. */
    DATABASE_HOST: z.string().default(''),
    DATABASE_PORT: z.coerce.number().int().positive().default(5432),
    DATABASE_NAME: z.string().default('stoerdesk'),
    DATABASE_USER: z.string().default('stoerdesk'),
    DATABASE_PASSWORD: z.string().default(''),
    /** Postgres used by the integration tests, falls back to DATABASE_URL. */
    TEST_DATABASE_URL: z.string().default(''),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    /** Trust `X-Forwarded-*` headers — required behind the nginx reverse proxy. */
    TRUST_PROXY: booleanValue(false),
    // SEC-016: SESSION_SECRET is the HMAC key of the iCal capability token (and the
    // session cookie sign); a too-short operator value makes that HMAC brute-forceable.
    SESSION_SECRET: z.string().min(32).default(developmentSecret),
    // Idle lifetime: restarts on every use (sliding session), 30 days by default.
    SESSION_TTL_HOURS: z.coerce.number().int().positive().default(720),
    // Absolute maximum age of a login, however active: 1 year, then a new login.
    SESSION_MAX_AGE_DAYS: z.coerce.number().int().positive().default(365),
    COOKIE_SECURE: booleanValue(false),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
    RATE_LIMIT_WINDOW: z.string().default('1 minute'),
    /** Login attempts per minute and IP (`specs/01-rbac.md` §3.6). */
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
    LOGIN_RATE_LIMIT_WINDOW: z.string().default('1 minute'),
    /** Altcha HMAC key (WP-M2-07b). Empty means "no captcha configured". */
    ALTCHA_SECRET: z.string().default(''),
    /** Proof-of-work difficulty: the client searches a counter below this number. */
    ALTCHA_MAX_NUMBER: z.coerce.number().int().positive().default(10000),
    API_LOG_LEVEL: z.string().default('info'),
    UPLOAD_DIR: z.string().default('/data/uploads'),
    UPLOAD_MAX_BYTES: z.coerce.number().int().positive().default(10485760),

    // --- Map of the instance (specs/20-location-sharing.md §20.9, ADR-0089) ---
    /**
     * Template of the tile source with `{z}`, `{x}` and `{y}`. Empty means
     * "no map": the route of the tiles answers `404 map_disabled` and the
     * ticket view shows the link into the map app of the device only.
     */
    MAP_TILE_URL: z.string().default(''),
    /** The attribution of the source — it stays visible in the map. */
    MAP_TILE_ATTRIBUTION: z.string().default('© OpenStreetMap contributors'),
    /** The name of the instance in the request of the server (the tile usage policy). */
    MAP_TILE_USER_AGENT: z.string().default('StoerDesk'),

    // --- Seed data (bootstrap administrator, WP-M1-06) ---
    /** Empty means "no bootstrap account"; otherwise both values are required. */
    SEED_ADMIN_EMAIL: z.string().default(''),
    SEED_ADMIN_PASSWORD: z.string().default(''),

    // --- Web push (VAPID) ---
    VAPID_PUBLIC_KEY: z.string().default(''),
    VAPID_PRIVATE_KEY: z.string().default(''),
    VAPID_SUBJECT: z.string().default(''),

    // --- E-mail (SMTP) ---
    SMTP_HOST: z.string().default(''),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: booleanValue(false),
    SMTP_USER: z.string().default(''),
    SMTP_PASSWORD: z.string().default(''),
    SMTP_FROM: z.string().default(''),
    /** The way the mailbox sends: `smtp` (default) or `m365` over Microsoft Graph (ADR-0069). */
    MAIL_TRANSPORT: z.enum(['smtp', 'm365']).default('smtp'),
    M365_TENANT_ID: z.string().default(''),
    M365_CLIENT_ID: z.string().default(''),
    M365_CLIENT_SECRET: z.string().default(''),

    // --- Push channel ntfy ---
    NTFY_URL: z.string().default(''),
    NTFY_TOPIC: z.string().default(''),
    /** Optional Bearer token for ntfy servers that require authentication (WP-M14-51). */
    NTFY_TOKEN: z.string().default(''),
    /** Public URL of the StörDesk PWA; used as the `uri` of ntfy action links. */
    PWA_URL: z.string().default(''),

    // --- Push channel Telegram ---
    TELEGRAM_BOT_TOKEN: z.string().default(''),
    TELEGRAM_CHAT_ID: z.string().default(''),

    // --- Push channel Signal (signal-cli JSON-RPC bridge) ---
    SIGNAL_CLI_URL: z.string().default(''),
    SIGNAL_SOURCE_NUMBER: z.string().default(''),
    SIGNAL_RECIPIENTS: z.string().default(''),

    // --- BMAcloud object sync (ADR-0003, specs/17-bmacloud-sync.md) ---
    /** Base URL of the BMAcloud API v2. Empty key disables the sync. */
    BMA_API_BASE_URL: z.string().default('https://bmacloud.de/api/v2/'),
    /** Bearer key of the tenant; never logged, never in an error param. */
    BMA_API_KEY: z.string().default(''),
    BMA_SYNC_ENABLED: booleanValue(true),
    /** Cron of the daily pull; the `bma.sync.cron` setting can override it. */
    BMA_SYNC_CRON: z.string().default('15 3 * * *'),

    // --- Push channel Matrix ---
    MATRIX_HOMESERVER: z.string().default(''),
    MATRIX_ROOM_ID: z.string().default(''),
    MATRIX_ACCESS_TOKEN: z.string().default(''),

    // --- Push channel WhatsApp Web (external bridge, ADR-0020) ---
    /** Base URL of the bridge the operator runs; the channel is configured only with URL and bearer. */
    WHATSAPP_BRIDGE_URL: z.string().default(''),
    /** Bearer of the bridge; never logged, never part of an error message. */
    WHATSAPP_BRIDGE_TOKEN: z.string().default(''),

    // --- Update control (ADR-0007, specs/18-self-update.md §18.5) ---
    /** The commit the `api` image was built from; `unknown` when unknown. */
    GIT_COMMIT: z.string().default(''),
    /** The version file of the image; the fallback of the installed version. */
    VERSION_FILE: z.string().default('/app/VERSION'),
    /** `owner/repo` of the upstream repository; empty disables the check. */
    GITHUB_REPO: z.string().default(''),
    /** The branch with the newest sources. */
    GITHUB_BRANCH: z.string().default('main'),
    /** Optional token of the GitHub API; it never leaves the API. */
    GITHUB_TOKEN: z.string().default(''),
    /** The deploy hook the start triggers; empty disables the start. */
    UPDATE_WEBHOOK_URL: z.string().default(''),
    /** The value of the `X-Deploy-Token` header of the webhook. */
    UPDATE_WEBHOOK_TOKEN: z.string().default(''),
  })
  .superRefine((value, context) => {
    const email = value.SEED_ADMIN_EMAIL.trim()
    const password = value.SEED_ADMIN_PASSWORD

    if (email === '' && password === '') {
      return
    }

    // The messages name the variable only — a seed credential never reaches a log.
    if (email === '') {
      context.addIssue({
        code: 'custom',
        path: ['SEED_ADMIN_EMAIL'],
        message: 'SEED_ADMIN_EMAIL is required when SEED_ADMIN_PASSWORD is set',
      })
    } else if (!z.email().safeParse(email).success) {
      context.addIssue({
        code: 'custom',
        path: ['SEED_ADMIN_EMAIL'],
        message: 'SEED_ADMIN_EMAIL must be a valid e-mail address',
      })
    }

    if (password === '') {
      context.addIssue({
        code: 'custom',
        path: ['SEED_ADMIN_PASSWORD'],
        message: 'SEED_ADMIN_PASSWORD is required when SEED_ADMIN_EMAIL is set',
      })
    } else if (password.length < 12) {
      context.addIssue({
        code: 'custom',
        path: ['SEED_ADMIN_PASSWORD'],
        message: 'SEED_ADMIN_PASSWORD must be at least 12 characters',
      })
    }
  })

export type Env = z.infer<typeof envSchema>

/**
 * Reads the `.env` file of the repository without overriding variables that are
 * already set in the process environment. Container environments (Docker
 * Compose) provide every variable explicitly, so the file is only a fallback.
 */
export function loadDotEnvFile(): void {
  const path = findEnvFile()

  if (path === undefined) {
    return
  }

  loadDotenv({ path, quiet: true })
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source)

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid environment configuration: ${issues}`)
  }

  const env = parsed.data

  if (env.NODE_ENV === 'production' && env.SESSION_SECRET === developmentSecret) {
    throw new Error('SESSION_SECRET must be set in production')
  }

  return env
}

/**
 * Encodes a credential for the userinfo part of a URL.
 *
 * `encodeURIComponent` leaves `!'()*` untouched; they are valid in a URL but
 * are escaped here so the result is unambiguous everywhere.
 */
function encodeCredential(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

/**
 * Connection URL of the database.
 *
 * The parts win over `DATABASE_URL` as soon as `DATABASE_HOST` is set: the
 * container stack passes them and the credentials are URL-encoded here, so a
 * password with characters like `#`, `@` or `!` works.
 */
export function databaseConnectionUrl(env: Env): string {
  if (env.DATABASE_HOST === '') {
    return env.DATABASE_URL
  }

  const user = encodeCredential(env.DATABASE_USER)
  const password = env.DATABASE_PASSWORD === '' ? '' : `:${encodeCredential(env.DATABASE_PASSWORD)}`

  return `postgres://${user}${password}@${env.DATABASE_HOST}:${env.DATABASE_PORT}/${env.DATABASE_NAME}`
}

/** Origins allowed by the CORS middleware (comma-separated list). */
export function corsOrigins(env: Env): string[] {
  return env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0)
}

/** Recipients of the Signal channel (comma-separated list). */
export function signalRecipients(env: Env): string[] {
  return env.SIGNAL_RECIPIENTS.split(',')
    .map((recipient) => recipient.trim())
    .filter((recipient) => recipient.length > 0)
}
