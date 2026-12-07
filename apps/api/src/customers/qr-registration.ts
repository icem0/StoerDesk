import { and, eq, isNull } from 'drizzle-orm'
import fp from 'fastify-plugin'
import {
  PERMISSIONS,
  customerTokenSchema,
  legalCompleteness,
  qrRegisterRequestSchema,
  qrTokenSchema,
} from '@stoerdesk/shared'

import { hashPassword } from '../auth/password'
import { requirePermission } from '../auth/requirePermission'
import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { accountTokens, objectAssignments, objects, users } from '../db/schema'
import { sendEmailNotification } from '../notifications/channels/email'
import { readCustomerPortalSwitches } from '../settings/customers'
import { readLegal } from '../settings/legal'
import { contactMatchState } from '../objects/contact-requests'
import { readMailbox } from './mail'
import { createPendingCustomer, CustomerServiceError, hashAccountToken } from './registration'

/**
 * The registration that starts at the QR code of an object (ADR-0082 §1, §2,
 * WP-M57-01).
 *
 * - `POST /api/v1/public/m/:token/register` — the form after the report or the
 *   button „Registrieren“ of the landing page: the pending account with the
 *   chosen password and the link to the object of the QR code, in one
 *   transaction. The confirmation mail carries a link that makes the account
 *   usable. A taken address answers the same and links nothing — the object is
 *   linked at the next sign-in from the QR code.
 * - `GET /api/v1/public/auth/confirm/:token` — the link of the mail: the account
 *   becomes usable, the browser lands on the sign-in of the portal.
 * - `POST /api/v1/public/m/:token/link` — a signed-in customer who came from a
 *   QR code: the object is linked to him.
 */

type Db = Database['database']

function baseUrlOf(request: { protocol: string; hostname: string }, env: Env): string {
  return env.PWA_URL !== '' ? env.PWA_URL.replace(/\/$/, '') : `${request.protocol}://${request.hostname}`
}

async function activeObjectId(database: Db, token: string): Promise<string | undefined> {
  const [object] = await database
    .select({ id: objects.id })
    .from(objects)
    .where(and(eq(objects.qrToken, token), eq(objects.active, true)))
    .limit(1)
  return object?.id
}

/** Makes the account of a registration token usable; the chosen password stays. */
export async function confirmRegistrationToken(database: Db, token: string): Promise<string> {
  const [row] = await database
    .select({ id: accountTokens.id, userId: accountTokens.userId, expiresAt: accountTokens.expiresAt })
    .from(accountTokens)
    .where(
      and(
        eq(accountTokens.tokenHash, hashAccountToken(token)),
        eq(accountTokens.purpose, 'registration'),
        isNull(accountTokens.consumedAt),
      ),
    )
    .limit(1)

  if (row === undefined) throw new CustomerServiceError(404, 'token_unknown')
  if (row.expiresAt.getTime() <= Date.now()) throw new CustomerServiceError(410, 'token_expired')

  await database.update(users).set({ active: true, updatedAt: new Date() }).where(eq(users.id, row.userId))
  await database.update(accountTokens).set({ consumedAt: new Date() }).where(eq(accountTokens.id, row.id))
  return row.userId
}

export const customerQrRegistrationRoutes = fp<{ database: Db; env: Env }>(async (app, { database, env }) => {
  app.post<{ Params: { token: string } }>(
    '/api/v1/public/m/:token/register',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const qr = qrTokenSchema.safeParse(request.params.token)
      if (!qr.success) {
        return reply.code(404).send({ code: 'qr_token_not_found', params: {} })
      }
      const parsed = qrRegisterRequestSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.code(400).send({
          code: 'invalid_request',
          params: { fields: [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))] },
        })
      }

      const objectId = await activeObjectId(database, qr.data)
      if (objectId === undefined) {
        return reply.code(404).send({ code: 'qr_token_not_found', params: {} })
      }

      const [switches, mailbox] = await Promise.all([
        readCustomerPortalSwitches(database),
        readMailbox(database, env),
      ])
      if (!switches.registrationEnabled || !mailbox.ready) {
        return reply.code(409).send({ code: 'registration_unavailable', params: {} })
      }

      // ADR-0081 §5: an incomplete imprint or privacy notice locks the registration.
      const legal = await readLegal(database)
      if (!legalCompleteness(legal.data).complete) {
        return reply.code(409).send({ code: 'legal_incomplete', params: {} })
      }

      const locale = request.headers['accept-language']?.toLowerCase().startsWith('en') ? 'en' : 'de'
      const passwordHash = await hashPassword(parsed.data.password)

      let token: string | undefined
      try {
        token = await database.transaction(async (tx) => {
          const customer = await createPendingCustomer(tx, {
            email: parsed.data.email,
            givenName: parsed.data.givenName,
            familyName: parsed.data.familyName,
            createdVia: 'qr_registration',
            privacyVersion: legal.version,
          })
          await tx.update(users).set({ passwordHash }).where(eq(users.id, customer.userId))
          await tx
            .insert(objectAssignments)
            .values({ objectId, userId: customer.userId, createdByUserId: null })
            .onConflictDoNothing()
          return customer.token
        })
      } catch (failure) {
        // A taken address answers the same: the route never names the addresses
        // of the installation.
        if (!(failure instanceof CustomerServiceError) || failure.code !== 'email_taken') {
          throw failure
        }
      }

      if (token !== undefined) {
        const link = `${baseUrlOf(request, env)}/api/v1/public/auth/confirm/${token}`
        const body =
          locale === 'en'
            ? `Welcome to the customer portal.\n\nPlease confirm your e-mail address over this link:\n${link}\n\nThen sign in with your e-mail address and the password you chose. The link is valid for 24 hours.`
            : `Willkommen im Kundenportal.\n\nBitte bestätigen Sie Ihre E-Mail-Adresse über diesen Link:\n${link}\n\nDanach melden Sie sich mit Ihrer E-Mail-Adresse und dem gewählten Passwort an. Der Link ist 24 Stunden gültig.`
        try {
          await sendEmailNotification(
            { ...mailbox.config, to: [parsed.data.email] },
            {
              title: locale === 'en' ? 'Please confirm your account' : 'Bitte bestätigen Sie Ihr Konto',
              body,
              kind: 'registration_confirm',
              params: { link, email: parsed.data.email },
            },
            '',
          )
        } catch {
          request.log.warn({ code: 'registration_mail_failed' }, 'registration mail failed')
        }
      }

      // ADR-0082 §4: how the person relates to the Ansprechpartner of the object.
      // The answer is the same whether the address was taken or not, and it
      // never names the stored person.
      const ansprechpartner = await contactMatchState(database, objectId, {
        givenName: parsed.data.givenName,
        familyName: parsed.data.familyName,
        email: parsed.data.email,
        phone: parsed.data.phone,
      })

      return reply.code(202).send({ status: 'accepted', ansprechpartner })
    },
  )

  app.get<{ Params: { token: string } }>('/api/v1/public/auth/confirm/:token', async (request, reply) => {
    const target = `${baseUrlOf(request, env)}/portal/auth?tab=login&confirmed=`
    const parsed = customerTokenSchema.safeParse(request.params.token)
    if (!parsed.success) {
      return reply.redirect(`${target}0`)
    }
    try {
      await confirmRegistrationToken(database, parsed.data)
      return reply.redirect(`${target}1`)
    } catch (failure) {
      if (failure instanceof CustomerServiceError) {
        return reply.redirect(`${target}0`)
      }
      throw failure
    }
  })

  app.post<{ Params: { token: string } }>(
    '/api/v1/public/m/:token/link',
    { preHandler: requirePermission(database, PERMISSIONS.ticket.customerRead) },
    async (request, reply) => {
      const qr = qrTokenSchema.safeParse(request.params.token)
      const objectId = qr.success ? await activeObjectId(database, qr.data) : undefined
      if (objectId === undefined) {
        return reply.code(404).send({ code: 'qr_token_not_found', params: {} })
      }
      const userId = (request as { user?: { id: string } }).user?.id ?? ''
      await database
        .insert(objectAssignments)
        .values({ objectId, userId, createdByUserId: null })
        .onConflictDoNothing()
      return reply.code(204).send()
    },
  )
})
