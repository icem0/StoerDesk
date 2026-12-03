import fp from 'fastify-plugin'
import {
  clientLogRequestSchema,
  logListResponseSchema,
  logQuerySchema,
  logSettingsSchema,
  PERMISSIONS,
} from '@stoerdesk/shared'

import { requirePermission } from '../auth/requirePermission'
import { requireUser } from '../auth/sessionPlugin'
import type { Database } from '../db/client'
import { insertLog, isRecorded, listLogActors, listLogSources, queryLogs, readLogLevel, writeLogLevel } from './service'

/**
 * Admin routes of the audit log (ADR-0075). Session only, `log.read` and
 * `log.write` belong to the `admin` role alone.
 *
 * `GET /api/v1/admin/logs` — filtered page, newest first.
 * `GET /api/v1/admin/logs/actors` — the users that appear in the log.
 * `GET /api/v1/admin/logs/sources` — the sources that appear in the log.
 * `GET`/`PUT /api/v1/admin/logs/settings` — the recorded level.
 */

type Db = Database['database']

export const logRoutes = fp<{ database: Db }>(
  async (app, { database }) => {
    app.get(
      '/api/v1/admin/logs',
      { preHandler: requirePermission(database, PERMISSIONS.log.read) },
      async (request, reply) => {
        const parsed = logQuerySchema.safeParse(request.query)

        if (!parsed.success) {
          const fields = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))]

          return reply.code(400).send({ code: 'invalid_request', params: { fields } })
        }

        return logListResponseSchema.parse(await queryLogs(database, parsed.data))
      },
    )

    // The browser reports its own events (ADR-0075). Any signed-in user may write
    // an entry about themselves; nobody may write an entry for another user.
    app.post(
      '/api/v1/client-logs',
      { preHandler: [requireUser], config: { rateLimit: { max: 120, timeWindow: '1 minute' } } },
      async (request, reply) => {
        const parsed = clientLogRequestSchema.safeParse(request.body)

        if (!parsed.success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['body'] } })
        }

        const { level, action, message, path } = parsed.data

        if (isRecorded(level, app.auditLog.level())) {
          await insertLog(database, {
            level,
            source: 'client',
            action: `client.${action}`,
            path: path ?? null,
            actorId: request.user?.id ?? null,
            requestId: request.id,
            details: message === undefined ? {} : { message },
          })
        }

        return reply.code(204).send()
      },
    )

    app.get(
      '/api/v1/admin/logs/actors',
      { preHandler: requirePermission(database, PERMISSIONS.log.read) },
      async () => ({ actors: await listLogActors(database) }),
    )

    app.get(
      '/api/v1/admin/logs/sources',
      { preHandler: requirePermission(database, PERMISSIONS.log.read) },
      async () => ({ sources: await listLogSources(database) }),
    )

    app.get(
      '/api/v1/admin/logs/settings',
      { preHandler: requirePermission(database, PERMISSIONS.log.read) },
      async () => logSettingsSchema.parse({ level: await readLogLevel(database) }),
    )

    app.put(
      '/api/v1/admin/logs/settings',
      { preHandler: requirePermission(database, PERMISSIONS.log.write) },
      async (request, reply) => {
        const parsed = logSettingsSchema.safeParse(request.body)

        if (!parsed.success) {
          return reply.code(400).send({ code: 'invalid_request', params: { fields: ['level'] } })
        }

        const previous = app.auditLog.level()
        await writeLogLevel(database, parsed.data.level)
        app.auditLog.setLevel(parsed.data.level)

        // The change is recorded whatever the new level is, so it is never
        // lost when the administrator raises the threshold.
        await insertLog(database, {
          level: 'info',
          source: 'logging',
          action: 'logging.level_changed',
          actorId: request.user?.id ?? null,
          requestId: request.id,
          details: { from: previous, to: parsed.data.level },
        })

        return logSettingsSchema.parse({ level: parsed.data.level })
      },
    )
  },
  { name: 'stoerdesk-admin-logs' },
)
