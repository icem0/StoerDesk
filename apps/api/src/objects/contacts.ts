import { and, asc, eq, ilike, or, sql } from 'drizzle-orm'
import fp from 'fastify-plugin'
import {
  contactNames,
  objectContactInputSchema,
  objectContactListQuerySchema,
  objectContactSchema,
  objectNoSchema,
  PERMISSIONS,
  qrTokenSchema,
  type ObjectContact,
  type ObjectContactInput,
  type ObjectContactSource,
} from '@stoerdesk/shared'
import { z } from 'zod'

import { requirePermission } from '../auth/requirePermission'
import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { BmaCloudError, createBmaCloudClient } from '../integrations/bmacloud/client'
import {
  parseBmaContactKey,
  pushBmaContact,
  readBmaContactsPush,
} from '../integrations/bmacloud/contacts-sync'
import { readBmaApiKey } from '../integrations/bmacloud/routes'
import { loadEffectivePermissions } from '../auth/requirePermission'
import { objectAssignments, objectContacts, objects } from '../db/schema'

/**
 * The contacts of an object (ADR-0076, WP-M51-02): the people a report names as
 * the contact of the installation. A report saves its contact here
 * (`upsertObjectContact`, WP-M51-03) and every new ticket of the object offers
 * them. The office reads them with `object.read` and edits or deletes them with
 * `object.write`.
 *
 * A contact is matched on the object plus the lower e-mail, or plus the phone:
 * a second report with the same address updates the name instead of adding a
 * duplicate.
 */

type Db = Database['database']
type Executor = Pick<Db, 'select' | 'insert' | 'update' | 'delete'>

class ContactRouteError extends Error {
  readonly statusCode: number
  readonly code: string
  readonly params: Record<string, unknown>

  constructor(statusCode: number, code: string, params: Record<string, unknown> = {}) {
    super(code)
    this.name = 'ContactRouteError'
    this.statusCode = statusCode
    this.code = code
    this.params = params
  }
}

function invalidRequest(error: z.ZodError) {
  const fields = [...new Set(error.issues.map((issue) => issue.path.join('.')))]

  return { code: 'invalid_request', params: { fields } }
}

function isUniqueViolation(error: unknown): boolean {
  const code = (error as { code?: unknown; cause?: { code?: unknown } } | null) ?? null

  return code?.code === '23505' || code?.cause?.code === '23505'
}

const selection = {
  id: objectContacts.id,
  objectId: objectContacts.objectId,
  objectNo: objects.objectNo,
  objectName: objects.name,
  name: objectContacts.name,
  givenName: objectContacts.givenName,
  familyName: objectContacts.familyName,
  email: objectContacts.email,
  phone: objectContacts.phone,
  role: objectContacts.role,
  source: objectContacts.source,
  createdAt: objectContacts.createdAt,
  updatedAt: objectContacts.updatedAt,
}

type Row = {
  [K in keyof typeof selection]: K extends 'createdAt' | 'updatedAt' ? Date : unknown
}

function toContact(row: Row): ObjectContact {
  return objectContactSchema.parse({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  })
}

async function objectIdOf(database: Executor, objectNo: string): Promise<string> {
  const [row] = await database
    .select({ id: objects.id })
    .from(objects)
    .where(eq(sql`lower(${objects.objectNo})`, objectNo.toLowerCase()))
    .limit(1)

  if (row === undefined) {
    throw new ContactRouteError(404, 'object_not_found', { objectNo })
  }

  return row.id
}

async function contactById(database: Executor, id: string): Promise<ObjectContact> {
  const [row] = await database
    .select(selection)
    .from(objectContacts)
    .innerJoin(objects, eq(objects.id, objectContacts.objectId))
    .where(eq(objectContacts.id, id))
    .limit(1)

  if (row === undefined) {
    throw new ContactRouteError(404, 'object_contact_not_found', { id })
  }

  return toContact(row)
}

/** The contacts of one object, by name. */
export async function listObjectContacts(
  database: Executor,
  objectId: string,
): Promise<ObjectContact[]> {
  const rows = await database
    .select(selection)
    .from(objectContacts)
    .innerJoin(objects, eq(objects.id, objectContacts.objectId))
    .where(eq(objectContacts.objectId, objectId))
    .orderBy(asc(objectContacts.name), asc(objectContacts.id))

  return rows.map(toContact)
}

/**
 * Saves the contact of a report for its object: the row of the same e-mail
 * (case-insensitive) or the same phone is updated, otherwise a row is added.
 * A contact without e-mail and phone is not saved.
 */
export async function upsertObjectContact(
  database: Executor,
  objectId: string,
  input: ObjectContactInput,
  source: ObjectContactSource,
): Promise<ObjectContact | undefined> {
  const email = input.email ?? null
  const phone = input.phone ?? null

  if (email === null && phone === null) {
    return undefined
  }

  const match = [
    ...(email !== null ? [eq(sql`lower(${objectContacts.email})`, email.toLowerCase())] : []),
    ...(phone !== null ? [eq(objectContacts.phone, phone)] : []),
  ]
  const [existing] = await database
    .select({ id: objectContacts.id, email: objectContacts.email, phone: objectContacts.phone })
    .from(objectContacts)
    .where(and(eq(objectContacts.objectId, objectId), or(...match)))
    .limit(1)

  if (existing !== undefined) {
    await database
      .update(objectContacts)
      .set({
        ...contactNames(input),
        // A known way of contact is never erased by a report that left it out.
        email: email ?? existing.email,
        phone: phone ?? existing.phone,
        ...(input.role !== undefined && input.role !== null ? { role: input.role } : {}),
        lastUsedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(objectContacts.id, existing.id))

    return contactById(database, existing.id)
  }

  const [inserted] = await database
    .insert(objectContacts)
    .values({ objectId, ...contactNames(input), email, phone, role: input.role ?? null, source })
    .returning({ id: objectContacts.id })

  return inserted === undefined ? undefined : contactById(database, inserted.id)
}

/**
 * A report used a stored contact (ADR-0081 §6): the contact of the object with
 * the same e-mail (case-insensitive) or phone is marked as used now, so the
 * retention of contacts from reports measures the time since the last use.
 */
export async function touchObjectContact(
  database: Executor,
  objectId: string,
  contact: { email?: string | null; phone?: string | null },
): Promise<void> {
  const email = (contact.email ?? '').trim()
  const phone = (contact.phone ?? '').trim()
  const match = [
    ...(email !== '' ? [eq(sql`lower(${objectContacts.email})`, email.toLowerCase())] : []),
    ...(phone !== '' ? [eq(objectContacts.phone, phone)] : []),
  ]

  if (match.length === 0) {
    return
  }

  await database
    .update(objectContacts)
    .set({ lastUsedAt: new Date() })
    .where(and(eq(objectContacts.objectId, objectId), or(...match)))
}

/** Every contact, filtered by object number, object name, name, e-mail or phone. */
export async function searchObjectContacts(
  database: Db,
  search: string | undefined,
  objectId?: string,
): Promise<ObjectContact[]> {
  const pattern = `%${(search ?? '').replace(/[\\%_]/g, (match) => `\\${match}`)}%`
  const filter =
    search === undefined || search === ''
      ? undefined
      : or(
          ilike(objects.objectNo, pattern),
          ilike(objects.name, pattern),
          ilike(objectContacts.name, pattern),
          ilike(objectContacts.email, pattern),
          ilike(objectContacts.phone, pattern),
        )

  const rows = await database
    .select(selection)
    .from(objectContacts)
    .innerJoin(objects, eq(objects.id, objectContacts.objectId))
    .where(and(filter, objectId === undefined ? undefined : eq(objectContacts.objectId, objectId)))
    .orderBy(asc(objects.objectNo), asc(objectContacts.name))
    .limit(500)

  return rows.map(toContact)
}

export type ObjectContactRouteOptions = {
  database: Db
  env: Pick<Env, 'BMA_API_BASE_URL' | 'BMA_API_KEY'>
}

/** The BMAcloud link of a contact row, read before an edit or a delete. */
async function bmaLinkOf(database: Db, id: string) {
  const [row] = await database
    .select({ source: objectContacts.source, externalId: objectContacts.externalId })
    .from(objectContacts)
    .where(eq(objectContacts.id, id))
    .limit(1)

  return row?.source === 'bma' ? parseBmaContactKey(row.externalId) : undefined
}

const idSchema = z.uuid()

export const objectContactRoutes = fp<ObjectContactRouteOptions>(
  async (app, { database, env }) => {
    app.get<{ Params: { objectNo: string } }>(
      '/api/v1/objects/:objectNo/contacts',
      { preHandler: requirePermission(database, PERMISSIONS.object.read) },
      async (request, reply) => {
        const parsed = objectNoSchema.safeParse(request.params.objectNo)

        if (!parsed.success) {
          return reply.code(400).send(invalidRequest(parsed.error))
        }

        const objectId = await objectIdOf(database, parsed.data)

        return { contacts: await listObjectContacts(database, objectId) }
      },
    )

    app.post<{ Params: { objectNo: string } }>(
      '/api/v1/objects/:objectNo/contacts',
      { preHandler: requirePermission(database, PERMISSIONS.object.write) },
      async (request, reply) => {
        const objectNo = objectNoSchema.safeParse(request.params.objectNo)
        const body = objectContactInputSchema.safeParse(request.body)

        if (!objectNo.success) {
          return reply.code(400).send(invalidRequest(objectNo.error))
        }

        if (!body.success) {
          return reply.code(400).send(invalidRequest(body.error))
        }

        const objectId = await objectIdOf(database, objectNo.data)
        const contact = await upsertObjectContact(database, objectId, body.data, 'staff')

        return reply.code(201).send({ contact })
      },
    )

    app.get(
      '/api/v1/object-contacts',
      { preHandler: requirePermission(database, PERMISSIONS.object.read) },
      async (request, reply) => {
        const parsed = objectContactListQuerySchema.safeParse(request.query)

        if (!parsed.success) {
          return reply.code(400).send(invalidRequest(parsed.error))
        }

        return {
          contacts: await searchObjectContacts(database, parsed.data.search, parsed.data.objectId),
        }
      },
    )

    /**
     * The contacts offered by the public form (ADR-0076 §3): only to a
     * signed-in user who may read objects, or to the customer assigned to the
     * object of the code. An anonymous scan sees no stored contact.
     */
    app.get<{ Params: { token: string } }>(
      '/api/v1/object-contacts/by-qr/:token',
      async (request, reply) => {
        const user = request.user

        if (user === undefined) {
          return reply.code(401).send({ code: 'session_invalid', params: {} })
        }

        const token = qrTokenSchema.safeParse(request.params.token)

        if (!token.success) {
          return reply.code(400).send(invalidRequest(token.error))
        }

        const [object] = await database
          .select({ id: objects.id })
          .from(objects)
          .where(and(eq(objects.qrToken, token.data), eq(objects.active, true)))
          .limit(1)

        if (object === undefined) {
          throw new ContactRouteError(404, 'qr_token_not_found', {})
        }

        const permissions = await loadEffectivePermissions(database, user.id)
        const staff = permissions.includes(PERMISSIONS.object.read)
        const assigned =
          staff ||
          (
            await database
              .select({ id: objectAssignments.id })
              .from(objectAssignments)
              .where(
                and(
                  eq(objectAssignments.objectId, object.id),
                  eq(objectAssignments.userId, user.id),
                ),
              )
              .limit(1)
          ).length > 0

        if (!assigned) {
          return reply.code(403).send({ code: 'forbidden', params: {} })
        }

        return { contacts: await listObjectContacts(database, object.id) }
      },
    )

    app.patch<{ Params: { id: string } }>(
      '/api/v1/object-contacts/:id',
      { preHandler: requirePermission(database, PERMISSIONS.object.write) },
      async (request, reply) => {
        const id = idSchema.safeParse(request.params.id)
        const body = objectContactInputSchema.safeParse(request.body)

        if (!id.success) {
          return reply.code(400).send(invalidRequest(id.error))
        }

        if (!body.success) {
          return reply.code(400).send(invalidRequest(body.error))
        }

        await contactById(database, id.data)

        // ADR-0076 §6, WP-M51-04: a contact of BMAcloud is written there first;
        // without the switch `bma.contacts.push` it is changed in BMAcloud only.
        const link = await bmaLinkOf(database, id.data)

        if (link !== undefined) {
          if (!(await readBmaContactsPush(database))) {
            throw new ContactRouteError(409, 'object_contact_managed_by_bma', {})
          }

          const client = createBmaCloudClient({
            baseUrl: env.BMA_API_BASE_URL,
            apiKey: await readBmaApiKey(database, env),
          })

          try {
            await pushBmaContact(client, link.aid, {
              slot: link.slot,
              ...contactNames(body.data),
              email: body.data.email ?? null,
              phone: body.data.phone ?? null,
            })
          } catch (error) {
            if (error instanceof BmaCloudError) {
              throw new ContactRouteError(502, error.code, {})
            }

            throw error
          }
        }

        try {
          await database
            .update(objectContacts)
            .set({
              ...contactNames(body.data),
              email: body.data.email ?? null,
              phone: body.data.phone ?? null,
              role: body.data.role ?? null,
              updatedAt: new Date(),
            })
            .where(eq(objectContacts.id, id.data))
        } catch (error) {
          if (isUniqueViolation(error)) {
            throw new ContactRouteError(409, 'object_contact_exists', {
              fields: ['email', 'phone'],
            })
          }

          throw error
        }

        return { contact: await contactById(database, id.data) }
      },
    )

    app.delete<{ Params: { id: string } }>(
      '/api/v1/object-contacts/:id',
      { preHandler: requirePermission(database, PERMISSIONS.object.write) },
      async (request, reply) => {
        const id = idSchema.safeParse(request.params.id)

        if (!id.success) {
          return reply.code(400).send(invalidRequest(id.error))
        }

        // A contact of BMAcloud comes back with the next pull: it is removed
        // in BMAcloud, never here (ADR-0076 §6).
        if ((await bmaLinkOf(database, id.data)) !== undefined) {
          throw new ContactRouteError(409, 'object_contact_managed_by_bma', {})
        }

        const deleted = await database
          .delete(objectContacts)
          .where(eq(objectContacts.id, id.data))
          .returning({ id: objectContacts.id })

        if (deleted.length === 0) {
          throw new ContactRouteError(404, 'object_contact_not_found', { id: id.data })
        }

        return reply.code(204).send()
      },
    )
  },
  { name: 'object-contact-routes' },
)
