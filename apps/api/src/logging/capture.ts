import { Writable } from 'node:stream'
import type { LogLevel } from '@stoerdesk/shared'

import type { Database } from '../db/client'
import { insertLog, isRecorded, type AuditEntry } from './service'

/**
 * The sink behind the Pino logger of the server (ADR-0070). Every line that the
 * application, a scheduled job or a request logs reaches this stream; it
 * decides per line whether the line goes to the console and whether it is
 * written to the audit log. The root level of the logger stays `trace`, the
 * two thresholds below are the only filters.
 *
 * The lines of the request lifecycle (`incoming request`, `request completed`)
 * stay on the console only: the recorder of `plugin.ts` writes the richer entry.
 * A write failure is swallowed — a logger that logs its own failure loops.
 */

type Db = Database['database']

const PINO_LEVELS: Record<string, number> = {
  trace: 10,
  debug: 20,
  info: 30,
  warn: 40,
  error: 50,
  fatal: 60,
  silent: Number.POSITIVE_INFINITY,
}

const LEVEL_NUMBER: Record<LogLevel, number> = { debug: 20, info: 30, warn: 40, error: 50 }

const RESERVED = new Set(['level', 'time', 'pid', 'hostname', 'msg', 'reqId', 'req', 'res', 'v', 'code', 'err'])
const MAX_DETAILS_CHARS = 4000
const LIFECYCLE = new Set(['incoming request', 'request completed'])

export function levelOfPino(value: number): LogLevel {
  if (value >= 50) return 'error'
  if (value >= 40) return 'warn'
  if (value >= 30) return 'info'

  return 'debug'
}

/** Turns one parsed Pino line into an audit entry; `undefined` for a line that is not recorded. */
export function entryOfPinoLine(line: Record<string, unknown>): AuditEntry | undefined {
  const message = typeof line.msg === 'string' ? line.msg : ''

  if (LIFECYCLE.has(message)) return undefined

  const details: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(line)) {
    if (!RESERVED.has(key)) details[key] = value
  }

  const err = line.err as { message?: unknown; type?: unknown; stack?: unknown } | undefined

  if (err !== undefined && err !== null && typeof err === 'object') {
    details.error = {
      type: err.type,
      message: err.message,
      stack: typeof err.stack === 'string' ? err.stack.slice(0, 1500) : undefined,
    }
  }

  const code = typeof line.code === 'string' ? line.code : null
  const text = message !== '' ? message : (code ?? 'log')

  return {
    level: levelOfPino(typeof line.level === 'number' ? line.level : 30),
    source: 'app',
    action: text.slice(0, 200),
    code,
    requestId: typeof line.reqId === 'string' ? line.reqId : null,
    details: JSON.stringify(details).length > MAX_DETAILS_CHARS ? { truncated: true } : details,
  }
}

export type LogCapture = {
  stream: Writable
  /** The chosen level drives the table and the console. */
  setLevel: (level: LogLevel) => void
  /** The recorded level; `undefined` until the administrator chose one. */
  level: () => LogLevel | undefined
  /** Stops writing to the table (before the pool of the database closes). */
  close: () => void
}

export function createLogCapture(
  database: Db,
  consoleLevel: string,
  defaultLevel: LogLevel,
  output: { write: (chunk: string) => unknown } = process.stdout,
): LogCapture {
  let chosen: LogLevel | undefined
  let consoleThreshold = PINO_LEVELS[consoleLevel] ?? 30
  let closed = false

  const stream = new Writable({
    write(chunk: Buffer | string, _encoding, callback) {
      const text = chunk.toString()
      let line: Record<string, unknown> | undefined

      try {
        line = JSON.parse(text) as Record<string, unknown>
      } catch {
        line = undefined
      }

      const number = typeof line?.level === 'number' ? line.level : 30

      if (number >= consoleThreshold) output.write(text)

      if (line !== undefined && !closed) {
        const entry = entryOfPinoLine(line)

        if (entry !== undefined && isRecorded(entry.level, chosen ?? defaultLevel)) {
          insertLog(database, entry).catch(() => undefined)
        }
      }

      callback()
    },
  })

  return {
    stream,
    setLevel: (level) => {
      chosen = level
      consoleThreshold = LEVEL_NUMBER[level]
    },
    level: () => chosen,
    close: () => {
      closed = true
    },
  }
}
