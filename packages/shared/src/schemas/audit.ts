import { z } from 'zod'

/**
 * The protocol of the instance (ADR-0071, `specs/14-nfr.md` §15.4): one list of
 * who did what and when. The rows come from `audit_events` (the changes of the
 * administration, the sign-ins) and from the append-only histories the instance
 * already keeps (tickets, readiness, purges, escalation firings, BMAcloud sync,
 * updates). The API stores no translated text: the interface names the area
 * and the action from their keys.
 */

/** The sources of a protocol row. */
export const AUDIT_SOURCES = [
  'audit',
  'ticket',
  'oncall',
  'purge',
  'escalation',
  'bma_sync',
  'update',
] as const

export const auditSourceSchema = z.enum(AUDIT_SOURCES)
export type AuditSource = z.infer<typeof auditSourceSchema>

/** One changed field: the value before and after the change (redacted secrets read `***`). */
export const auditChangeSchema = z.object({
  field: z.string(),
  before: z.unknown().optional(),
  after: z.unknown().optional(),
})
export type AuditChange = z.infer<typeof auditChangeSchema>

export const auditEntrySchema = z.object({
  id: z.string(),
  at: z.iso.datetime(),
  source: auditSourceSchema,
  /** The area of the instance, e.g. `users`, `roles`, `auth`, `tickets`. */
  area: z.string(),
  /** The machine key of the action, e.g. `update`, `login_failed`, `ticket.closed`. */
  action: z.string(),
  /** The signed-in user, the API key or `system`, as it stood when the row was written. */
  actorKind: z.string(),
  actorUserId: z.string().nullable(),
  actorLabel: z.string().nullable(),
  ip: z.string().nullable(),
  /** The thing the action was about: a ticket number, a user, a role key … */
  target: z.string().nullable(),
  /** `ok`, `denied` (403) or `failed` (any other error). */
  outcome: z.enum(['ok', 'denied', 'failed']),
  statusCode: z.number().int().nullable(),
  method: z.string().nullable(),
  route: z.string().nullable(),
  changes: z.array(auditChangeSchema),
  details: z.record(z.string(), z.unknown()),
})
export type AuditEntry = z.infer<typeof auditEntrySchema>

export const auditQuerySchema = z.object({
  source: auditSourceSchema.optional(),
  area: z.string().max(64).optional(),
  userId: z.uuid().optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  q: z.string().max(200).optional(),
  /** Keyset cursor: the `at` of the last row of the previous page. */
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
})
export type AuditQuery = z.infer<typeof auditQuerySchema>

export const auditListResponseSchema = z.object({
  entries: z.array(auditEntrySchema),
  /** The users that appear as actors — the options of the filter. */
  users: z.array(z.object({ id: z.string(), label: z.string() })),
  hasMore: z.boolean(),
})
export type AuditListResponse = z.infer<typeof auditListResponseSchema>
