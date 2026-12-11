import fp from 'fastify-plugin'
import { z } from 'zod'
import { DEFAULT_LOG_LEVEL, type LogLevel } from '@stoerdesk/shared'

import type { Database } from '../db/client'
import type { LogCapture } from './capture'
import {
  deleteExpiredLogs,
  insertLog,
  isRecorded,
  readStoredLogLevel,
  type AuditEntry,
} from './service'

/**
 * Records every request of the API in the audit log (ADR-0075): who (the user
 * or the API key), when, which route, which answer. The route pattern is stored,
 * never the URL with its query string, and only path parameters that are UUIDs.
 * A write failure never fails the request.
 *
 * Level of an entry: `5xx` is `error`, `4xx` is `warn`, a write (`POST`, `PUT`,
 * `PATCH`, `DELETE`) is `info`, a read is `debug`.
 */

type Db = Database['database']

export type AuditLogger = {
  /** The recorded level; the pino level of the server follows it. */
  level: () => LogLevel
  setLevel: (level: LogLevel) => void
  /** Records a named event (anything that is not one request). */
  event: (entry: AuditEntry) => Promise<void>
}

declare module 'fastify' {
  interface FastifyInstance {
    auditLog: AuditLogger
  }

  interface FastifyRequest {
    /** The `code` of an error answer, read from the payload by `onSend`. */
    auditCode?: string
  }
}

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])
const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000
const uuid = z.uuid()

export function levelOf(method: string, status: number): LogLevel {
  if (status >= 500) return 'error'
  if (status >= 400) return 'warn'

  return WRITE_METHODS.has(method) ? 'info' : 'debug'
}

export const auditLogPlugin = fp<{ database: Db; capture: LogCapture }>(
  async (app, { database, capture }) => {
    let level: LogLevel = DEFAULT_LOG_LEVEL

    // Until the administrator chose a level, `API_LOG_LEVEL` keeps the console
    // level of the process; a chosen level drives the console and the table
    // (the capture stream of `capture.ts` applies both).
    const stored = await readStoredLogLevel(database)

    if (stored !== undefined) {
      level = stored
      capture.setLevel(stored)
    }

    // The logger builds only the lines the console or the table reads (WP-M60-08).
    app.log.level = capture.pinoLevel()

    const write = async (entry: AuditEntry) => {
      if (!isRecorded(entry.level, level)) return

      try {
        await insertLog(database, entry)
      } catch (error) {
        app.log.error({ err: error }, 'audit log write failed')
      }
    }

    app.decorate('auditLog', {
      level: () => level,
      setLevel: (next: LogLevel) => {
        level = next
        capture.setLevel(next)
        app.log.level = capture.pinoLevel()
      },
      event: write,
    } satisfies AuditLogger)

    app.addHook('onSend', async (request, reply, payload) => {
      if (reply.statusCode >= 400 && typeof payload === 'string') {
        try {
          const code = (JSON.parse(payload) as { code?: unknown }).code
          if (typeof code === 'string') request.auditCode = code
        } catch {
          // A payload that is no JSON carries no code.
        }
      }

      return payload
    })

    app.addHook('onResponse', async (request, reply) => {
      const method = request.method

      if (method === 'OPTIONS' || method === 'HEAD') return

      // The entry of the browser is the record itself, not a request to record.
      if (request.routeOptions.url === '/api/v1/client-logs') return

      const status = reply.statusCode
      const route = request.routeOptions.url ?? '(unmatched)'
      const params: Record<string, string> = {}

      for (const [key, value] of Object.entries(request.params ?? {})) {
        if (typeof value === 'string' && uuid.safeParse(value).success) params[key] = value
      }

      await write({
        level: levelOf(method, status),
        source: 'request',
        action: `${method} ${route}`,
        method,
        path: route,
        status,
        durationMs: Math.round(reply.elapsedTime),
        actorId: request.user?.id ?? null,
        code: request.auditCode ?? null,
        requestId: request.id,
        details: {
          ...(Object.keys(params).length > 0 ? { params } : {}),
          ...(request.apiKey !== undefined ? { viaApiKey: true } : {}),
          ...(request.user === undefined && request.apiKey === undefined ? { anonymous: true } : {}),
        },
      })
    })

    app.addHook('onReady', async () => {
      await write({
        level: 'info',
        source: 'system',
        action: 'system.started',
        details: { node: process.version, environment: process.env.NODE_ENV ?? null },
      })
    })

    const prune = () => {
      deleteExpiredLogs(database).catch((error: unknown) => {
        app.log.error({ err: error }, 'audit log cleanup failed')
      })
    }

    prune()
    const timer = setInterval(prune, CLEANUP_INTERVAL_MS)
    timer.unref()
    app.addHook('onClose', async () => {
      clearInterval(timer)
      await capture.close()
    })
  },
  { name: 'stoerdesk-audit-log' },
)
