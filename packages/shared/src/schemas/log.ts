import { z } from 'zod'

/**
 * The audit log of the installation (ADR-0070, `specs/01-rbac.md`).
 *
 * One entry says who (`actorId`), when (`createdAt`) did what (`action`, the
 * HTTP request or the named event) with which result (`status`). A log entry
 * carries codes, ids and counters — never translated text and never contact
 * data (§3).
 */

/** Severity order, most severe first. A level shows itself and every level above it. */
export const LOG_LEVELS = ['error', 'warn', 'info', 'debug'] as const

export const logLevelSchema = z.enum(LOG_LEVELS)

export type LogLevel = z.infer<typeof logLevelSchema>

/** The weight of a level: the higher, the less severe. */
export function logLevelRank(level: LogLevel): number {
  return LOG_LEVELS.indexOf(level)
}

export const LOG_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const

export const logEntrySchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  level: logLevelSchema,
  /** `request` for an HTTP call, a machine code for any other event. */
  source: z.string(),
  /** Method and route pattern (`POST /api/v1/tickets`) or the event code. */
  action: z.string(),
  method: z.string().nullable(),
  path: z.string().nullable(),
  status: z.number().int().nullable(),
  durationMs: z.number().int().nullable(),
  actorId: z.string().nullable(),
  /** The readable name of the actor, resolved by the server. */
  actorName: z.string().nullable(),
  /** The code of an error answer (`forbidden`, `invalid_request` …). */
  code: z.string().nullable(),
  /** Request id, so entries of one call can be correlated. */
  requestId: z.string().nullable(),
  details: z.record(z.string(), z.unknown()),
})

export type LogEntry = z.infer<typeof logEntrySchema>

const optionalText = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((value) => (value === '' ? undefined : value))

/** Query of `GET /api/v1/admin/logs`. Every filter is optional and combines with AND. */
export const logQuerySchema = z.object({
  /** Shows this level and every more severe one. */
  level: logLevelSchema.optional(),
  /** Shows exactly this level. */
  onlyLevel: logLevelSchema.optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  actorId: z.uuid().optional(),
  method: z.enum(LOG_METHODS).optional(),
  /** `2` … `5`: the class of the status code. */
  statusClass: z.enum(['2', '3', '4', '5']).optional(),
  source: optionalText,
  code: optionalText,
  /** Substring of the action or the path. */
  q: optionalText,
  limit: z.coerce.number().int().min(1).max(200).default(50),
  /** Opaque cursor of the previous page: the id of its last entry. */
  before: z.uuid().optional(),
})

export type LogQuery = z.infer<typeof logQuerySchema>

export const logListResponseSchema = z.object({
  entries: z.array(logEntrySchema),
  /** The cursor of the next page, `null` on the last page. */
  next: z.string().nullable(),
})

export type LogListResponse = z.infer<typeof logListResponseSchema>

/** The recorded level of the installation: entries below it are not written. */
export const logSettingsSchema = z.object({
  level: logLevelSchema,
})

export type LogSettings = z.infer<typeof logSettingsSchema>

export const DEFAULT_LOG_LEVEL: LogLevel = 'info'

/** How long entries are kept before the cleanup removes them. */
export const LOG_RETENTION_DAYS = 90

/**
 * One event of the browser (ADR-0070): a script error, a rejected promise, a
 * failed route or a navigation. The action is a machine code, the message is
 * cut short, and no field carries a body or a contact value.
 */
export const clientLogRequestSchema = z.object({
  level: logLevelSchema,
  action: z.string().regex(/^[a-z][a-z0-9_.:-]{1,80}$/),
  message: z.string().max(500).optional(),
  path: z.string().max(300).optional(),
})

export type ClientLogRequest = z.infer<typeof clientLogRequestSchema>
