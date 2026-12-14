import { and, count, eq } from 'drizzle-orm'
import fp from 'fastify-plugin'
import { z } from 'zod'
import {
  contactNames,
  DEADLINE_HOURS,
  deadlineAtFor,
  legalCompleteness,
  publicReportRequestSchema,
  publicReportResponseSchema,
  type PublicReport,
  type PublicReportRequest,
  type TicketPriority,
} from '@stoerdesk/shared'

import { createPendingCustomer, findCustomerByEmail } from '../customers/registration'
import { readMailbox, sendRegistrationMail } from '../customers/mail'
import { readCustomerPortalSwitches } from '../settings/customers'
import { loadEnv } from '../config/env'
import type { Database } from '../db/client'
import { objectAssignments, objects, ticketEvents, ticketPhotos, tickets } from '../db/schema'
import { enqueueOutbox } from '../notifications/outbox'
import { effectiveNtfyConfig } from '../notifications/verification'
import { touchObjectContact, upsertObjectContact } from '../objects/contacts'
import { readLegal } from '../settings/legal'
import { readObjectPriority } from '../objects/priority'
import { generateQrToken } from '../objects/qr'
import { readTitleEnabled } from '../settings/branding-state'
import { readDeadlineHours } from './deadline'
import { evaluateTicketEscalations } from './escalation'
import { readFinalStatusKeys } from './status-service'
import { verifyAltchaPayload, type AltchaPayload } from './altcha'
import { MAX_REPORT_PHOTOS, saveReportPhotos, validateReportPhotos } from './photos'
import { isReportSuspicious, recordReportAttempt } from './spam'

/**
 * Public report endpoint (`specs/06-report-form.md` §7.3/§7.5, WP-M2-04b).
 *
 * One unauthenticated `POST` writes one `tickets` row plus one append-only
 * `created` event in one transaction. `client_uuid` is the idempotency key of the
 * offline outbox replay (§7.3.3), the QR token travels in the body, and the rate
 * limit per IP and per token stays with the spam package WP-M2-07 (§7.6).
 * WP-M2-04c adds the photo data URLs of §7.4: they are verified by magic bytes and
 * written to the uploads volume after the ticket transaction.
 */

type Db = Database['database']

/** §4.8.1: more than ten minutes of deviation in either direction is a skew. */
const CLOCK_SKEW_TOLERANCE_MS = 10 * 60 * 1000

/** §7.3.4: QR reports are always `normal` (`PLAN.md` §10, ADR-0008). */

class ReportRouteError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'ReportRouteError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

function invalidRequest(fields: string[]) {
  return new ReportRouteError(400, 'invalid_request', { fields })
}

function fieldPaths(error: z.ZodError) {
  return [...new Set(error.issues.map((issue) => issue.path.join('.')))]
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false
  }

  const candidate = error as { code?: unknown; cause?: { code?: unknown } }

  return candidate.code === '23505' || candidate.cause?.code === '23505'
}

/** §7.3.4 — the server clock wins as soon as the device clock is untrustworthy. */
export function reportTimes(
  input: PublicReportRequest,
  receivedAt = new Date(),
  hours: number = DEADLINE_HOURS.normal,
  priority: TicketPriority = 'normal',
) {
  const deviceTime = input.reportedAt === undefined ? undefined : new Date(input.reportedAt)
  const clockSkewed =
    deviceTime !== undefined &&
    Math.abs(deviceTime.getTime() - receivedAt.getTime()) > CLOCK_SKEW_TOLERANCE_MS
  const reportedAt = deviceTime === undefined || clockSkewed ? receivedAt : deviceTime

  return {
    reportedAt,
    receivedAt,
    clockSkewed,
    deadlineAt: deadlineAtFor(reportedAt, priority, { [priority]: hours }),
  }
}

/** The human-readable location of an object for a notification message (§11.5). */
export function objectLocation(
  object: Pick<typeof objects.$inferSelect, 'street' | 'houseNumber' | 'postalCode' | 'city'>,
): string | null {
  const parts = [object.street, object.houseNumber, object.postalCode, object.city]
    .filter((part): part is string => typeof part === 'string' && part.trim() !== '')
    .map((part) => part.trim())

  return parts.length === 0 ? null : parts.join(' ')
}

async function photoCount(database: Db, ticketId: string): Promise<number> {
  const [row] = await database
    .select({ total: count() })
    .from(ticketPhotos)
    .where(eq(ticketPhotos.ticketId, ticketId))

  return Number(row?.total ?? 0)
}

async function reportOf(database: Db, row: typeof tickets.$inferSelect): Promise<PublicReport> {
  if (row.statusToken === null) {
    throw new ReportRouteError(500, 'status_token_missing', { fields: ['statusToken'] })
  }

  return publicReportResponseSchema.parse({
    ticketId: row.id,
    ticketNo: row.ticketNo,
    status: row.status,
    statusToken: row.statusToken,
    reportedAt: row.reportedAt.toISOString(),
    receivedAt: row.receivedAt.toISOString(),
    deadlineAt: row.deadlineAt.toISOString(),
    clockSkewed: row.clockSkewed,
    photoCount: await photoCount(database, row.id),
  })
}

/**
 * Writes one report (§7.5). `replayed` is service-internal and decides `200`
 * versus `201`; it never reaches the response body. Photos are stored only for a
 * new ticket: the idempotent repeat ignores its photo array (§7.4).
 */
export async function createPublicReport(
  database: Db,
  input: PublicReportRequest,
  storage: { uploadDir: string; maxPhotoBytes: number },
  context: { ip: string; altchaSecret: string },
): Promise<{ report: PublicReport; replayed: boolean }> {
  const [object] = await database
    .select()
    .from(objects)
    .where(and(eq(objects.qrToken, input.qrToken), eq(objects.active, true)))
    .limit(1)

  if (object === undefined) {
    // A retired token is a plain 404 here: the form submits the current token it
    // resolved through `GET /api/v1/public/qr/:token` (§9.2).
    throw new ReportRouteError(404, 'qr_token_not_found', {})
  }

  if (input.text === undefined && input.faultTemplateKeys.length === 0) {
    throw new ReportRouteError(422, 'report_text_required', {
      fields: ['text', 'faultTemplateKeys'],
    })
  }

  // §19.6: the reporter confirms that he is the trained person of the
  // installation (ADR-0055) — the report is only accepted with it.
  if (input.trainedPersonConfirmed !== true) {
    throw new ReportRouteError(400, 'trained_person_confirmation_required', {
      fields: ['trainedPersonConfirmed'],
    })
  }

  // §19.6: the opt-in for the messages needs an address to reach the reporter.
  if (input.emailNotifications === true && input.contact.email === undefined) {
    throw new ReportRouteError(422, 'email_notifications_need_email', {
      fields: ['contact.email'],
    })
  }

  // §7.8.3: the duplicate hint of WP-M2-08. An unknown or foreign parent is a
  // client error; a parent of the same object that was closed in the meantime is
  // ignored — the report is still created, a race is not the reporter's fault.
  let parentTicketId: string | null = null

  if (input.parentTicketId !== undefined) {
    const [parent] = await database
      .select({ id: tickets.id, objectId: tickets.objectId, status: tickets.status })
      .from(tickets)
      .where(eq(tickets.id, input.parentTicketId))
      .limit(1)

    if (parent === undefined || parent.objectId !== object.id) {
      throw new ReportRouteError(422, 'duplicate_parent_invalid', {
        fields: ['parentTicketId'],
      })
    }

    const finalStatusKeys = await readFinalStatusKeys(database)

    parentTicketId = finalStatusKeys.has(parent.status) ? null : parent.id
  }

  if (input.contact.phone === undefined && input.contact.email === undefined) {
    throw new ReportRouteError(422, 'contact_required', {
      fields: ['contact.phone', 'contact.email'],
    })
  }

  const [existing] = await database
    .select()
    .from(tickets)
    .where(eq(tickets.clientUuid, input.clientUuid))
    .limit(1)

  if (existing !== undefined) {
    return { report: await reportOf(database, existing), replayed: true }
  }

  await recordReportAttempt(database, { ip: context.ip, qrToken: input.qrToken })

  const suspicious = await isReportSuspicious(database, {
    ip: context.ip,
    qrToken: input.qrToken,
  })

  let suspectedSpam = input.website !== undefined && input.website !== ''

  if (!suspectedSpam && suspicious) {
    const verified =
      input.verification !== undefined &&
      (await verifyAltchaPayload(input.verification as AltchaPayload, context.altchaSecret))

    if (!verified) {
      if (context.altchaSecret === '') {
        // Without a configured captcha a suspicious report must still survive (§7.6).
        suspectedSpam = true
      } else {
        throw new ReportRouteError(400, 'captcha_required', { fields: ['verification'] })
      }
    }
  }

  // The priority of a QR report: the deviation of the object, else the standard
  // of the instance (ADR-0029). The reporter chooses no priority.
  const priority = await readObjectPriority(database, object.id)
  const deadlineHours = await readDeadlineHours(database)
  const times = reportTimes(input, new Date(), deadlineHours[priority], priority)

  const titleEnabled = await readTitleEnabled(database)

  const insertValues = {
    objectId: object.id,
    status: 'NEW',
    priority,
    source: 'QR',
    description: input.text ?? null,
    faultTemplateKeys: input.faultTemplateKeys,
    reporterName: contactNames(input.contact).name || null,
    reporterPhone: input.contact.phone ?? null,
    reporterEmail: input.contact.email ?? null,
    clientUuid: input.clientUuid,
    statusToken: generateQrToken(),
    suspectedSpam,
    parentTicketId,
    title: titleEnabled ? (input.title ?? null) : null,
    ...times,
  }

  const env = loadEnv()

  // §19.13 (ADR-0062): the registration in the report follows the switch of
  // the administration and needs a cleanly set up mailbox.
  if (input.register !== undefined) {
    const [switches, mailbox] = await Promise.all([
      readCustomerPortalSwitches(database),
      readMailbox(database, env),
    ])

    if (!switches.registrationEnabled || !mailbox.ready) {
      throw new ReportRouteError(409, 'registration_unavailable', {})
    }
  }

  // Only a verified ntfy target receives the event; an unconfirmed channel
  // gets no row at all (WP-M14-47).
  const ntfy = await effectiveNtfyConfig(database, env, { requireVerified: true })

  let created: typeof tickets.$inferSelect | undefined

  // §7.4/SEC-014: an invalid photo array (count, data URL, decoded size, magic bytes)
  // must be rejected BEFORE the ticket transaction, so an over-limit or bad-Type
  // report never leaves an orphan ticket row with reporter PII in the database.
  // A repeat (clientUuid already in `tickets`) keeps its old gallery and is not
  // re-validated here.
  if (input.photos.length > 0) {
    const [repeat] = await database
      .select({ id: tickets.id })
      .from(tickets)
      .where(eq(tickets.clientUuid, input.clientUuid))
      .limit(1)

    if (repeat === undefined) {
      validateReportPhotos(input.photos, storage.maxPhotoBytes)
    }
  }

  // The registration of the reporter (§19.6): the account, the assignment of
  // the object and the token are written in the transaction of the report, so
  // the ticket belongs to the customer from the first moment.
  const registration: { email: string; token: string }[] = []
  const legalNow = await readLegal(database)
  const legalOk = legalCompleteness(legalNow.data).complete

  try {
    created = await database.transaction(async (tx) => {
      let customerUserId: string | null = null

      // The contact of the report was used: the retention of contacts measures
      // the time since the last use (ADR-0081 §6).
      await touchObjectContact(tx, object.id, input.contact)

      // ADR-0076 §2: the contact of the report is kept for the object only
      // with the opt-in of the reporter, and only with a name and a way to
      // reach the contact. ADR-0081 §5: while the legal data is incomplete the
      // choice is ignored — the fault report itself is never locked.
      if (legalOk && input.saveContact === true && contactNames(input.contact).name !== '') {
        await upsertObjectContact(
          tx,
          object.id,
          {
            ...contactNames(input.contact),
            email: input.contact.email,
            phone: input.contact.phone,
          },
          'report',
        )
      }

      if (legalOk && input.register !== undefined) {
        const existing = await findCustomerByEmail(tx, input.register.email)

        if (existing === null) {
          const customer = await createPendingCustomer(tx, {
            email: input.register.email,
            givenName: input.register.givenName,
            familyName: input.register.familyName,
            createdVia: 'qr_registration',
            privacyVersion: legalNow.version,
          })

          customerUserId = customer.userId
          registration.push({ email: input.register.email, token: customer.token })

          await tx.insert(objectAssignments).values({
            objectId: object.id,
            userId: customer.userId,
            createdByUserId: null,
          })
        } else if (existing.isCustomer) {
          customerUserId = existing.userId

          await tx
            .insert(objectAssignments)
            .values({
              objectId: object.id,
              userId: existing.userId,
              createdByUserId: null,
            })
            .onConflictDoNothing()
        }
      }

      const [row] = await tx
        .insert(tickets)
        .values({
          ...insertValues,
          customerUserId,
          customerEmailNotifications: input.emailNotifications === true,
          trainedPersonConfirmed: true,
        })
        .onConflictDoNothing({ target: tickets.clientUuid })
        .returning()

      if (row === undefined) {
        return undefined
      }

      await tx.insert(ticketEvents).values({
        ticketId: row.id,
        type: 'created',
        actorKind: 'public',
        actorUserId: null,
        payload: {
          locale: input.locale,
          source: 'QR',
          faultTemplateKeys: input.faultTemplateKeys,
          textLength: input.text?.length ?? 0,
          title: titleEnabled ? (input.title ?? null) : null,
        },
      })

      // §12: one PENDING outbox row per configured channel, written with the
      // created event. enqueueOutbox never calls a channel, so a channel
      // failure can never lose this event. The params are machine-readable only
      // — no photo, no contact data.
      await enqueueOutbox(
        tx,
        {
          id: row.id,
          ticketNo: row.ticketNo,
          priority: row.priority,
          objectName: object.name,
          objectLocation: objectLocation(object),
          systemType: object.externalType,
          shortText: row.description,
          workOrderNo: row.workOrderNumber,
        },
        env,
        'ticket.created',
        ntfy,
      )

      return row
    })
  } catch (error) {
    // A concurrent double submit loses against the unique index — §7.3.3 answers
    // the same `200` with the existing ticket.
    if (!isUniqueViolation(error)) {
      throw error
    }
  }

  if (created === undefined) {
    const [existing] = await database
      .select()
      .from(tickets)
      .where(eq(tickets.clientUuid, input.clientUuid))
      .limit(1)

    if (existing === undefined) {
      throw new ReportRouteError(409, 'ticket_not_found', { fields: ['clientUuid'] })
    }

    return { report: await reportOf(database, existing), replayed: true }
  }

  // The confirmation of the registration (§19.6): the link leaves the
  // installation after the report is written. A mail that fails does not undo
  // the report — the customer can ask for a new link.
  if (registration.length > 0) {
    const mailbox = await readMailbox(database, env)
    const entry = registration[0]

    if (mailbox.available && entry !== undefined) {
      const link = `${env.PWA_URL.replace(/\/$/, '')}/portal/activate/${entry.token}`

      try {
        await sendRegistrationMail(mailbox, entry.email, link, input.locale)
      } catch {
        // The mail server is never named in the log.
      }
    }
  }

  // The first stage of the escalation chain is due at creation (WP-M14-91).
  await evaluateTicketEscalations(database, created.id)

  // §7.4: photos belong to the new ticket only; a repeat keeps the gallery it has.
  if (input.photos.length > 0) {
    await saveReportPhotos({ database, ...storage }, created.id, input.photos)
  }

  return { report: await reportOf(database, created), replayed: false }
}

export type PublicReportRouteOptions = {
  database: Db
  uploadDir: string
  maxPhotoBytes: number
}

export const publicReportRoutes = fp<PublicReportRouteOptions>(
  async (app, { database, uploadDir, maxPhotoBytes }) => {
    // §7.4: six photos of `UPLOAD_MAX_BYTES` plus base64 headroom in one JSON body.
    const photoBodyLimit = Math.ceil(MAX_REPORT_PHOTOS * maxPhotoBytes * 1.4)
    const { ALTCHA_SECRET } = loadEnv()

    app.post('/api/v1/public/tickets', { bodyLimit: photoBodyLimit }, async (request, reply) => {
      const parsed = publicReportRequestSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.code(400).send(invalidRequest(fieldPaths(parsed.error)))
      }

      const { report, replayed } = await createPublicReport(
        database,
        parsed.data,
        { uploadDir, maxPhotoBytes },
        { ip: request.ip, altchaSecret: ALTCHA_SECRET },
      )

      return reply.code(replayed ? 200 : 201).send(report)
    })
  },
  { name: 'public-report-routes' },
)
