import { and, desc, eq, gte, ilike, lt, lte, or, sql, type SQL } from 'drizzle-orm'
import {
  DEFAULT_LOG_LEVEL,
  LOG_LEVELS,
  LOG_RETENTION_DAYS,
  escapeLikePattern,
  logLevelRank,
  logLevelSchema,
  type LogEntry,
  type LogLevel,
  type LogListResponse,
  type LogQuery,
} from '@stoerdesk/shared'

import type { Database } from '../db/client'
import { appLogs, settings, users } from '../db/schema'

/**
 * The audit log of the installation (ADR-0075). Entries hold codes, ids and
 * counters, never translated text and never contact data; the readable name of
 * the actor is resolved when the log is read.
 */

type Db = Database['database']

export const LOG_LEVEL_SETTING_KEY = 'logging.level'

export type AuditEntry = {
  level: LogLevel
  source: string
  action: string
  method?: string | null
  path?: string | null
  status?: number | null
  durationMs?: number | null
  actorId?: string | null
  code?: string | null
  requestId?: string | null
  details?: Record<string, unknown>
}

/** The level the administrator chose, `undefined` while no valid row exists. */
export async function readStoredLogLevel(database: Db): Promise<LogLevel | undefined> {
  const [row] = await database
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, LOG_LEVEL_SETTING_KEY))
    .limit(1)
  const parsed = logLevelSchema.safeParse(row?.value)

  return parsed.success ? parsed.data : undefined
}

/** The recorded level; a missing or malformed row falls back to the default. */
export async function readLogLevel(database: Db): Promise<LogLevel> {
  return (await readStoredLogLevel(database)) ?? DEFAULT_LOG_LEVEL
}

export async function writeLogLevel(database: Db, level: LogLevel): Promise<void> {
  await database
    .insert(settings)
    .values({ key: LOG_LEVEL_SETTING_KEY, value: level })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: level, updatedAt: new Date() },
    })
}

/** Whether an entry of `level` is recorded under the configured `threshold`. */
export function isRecorded(level: LogLevel, threshold: LogLevel): boolean {
  return logLevelRank(level) <= logLevelRank(threshold)
}

/** The row of `app_logs` an entry is written as. */
function rowOf(entry: AuditEntry) {
  return {
    level: entry.level,
    source: entry.source,
    action: entry.action,
    method: entry.method ?? null,
    path: entry.path ?? null,
    status: entry.status ?? null,
    durationMs: entry.durationMs ?? null,
    actorId: entry.actorId ?? null,
    code: entry.code ?? null,
    requestId: entry.requestId ?? null,
    details: entry.details ?? {},
  }
}

export async function insertLog(database: Db, entry: AuditEntry): Promise<void> {
  await database.insert(appLogs).values(rowOf(entry))
}

/** Writes many entries with one insert (the buffer of `capture.ts`, WP-M60-08). */
export async function insertLogs(database: Db, entries: AuditEntry[]): Promise<void> {
  if (entries.length === 0) return

  await database.insert(appLogs).values(entries.map(rowOf))
}

export async function deleteExpiredLogs(database: Db, now = new Date()): Promise<void> {
  const cutoff = new Date(now.getTime() - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000)

  await database.delete(appLogs).where(lt(appLogs.createdAt, cutoff))
}

function conditions(query: LogQuery): SQL[] {
  const where: SQL[] = []

  if (query.onlyLevel !== undefined) {
    where.push(eq(appLogs.level, query.onlyLevel))
  } else if (query.level !== undefined) {
    const shown = LOG_LEVELS.filter((level) => isRecorded(level, query.level as LogLevel))
    where.push(or(...shown.map((level) => eq(appLogs.level, level))) as SQL)
  }

  if (query.from !== undefined) where.push(gte(appLogs.createdAt, new Date(query.from)))
  if (query.to !== undefined) where.push(lte(appLogs.createdAt, new Date(query.to)))
  if (query.actorId !== undefined) where.push(eq(appLogs.actorId, query.actorId))
  if (query.method !== undefined) where.push(eq(appLogs.method, query.method))
  if (query.source !== undefined) where.push(eq(appLogs.source, query.source))
  if (query.code !== undefined) where.push(eq(appLogs.code, query.code))

  if (query.statusClass !== undefined) {
    const base = Number(query.statusClass) * 100
    where.push(and(gte(appLogs.status, base), lt(appLogs.status, base + 100)) as SQL)
  }

  if (query.q !== undefined) {
    const pattern = `%${escapeLikePattern(query.q)}%`
    where.push(or(ilike(appLogs.action, pattern), ilike(appLogs.path, pattern)) as SQL)
  }

  if (query.before !== undefined) where.push(lt(appLogs.id, query.before))

  return where
}

/** One page of the log, newest first; the id (UUID v7) is the time order and the cursor. */
export async function queryLogs(database: Db, query: LogQuery): Promise<LogListResponse> {
  const rows = await database
    .select({
      log: appLogs,
      givenName: users.givenName,
      familyName: users.familyName,
    })
    .from(appLogs)
    .leftJoin(users, eq(users.id, appLogs.actorId))
    .where(and(...conditions(query)))
    .orderBy(desc(appLogs.id))
    .limit(query.limit + 1)

  const page = rows.slice(0, query.limit)
  const entries: LogEntry[] = page.map(({ log, givenName, familyName }) => ({
    id: log.id,
    createdAt: log.createdAt.toISOString(),
    level: log.level as LogLevel,
    source: log.source,
    action: log.action,
    method: log.method,
    path: log.path,
    status: log.status,
    durationMs: log.durationMs,
    actorId: log.actorId,
    actorName: givenName === null || givenName === undefined ? null : `${givenName} ${familyName}`.trim(),
    code: log.code,
    requestId: log.requestId,
    details: (log.details ?? {}) as Record<string, unknown>,
  }))

  return {
    entries,
    next: rows.length > query.limit ? (page.at(-1)?.log.id ?? null) : null,
  }
}

/** The users that appear in the log, for the actor filter. */
export async function listLogActors(database: Db): Promise<{ id: string; name: string }[]> {
  const rows = await database
    .selectDistinct({ id: users.id, givenName: users.givenName, familyName: users.familyName })
    .from(users)
    .where(sql`exists (select 1 from ${appLogs} where ${appLogs.actorId} = ${users.id})`)
    .limit(500)

  return rows
    .map((row) => ({ id: row.id, name: `${row.givenName} ${row.familyName}`.trim() }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** The sources that appear in the log (`request`, `auth`, `ticket`, `data` …), for the filter. */
export async function listLogSources(database: Db): Promise<string[]> {
  const rows = await database.selectDistinct({ source: appLogs.source }).from(appLogs).limit(100)

  return rows.map((row) => row.source).sort()
}
