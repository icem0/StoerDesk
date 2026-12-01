import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  like,
  notLike,
  sql,
  type SQL,
} from 'drizzle-orm'

import type { NotificationItem, NotificationItemCategory } from '@stoerdesk/shared'

import type { Database } from '../db/client'
import {
  escalationStages,
  groups,
  notificationItems,
  notificationMessages,
  objects,
  oncallPools,
  tickets,
  ticketStatuses,
} from '../db/schema'

type Db = Database['database']
type DbSelect = Pick<Db, 'select' | 'selectDistinct'>
/** The write side of the service — the outbox writes the tasks in its transaction. */
type DbWrite = Pick<Db, 'insert' | 'update'>

/**
 * The task of a user (`specs/10-notifications.md` §11.18, ADR-0052): one row
 * per user and event. The delivery attempts stay in `notification_messages`
 * (the protocol of §11.16) and point at the task.
 *
 * The module owns four things: the writing of a task next to a personal
 * delivery, the reading of the tasks of a user, the number of the unhandled
 * tasks and the read receipt.
 */

/**
 * The scope of the list of the tasks (`specs/10-notifications.md` §11.18): the
 * user of the tasks and the filters of the answer.
 */
export type ItemScope = {
  /** The owner of the tasks — the inbox of a user is personal. */
  userId: string
  /** The event type of the tasks, empty for every event. */
  eventType?: string
  /** Only the tasks without a read receipt. */
  unread?: boolean
  /** The kind of the tasks: of a ticket, of the readiness or of the system. */
  category?: NotificationItemCategory
  /** Only the tasks that came through a pool of this user group. */
  groupId?: string
  limit: number
  offset: number
}

/**
 * The params of a task (`specs/10-notifications.md` §11.13): the machine
 * params of the message (§11.5) **without** the target of the user — the topic
 * of ntfy and the target of the account are the way of the delivery, never the
 * content of a task.
 */
export function taskParams(target: Record<string, unknown>): Record<string, unknown> {
  const params = { ...target }

  delete params.ntfyTopic
  delete params.recipientTarget

  return params
}

/** The number of the ticket in the params of a message, or nothing. */
function ticketNoOf(target: Record<string, unknown>): string | null {
  const value = target.ticketNo

  return typeof value === 'string' && value !== '' ? value : null
}

/**
 * One personal delivery of the notification layer — the row of a protocol that
 * belongs to a task (`specs/10-notifications.md` §11.18). The service needs
 * the addressee, the event and the params; the row itself is written by the
 * outbox.
 */
export interface ItemDelivery {
  /** The addressee of the delivery. */
  userId: string
  /** The event the delivery announces. */
  eventType: string
  /** The machine-readable params of the message (§11.5). */
  target: Record<string, unknown>
  /** The shift of the delivery, empty for a delivery of a ticket. */
  shiftId?: string | null
}

/**
 * The subject of a task (ADR-0068): the ticket, the shift or — for the alarm of
 * a failed delivery — the channel and its machine code. A task without one of
 * them has the subject `none`: one entry per user and event.
 */
export function subjectKeyOf(delivery: ItemDelivery): string {
  // The alarm of a failed delivery names the ticket of the failed message
  // too, but its subject is the broken channel: one entry per channel and
  // machine code, whatever ticket travelled over it.
  const channel = delivery.target.channel
  const code = delivery.target.code

  if (typeof channel === 'string' && typeof code === 'string') {
    return `channel:${channel}:${code}`
  }

  const ticketNo = ticketNoOf(delivery.target)

  if (ticketNo !== null) {
    return `ticket:${ticketNo}`
  }

  if (delivery.shiftId !== undefined && delivery.shiftId !== null && delivery.shiftId !== '') {
    return `shift:${delivery.shiftId}`
  }

  return 'none'
}

/**
 * The key of a task in the answer of `writeItems`: the user, the event and the
 * subject. A caller looks up the task of a delivery with the same key.
 */
export function itemKeyOf(delivery: ItemDelivery): string {
  return `${delivery.userId}|${delivery.eventType}|${subjectKeyOf(delivery)}`
}

/**
 * Writes **one** task per user, event and subject — no matter how many
 * channels, actions or rules carry the message (`specs/10-notifications.md`
 * §11.18, ADR-0052 decision 1, ADR-0068). A technician with three confirmed
 * channels, reached by three actions of an escalation, sees one task and not
 * three.
 *
 * A task that already exists is **updated**, not written twice: it takes the
 * params of the newest message, moves to the top of the inbox (`last_at`),
 * counts the message and is unread again. Several writes in the same
 * transaction count as one message — the actions of one firing are one
 * message, not three.
 *
 * Returns the id of the task per key of `itemKeyOf`, so the caller can point
 * every delivery attempt at its task.
 */
export async function writeItems(
  database: Pick<Db, 'insert'>,
  deliveries: readonly ItemDelivery[],
): Promise<Map<string, string>> {
  const written = new Map<string, string>()

  if (deliveries.length === 0) {
    return written
  }

  // One task per user, event and subject: the deliveries of one event over
  // several channels of the same user become one task. One insert must not
  // touch the same row twice, so the group comes first.
  const grouped = new Map<string, ItemDelivery>()

  for (const delivery of deliveries) {
    grouped.set(itemKeyOf(delivery), delivery)
  }

  const rows = await database
    .insert(notificationItems)
    .values(
      [...grouped.values()].map((delivery) => ({
        userId: delivery.userId,
        eventType: delivery.eventType,
        params: taskParams(delivery.target),
        ticketNo: ticketNoOf(delivery.target),
        shiftId: delivery.shiftId ?? null,
        subjectKey: subjectKeyOf(delivery),
      })),
    )
    .onConflictDoUpdate({
      target: [notificationItems.userId, notificationItems.eventType, notificationItems.subjectKey],
      set: {
        params: sql`excluded.params`,
        shiftId: sql`coalesce(excluded.shift_id, ${notificationItems.shiftId})`,
        // `now()` is the start of the transaction: a second write of the same
        // firing finds `last_at = now()` and does not count again.
        occurrences: sql`case when ${notificationItems.lastAt} = now() then ${notificationItems.occurrences} else ${notificationItems.occurrences} + 1 end`,
        lastAt: sql`now()`,
        readAt: null,
      },
    })
    .returning({
      id: notificationItems.id,
      userId: notificationItems.userId,
      eventType: notificationItems.eventType,
      subjectKey: notificationItems.subjectKey,
    })

  for (const row of rows) {
    written.set(`${row.userId}|${row.eventType}|${row.subjectKey}`, row.id)
  }

  return written
}

/**
 * The pool of a task (ADR-0068): the readiness names it in its params, an
 * escalation names it as the target of its action. The pool names the user
 * group of the task.
 */
const poolIdOfItem = sql<
  string | null
>`coalesce(${notificationItems.params}->>'poolId', case when ${notificationItems.params}->>'targetKind' = 'pool' then ${notificationItems.params}->>'targetId' end)`

/** The ticket of a task is finished: its configured status is terminal. */
const itemIsDone = sql<boolean>`coalesce(${ticketStatuses.isTerminal}, false)`

/** The conditions of the scope — shared by the list and its facets. */
function scopeConditions(scope: Omit<ItemScope, 'limit' | 'offset'>): SQL[] {
  const conditions: SQL[] = [eq(notificationItems.userId, scope.userId)]

  if (scope.eventType !== undefined) {
    conditions.push(eq(notificationItems.eventType, scope.eventType))
  }

  // „Unread“ means: still something to do. A task of a finished ticket is
  // done, read or not (ADR-0068).
  if (scope.unread === true) {
    conditions.push(isNull(notificationItems.readAt), sql`not ${itemIsDone}`)
  }

  if (scope.unread === false) {
    conditions.push(isNotNull(notificationItems.readAt))
  }

  if (scope.category === 'ticket') {
    // The alarm of a failed delivery names the ticket of the failed message,
    // but it is a task of the system, never a task of a ticket.
    conditions.push(
      isNotNull(notificationItems.ticketNo),
      notLike(notificationItems.eventType, 'notification.%'),
    )
  }

  if (scope.category === 'oncall') {
    conditions.push(like(notificationItems.eventType, 'oncall.%'))
  }

  if (scope.category === 'system') {
    conditions.push(
      notLike(notificationItems.eventType, 'oncall.%'),
      sql`(${notificationItems.ticketNo} is null or ${notificationItems.eventType} like 'notification.%')`,
    )
  }

  if (scope.groupId !== undefined) {
    conditions.push(eq(oncallPools.groupId, scope.groupId))
  }

  return conditions
}

/** The location of an object in one line — street, number, postcode, city. */
function locationOf(parts: readonly (string | null)[]): string | null {
  const present = parts
    .filter((part): part is string => typeof part === 'string' && part.trim() !== '')
    .map((part) => part.trim())

  return present.length === 0 ? null : present.join(' ')
}

/** A jsonb map of names per locale as the answer carries it. */
function namesOf(value: unknown): Record<string, string> {
  if (value === null || typeof value !== 'object') {
    return {}
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  )
}

/** The answer of the list: one page of the tasks and the groups of the filter. */
export interface ItemPage {
  items: NotificationItem[]
  groups: { id: string; name: string }[]
  hasMore: boolean
  statuses: Record<string, Record<string, string>>
}

/**
 * The tasks of a user (`specs/10-notifications.md` §11.18, ADR-0068): the
 * newest message first, with the filters of the scope. The inbox of a user is
 * personal — the scope always names the owner.
 *
 * A task carries what the user needs to act without opening it: the ticket as
 * it stands now (status, priority, object, short text), the configured name of
 * the escalation stage, the user group it came through and the latest state of
 * the delivery per channel.
 */
export async function readItems(database: DbSelect, scope: ItemScope): Promise<ItemPage> {
  const conditions = scopeConditions(scope)

  const rows = await database
    .select({
      id: notificationItems.id,
      eventType: notificationItems.eventType,
      params: notificationItems.params,
      ticketNo: notificationItems.ticketNo,
      shiftId: notificationItems.shiftId,
      createdAt: notificationItems.createdAt,
      lastAt: notificationItems.lastAt,
      occurrences: notificationItems.occurrences,
      readAt: notificationItems.readAt,
      ticketStatus: tickets.status,
      ticketPriority: tickets.priority,
      ticketShortText: tickets.description,
      objectName: objects.name,
      street: objects.street,
      houseNumber: objects.houseNumber,
      postalCode: objects.postalCode,
      city: objects.city,
      statusNames: ticketStatuses.names,
      statusColor: ticketStatuses.color,
      done: itemIsDone,
      stageNames: escalationStages.names,
      groupId: groups.id,
      groupName: groups.name,
    })
    .from(notificationItems)
    .leftJoin(tickets, eq(tickets.ticketNo, notificationItems.ticketNo))
    .leftJoin(objects, eq(objects.id, tickets.objectId))
    .leftJoin(ticketStatuses, eq(ticketStatuses.key, tickets.status))
    .leftJoin(
      escalationStages,
      sql`${escalationStages.key} = ${notificationItems.params}->>'escalationStage'`,
    )
    .leftJoin(oncallPools, sql`${oncallPools.id}::text = ${poolIdOfItem}`)
    .leftJoin(groups, eq(groups.id, oncallPools.groupId))
    .where(and(...conditions))
    .orderBy(desc(notificationItems.lastAt), desc(notificationItems.id))
    .limit(scope.limit + 1)
    .offset(scope.offset)

  const hasMore = rows.length > scope.limit
  const page = rows.slice(0, scope.limit)

  // The latest state per channel of every task of the page — the newest
  // attempt of a channel wins.
  const deliveries = new Map<string, Map<string, string>>()

  if (page.length > 0) {
    const attempts = await database
      .select({
        itemId: notificationMessages.notificationItemId,
        channel: notificationMessages.channel,
        state: notificationMessages.state,
      })
      .from(notificationMessages)
      .where(
        inArray(
          notificationMessages.notificationItemId,
          page.map((row) => row.id),
        ),
      )
      .orderBy(asc(notificationMessages.createdAt))

    for (const attempt of attempts) {
      if (attempt.itemId === null) continue

      const channels = deliveries.get(attempt.itemId) ?? new Map<string, string>()

      channels.set(attempt.channel, attempt.state)
      deliveries.set(attempt.itemId, channels)
    }
  }

  // The groups of the filter: every group the tasks of the user came through,
  // independent of the current filter.
  const groupRows = await database
    .selectDistinct({ id: groups.id, name: groups.name })
    .from(notificationItems)
    .innerJoin(oncallPools, sql`${oncallPools.id}::text = ${poolIdOfItem}`)
    .innerJoin(groups, eq(groups.id, oncallPools.groupId))
    .where(eq(notificationItems.userId, scope.userId))
    .orderBy(asc(groups.name))

  const items = page.map((row) => ({
    id: row.id,
    eventType: row.eventType,
    params: (row.params ?? {}) as Record<string, unknown>,
    ticketNo: row.ticketNo,
    shiftId: row.shiftId,
    createdAt: row.createdAt.toISOString(),
    lastAt: row.lastAt.toISOString(),
    occurrences: row.occurrences,
    readAt: row.readAt?.toISOString() ?? null,
    ticket:
      row.ticketStatus === null
        ? null
        : {
            status: row.ticketStatus,
            statusNames: namesOf(row.statusNames),
            statusColor: row.statusColor,
            terminal: row.done === true,
            priority: row.ticketPriority ?? 'normal',
            objectName: row.objectName ?? '',
            objectLocation: locationOf([row.street, row.houseNumber, row.postalCode, row.city]),
            shortText: row.ticketShortText,
          },
    stageNames: row.stageNames === null ? null : namesOf(row.stageNames),
    group: row.groupId === null ? null : { id: row.groupId, name: row.groupName ?? '' },
    deliveries: [...(deliveries.get(row.id) ?? new Map<string, string>()).entries()].map(
      ([channel, state]) => ({
        channel,
        state: state as 'PENDING' | 'SENT' | 'FAILED',
      }),
    ),
  }))

  // The names of the statuses — the words of a status change (ADR-0068).
  const statusRows = await database
    .select({ key: ticketStatuses.key, names: ticketStatuses.names })
    .from(ticketStatuses)
  const statuses = Object.fromEntries(statusRows.map((row) => [row.key, namesOf(row.names)]))

  return { items, groups: groupRows, hasMore, statuses }
}

/**
 * The number of the unhandled tasks of a user (`specs/10-notifications.md`
 * §11.18): the badge of the bell and the band of the alarm count the tasks,
 * not the attempts — and not the tasks of a finished ticket (ADR-0068).
 */
export async function countUnreadItems(database: DbSelect, userId: string): Promise<number> {
  const [row] = await database
    .select({ count: count() })
    .from(notificationItems)
    .leftJoin(tickets, eq(tickets.ticketNo, notificationItems.ticketNo))
    .leftJoin(ticketStatuses, eq(ticketStatuses.key, tickets.status))
    .where(
      and(
        eq(notificationItems.userId, userId),
        isNull(notificationItems.readAt),
        sql`not ${itemIsDone}`,
      ),
    )

  return Number(row?.count ?? 0)
}

/**
 * The highest priority among the unhandled tasks of a ticket of a user — the
 * color of the alarm band. `null` while no unhandled task names a ticket.
 */
export async function highestUnreadPriority(
  database: DbSelect,
  userId: string,
): Promise<'low' | 'normal' | 'high' | 'critical' | null> {
  const rows = await database
    .selectDistinct({ priority: tickets.priority })
    .from(notificationItems)
    .innerJoin(tickets, eq(tickets.ticketNo, notificationItems.ticketNo))
    .leftJoin(ticketStatuses, eq(ticketStatuses.key, tickets.status))
    .where(
      and(
        eq(notificationItems.userId, userId),
        isNull(notificationItems.readAt),
        notLike(notificationItems.eventType, 'notification.%'),
        sql`not ${itemIsDone}`,
      ),
    )

  const found = new Set(rows.map((row) => String(row.priority)))

  for (const priority of ['critical', 'high', 'normal', 'low'] as const) {
    if (found.has(priority)) {
      return priority
    }
  }

  return null
}

/**
 * Marks every unread task of a user as read (ADR-0068) — „alles gelesen“ of
 * the inbox. Returns the number of the marked tasks.
 */
export async function markAllItemsRead(database: DbWrite, userId: string): Promise<number> {
  const rows = await database
    .update(notificationItems)
    .set({ readAt: new Date() })
    .where(and(eq(notificationItems.userId, userId), isNull(notificationItems.readAt)))
    .returning({ id: notificationItems.id })

  return rows.length
}

/**
 * The read receipt of one own task (`specs/10-notifications.md` §11.18): the
 * task of another user or an unknown id answers `null` — the receipt is bound
 * to the session.
 */
export async function markItemRead(
  database: DbWrite,
  id: string,
  userId: string,
): Promise<{ id: string; readAt: string | null } | null> {
  const [row] = await database
    .update(notificationItems)
    .set({ readAt: new Date() })
    .where(and(eq(notificationItems.id, id), eq(notificationItems.userId, userId)))
    .returning({ id: notificationItems.id, readAt: notificationItems.readAt })

  if (row === undefined) {
    return null
  }

  return { id: row.id, readAt: row.readAt?.toISOString() ?? null }
}
