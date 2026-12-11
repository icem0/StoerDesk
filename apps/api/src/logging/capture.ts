import { Writable } from 'node:stream'
import type { LogLevel } from '@stoerdesk/shared'

import type { Database } from '../db/client'
import { insertLogs, isRecorded, type AuditEntry } from './service'

/**
 * The sink behind the Pino logger of the server (ADR-0075). Every line that the
 * application, a scheduled job or a request logs reaches this stream; it
 * decides per line whether the line goes to the console and whether it is
 * written to the audit log. The root level of the logger stays `trace`, the
 * two thresholds below are the only filters.
 *
 * The lines of the request lifecycle (`incoming request`, `request completed`)
 * stay on the console only: the recorder of `plugin.ts` writes the richer entry.
 *
 * The entries are buffered and written together (WP-M60-08): one insert per
 * `LOG_FLUSH_ENTRIES` entries or per `LOG_FLUSH_MS`, instead of one insert per
 * line. The buffer holds at most `LOG_BUFFER_MAX` entries; past that the oldest
 * are dropped and counted. A failed write is counted and reported on stderr at
 * most once per minute — never through the logger, which would loop. The level
 * the logger produces (`pinoLevel`) is the lower of the console and the table
 * threshold, so no line is built that nobody reads.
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

/** Entries written by one insert at most; a full batch is written at once. */
export const LOG_FLUSH_ENTRIES = 200
/** A batch that is not full is written after this time. */
export const LOG_FLUSH_MS = 1000
/** Entries the buffer holds while the database does not answer. */
export const LOG_BUFFER_MAX = 5000
/** A failed write is reported on stderr at most once per this time. */
const FAILURE_REPORT_MS = 60_000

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
  /** The level the Pino logger has to produce: the lower of console and table. */
  pinoLevel: () => string
  /** Writes the buffered entries now. */
  flush: () => Promise<void>
  /** Entries dropped from a full buffer and entries whose write failed. */
  stats: () => { dropped: number; failed: number }
  /** Writes what is buffered and stops writing to the table (before the pool closes). */
  close: () => Promise<void>
}

export function createLogCapture(
  database: Db,
  consoleLevel: string,
  defaultLevel: LogLevel,
  output: { write: (chunk: string) => unknown } = process.stdout,
  errorOutput: { write: (chunk: string) => unknown } = process.stderr,
): LogCapture {
  let chosen: LogLevel | undefined
  let consoleThreshold = PINO_LEVELS[consoleLevel] ?? 30
  let closed = false
  const buffer: AuditEntry[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  let writing: Promise<void> | undefined
  let dropped = 0
  let failed = 0
  let lastReport = Number.NEGATIVE_INFINITY

  function report(count: number, error: unknown): void {
    const now = Date.now()

    if (now - lastReport < FAILURE_REPORT_MS) return

    lastReport = now
    const message = error instanceof Error ? error.message : String(error)
    errorOutput.write(`log capture: ${count} entries not written to the protocol (${message}); ${failed} failed in total\n`)
  }

  /**
   * Writes the buffer batch by batch. Only one writer runs at a time; entries
   * that arrive meanwhile wait in the buffer, which stays bounded while the
   * database does not answer.
   */
  async function drain(): Promise<void> {
    while (buffer.length > 0) {
      const batch = buffer.splice(0, LOG_FLUSH_ENTRIES)

      try {
        await insertLogs(database, batch)
      } catch (error) {
        failed += batch.length
        report(batch.length, error)
      }
    }
  }

  function flush(): Promise<void> {
    clearTimeout(timer)
    timer = undefined

    if (writing === undefined) {
      writing = drain().finally(() => {
        writing = undefined

        // An entry that arrived after the last batch waits for the next flush.
        if (buffer.length > 0 && timer === undefined && !closed) {
          timer = setTimeout(() => void flush(), LOG_FLUSH_MS)
          timer.unref?.()
        }
      })
    }

    return writing
  }

  function push(entry: AuditEntry): void {
    buffer.push(entry)

    if (buffer.length > LOG_BUFFER_MAX) {
      const excess = buffer.length - LOG_BUFFER_MAX
      buffer.splice(0, excess)
      dropped += excess
    }

    if (buffer.length >= LOG_FLUSH_ENTRIES && writing === undefined) {
      void flush()
    } else if (timer === undefined && writing === undefined) {
      timer = setTimeout(() => void flush(), LOG_FLUSH_MS)
      timer.unref?.()
    }
  }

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
          push(entry)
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
    pinoLevel: () => {
      const lowest = Math.min(consoleThreshold, LEVEL_NUMBER[chosen ?? defaultLevel])

      return Object.entries(PINO_LEVELS).find(([, value]) => value === lowest)?.[0] ?? 'info'
    },
    flush,
    stats: () => ({ dropped, failed }),
    close: async () => {
      await flush()
      closed = true
    },
  }
}
