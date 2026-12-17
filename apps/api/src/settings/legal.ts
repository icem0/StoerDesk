import { eq } from 'drizzle-orm'
import fp from 'fastify-plugin'

import {
  DEFAULT_LEGAL_DATA,
  LOG_RETENTION_DAYS,
  PERMISSIONS,
  legalAdminResponseWithRetentionSchema,
  legalAdminUpdateSchema,
  legalCompleteness,
  legalDataSchema,
  legalPublicQuerySchema,
  legalPublicResponseSchema,
  legalRetentionSchema,
  renderImprint,
  renderPrivacy,
  type LegalData,
  type LegalLive,
} from '@stoerdesk/shared'
import { AUDIT_RETENTION_DAYS } from '../audit/recorder'
import { requirePermission } from '../auth/requirePermission'
import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { settings } from '../db/schema'
import { THROTTLE_RETENTION_DAYS } from '../jobs/privacy-retention'
import { readChannelConfiguration } from '../notifications/config'
import { readConsent } from './consent'
import { readPrivacyRetentionSettings, storePrivacyRetentionSettings } from './privacy'

/**
 * The legal data of the instance (ADR-0081, WP-M56-01).
 *
 * One jsonb row `legal` of the `settings` table: `{ data, version, updatedAt }`.
 * `GET/PUT /api/v1/admin/legal` (`settings.read` / `settings.write`) read and
 * replace the data; `GET /api/v1/public/legal?lang=` answers the two rendered
 * pages without a login. The texts are generated from the data and from what
 * the instance really does (retention, enabled channels); nothing is built in.
 */

export const LEGAL_KEY = 'legal'

type Db = Database['database']

interface StoredLegal {
  data: LegalData
  version: number
  updatedAt: string | null
}

export async function readLegal(database: Db): Promise<StoredLegal> {
  const rows = await database
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, LEGAL_KEY))
    .limit(1)
  const value = rows[0]?.value as Partial<StoredLegal> | undefined
  const parsed = legalDataSchema.safeParse(value?.data)

  return {
    data: parsed.success ? parsed.data : DEFAULT_LEGAL_DATA,
    version: typeof value?.version === 'number' ? value.version : 0,
    updatedAt: typeof value?.updatedAt === 'string' ? value.updatedAt : null,
  }
}

/** Whether the legal data is complete — gates registration and contact saving, never a fault report. */
export async function legalIsComplete(database: Db): Promise<boolean> {
  return legalCompleteness((await readLegal(database)).data).complete
}

async function hostOf(url: string | undefined): Promise<string> {
  try {
    return new URL(url ?? '').host.toLowerCase()
  } catch {
    return ''
  }
}

async function channelsOf(database: Db, env: Env): Promise<LegalLive['channels']> {
  const channels: LegalLive['channels'] = []
  for (const channel of await readChannelConfiguration(database, env)) {
    if (!channel.enabled) continue
    if (channel.kind === 'ntfy') {
      channels.push({ kind: 'ntfy', host: await hostOf(channel.config.url) })
    } else if (channel.kind === 'email') {
      channels.push({ kind: 'email', provider: channel.config.transport === 'm365' ? 'm365' : 'own' })
    } else {
      channels.push({ kind: channel.kind })
    }
  }
  return channels
}

export async function readLegalLive(database: Db, env: Env): Promise<LegalLive> {
  const retention = await readPrivacyRetentionSettings(database)
  return {
    contactRetentionMonths: retention.contactRetentionMonths,
    photoRetentionMonths: retention.photoRetentionMonths,
    locationRetentionMonths: retention.locationRetentionMonths,
    logRetentionDays: LOG_RETENTION_DAYS,
    auditRetentionDays: AUDIT_RETENTION_DAYS,
    throttleRetentionDays: THROTTLE_RETENTION_DAYS,
    channels: await channelsOf(database, env),
    consentServices: (await readConsent(database)).data.services,
  }
}

export const settingsLegalRoutes = fp<{ database: Db; env: Env }>(async (app, { database, env }) => {
  const adminAnswer = async (stored: StoredLegal) => {
    const live = await readLegalLive(database, env)
    return legalAdminResponseWithRetentionSchema.parse({
      ...stored,
      ...legalCompleteness(stored.data),
      publicNtfy: live.channels.some((c) => c.kind === 'ntfy' && c.host === 'ntfy.sh'),
      retention: { locationMonths: live.locationRetentionMonths },
    })
  }

  /**
   * The effective window of the positions (`specs/20-location-sharing.md`
   * §20.9): the administration sets it under `/admin/legal`, the colleague
   * reads it before he agrees (§20.6). The right is the one of the own
   * position — the colleague and the office carry it, the customer never.
   */
  app.get(
    '/api/v1/settings/location-retention',
    { preHandler: requirePermission(database, PERMISSIONS.ticket.location) },
    async () => {
      const live = await readLegalLive(database, env)

      return legalRetentionSchema.parse({ locationMonths: live.locationRetentionMonths })
    },
  )

  app.get(
    '/api/v1/admin/legal',
    { preHandler: requirePermission(database, PERMISSIONS.settings.read) },
    async () => adminAnswer(await readLegal(database)),
  )

  app.put(
    '/api/v1/admin/legal',
    { preHandler: requirePermission(database, PERMISSIONS.settings.write) },
    async (request, reply) => {
      const parsed = legalAdminUpdateSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.code(400).send({
          code: 'invalid_request',
          params: { fields: [...new Set(parsed.error.issues.map((i) => i.path.join('.')))] },
        })
      }
      const { retention, ...data } = parsed.data
      const current = await readLegal(database)
      const value: StoredLegal = {
        data,
        version: current.version + 1,
        updatedAt: new Date().toISOString(),
      }
      await database
        .insert(settings)
        .values({ key: LEGAL_KEY, value })
        .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } })

      // The window of the positions travels with the legal data (§20.9): the
      // administration sets it under `/admin/legal`.
      if (retention !== undefined) {
        await storePrivacyRetentionSettings(database, {
          locationRetentionMonths: retention.locationMonths,
        })
      }

      return adminAnswer(value)
    },
  )

  app.get('/api/v1/public/legal', async (request, reply) => {
    const query = legalPublicQuerySchema.safeParse(request.query)
    if (!query.success) {
      return reply.code(400).send({ code: 'invalid_request', params: { fields: ['lang'] } })
    }
    const stored = await readLegal(database)
    const live = await readLegalLive(database, env)
    return legalPublicResponseSchema.parse({
      lang: query.data.lang,
      complete: legalCompleteness(stored.data).complete,
      version: stored.version,
      updatedAt: stored.updatedAt,
      imprint: renderImprint(stored.data, query.data.lang),
      privacy: renderPrivacy(stored.data, live, query.data.lang),
    })
  })
})
