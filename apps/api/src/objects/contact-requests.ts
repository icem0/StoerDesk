import { and, desc, eq } from 'drizzle-orm'
import fp from 'fastify-plugin'
import {
  bmaAnlageSchema,
  contactChangeProposalSchema,
  contactChangeRequestSchema,
  contactNames,
  matchContact,
  PERMISSIONS,
  qrTokenSchema,
  type ContactChangeProposal,
  type ContactChangeRequest,
  type ContactLike,
  type ContactMatchState,
} from '@stoerdesk/shared'
import { z } from 'zod'

import { requirePermission } from '../auth/requirePermission'
import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { contactChangeRequests, objectContacts, objects } from '../db/schema'
import { BmaCloudError, createBmaCloudClient, type BmaCloudClient } from '../integrations/bmacloud/client'
import {
  bmaContactKey,
  bmaContactsOf,
  pullBmaContacts,
  pushBmaContact,
} from '../integrations/bmacloud/contacts-sync'

export { supersedeContactRequests } from '../integrations/bmacloud/contacts-sync'
import { readBmaApiKey } from '../integrations/bmacloud/routes'
import { upsertObjectContact } from './contacts'

/**
 * „Ich bin der neue Ansprechpartner“ (ADR-0082 §4–§6, WP-M57-03).
 *
 * - `contactMatchState` compares a registration with the Ansprechpartner of the
 *   object (BMAcloud slot, else the newest staff contact).
 * - `POST /api/v1/public/m/:token/contact-request` — the reporter proposes; a
 *   pending proposal with the same data is not repeated.
 * - `GET /api/v1/contact-requests` (`object.read`) — the open proposals with the
 *   stored Ansprechpartner beside them.
 * - `POST /api/v1/contact-requests/:id/approve|reject` (`object.write`) — the
 *   approval writes the slot into BMAcloud, pulls the Anlage again and keeps what
 *   BMAcloud answers; an object without BMAcloud gets a staff contact.
 * - `supersedeContactRequests` (in `contacts-sync.ts`) — the pull closes the
 *   proposals BMAcloud already holds.
 */

type Db = Database['database']
type Executor = Pick<Db, 'select' | 'insert' | 'update' | 'delete'>

export class ContactRequestError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
  ) {
    super(code)
  }
}

/** The Ansprechpartner the object has now: the BMAcloud slot, else the newest staff contact. */
async function currentAnsprechpartner(database: Executor, objectId: string, aid: string | null) {
  if (aid !== null) {
    const [bma] = await database
      .select({
        name: objectContacts.name,
        givenName: objectContacts.givenName,
        familyName: objectContacts.familyName,
        email: objectContacts.email,
        phone: objectContacts.phone,
      })
      .from(objectContacts)
      .where(and(eq(objectContacts.objectId, objectId), eq(objectContacts.externalId, bmaContactKey(aid, 'ansprechp'))))
      .limit(1)
    return bma
  }
  const [staff] = await database
    .select({
      name: objectContacts.name,
      givenName: objectContacts.givenName,
      familyName: objectContacts.familyName,
      email: objectContacts.email,
      phone: objectContacts.phone,
    })
    .from(objectContacts)
    .where(and(eq(objectContacts.objectId, objectId), eq(objectContacts.source, 'staff')))
    .orderBy(desc(objectContacts.updatedAt))
    .limit(1)
  return staff
}

async function objectOf(database: Executor, objectId: string) {
  const [object] = await database
    .select({ id: objects.id, objectNo: objects.objectNo, name: objects.name, externalId: objects.externalId })
    .from(objects)
    .where(eq(objects.id, objectId))
    .limit(1)
  return object
}

/** How a person relates to the Ansprechpartner of the object (ADR-0082 §4). */
export async function contactMatchState(
  database: Executor,
  objectId: string,
  person: ContactLike,
): Promise<ContactMatchState> {
  const object = await objectOf(database, objectId)
  if (object === undefined) return 'none'
  const current = await currentAnsprechpartner(database, objectId, object.externalId)
  if (current === undefined) return 'none'
  return matchContact(person, current) === null ? 'other' : 'match'
}

/** A proposal of the reporter; a pending proposal with the same person is not repeated. */
export async function proposeContactChange(
  database: Executor,
  objectId: string,
  proposal: ContactChangeProposal,
): Promise<void> {
  const pending = await database
    .select()
    .from(contactChangeRequests)
    .where(and(eq(contactChangeRequests.objectId, objectId), eq(contactChangeRequests.status, 'pending')))
  if (pending.some((row) => matchContact(row, proposal) !== null)) return

  await database.insert(contactChangeRequests).values({
    objectId,
    givenName: proposal.givenName,
    familyName: proposal.familyName,
    email: proposal.email ?? null,
    phone: proposal.phone ?? null,
  })
}

async function pendingRequest(database: Executor, id: string) {
  const [row] = await database.select().from(contactChangeRequests).where(eq(contactChangeRequests.id, id)).limit(1)
  if (row === undefined) throw new ContactRequestError(404, 'contact_request_not_found')
  if (row.status !== 'pending') throw new ContactRequestError(409, 'contact_request_decided')
  return row
}

/**
 * The approval (ADR-0082 §5, §6): for an object of BMAcloud the slot is written
 * there first, then the Anlage is pulled again — what BMAcloud answers is kept.
 * An object without BMAcloud gets the proposal as a staff contact.
 */
export async function approveContactRequest(
  database: Db,
  id: string,
  userId: string,
  client: () => Promise<BmaCloudClient>,
): Promise<void> {
  const row = await pendingRequest(database, id)
  const object = await objectOf(database, row.objectId)
  if (object === undefined) throw new ContactRequestError(404, 'object_not_found')
  const names = contactNames(row)
  const now = new Date()

  const markApproved = (executor: Executor) =>
    executor
      .update(contactChangeRequests)
      .set({ status: 'approved', decidedByUserId: userId, decidedAt: now, updatedAt: now })
      .where(and(eq(contactChangeRequests.id, id), eq(contactChangeRequests.status, 'pending')))

  if (object.externalId === null) {
    await database.transaction(async (tx) => {
      await upsertObjectContact(
        tx,
        object.id,
        { ...names, email: row.email, phone: row.phone, role: 'Ansprechpartner' },
        'staff',
      )
      await markApproved(tx)
    })
    return
  }

  // BMAcloud first: a failed write leaves the request pending and nothing local.
  const aid = object.externalId
  const bma = await client()
  await pushBmaContact(bma, aid, { slot: 'ansprechp', ...names, email: row.email, phone: row.phone })
  const anlage = await bma.anlage(aid)
  const parsed = bmaAnlageSchema.safeParse(anlage)

  // The request is decided before the pull, so the pull does not close it as
  // superseded; what BMAcloud answers is then kept (ADR-0082 §6).
  await database.transaction(async (tx) => {
    await markApproved(tx)
    if (parsed.success) {
      await pullBmaContacts(tx, object.id, aid, bmaContactsOf(parsed.data), now)
    }
  })
}

export async function rejectContactRequest(database: Db, id: string, userId: string): Promise<void> {
  await pendingRequest(database, id)
  const now = new Date()
  await database
    .update(contactChangeRequests)
    .set({ status: 'rejected', decidedByUserId: userId, decidedAt: now, updatedAt: now })
    .where(eq(contactChangeRequests.id, id))
}

export async function listContactRequests(database: Db): Promise<ContactChangeRequest[]> {
  const rows = await database
    .select({
      request: contactChangeRequests,
      objectNo: objects.objectNo,
      objectName: objects.name,
      externalId: objects.externalId,
    })
    .from(contactChangeRequests)
    .innerJoin(objects, eq(objects.id, contactChangeRequests.objectId))
    .where(eq(contactChangeRequests.status, 'pending'))
    .orderBy(desc(contactChangeRequests.createdAt))

  const answer: ContactChangeRequest[] = []
  for (const row of rows) {
    const current = await currentAnsprechpartner(database, row.request.objectId, row.externalId)
    answer.push(
      contactChangeRequestSchema.parse({
        id: row.request.id,
        objectId: row.request.objectId,
        objectNo: row.objectNo,
        objectName: row.objectName,
        givenName: row.request.givenName,
        familyName: row.request.familyName,
        email: row.request.email,
        phone: row.request.phone,
        status: row.request.status,
        current: current === undefined ? null : { name: current.name, email: current.email, phone: current.phone },
        bma: row.externalId !== null,
        createdAt: row.request.createdAt.toISOString(),
      }),
    )
  }
  return answer
}

const idParams = z.object({ id: z.uuid() })

export const contactRequestRoutes = fp<{ database: Db; env: Env }>(async (app, { database, env }) => {
  const bmaClient = async () =>
    createBmaCloudClient({ baseUrl: env.BMA_API_BASE_URL, apiKey: await readBmaApiKey(database, env) })

  const fail = (reply: { code: (status: number) => { send: (body: unknown) => unknown } }, error: unknown) => {
    if (error instanceof ContactRequestError) return reply.code(error.statusCode).send({ code: error.code, params: {} })
    if (error instanceof BmaCloudError) {
      const status = error.code === 'bma_not_configured' ? 409 : 502
      return reply.code(status).send({ code: error.code, params: {} })
    }
    throw error
  }

  app.post<{ Params: { token: string } }>(
    '/api/v1/public/m/:token/contact-request',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const qr = qrTokenSchema.safeParse(request.params.token)
      const body = contactChangeProposalSchema.safeParse(request.body)
      if (!body.success) {
        return reply.code(400).send({
          code: 'invalid_request',
          params: { fields: [...new Set(body.error.issues.map((issue) => String(issue.path[0])))] },
        })
      }
      const [object] = qr.success
        ? await database
            .select({ id: objects.id })
            .from(objects)
            .where(and(eq(objects.qrToken, qr.data), eq(objects.active, true)))
            .limit(1)
        : []
      if (object === undefined) return reply.code(404).send({ code: 'qr_token_not_found', params: {} })
      await proposeContactChange(database, object.id, body.data)
      return reply.code(202).send({ status: 'accepted' })
    },
  )

  app.get(
    '/api/v1/contact-requests',
    { preHandler: requirePermission(database, PERMISSIONS.object.read) },
    async () => ({ requests: await listContactRequests(database) }),
  )

  for (const action of ['approve', 'reject'] as const) {
    app.post<{ Params: { id: string } }>(
      `/api/v1/contact-requests/:id/${action}`,
      { preHandler: requirePermission(database, PERMISSIONS.object.write) },
      async (request, reply) => {
        const params = idParams.safeParse(request.params)
        if (!params.success) return reply.code(400).send({ code: 'invalid_request', params: { fields: ['id'] } })
        const userId = (request as { user?: { id: string } }).user?.id ?? ''
        try {
          if (action === 'approve') {
            await approveContactRequest(database, params.data.id, userId, bmaClient)
          } else {
            await rejectContactRequest(database, params.data.id, userId)
          }
        } catch (error) {
          return fail(reply, error)
        }
        return reply.code(204).send()
      },
    )
  }
})

