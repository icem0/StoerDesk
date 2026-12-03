import fp from 'fastify-plugin'
import { eq } from 'drizzle-orm'
import {
  m365LoginPollResponseSchema,
  m365LoginStartRequestSchema,
  m365LoginStartResponseSchema,
  PERMISSIONS,
} from '@stoerdesk/shared'

import { requirePermission } from '../auth/requirePermission'
import type { Database } from '../db/client'
import { notificationChannels } from '../db/schema'
import { GraphError, pollDeviceLogin, startDeviceLogin } from './channels/m365'
import { publicSettings } from './config'

/**
 * The sign-in of the delegated Microsoft 365 way (ADR-0072): the admin starts
 * the device code, signs in at the page of Microsoft and the server polls until
 * it holds a refresh token. The token becomes the write-only secret of the
 * e-mail channel and never reaches an answer.
 *
 * `POST /api/v1/admin/channels/email/m365/login` starts, `…/login/poll` asks
 * once. The device code stays on the server (one pending sign-in per
 * installation, in memory).
 */

type Db = Database['database']

export type M365LoginRoutesOptions = {
  database: Db
  /** Test seam: the transport to Microsoft; defaults to `fetch`. */
  m365Fetch?: typeof fetch
}

interface Pending {
  tenantId: string
  clientId: string
  deviceCode: string
  expiresAt: number
}

export const m365LoginRoutes = fp<M365LoginRoutesOptions>(async (app, { database, m365Fetch }) => {
  let pending: Pending | undefined

  app.post(
    '/api/v1/admin/channels/email/m365/login',
    { preHandler: requirePermission(database, PERMISSIONS.notification.write) },
    async (request, reply) => {
      const body = m365LoginStartRequestSchema.safeParse(request.body)

      if (!body.success) {
        return reply.code(400).send({ code: 'invalid_request', params: { fields: ['tenantId', 'clientId'] } })
      }

      try {
        const login = await startDeviceLogin(body.data.tenantId, body.data.clientId, m365Fetch)

        pending = {
          tenantId: body.data.tenantId,
          clientId: body.data.clientId,
          deviceCode: login.deviceCode,
          expiresAt: Date.now() + login.expiresIn * 1000,
        }

        return m365LoginStartResponseSchema.parse(login)
      } catch (error) {
        const code = error instanceof GraphError ? error.code : 'm365_login_start_failed'

        return reply.code(502).send({ code, params: {} })
      }
    },
  )

  app.post(
    '/api/v1/admin/channels/email/m365/login/poll',
    { preHandler: requirePermission(database, PERMISSIONS.notification.write) },
    async (request) => {
      if (pending === undefined || pending.expiresAt < Date.now()) {
        pending = undefined

        return m365LoginPollResponseSchema.parse({ state: 'failed', code: 'm365_login_expired_code' })
      }

      const result = await pollDeviceLogin(
        pending.tenantId,
        pending.clientId,
        pending.deviceCode,
        m365Fetch,
      )

      if (result.state === 'pending') {
        return m365LoginPollResponseSchema.parse({ state: 'pending' })
      }

      if (result.state === 'failed') {
        pending = undefined
        // The code and the AADSTS number only — never a token.
        request.log.warn({ code: result.code, detail: result.detail }, 'm365 sign-in failed')

        return m365LoginPollResponseSchema.parse(result)
      }

      // Signed in: keep the refresh token as the secret, the account as the sender.
      const [row] = await database
        .select({ config: notificationChannels.config })
        .from(notificationChannels)
        .where(eq(notificationChannels.kind, 'email'))
        .limit(1)

      const config = {
        ...(row === undefined ? {} : publicSettings(row.config)),
        transport: 'm365',
        authMode: 'delegated',
        tenantId: pending.tenantId,
        clientId: pending.clientId,
        from: result.account,
      }

      await database
        .insert(notificationChannels)
        .values({
          kind: 'email',
          name: 'email',
          enabled: true,
          config,
          secret: result.refreshToken,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: notificationChannels.kind,
          set: { config, secret: result.refreshToken, enabled: true, updatedAt: new Date() },
        })

      pending = undefined

      return m365LoginPollResponseSchema.parse({ state: 'done', account: result.account })
    },
  )
})
