import { and, eq, or, sql } from 'drizzle-orm'
import { contactNames, matchContact, type BmaAnlagePayload, type ContactLike } from '@stoerdesk/shared'

import type { Database } from '../../db/client'
import { contactChangeRequests, objectContacts, settings } from '../../db/schema'
import type { BmaCloudClient, BmaContactPatch } from './client'

/**
 * The contacts of an Anlage in both directions (ADR-0076, WP-M51-04,
 * `specs/17-bmacloud-sync.md` §17.8).
 *
 * BMAcloud keeps **one** Ansprechpartner (`ansprechpVN/NN`, `mail`, `tel`) and
 * **one** Auftraggeber (`ansprechpAGVN/NN`, `mailAG`, `telAG`) per Anlage and
 * offers neither a change time nor a webhook. So:
 *
 * - **Pull** (every sync run): each filled slot becomes the contact row with
 *   `external_id = <aid>:<slot>` and `source = 'bma'`; an empty slot removes
 *   its row. BMAcloud wins on the pull.
 * - **Push** (on the edit of such a row in StörDesk): the slot is written into
 *   BMAcloud right away, before the local row changes — only when the setting
 *   `bma.contacts.push` is `true` (off by default: BMAcloud is the system of
 *   record of the tenant, ADR-0003). Contacts from reports stay local; BMAcloud
 *   has no slot for them.
 */

type Db = Database['database']
type Executor = Pick<Db, 'select' | 'insert' | 'update' | 'delete'>

export const BMA_CONTACTS_PUSH_SETTING = 'bma.contacts.push'

export const BMA_CONTACT_SLOTS = ['ansprechp', 'auftraggeber'] as const
export type BmaContactSlot = (typeof BMA_CONTACT_SLOTS)[number]

export type BmaSlotContact = {
  slot: BmaContactSlot
  /** „first last“ — the display name of StörDesk. */
  name: string
  /** `ansprechpVN` / `ansprechpAGVN` and `ansprechpNN` / `ansprechpAGNN` (ADR-0082 §3). */
  givenName?: string
  familyName?: string
  email: string | null
  phone: string | null
}

const ROLE: Record<BmaContactSlot, string> = {
  ansprechp: 'Ansprechpartner (BMAcloud)',
  auftraggeber: 'Auftraggeber (BMAcloud)',
}

const clean = (value: string | null | undefined): string => (value ?? '').trim()
const orNull = (value: string): string | null => (value === '' ? null : value)

/** The two contact slots of an Anlage, empty fields as `null`. */
export function bmaContactsOf(anlage: BmaAnlagePayload): BmaSlotContact[] {
  return [
    {
      slot: 'ansprechp',
      name: `${clean(anlage.ansprechpVN)} ${clean(anlage.ansprechpNN)}`.trim(),
      givenName: clean(anlage.ansprechpVN),
      familyName: clean(anlage.ansprechpNN),
      email: orNull(clean(anlage.mail)),
      phone: orNull(clean(anlage.tel)),
    },
    {
      slot: 'auftraggeber',
      name: `${clean(anlage.ansprechpAGVN)} ${clean(anlage.ansprechpAGNN)}`.trim(),
      givenName: clean(anlage.ansprechpAGVN),
      familyName: clean(anlage.ansprechpAGNN),
      email: orNull(clean(anlage.mailAG)),
      phone: orNull(clean(anlage.telAG)),
    },
  ]
}

/** `<aid>:<slot>` — the key of a mirrored contact row. */
export function bmaContactKey(aid: string, slot: BmaContactSlot): string {
  return `${aid}:${slot}`
}

/** The inverse of `bmaContactKey`, or `undefined` for a foreign key. */
export function parseBmaContactKey(
  key: string | null,
): { aid: string; slot: BmaContactSlot } | undefined {
  const match = /^(.+):(ansprechp|auftraggeber)$/.exec(key ?? '')

  return match === null ? undefined : { aid: match[1] ?? '', slot: match[2] as BmaContactSlot }
}

/**
 * Mirrors the two slots of one Anlage into the contacts of its object. A slot
 * whose address is already stored for the object (from a report) takes that
 * row over instead of colliding with it.
 */
export async function pullBmaContacts(
  database: Executor,
  objectId: string,
  aid: string,
  contacts: readonly BmaSlotContact[],
  now: Date = new Date(),
): Promise<void> {
  for (const contact of contacts) {
    const key = bmaContactKey(aid, contact.slot)
    const [byKey] = await database
      .select({ id: objectContacts.id })
      .from(objectContacts)
      .where(and(eq(objectContacts.objectId, objectId), eq(objectContacts.externalId, key)))
      .limit(1)

    if (contact.name === '' || (contact.email === null && contact.phone === null)) {
      if (byKey !== undefined) {
        await database.delete(objectContacts).where(eq(objectContacts.id, byKey.id))
      }

      continue
    }

    const match = [
      ...(contact.email !== null
        ? [eq(sql`lower(${objectContacts.email})`, contact.email.toLowerCase())]
        : []),
      ...(contact.phone !== null ? [eq(objectContacts.phone, contact.phone)] : []),
    ]
    const [byReach] =
      byKey === undefined
        ? await database
            .select({ id: objectContacts.id })
            .from(objectContacts)
            .where(and(eq(objectContacts.objectId, objectId), or(...match)))
            .limit(1)
        : [undefined]
    const target = byKey ?? byReach
    const values = {
      ...contactNames(contact),
      email: contact.email,
      phone: contact.phone,
      role: ROLE[contact.slot],
      source: 'bma',
      externalId: key,
      updatedAt: now,
    }

    if (target === undefined) {
      await database.insert(objectContacts).values({ objectId, ...values })
    } else {
      await database.update(objectContacts).set(values).where(eq(objectContacts.id, target.id))
    }

    // ADR-0082 §6: BMAcloud wins — a proposal it already holds is done.
    if (contact.slot === 'ansprechp') {
      await supersedeContactRequests(database, objectId, contact, now)
    }
  }
}

/** The pull of BMAcloud closes the proposals whose person BMAcloud holds now (ADR-0082 §6). */
export async function supersedeContactRequests(
  database: Executor,
  objectId: string,
  slotContact: ContactLike | undefined,
  now: Date = new Date(),
): Promise<void> {
  if (slotContact === undefined) return
  const pending = await database
    .select()
    .from(contactChangeRequests)
    .where(and(eq(contactChangeRequests.objectId, objectId), eq(contactChangeRequests.status, 'pending')))
  for (const row of pending) {
    if (matchContact(row, slotContact) !== null) {
      await database
        .update(contactChangeRequests)
        .set({ status: 'superseded', decidedAt: now, updatedAt: now })
        .where(eq(contactChangeRequests.id, row.id))
    }
  }
}


/** Whether a change in StörDesk is written into BMAcloud (default: no). */
export async function readBmaContactsPush(database: Executor): Promise<boolean> {
  const [row] = await database
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, BMA_CONTACTS_PUSH_SETTING))
    .limit(1)

  return row?.value === true
}

/** Splits a display name into the first names and the last name of BMAcloud. */
export function splitName(name: string): { first: string; last: string } {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => part !== '')
  const last = parts.pop() ?? ''

  return { first: parts.join(' '), last }
}

/** Writes one slot into BMAcloud (ADR-0076). Empty fields clear the slot. */
export async function pushBmaContact(
  client: BmaCloudClient,
  aid: string,
  contact: BmaSlotContact,
): Promise<void> {
  // First and last name travel as they are (ADR-0082 §3); only a contact
  // without them is split from its display name.
  const names = contactNames(contact)
  const first = names.givenName
  const last = names.familyName
  const patch: BmaContactPatch =
    contact.slot === 'ansprechp'
      ? {
          ansprechpVN: first,
          ansprechpNN: last,
          mail: contact.email ?? '',
          tel: contact.phone ?? '',
        }
      : {
          ansprechpAGVN: first,
          ansprechpAGNN: last,
          mailAG: contact.email ?? '',
          telAG: contact.phone ?? '',
        }

  await client.updateAnlageContacts(aid, patch)
}
