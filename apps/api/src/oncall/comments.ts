import { asc, eq, inArray } from 'drizzle-orm'
import { PERMISSIONS } from '@stoerdesk/shared'

import { loadEffectivePermissions } from '../auth/requirePermission'
import type { Env } from '../config/env'
import type { Database } from '../db/client'
import { oncallShiftComments, oncallShifts, users } from '../db/schema'
import { enqueueOncallOutbox, userDisplayName } from '../notifications/outbox'
import { OncallServiceError } from './service'

type Db = Database['database']

/** The display data of a person of a comment. */
export type CommentPerson = {
  id: string
  givenName: string
  familyName: string
  email: string
}

export type ShiftComment = {
  id: string
  body: string
  createdAt: Date
  author: CommentPerson | null
  mentions: CommentPerson[]
}

/** The length of the excerpt a mention carries into its message. */
const EXCERPT_LENGTH = 140

const personColumns = {
  id: users.id,
  givenName: users.givenName,
  familyName: users.familyName,
  email: users.email,
}

async function requireShift(database: Db, shiftId: string) {
  const [shift] = await database
    .select({
      id: oncallShifts.id,
      poolId: oncallShifts.poolId,
      state: oncallShifts.state,
      startsAt: oncallShifts.startsAt,
      endsAt: oncallShifts.endsAt,
    })
    .from(oncallShifts)
    .where(eq(oncallShifts.id, shiftId))
    .limit(1)

  if (shift === undefined) {
    throw new OncallServiceError(404, 'oncall_shift_not_found', { fields: ['id'] })
  }

  return shift
}

/**
 * The users a comment may mention (`specs/04-oncall.md` §4a.11.3, ADR-0076):
 * every active user who reads the readiness (`oncall.read`, the effective
 * permissions of §3.7), ordered by name — the list that opens after `@`.
 */
export async function listMentionable(database: Db): Promise<CommentPerson[]> {
  const rows = await database
    .select(personColumns)
    .from(users)
    .where(eq(users.active, true))
    .orderBy(asc(users.familyName), asc(users.givenName), asc(users.email))

  const readers: CommentPerson[] = []

  for (const row of rows) {
    const held = await loadEffectivePermissions(database, row.id)

    if (held.includes(PERMISSIONS.oncall.read)) {
      readers.push(row)
    }
  }

  return readers
}

/** The comments of one shift, oldest first, with the author and the mentions. */
export async function listComments(database: Db, shiftId: string): Promise<ShiftComment[]> {
  await requireShift(database, shiftId)

  const rows = await database
    .select({
      id: oncallShiftComments.id,
      body: oncallShiftComments.body,
      createdAt: oncallShiftComments.createdAt,
      authorUserId: oncallShiftComments.authorUserId,
      mentions: oncallShiftComments.mentions,
    })
    .from(oncallShiftComments)
    .where(eq(oncallShiftComments.shiftId, shiftId))
    .orderBy(asc(oncallShiftComments.createdAt), asc(oncallShiftComments.id))

  const personIds = [
    ...new Set(
      rows.flatMap((row) => [
        ...(row.authorUserId === null ? [] : [row.authorUserId]),
        ...row.mentions,
      ]),
    ),
  ]
  const people =
    personIds.length === 0
      ? []
      : await database.select(personColumns).from(users).where(inArray(users.id, personIds))
  const byId = new Map(people.map((person) => [person.id, person]))

  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.createdAt,
    author: row.authorUserId === null ? null : (byId.get(row.authorUserId) ?? null),
    mentions: row.mentions.flatMap((id) => {
      const person = byId.get(id)

      return person === undefined ? [] : [person]
    }),
  }))
}

/**
 * Writes one comment of a shift (`specs/04-oncall.md` §4a.11.3, ADR-0076).
 * Every state of a shift takes a comment — also a planned or a drafted one.
 * The mentions are kept only for users who read the readiness, never the
 * author; each of them receives `oncall.mentioned`. Without a mention nobody
 * is notified.
 */
export async function addComment(
  database: Db,
  env: Env,
  input: { shiftId: string; authorUserId: string; body: string; mentions: readonly string[] },
): Promise<ShiftComment> {
  const shift = await requireShift(database, input.shiftId)
  const wanted = new Set(input.mentions.filter((id) => id !== input.authorUserId))
  const mentionable =
    wanted.size === 0 ? [] : (await listMentionable(database)).filter((p) => wanted.has(p.id))
  const mentions = mentionable.map((person) => person.id)
  const authorName = (await userDisplayName(database, input.authorUserId)) ?? ''

  const created = await database.transaction(async (tx) => {
    const [row] = await tx
      .insert(oncallShiftComments)
      .values({
        shiftId: shift.id,
        authorUserId: input.authorUserId,
        body: input.body,
        mentions,
      })
      .returning({ id: oncallShiftComments.id, createdAt: oncallShiftComments.createdAt })

    if (row === undefined) {
      throw new OncallServiceError(500, 'oncall_comment_create_failed', {})
    }

    const excerpt =
      input.body.length > EXCERPT_LENGTH ? `${input.body.slice(0, EXCERPT_LENGTH - 1)}…` : input.body

    for (const userId of mentions) {
      await enqueueOncallOutbox(
        tx,
        {
          shift,
          eventType: 'oncall.mentioned',
          userId,
          extra: { authorName, excerpt, commentId: row.id },
          // Every mention is a message of its own, also while an earlier one
          // waits in the outbox.
          repeatable: true,
        },
        env,
      )
    }

    return row
  })

  const [author] = await database
    .select(personColumns)
    .from(users)
    .where(eq(users.id, input.authorUserId))
    .limit(1)

  return {
    id: created.id,
    body: input.body,
    createdAt: created.createdAt,
    author: author ?? null,
    mentions: mentionable,
  }
}
