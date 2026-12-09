import { eq } from 'drizzle-orm'
import fp from 'fastify-plugin'

import {
  DEFAULT_CONSENT_REGISTER,
  PERMISSIONS,
  consentAdminResponseSchema,
  consentBannerRequired,
  consentPublicQuerySchema,
  consentPublicResponseSchema,
  consentRegisterSchema,
  renderConsentPublic,
  type ConsentRegister,
} from '@stoerdesk/shared'
import { requirePermission } from '../auth/requirePermission'
import type { Database } from '../db/client'
import { settings } from '../db/schema'

/**
 * The service register of the consent banner (ADR-0083, WP-M58-01).
 *
 * One jsonb row `consent` of the `settings` table: `{ data, version, updatedAt }`.
 * `GET/PUT /api/v1/admin/consent` (`settings.read` / `settings.write`) read and
 * replace the register; `GET /api/v1/public/consent?lang=` answers the banner
 * without a login and only ever names enabled services. Every save raises the
 * version, which asks the visitors again.
 */

export const CONSENT_KEY = 'consent'

type Db = Database['database']

interface StoredConsent {
  data: ConsentRegister
  version: number
  updatedAt: string | null
}

export async function readConsent(database: Db): Promise<StoredConsent> {
  const rows = await database
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, CONSENT_KEY))
    .limit(1)
  const value = rows[0]?.value as Partial<StoredConsent> | undefined
  const parsed = consentRegisterSchema.safeParse(value?.data)

  return {
    data: parsed.success ? parsed.data : DEFAULT_CONSENT_REGISTER,
    version: typeof value?.version === 'number' ? value.version : 0,
    updatedAt: typeof value?.updatedAt === 'string' ? value.updatedAt : null,
  }
}

const adminAnswer = (stored: StoredConsent) =>
  consentAdminResponseSchema.parse({ ...stored, required: consentBannerRequired(stored.data) })

export const settingsConsentRoutes = fp<{ database: Db }>(async (app, { database }) => {
  app.get(
    '/api/v1/admin/consent',
    { preHandler: requirePermission(database, PERMISSIONS.settings.read) },
    async () => adminAnswer(await readConsent(database)),
  )

  app.put(
    '/api/v1/admin/consent',
    { preHandler: requirePermission(database, PERMISSIONS.settings.write) },
    async (request, reply) => {
      const parsed = consentRegisterSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.code(400).send({
          code: 'invalid_request',
          params: { fields: [...new Set(parsed.error.issues.map((i) => i.path.join('.')))] },
        })
      }
      const current = await readConsent(database)
      const value: StoredConsent = {
        data: parsed.data,
        version: current.version + 1,
        updatedAt: new Date().toISOString(),
      }
      await database
        .insert(settings)
        .values({ key: CONSENT_KEY, value })
        .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } })
      return adminAnswer(value)
    },
  )

  app.get('/api/v1/public/consent', async (request, reply) => {
    const query = consentPublicQuerySchema.safeParse(request.query)
    if (!query.success) {
      return reply.code(400).send({ code: 'invalid_request', params: { fields: ['lang'] } })
    }
    const stored = await readConsent(database)
    return consentPublicResponseSchema.parse(
      renderConsentPublic(stored.data, stored.version, query.data.lang),
    )
  })
})
