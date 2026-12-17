import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import Fastify, { LogController } from 'fastify'

import { adminApiKeyRoutes } from './admin/api-keys'
import { adminGroupsRoutes } from './admin/groups'
import { adminRolesRoutes } from './admin/roles'
import { adminUsersRoutes } from './admin/users'
import { DEFAULT_LOG_LEVEL } from '@stoerdesk/shared'
import { createLogCapture } from './logging/capture'
import { auditLogPlugin } from './logging/plugin'
import { logRoutes } from './logging/routes'
import { webhookRoutes } from './webhooks/endpoints'
import { apiKeyPlugin, apiKeyProbeRoutes } from './auth/apiKeyPlugin'
import { authRoutes } from './auth/routes'
import { permissionProbeRoutes } from './auth/requirePermission'
import { privacyRoutes } from './privacy/routes'
import { sessionPlugin } from './auth/sessionPlugin'
import { bmaSyncRoutes } from './integrations/bmacloud/routes'
import { settingsBrandingRoutes } from './settings/branding'
import { settingsConsentRoutes } from './settings/consent'
import { settingsLegalRoutes } from './settings/legal'
import { settingsDashboardRoutes } from './settings/dashboard'
import { settingsDeadlineRoutes } from './settings/deadlines'
import { settingsCustomerRoutes } from './settings/customers'
import { settingsNotificationsRoutes } from './settings/notifications'
import { settingsStickerTemplateRoutes } from './settings/sticker-template'
import { escalationRoutes } from './escalation/routes'
import { settingsTextTemplateRoutes } from './settings/text-templates'
import { settingsTicketDefaultsRoutes } from './settings/ticket-defaults'
import { detectedErrorsRoutes } from './settings/detected-errors'
import { corsOrigins, databaseConnectionUrl, loadDotEnvFile, loadEnv } from './config/env'
import { notFoundHandler } from './config/notFound'
import { createDatabase } from './db/client'
import { runMigrations } from './db/migrate'
import { externalObjectRoutes } from './objects/external'
import { objectImportRoutes } from './objects/import-routes'
import { objectRoutes } from './objects/service'
import { objectAssignmentRoutes } from './objects/assignments'
import { objectContactRoutes } from './objects/contacts'
import { customerPublicRoutes } from './customers/public-routes'
import { customerRoutes } from './customers/routes'
import { customerQrRegistrationRoutes } from './customers/qr-registration'
import { contactRequestRoutes } from './objects/contact-requests'
import { openApiPlugin } from './openapi'
import { oncallPoolsRoutes } from './oncall/pools'
import { oncallRoutes } from './oncall/routes'
import { mapRoutes, PUBLIC_MAP_TILE_PATH } from './maps/tiles'
import { seedBaseUser } from './db/seed-base'
import { seedRbac } from './db/seed-rbac'
import { AUDIT_SNAPSHOT_HEADER, AUDIT_SNAPSHOT_TOKEN, auditPlugin } from './audit/recorder'
import { auditRoutes } from './audit/routes'
import { seedStandardTexts } from './db/seed-standard-texts'
import { seedEscalation } from './db/seed-escalation'
import { seedTicketStatuses } from './db/seed/statuses'
import { startBmaAnlageSync } from './jobs/bma-sync'
import { startTicketEscalation } from './jobs/escalation'
import { startNotificationOutboxJob } from './notifications/outbox'
import { notificationChannelRoutes } from './notifications/routes'
import { m365LoginRoutes } from './notifications/m365-login'
import { startQrTokenCleanup } from './jobs/qr-cleanup'
import { startPrivacyRetentionJob } from './jobs/privacy-retention'
import { startWebhookDeliveryJob } from './jobs/webhooks'
import { publicAltchaRoutes } from './tickets/altcha'
import { deleteRoutes } from './tickets/delete-routes'
import { externalTicketRoutes } from './tickets/external'
import { publicDuplicateRoutes } from './tickets/duplicates'
import { publicObjectTicketRoutes } from './tickets/object-ticket'
import { internalTicketRoutes } from './tickets/internal'
import { ticketListRoutes } from './tickets/list'
import { ticketDetailRoutes } from './tickets/detail'
import { photoServeRoutes } from './tickets/photos'
import { attachmentServeRoutes } from './tickets/attachments'
import { workflowRoutes } from './tickets/workflow-routes'
import { pauseRoutes } from './tickets/pauses'
import { publicReportRoutes } from './tickets/report'
import { publicStatusRoutes } from './tickets/status'
import { ticketStatusRoutes } from './tickets/status-routes'
import { dashboardRoutes } from './dashboard/routes'
import { tvRoutes } from './dashboard/tv-routes'
import { statsRoutes } from './stats/routes'
import { updateRoutes } from './update/routes'

loadDotEnvFile()

/** Error shape the routes of this API answer with: `{ code, params }`, never text. */
type EnvelopeError = Error & {
  statusCode?: number
  code?: string
  params?: Record<string, unknown>
}

export async function buildServer() {
  const env = loadEnv()

  // The pool belongs to the server, so `app.close()` always releases it. It is
  // created first: the log capture below writes every log line of the process
  // to the audit log (ADR-0075).
  const { client, database } = createDatabase()
  const capture = createLogCapture(database, env.API_LOG_LEVEL, DEFAULT_LOG_LEVEL)

  const app = Fastify({
    logger: {
      level: 'trace',
      stream: capture.stream,
    },
    // The capability of the public tile route is a secret in the path
    // (`specs/20-location-sharing.md` §20.9, ADR-0089, WP-M71-05b): the
    // request line of the framework would write it into the log of the
    // instance. The tile requests are therefore not logged by the framework —
    // the protocol of the instance records the route pattern of the request
    // (never the URL), so the request stays visible without the capability.
    logController: new LogController({
      disableRequestLogging: (request) => request.url.startsWith(PUBLIC_MAP_TILE_PATH),
    }),
    trustProxy: env.TRUST_PROXY,
  })

  // Apply pending database migrations before the server accepts requests, so
  // the schema is always up to date (e.g. ticket_purges from migration 0012,
  // audit-trigger bypass from migration 0017). Runs on every start; drizzle
  // skips already-applied migrations.
  await runMigrations()

  app.addHook('onClose', async () => {
    await client.end({ timeout: 5 })
  })

  await app.register(helmet)
  await app.register(cors, {
    origin: corsOrigins(env),
    credentials: true,
  })
  await app.register(cookie)
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_MAX,
    timeWindow: env.RATE_LIMIT_WINDOW,
    // The snapshot read of the protocol (ADR-0071) is the server reading
    // itself: it carries a random token of the process and does not count.
    allowList: (request) => request.headers[AUDIT_SNAPSHOT_HEADER] === AUDIT_SNAPSHOT_TOKEN,
    // The plugin throws whatever the builder returns, so it has to be an Error —
    // the envelope itself is produced by the error handler below.
    errorResponseBuilder: (_request, context) => {
      const error = new Error('rate limit exceeded') as EnvelopeError
      error.statusCode = context.statusCode
      error.code = 'rate_limited'
      error.params = { window: env.RATE_LIMIT_WINDOW }

      return error
    },
  })

  // Same error envelope as every route: code plus params, never translated text.
  app.setErrorHandler((error, request, reply) => {
    const envelope = error as EnvelopeError

    if (envelope.code === undefined) {
      request.log.error({ err: error }, 'request failed')

      return reply.code(500).send({ code: 'internal_error', params: {} })
    }

    request.log.warn({ code: envelope.code, statusCode: envelope.statusCode ?? 500 })

    return reply
      .code(envelope.statusCode ?? 500)
      .send({ code: envelope.code, params: envelope.params ?? {} })
  })

  // An unknown route answers the same envelope: the handler of Fastify would name
  // the route pattern and interpolate the request URI, which walks the internal
  // route table of the API for any caller and amplifies its own answer.
  app.setNotFoundHandler(notFoundHandler)

  // The session hook has to run before the routes that read `request.user`.
  await app.register(sessionPlugin, { database, env })
  await app.register(apiKeyPlugin, { database })
  await app.register(auditLogPlugin, { database, capture })
  await app.register(logRoutes, { database })
  await app.register(auditPlugin, { database })
  await app.register(auditRoutes, { database })
  await app.register(openApiPlugin)
  await app.register(authRoutes, { database, env })
  await app.register(adminUsersRoutes, { database })
  await app.register(adminRolesRoutes, { database })
  await app.register(adminGroupsRoutes, { database })
  await app.register(adminApiKeyRoutes, { database })
  await app.register(notificationChannelRoutes, { database, env })
  await app.register(m365LoginRoutes, { database })
  await app.register(webhookRoutes, { database })
  await app.register(settingsBrandingRoutes, { database })
  await app.register(settingsLegalRoutes, { database, env })
  await app.register(settingsConsentRoutes, { database })
  await app.register(settingsDashboardRoutes, { database })
  await app.register(settingsDeadlineRoutes, { database })
  await app.register(settingsTicketDefaultsRoutes, { database })
  await app.register(settingsNotificationsRoutes, { database, env })
  await app.register(settingsCustomerRoutes, { database, env })
  await app.register(settingsStickerTemplateRoutes, { database })
  await app.register(escalationRoutes, { database })
  await app.register(settingsTextTemplateRoutes, { database })
  await app.register(detectedErrorsRoutes, { database })
  await app.register(ticketStatusRoutes, { database })
  await app.register(objectRoutes, { database })
  await app.register(objectAssignmentRoutes, { database })
  await app.register(objectContactRoutes, { database, env })
  await app.register(customerPublicRoutes, { database, env })
  await app.register(customerRoutes, { database })
  await app.register(customerQrRegistrationRoutes, { database, env })
  await app.register(contactRequestRoutes, { database, env })
  await app.register(externalObjectRoutes, { database })
  await app.register(objectImportRoutes, { database })
  await app.register(oncallPoolsRoutes, { database })
  await app.register(oncallRoutes, { database })
  await app.register(bmaSyncRoutes, { database, env })
  await app.register(updateRoutes, { database, env })
  await app.register(publicReportRoutes, {
    database,
    uploadDir: env.UPLOAD_DIR,
    maxPhotoBytes: env.UPLOAD_MAX_BYTES,
  })
  await app.register(publicAltchaRoutes, {
    secret: env.ALTCHA_SECRET,
    maxNumber: env.ALTCHA_MAX_NUMBER,
  })
  await app.register(publicStatusRoutes, { database, env })
  await app.register(publicDuplicateRoutes, { database })
  await app.register(publicObjectTicketRoutes, { database, env })
  await app.register(tvRoutes, { database })
  await app.register(internalTicketRoutes, {
    database,
    uploadDir: env.UPLOAD_DIR,
    maxPhotoBytes: env.UPLOAD_MAX_BYTES,
  })
  await app.register(externalTicketRoutes, { database })
  await app.register(ticketListRoutes, { database })
  await app.register(ticketDetailRoutes, { database })
  await app.register(photoServeRoutes, { database, uploadDir: env.UPLOAD_DIR })
  await app.register(attachmentServeRoutes, { database, uploadDir: env.UPLOAD_DIR })
  await app.register(deleteRoutes, { database, uploadDir: env.UPLOAD_DIR })
  await app.register(privacyRoutes, { database })
  await app.register(workflowRoutes, { database })
  await app.register(pauseRoutes, { database })
  await app.register(dashboardRoutes, { database })
  await app.register(statsRoutes, { database })
  // The tiles of the map of the instance (§20.9, ADR-0089): the server fetches
  // them from the configured source, so the CSP of the app stays untouched.
  await app.register(mapRoutes, { database, env })

  // Guard probe of WP-M1-08: only in the test environment, never in development
  // or production (`specs/01-rbac.md` §3.7).
  if (env.NODE_ENV === 'test') {
    await app.register(permissionProbeRoutes, { database })
    await app.register(apiKeyProbeRoutes, { database })
  }

  app.get('/api/v1/health', async () => ({ status: 'ok' }))

  return app
}

const invokedDirectly =
  process.argv[1]?.endsWith('index.ts') === true || process.argv[1]?.endsWith('index.js') === true

if (invokedDirectly) {
  const env = loadEnv()

  // Migrations first: the schema must be complete before any seed inserts,
  // otherwise a seed such as ticket_statuses (migration 0034) runs against a
  // table that does not exist yet. `runMigrations` is idempotent; `buildServer`
  // below runs it again as a no-op on an already migrated database.
  await runMigrations()

  const { client, database } = createDatabase()

  // Bootstrap RBAC and the initial administrator on direct start, so a fresh
  // deployment has a working admin account without a manual seed step.
  await seedRbac(database)
  await seedBaseUser(database, {
    email: env.SEED_ADMIN_EMAIL,
    password: env.SEED_ADMIN_PASSWORD,
  })
  await seedStandardTexts(database)
  await seedEscalation(database)
  await seedTicketStatuses(database)
  await client.end({ timeout: 5 })

  const app = await buildServer()

  // Scheduled jobs belong to the process that serves requests, not to the
  // server object: `buildServer` stays job-free, so integration tests never
  // create the pg-boss schema (WP-M2-02b).
  const cleanup = await startQrTokenCleanup(databaseConnectionUrl(env), app.log)
  const escalation = await startTicketEscalation(databaseConnectionUrl(env), app.log)

  // The BMAcloud pull is scheduled only when the tenant credentials exist
  // (WP-M2-36); the manual trigger of the admin API needs no scheduler.
  const bmaSync = await startBmaAnlageSync(databaseConnectionUrl(env), env, app.log)
  const notificationOutbox = await startNotificationOutboxJob(
    databaseConnectionUrl(env),
    env,
    app.log,
  )
  const webhookDelivery = await startWebhookDeliveryJob(databaseConnectionUrl(env), app.log)
  const privacyRetention = await startPrivacyRetentionJob(
    databaseConnectionUrl(env),
    env.UPLOAD_DIR,
    app.log,
  )

  app.addHook('onClose', async () => {
    await cleanup.stop({ timeout: 5000 })
    await escalation.stop({ timeout: 5000 })
    await notificationOutbox.stop({ timeout: 5000 })
    await webhookDelivery.stop({ timeout: 5000 })
    await privacyRetention.stop({ timeout: 5000 })

    if (bmaSync !== undefined) {
      await bmaSync.stop({ timeout: 5000 })
    }
  })

  // A crash is the most important entry of the log: write it, then exit.
  const crash = (kind: string) => async (error: unknown) => {
    app.log.fatal({ err: error }, kind)
    await app.auditLog.event({
      level: 'error',
      source: 'system',
      action: `system.${kind}`,
      details: { message: error instanceof Error ? error.message : String(error) },
    }).catch(() => undefined)
    process.exit(1)
  }

  process.on('uncaughtException', (error) => void crash('uncaught_exception')(error))
  process.on('unhandledRejection', (error) => void crash('unhandled_rejection')(error))
  process.on('SIGTERM', () => {
    void app.auditLog
      .event({ level: 'info', source: 'system', action: 'system.stopping' })
      .catch(() => undefined)
      .finally(() => void app.close().then(() => process.exit(0)))
  })

  await app.listen({ host: env.API_HOST, port: env.API_PORT })
}
