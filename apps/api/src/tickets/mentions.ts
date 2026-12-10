import { asc, eq } from 'drizzle-orm'
import { PERMISSIONS } from '@stoerdesk/shared'

import { loadEffectivePermissions } from '../auth/requirePermission'
import type { Database } from '../db/client'
import { objects, tickets, users } from '../db/schema'
import { enqueuePersonalDeliveries } from '../notifications/outbox'
import { personalRecipients } from '../notifications/receivers'

type Db = Database['database']

/** The display data of a colleague who may be mentioned in a comment. */
export type TicketMentionable = {
  id: string
  givenName: string
  familyName: string
  email: string
}

/** The length of the excerpt a mention carries into its message. */
const EXCERPT_LENGTH = 140

/**
 * The users a comment of a ticket may mention (ADR-0085): every active user
 * who reads tickets (`ticket.read`, the effective permissions of §3.7),
 * ordered by name — the list that opens after `@`. A colleague who cannot open
 * the ticket is never offered, so a mention never leaks a ticket.
 */
export async function listTicketMentionable(database: Db): Promise<TicketMentionable[]> {
  const rows = await database
    .select({
      id: users.id,
      givenName: users.givenName,
      familyName: users.familyName,
      email: users.email,
    })
    .from(users)
    .where(eq(users.active, true))
    .orderBy(asc(users.familyName), asc(users.givenName), asc(users.email))

  const readers: TicketMentionable[] = []

  for (const row of rows) {
    const held = await loadEffectivePermissions(database, row.id)

    if (held.includes(PERMISSIONS.ticket.read)) {
      readers.push(row)
    }
  }

  return readers
}

const displayName = (person: TicketMentionable): string =>
  `${person.givenName} ${person.familyName}`.trim() || person.email

/**
 * Keeps the mentions that count: users who read tickets, never the author.
 * Returns the people with the name the comment shows for them.
 */
export async function resolveMentions(
  database: Db,
  authorUserId: string,
  wanted: readonly string[],
): Promise<{ id: string; name: string }[]> {
  const ids = new Set(wanted.filter((id) => id !== authorUserId))

  if (ids.size === 0) {
    return []
  }

  return (await listTicketMentionable(database))
    .filter((person) => ids.has(person.id))
    .map((person) => ({ id: person.id, name: displayName(person) }))
}

/**
 * Notifies every mentioned colleague with `ticket.mentioned` over the channels
 * he chose (ADR-0037, ADR-0085). A comment without a mention notifies nobody.
 * The message names the author, the ticket and the start of the text — the
 * normal and the internal comment alike; both only ever reach colleagues.
 */
export async function notifyMentions(
  database: Db,
  input: {
    ticketId: string
    authorUserId: string
    authorName: string
    text: string
    mentions: readonly { id: string; name: string }[]
    internal: boolean
  },
): Promise<number> {
  if (input.mentions.length === 0) {
    return 0
  }

  const recipients = await personalRecipients(
    database,
    input.mentions.map((person) => person.id),
  )

  if (recipients.length === 0) {
    return 0
  }

  const [ticket] = await database
    .select({
      ticketNo: tickets.ticketNo,
      priority: tickets.priority,
      objectName: objects.name,
    })
    .from(tickets)
    .innerJoin(objects, eq(objects.id, tickets.objectId))
    .where(eq(tickets.id, input.ticketId))
    .limit(1)

  if (ticket === undefined) {
    return 0
  }

  const excerpt =
    input.text.length > EXCERPT_LENGTH ? `${input.text.slice(0, EXCERPT_LENGTH - 1)}…` : input.text

  await enqueuePersonalDeliveries(
    database,
    recipients.map((recipient) => ({
      userId: recipient.userId,
      channel: recipient.channel,
      eventType: 'ticket.mentioned',
      title: ticket.ticketNo,
      body: `${input.authorName}: ${excerpt}`,
      ticketId: input.ticketId,
      target: {
        ticketNo: ticket.ticketNo,
        priority: ticket.priority,
        objectName: ticket.objectName,
        authorName: input.authorName,
        excerpt,
        internal: input.internal,
        ...(recipient.target === '' ? {} : { recipientTarget: recipient.target }),
        ...(recipient.channel === 'ntfy' && recipient.target !== ''
          ? { ntfyTopic: recipient.target }
          : {}),
      },
    })),
  )

  return recipients.length
}
