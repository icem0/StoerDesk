import { sql, type SQL } from 'drizzle-orm'
import fp from 'fastify-plugin'
import {
  auditListResponseSchema,
  auditQuerySchema,
  PERMISSIONS,
  type AuditEntry,
} from '@stoerdesk/shared'

import { requirePermission } from '../auth/requirePermission'
import type { Database } from '../db/client'

/**
 * The read of the protocol (ADR-0070, `specs/14-nfr.md` §15.4):
 * `GET /api/v1/audit` answers one list, newest first, from `audit_events` and
 * the histories the instance already keeps — the events of the tickets, of the
 * readiness, the purges of tickets, the firings of the escalation, the runs of
 * the BMAcloud sync and of the update. Guarded by `audit.read`.
 */

type Db = Database['database']

type Row = {
  id: string
  at: Date | string
  source: AuditEntry['source']
  area: string
  action: string
  actor_kind: string
  actor_user_id: string | null
  actor_label: string | null
  ip: string | null
  target: string | null
  outcome: AuditEntry['outcome']
  status_code: number | null
  method: string | null
  route: string | null
  changes: unknown
  details: unknown
}

/** All sources as one relation with the columns of `audit_events`. */
const UNION = sql`
  SELECT a.id, a.at, 'audit' AS source, a.area, a.action, a.actor_kind, a.actor_user_id,
         a.actor_label, a.ip, a.target, a.outcome, a.status_code, a.method, a.route,
         a.changes, a.details
    FROM audit_events a
  UNION ALL
  SELECT e.id, e.created_at, 'ticket', 'tickets', e.type, e.actor_kind, e.actor_user_id,
         NULL, NULL, t.ticket_no, 'ok', NULL, NULL, NULL, '[]'::jsonb, e.payload
    FROM ticket_events e JOIN tickets t ON t.id = e.ticket_id
  UNION ALL
  SELECT o.id, o.created_at, 'oncall', 'oncall', COALESCE(o.payload->>'type', 'shift_event'),
         o.actor_kind, o.actor_user_id, NULL, NULL,
         to_char(s.starts_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC',
         'ok', NULL, NULL, NULL, '[]'::jsonb, o.payload
    FROM oncall_events o JOIN oncall_shifts s ON s.id = o.shift_id
  UNION ALL
  SELECT p.id, p.created_at, 'purge', 'tickets', 'ticket.purged', 'user', p.actor_user_id,
         NULL, NULL, p.ticket_no, 'ok', NULL, NULL, NULL, '[]'::jsonb,
         jsonb_build_object('objectNo', p.object_no, 'reason', p.reason,
                            'deletedEvents', p.deleted_events_count,
                            'deletedPhotos', p.deleted_photos_count)
    FROM ticket_purges p
  UNION ALL
  SELECT f.id, f.fired_at, 'escalation', 'escalation', 'escalation.fired', 'system', NULL,
         NULL, NULL, t.ticket_no, 'ok', NULL, NULL, NULL, '[]'::jsonb,
         jsonb_build_object('rule', f.rule_key, 'stage', f.stage_key)
    FROM escalation_firings f JOIN tickets t ON t.id = f.ticket_id
  UNION ALL
  SELECT b.id, b.started_at, 'bma_sync', 'bma-sync', 'bma_sync.run', 'system', NULL,
         NULL, NULL, NULL, CASE WHEN b.status = 'FAILED' THEN 'failed' ELSE 'ok' END,
         NULL, NULL, NULL, '[]'::jsonb,
         jsonb_build_object('status', b.status, 'total', b.total, 'created', b.created,
                            'updated', b.updated, 'deactivated', b.deactivated,
                            'errorCode', b.error_code)
    FROM bma_sync_runs b
  UNION ALL
  SELECT r.id, r.started_at, 'update', 'update', 'update.run', 'system', NULL,
         NULL, NULL, r.after_version, CASE WHEN r.status = 'FAILED' THEN 'failed' ELSE 'ok' END,
         NULL, NULL, NULL, '[]'::jsonb,
         jsonb_build_object('status', r.status, 'beforeVersion', r.before_version,
                            'afterVersion', r.after_version, 'errorCode', r.error_code)
    FROM update_runs r
`

const USER_LABEL = sql`COALESCE(NULLIF(trim(u.given_name || ' ' || u.family_name), ''), u.email)`

export async function readAuditEntries(database: Db, raw: unknown) {
  const query = auditQuerySchema.parse(raw)
  const filters: SQL[] = []

  if (query.source !== undefined) filters.push(sql`x.source = ${query.source}`)
  if (query.area !== undefined) filters.push(sql`x.area = ${query.area}`)
  if (query.userId !== undefined) filters.push(sql`x.actor_user_id = ${query.userId}`)
  if (query.from !== undefined) filters.push(sql`x.at >= ${query.from}`)
  if (query.to !== undefined) filters.push(sql`x.at <= ${query.to}`)
  if (query.before !== undefined) filters.push(sql`x.at < ${query.before}`)

  if (query.q !== undefined && query.q.trim() !== '') {
    const like = `%${query.q.trim().replace(/[\\%_]/g, (char) => `\\${char}`)}%`
    filters.push(sql`(
      x.action ILIKE ${like} OR x.area ILIKE ${like} OR COALESCE(x.target, '') ILIKE ${like}
      OR COALESCE(x.actor_label, ${USER_LABEL}, '') ILIKE ${like}
      OR COALESCE(x.ip, '') ILIKE ${like}
      OR x.changes::text ILIKE ${like} OR x.details::text ILIKE ${like}
    )`)
  }

  const where = filters.length === 0 ? sql`` : sql`WHERE ${sql.join(filters, sql` AND `)}`

  const result = await database.execute(sql`
    SELECT x.id::text AS id, x.at, x.source, x.area, x.action, x.actor_kind,
           x.actor_user_id::text AS actor_user_id,
           COALESCE(x.actor_label, ${USER_LABEL}) AS actor_label,
           x.ip, x.target, x.outcome, x.status_code, x.method, x.route, x.changes, x.details
      FROM (${UNION}) x
      LEFT JOIN users u ON u.id = x.actor_user_id
      ${where}
     ORDER BY x.at DESC, x.id DESC
     LIMIT ${query.limit + 1}
  `)

  const rows = (Array.isArray(result) ? result : (result as { rows: Row[] }).rows) as Row[]
  const hasMore = rows.length > query.limit

  const userRows = (await database.execute(sql`
    SELECT u.id::text AS id, ${USER_LABEL} AS label FROM users u ORDER BY 2
  `)) as unknown as { id: string; label: string }[]

  return auditListResponseSchema.parse({
    entries: rows.slice(0, query.limit).map((row) => ({
      id: row.id,
      at: new Date(row.at).toISOString(),
      source: row.source,
      area: row.area,
      action: row.action,
      actorKind: row.actor_kind,
      actorUserId: row.actor_user_id,
      actorLabel: row.actor_label,
      ip: row.ip,
      target: row.target,
      outcome: row.outcome,
      statusCode: row.status_code,
      method: row.method,
      route: row.route,
      changes: Array.isArray(row.changes) ? row.changes : [],
      details:
        row.details !== null && typeof row.details === 'object' && !Array.isArray(row.details)
          ? row.details
          : {},
    })),
    users: Array.from(userRows),
    hasMore,
  })
}

export const auditRoutes = fp<{ database: Db }>(
  async (app, { database }) => {
    app.get(
      '/api/v1/audit',
      { preHandler: requirePermission(database, PERMISSIONS.audit.read) },
      async (request, reply) => {
        const parsed = auditQuerySchema.safeParse(request.query)

        if (!parsed.success) {
          return reply.code(400).send({
            code: 'invalid_request',
            params: { fields: parsed.error.issues.map((issue) => issue.path.join('.')) },
          })
        }

        return readAuditEntries(database, parsed.data)
      },
    )
  },
  { name: 'audit-routes' },
)
