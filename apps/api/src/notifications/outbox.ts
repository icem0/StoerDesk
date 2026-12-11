import { PgBoss } from 'pg-boss'
import { and, eq, sql, type SQL } from 'drizzle-orm'

import type { Env } from '../config/env'
import { createDatabase, type Database } from '../db/client'
import {
  notificationMessages,
  oncallPools,
  outbox,
  ticketEvents,
  users,
} from '../db/schema'
import { ONCALL_TIMEZONE, t } from '@stoerdesk/shared'
import type { NotificationChannelKind, NotificationEventType } from '@stoerdesk/shared'
import {
  configuredChannels,
  emailEnvironment,
  type MessageOptions,
  type NotificationChannel,
  type NotificationMessage,
} from './channels/index'
import type { QrCleanupLogger } from '../jobs/qr-cleanup'
import { readAccountSecret } from './accounts'
import { readEmailChannelConfiguration, readWebPushConfiguration } from './config'
import { hasConfirmedMailAddress, personalRecipients } from './receivers'
import { itemKeyOf, writeItems } from './items'
import { effectiveNtfyConfig } from './verification'
import { createOutboxWake, listenForOutboxRows } from './outbox-wake'
import { CHANNEL_HEALTH_WARNING_EVENT, enqueueChannelHealthWarnings } from './health'
import { DELIVERY_FAILURE_EVENT, enqueueDeliveryFailureItems } from './alarm'
import type { NtfyConfig } from './channels/ntfy'

/** The insert capability — enough for both the live database and a transaction node. */
type DbLike = Pick<Db, 'insert' | 'select'>

/** One notification queued for one channel — the insert shape of an `outbox` row. */
export interface OutboxRow {
  /** Null for a readiness row of the on-call calendar (ADR-0021, WP-M14-27). */
  ticketId: string | null
  /** Set for a readiness row of the on-call calendar (ADR-0021, WP-M14-28). */
  shiftId?: string | null
  /** The event the row announces; ticket rows keep `ticket.created` by default. */
  eventType?: string
  channel: string
  target: Record<string, unknown>
  /** The personal message of this delivery (WP-M14-120b). */
  notificationMessageId?: string
}

/**
 * The ticket facts an outbox row is created for. Only machine-readable message
 * parameters travel here: ticket number, priority, object name and its location,
 * system type, short text of the report and the AA/SA work order number. No
 * photo, no contact data (`PLAN.md` §12 message content, WP-M7-04, WP-M14-07).
 */
export interface OutboxTicket {
  id: string
  ticketNo: string
  priority: string
  objectName: string
  objectLocation?: string | null
  systemType?: string | null
  shortText?: string | null
  workOrderNo?: string | null
}

/** One on-call shift as the readiness enqueue path needs it. */
export interface OutboxShift {
  id: string
  poolId: string
  state: string
  startsAt: Date
  endsAt: Date
}

/**
 * The message parameters every row of a ticket carries. They are never
 * translated text — status and priority stay English, the labels come from
 * i18n in the web layer (`PLAN.md` §3).
 */
const messageParams = (ticket: OutboxTicket): Record<string, unknown> => ({
  ticketNo: ticket.ticketNo,
  priority: ticket.priority,
  objectName: ticket.objectName,
  objectLocation: ticket.objectLocation ?? null,
  systemType: ticket.systemType ?? null,
  shortText: ticket.shortText ?? null,
  workOrderNo: ticket.workOrderNo ?? null,
})

/**
 * The environment the adapters read: without an override the environment is
 * used as before; with an override the verified ntfy target replaces it and
 * `null` removes ntfy completely. The access token of the target follows the
 * same rule (ADR-0022, WP-M14-51): the write-only `secret` of the row already
 * resolved into `ntfy.token`, so the drain never loses the key of a
 * self-hosted ntfy server.
 */
function effectiveEnv(env: Env, ntfy: NtfyConfig | null | undefined): Env {
  if (ntfy === undefined) {
    return env
  }

  return {
    ...env,
    NTFY_URL: ntfy?.url ?? '',
    NTFY_TOPIC: ntfy?.topic ?? '',
    NTFY_TOKEN: ntfy?.token ?? env.NTFY_TOKEN,
  }
}

/**
 * The VAPID keys the registry of the channels reads (`specs/10-notifications.md`
 * §11.1, WP-M14-158): the keys of the administration win over the environment
 * as a whole, and a web push the administration switched off is no channel.
 * The adapter reads the same keys at the moment it sends; the registry only
 * has to know that the channel exists. Without this an installation whose
 * keys live in the administration had no web push in the registry, and every
 * web-push row ended `FAILED` (`channel_unconfigured`).
 */
async function withWebPushKeys(database: DbLike, env: Env): Promise<Env> {
  const webPush = await readWebPushConfiguration(database, env)

  if (!webPush.enabled || !webPush.usable) {
    return { ...env, VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '', VAPID_SUBJECT: '' }
  }

  return {
    ...env,
    VAPID_PUBLIC_KEY: webPush.publicKey,
    VAPID_PRIVATE_KEY: webPush.privateKey,
    VAPID_SUBJECT: webPush.subject,
  }
}

/**
 * The environment of the installation as the drain of the outbox sees it
 * (§11.1, §11.7): the confirmed ntfy target of the administration (ADR-0022)
 * and the VAPID keys of the administration (WP-M14-158) over the keys of the
 * environment. A caller that names the channels of the installation — the
 * fallback of a personal delivery — reads them through this, so it never
 * queues a row for a channel the drain does not know, and never misses one the
 * drain sends over.
 */
export async function installationEnv(database: Db, env: Env): Promise<Env> {
  const ntfy = await effectiveNtfyConfig(database, env, { requireVerified: true })

  return withWebPushKeys(database, effectiveEnv(env, ntfy))
}

/**
 * Builds one `PENDING` row per configured channel. `state`, `attempts`,
 * `created_at` and `updated_at` come from the column defaults of migration 0019
 * — the enqueue never sets them, so draining (WP-M7-04b) reads them consistently.
 *
 * The registry of the channels carries the saved configuration of the
 * administration: the mailbox of the office counts as a configured channel
 * even while the environment of the installation carries no SMTP key
 * (ADR-0046, WP-M41-01).
 */
async function outboxRows(
  database: DbLike,
  ticket: OutboxTicket,
  env: Env,
  ntfy?: NtfyConfig | null,
): Promise<OutboxRow[]> {
  const params = messageParams(ticket)
  const email = await readEmailChannelConfiguration(database, env)
  const effective = await withWebPushKeys(database, effectiveEnv(env, ntfy))

  // The mail of the installation reaches the confirmed addresses only (ADR-0075):
  // without one the broadcast writes no e-mail row at all.
  const mailReachable = await hasConfirmedMailAddress(database)

  return configuredChannels(emailEnvironment(effective, email))
    .filter((channel) => channel.name !== 'email' || mailReachable)
    .map((channel) => ({
      ticketId: ticket.id,
      channel: channel.name,
      target: params,
    }))
}

type Db = Database['database']

/** pg-boss queue name of the per-minute outbox drain. */
export const NOTIFICATION_OUTBOX_QUEUE = 'notification-outbox'

/** One drain run per minute. */
export const NOTIFICATION_OUTBOX_CRON = '* * * * *'

/** pg-boss queue name of the daily health check of the channels (§11.15). */
export const NOTIFICATION_HEALTH_QUEUE = 'notification-health'

/** One health check per day, 04:00 server time. */
export const NOTIFICATION_HEALTH_CRON = '0 4 * * *'

/** A row may be sent at most this many times before it becomes `FAILED`. */
export const NOTIFICATION_OUTBOX_MAX_ATTEMPTS = 3

/** Base backoff between retry attempts: `base · 2^(attempt - 1)`. */
export const NOTIFICATION_OUTBOX_RETRY_BACKOFF_MS = 300

/** One claimed outbox row, fresh from the atomic `UPDATE ... RETURNING` claim. */
export interface ClaimedOutboxRow {
  id: string
  /** Null for a readiness row of the on-call calendar (ADR-0021, WP-M14-27). */
  ticketId: string | null
  /** Set for a readiness row of the on-call calendar (ADR-0021, WP-M14-28). */
  shiftId: string | null
  channel: string
  target: Record<string, unknown>
  eventType: string
  attempts: number
  /** The personal message of this delivery (WP-M14-120b); null for an instance row. */
  notificationMessageId: string | null
}

/**
 * Claims exactly one `PENDING` row — the oldest one — atomically: the single
 * `UPDATE` bumps `attempts` and only matches a row that is still `PENDING`,
 * so a concurrent drain can never pick the same row twice. Returns `undefined`
 * when nothing is pending.
 */
export async function claimOutboxRow(database: Db): Promise<ClaimedOutboxRow | undefined> {
  const [row] = await database
    .update(outbox)
    .set({
      attempts: sql`(${outbox.attempts} + 1)`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(outbox.state, 'PENDING'),
        sql`(${outbox.id} IN (SELECT id FROM outbox WHERE state = 'PENDING' ORDER BY created_at LIMIT 1))`,
      ),
    )
    .returning({
      id: outbox.id,
      ticketId: outbox.ticketId,
      shiftId: outbox.shiftId,
      channel: outbox.channel,
      target: outbox.target,
      eventType: outbox.eventType,
      attempts: outbox.attempts,
      notificationMessageId: outbox.notificationMessageId,
    })

  if (row === undefined) {
    return undefined
  }

  return {
    ...row,
    shiftId: row.shiftId ?? null,
    target: row.target as Record<string, unknown>,
    eventType: row.eventType ?? 'ticket.created',
    notificationMessageId: row.notificationMessageId ?? null,
  }
}

/** Aggregate counters of one drain run — never contact data. */
export interface OutboxDrainResult {
  sent: number
  failed: number
  fallback: number
  attempts: number
}

/**
 * The escalation chain of `PLAN.md` §12 ("3 retries with backoff, then the next
 * channel in the escalation chain"): the configured channel names in
 * `configuredChannels` order. A row whose channel is the last entry has no next
 * channel, so its retries end `FAILED` without a fallback.
 *
 * The chain carries the saved configuration of the administration: the mailbox
 * of the office is a channel of the chain like every other configured channel
 * (ADR-0046, WP-M41-01).
 */
function escalationChain(env: Env): string[] {
  return configuredChannels(env).map((channel) => channel.name)
}

/** The priority an adapter may need — ntfy maps it to its own levels (WP-M14-07). */
export type MessagePriority = NotificationMessage & {
  priority?: string
  /** The ntfy level selected on an escalation action (WP-M14-89). */
  ntfyPriority?: number
}

/**
 * The deep link into the ticket of §11.5: the ticket detail page of the PWA
 * (`/tickets/:ticketNo` in `apps/web/src/routes/index.tsx`). The link carries
 * the ticket number only — never a `status_token`, never contact data, never a
 * credential (as in WP-M14-22). Without a PWA url or without a ticket number
 * there is no link and the channel keeps its PWA-root fallback (WP-M14-68).
 */
export function ticketDeepLink(pwaUrl: string, ticketNo: string): string {
  if (pwaUrl === '' || ticketNo === '') {
    return ''
  }

  return `${pwaUrl.replace(/\/+$/, '')}/tickets/${encodeURIComponent(ticketNo)}`
}

/** The deep link into the on-call calendar of §11.5: `/oncall` of the PWA. */
export function oncallDeepLink(pwaUrl: string): string {
  if (pwaUrl === '') {
    return ''
  }

  return `${pwaUrl.replace(/\/+$/, '')}/oncall`
}

/** One param of the message body, or nothing when the stored row predates it. */
const param = (value: unknown): string =>
  value === undefined || value === null ? '' : String(value)

/**
 * The message of a warning of a broken channel (§11.15, ADR-0028): the title
 * names the broken channel, the body the translated sentence with the channel
 * and the machine code of its last failure. It is the only message of the
 * outbox that carries translated text — it announces the state of a channel and
 * not the state of a ticket. The locale is the reference locale of the server
 * (`PLAN.md` §3.1); the text carries no emergency number (`PLAN.md` §2).
 */
const healthWarningMessageOf = (target: Record<string, unknown>): MessagePriority => {
  const channel = param(target.channel)
  const code = param(target.code)

  return {
    title: t('de', `notification.channels.${channel}`),
    body: t('de', 'notification.channel_health_warning', { channel: t('de', `notification.channels.${channel}`), code }),
  }
}

/**
 * The message of the alarm of a failed delivery (`specs/10-notifications.md`
 * §11.18, ADR-0052): the title names the channel that failed, the body the
 * machine code and the message that never arrived. It is translated like the
 * warning of a broken channel — it announces the state of a delivery and not
 * the state of a ticket — and it carries no emergency number
 * (`PLAN.md` §2).
 */
const deliveryFailureMessageOf = (target: Record<string, unknown>): MessagePriority => {
  const channel = param(target.channel)
  const code = param(target.code)
  const ticket = param(target.ticketNo)

  return {
    title: t('de', 'notification.delivery_failure_title', {
      channel: t('de', `notification.channels.${channel}`),
    }),
    body: t('de', 'notification.delivery_failure_body', { code, ticket }),
  }
}

/**
 * The words of the release of a shift (ADR-0068): deleted by whom, or handed
 * over to whom — a technician by name or back to the pool — and by whom. A row
 * of an older version without the names keeps the general words.
 */
function releaseCauseOf(
  translate: (key: string, params?: Record<string, string>) => string,
  target: Record<string, unknown>,
): string {
  const actor = param(target.actorName)

  if (param(target.release) !== 'reassigned') {
    return actor === ''
      ? translate('oncall_release_deleted')
      : translate('oncall_release_deleted_by', { actor })
  }

  const successor = param(target.successorName)
  const cause =
    successor !== ''
      ? translate('oncall_release_reassigned_to', { name: successor })
      : target.releasedToPool === true
        ? translate('oncall_release_to_pool')
        : translate('oncall_release_reassigned')

  return actor === '' ? cause : translate('oncall_release_actor', { cause, actor })
}

/**
 * The message of the release of a shift (`specs/04-oncall.md` §4a.3,
 * ADR-0058): the technician who had the shift learns that his duty is gone —
 * the shift was deleted or handed over to another technician. It is translated
 * like the warning of a broken channel: it announces the state of a duty and
 * not the state of a ticket. The machine values stay in the params.
 */
const releaseMessageOf = (target: Record<string, unknown>): MessagePriority => {
  const pool = param(target.poolName)
  const cause = releaseCauseOf((key, params) => t('de', `notification.${key}`, params), target)
  const period = `${berlinTime(target.startsAt)} – ${berlinTime(target.endsAt)}`

  return {
    title: t('de', 'notification.oncall_released_title', { pool }),
    body: t('de', 'notification.oncall_released_body', { pool, period, cause }),
  }
}

/** The ntfy level and the browser urgency of a row that names them (ADR-0078). */
const loudnessOf = (target: Record<string, unknown>): Partial<MessagePriority> => ({
  ...(typeof target.ntfyPriority === 'number' ? { ntfyPriority: target.ntfyPriority } : {}),
  ...(target.urgency === 'high' ? { urgency: 'high' as const } : {}),
})

/**
 * The messages of the readiness that work together (`specs/04-oncall.md`
 * §4a.11, ADR-0078): the offer of a shift to its pool, the mention in a
 * comment of a shift and the personal reminder before a shift. They are
 * translated like the release of a shift — they announce a duty, not a ticket
 * — and carry no contact value.
 */
const cooperationMessageOf = (
  target: Record<string, unknown>,
  eventType: string,
): MessagePriority => {
  const pool = param(target.poolName)
  const period = `${berlinTime(target.startsAt)} – ${berlinTime(target.endsAt)}`
  const key = eventType.replace('.', '_')

  return {
    title: t('de', `notification.${key}_title`, { pool }),
    body: t('de', `notification.${key}_body`, {
      pool,
      period,
      start: berlinTime(target.startsAt),
      author: param(target.authorName),
      excerpt: param(target.excerpt),
    }),
    ...loudnessOf(target),
  }
}

/** The events of §4a.11 with a message of their own. */
const COOPERATION_EVENTS = new Set(['oncall.offered', 'oncall.mentioned', 'oncall.shift_reminder'])

/**
 * The mention in a comment of a ticket (ADR-0085): the colleague learns who
 * wrote, in which ticket and the start of the text. An internal comment is
 * only ever sent to colleagues, so its excerpt may travel.
 */
const ticketMentionMessageOf = (target: Record<string, unknown>): MessagePriority => ({
  title: t('de', 'notification.ticket_mentioned_title', { ticket: param(target.ticketNo) }),
  body: t('de', 'notification.ticket_mentioned_body', {
    author: param(target.authorName),
    excerpt: param(target.excerpt),
  }),
  priority: param(target.priority),
})

/**
 * Builds the channel message from the machine-readable row params — ticket
 * number, priority, object name and location, system type, short text and the
 * AA/SA work order number — no photo, no contact data, no translated UI text
 * (`PLAN.md` §12; the `view` action label itself comes from i18n). Rows written
 * before WP-M14-07 lack the newer params; the missing values are simply skipped.
 * A readiness row (`shift_id`) carries the pool name, the start and end in
 * `Europe/Berlin` formatted from the stored UTC values and the shift state;
 * it never touches the ticket fields of §11.5. A warning of a broken channel
 * (`channel_health_warning`) carries the translated sentence of §11.15. The
 * release of a shift (`oncall.released`) carries the translated sentence of
 * §4a.3: the duty of the technician is gone.
 */
export const messageOf = (target: Record<string, unknown>, eventType = ''): MessagePriority => {
  if (eventType === 'oncall.released') {
    return releaseMessageOf(target)
  }

  if (COOPERATION_EVENTS.has(eventType)) {
    return cooperationMessageOf(target, eventType)
  }

  if (eventType === 'ticket.mentioned') {
    return ticketMentionMessageOf(target)
  }

  if (target.shiftId !== undefined && target.shiftId !== null) {
    return readinessMessageOf(target)
  }

  if (eventType === CHANNEL_HEALTH_WARNING_EVENT) {
    return healthWarningMessageOf(target)
  }

  if (eventType === DELIVERY_FAILURE_EVENT) {
    return deliveryFailureMessageOf(target)
  }

  return ticketMessageOf(target)
}

/**
 * The kind of a message (§11.5a): the template of the e-mail is chosen by it —
 * a ticket message, a readiness message or a test message. The machine values
 * of the message travel with it, so the template can fill its placeholders.
 */
export const messageKindOf = (
  target: Record<string, unknown>,
  eventType = '',
): 'ticket' | 'readiness' | 'test' | 'customer_ticket' => {
  if (eventType === 'channel_health_warning') {
    return 'test'
  }

  // §19.8 (ADR-0056): the mail to the reporter carries its own template.
  if (target.reporterMail === true) {
    return 'customer_ticket'
  }

  return target.shiftId !== undefined && target.shiftId !== null ? 'readiness' : 'ticket'
}

/**
 * The `Europe/Berlin` rendering of a stored UTC instant for a readiness
 * message. `de-DE` keeps the machine-readable short form consistent with the
 * web UI (`WP-M14-28`, §11.5).
 */
const berlinTime = (value: unknown): string => {
  if (value === undefined || value === null) {
    return ''
  }

  return new Intl.DateTimeFormat('de-DE', {
    timeZone: ONCALL_TIMEZONE,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(String(value)))
}

/** The ticket message of §11.5 (machine values only). */
const ticketMessageOf = (target: Record<string, unknown>): MessagePriority => ({
  title: param(target.ticketNo),
  body: [
    target.priority,
    target.objectName,
    target.objectLocation,
    target.systemType,
    target.shortText,
    target.workOrderNo,
  ]
    .map(param)
    .filter((value) => value !== '')
    .join(' · '),
  priority: param(target.priority),
  ...(typeof target.ntfyPriority === 'number' ? { ntfyPriority: target.ntfyPriority } : {}),
})

/** The readiness message of §11.5 (machine values only). */
const readinessMessageOf = (target: Record<string, unknown>): MessagePriority => {
  // The number of the reminder (WP-M23-09d): the second reminder and every
  // further one arrive louder than the first — ntfy over its own level, the
  // push of the browser over the urgency `high`.
  const reminderNumber =
    typeof target.reminderNumber === 'number' && target.reminderNumber >= 2
      ? target.reminderNumber
      : 0

  return {
    title: param(target.poolName),
    body: [
      param(target.state),
      `${berlinTime(target.startsAt)} – ${berlinTime(target.endsAt)}`,
    ]
      .filter((value) => value !== '')
      .join(' · '),
    priority: '',
    ...(reminderNumber === 0
      ? {}
      : {
          urgency: 'high' as const,
          // the level of ntfy: the first further reminder is `high`, every
          // further one the highest level
          ntfyPriority: reminderNumber === 2 ? 4 : 5,
        }),
  }
}

/**
 * The name of the addressee of a personal message (`specs/10-notifications.md`
 * §11.16, WP-M14-152a): given and family name, the e-mail only as the fallback
 * — the same rule the inbox of the administrator answers. An instance row
 * without a personal message has no addressee.
 */
/**
 * The display name of a user (§11.16): given and family name, the e-mail only
 * as the fallback; an unknown user has none.
 */
export async function userDisplayName(
  database: Pick<DbLike, 'select'>,
  userId: string,
): Promise<string | null> {
  const [user] = await database
    .select({ givenName: users.givenName, familyName: users.familyName, email: users.email })
    .from(users)
    .where(eq(users.id, userId))

  if (user === undefined) {
    return null
  }

  const name = `${user.givenName ?? ''} ${user.familyName ?? ''}`.trim()

  return name === '' ? user.email : name
}

async function recipientNameOf(
  database: DbLike,
  messageId: string | null,
): Promise<string | null> {
  if (messageId === null) {
    return null
  }

  const [message] = await database
    .select({ userId: notificationMessages.userId })
    .from(notificationMessages)
    .where(eq(notificationMessages.id, messageId))

  if (message === undefined || !message.userId) {
    return null
  }

  const [user] = await database
    .select({ givenName: users.givenName, familyName: users.familyName, email: users.email })
    .from(users)
    .where(eq(users.id, message.userId))

  if (user === undefined) {
    return null
  }

  const name = `${user.givenName} ${user.familyName}`.trim()

  return name === '' ? user.email : name
}

/**
 * The user of a personal message (`specs/10-notifications.md` §11.4, ADR-0045):
 * the drain needs him to read the write-only secret of his account (the Matrix
 * token) and to send the web push only to his devices. A row without a message
 * is a row of the installation and has no user.
 */
async function messageUserId(database: DbLike, messageId: string | null): Promise<string | null> {
  if (messageId === null) {
    return null
  }

  const [message] = await database
    .select({ userId: notificationMessages.userId })
    .from(notificationMessages)
    .where(eq(notificationMessages.id, messageId))

  return message?.userId ?? null
}

/**
 * Marks one row `SENT` or `FAILED` and appends exactly one
 * `notification_sent`/`notification_failed` event to the ticket history, both
 * in the same transaction. With a `fallbackChannel` the exhausted row
 * additionally queues one `PENDING` fallback row for the next channel of the
 * escalation chain — same ticket, same machine-readable `target` params, no
 * photo, no contact data. The pending guard of the same transaction makes
 * sure a channel that is still waiting for its own WP-M7-04 row is never
 * notified twice. Returns `true` only when a fallback row was really queued.
 *
 * Next to the channel the event names the configuration that queued the row
 * (§11.8, WP-M14-152a): the rule and the stage of the escalation, the target
 * the action was configured for and the addressee of a personal delivery —
 * display names only, never a topic, a token, an address or a contact value.
 */
async function finishRow(
  database: Db,
  row: ClaimedOutboxRow,
  state: 'SENT' | 'FAILED',
  eventType: 'notification_sent' | 'notification_failed',
  fallbackChannel?: string,
  errorCode?: string,
): Promise<boolean> {
  let fallbackQueued = false

  await database.transaction(async (tx) => {
    if (fallbackChannel !== undefined) {
      const fallbackConditions: SQL<unknown>[] = [eq(outbox.state, 'PENDING')]

      if (row.ticketId !== null) {
        fallbackConditions.push(eq(outbox.ticketId, row.ticketId))
      } else {
        fallbackConditions.push(eq(outbox.shiftId, row.shiftId ?? ''))
        fallbackConditions.push(eq(outbox.eventType, row.eventType))
      }

      const pending = await tx
        .select({ channel: outbox.channel })
        .from(outbox)
        .where(and(...fallbackConditions))

      const alreadyPending = pending.some((candidate) => candidate.channel === fallbackChannel)

      if (!alreadyPending) {
        await tx.insert(outbox).values({
          ticketId: row.ticketId ?? null,
          shiftId: row.shiftId ?? null,
          eventType: row.eventType,
          channel: fallbackChannel,
          target: row.target,
        })

        fallbackQueued = true
      }
    }

    if (errorCode !== undefined) {
      await tx
        .update(outbox)
        .set({
          state,
          updatedAt: new Date(),
          target: { ...row.target, lastError: errorCode } as Record<string, unknown>,
        })
        .where(eq(outbox.id, row.id))
    } else {
      await tx.update(outbox).set({ state, updatedAt: new Date() }).where(eq(outbox.id, row.id))
    }

    if (row.ticketId !== null) {
      const rule = row.target.escalationRule
      const stage = row.target.escalationStage
      const targetName = row.target.targetName
      const recipient = await recipientNameOf(tx, row.notificationMessageId)

      await tx.insert(ticketEvents).values({
        ticketId: row.ticketId,
        type: eventType,
        actorKind: 'system',
        payload: {
          channel: row.channel,
          ticketNo: String(row.target.ticketNo ?? ''),
          attempts: row.attempts,
          ...(typeof rule === 'string' ? { rule } : {}),
          ...(typeof stage === 'string' ? { stage } : {}),
          ...(typeof targetName === 'string' ? { target: targetName } : {}),
          ...(recipient !== null ? { recipient } : {}),
          ...(errorCode !== undefined ? { errorCode } : {}),
        },
      })
    }
  })

  return fallbackQueued
}

/**
 * Flips the state of the personal message of a row (WP-M14-120b): the message
 * follows its delivery — `SENT` when the channel took it, `FAILED` when the
 * delivery failed. An instance-chain row carries no message and changes
 * nothing.
 */
async function finishMessage(
  database: Db,
  row: ClaimedOutboxRow,
  state: 'SENT' | 'FAILED',
): Promise<void> {
  if (row.notificationMessageId === null) {
    return
  }

  await database
    .update(notificationMessages)
    .set({ state })
    .where(eq(notificationMessages.id, row.notificationMessageId))
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

/**
 * Drains the notification outbox oldest first: claims one row at a time,
 * sends it through the channel named by the row, retries up to
 * `NOTIFICATION_OUTBOX_MAX_ATTEMPTS` times with backoff and writes `SENT` /
 * `FAILED` plus the `notification_sent` / `notification_failed` event per row.
 * An exhausted row falls back to the next channel of the escalation chain
 * (`PLAN.md` §12, WP-M7-05): a `PENDING` fallback row for that channel is
 * queued unless the ticket already has a pending row there, and the drain
 * loop claims it in the same run — the chain length bounds the run.
 * A row whose channel name is no longer configured ends `FAILED`.
 */
/**
 * The alarm of a failed delivery (`specs/10-notifications.md` §11.18,
 * ADR-0052, ADR-0062): a delivery that ends `FAILED` becomes a **task of the
 * administration** — the users with `notification.read_all`, written into the
 * mailbox only.
 *
 * The alarm fires for **every** failed delivery, also when a later channel of
 * the chain still delivers the message: the office learns that a channel did
 * not deliver, not only that a message was lost. The alarm **never alarms
 * itself**: the warning of a broken channel and the alarm of a failed delivery
 * write no new task, and the throttle of the alarm (one task per channel and
 * machine code per hour) keeps a broken channel from flooding the inbox.
 */
async function alarmOfFailedDelivery(
  database: DbLike,
  row: ClaimedOutboxRow,
  errorCode: string,
  ticketNo: string,
): Promise<void> {
  if (
    row.eventType === CHANNEL_HEALTH_WARNING_EVENT ||
    row.eventType === DELIVERY_FAILURE_EVENT
  ) {
    return
  }

  await enqueueDeliveryFailureItems(database, {
    channel: row.channel,
    errorCode,
    eventType: row.eventType,
    ticketNo: ticketNo === '' ? null : ticketNo,
  })
}

export async function drainOutbox(
  database: Db,
  env: Env,
  log?: QrCleanupLogger,
  ntfy?: NtfyConfig | null,
): Promise<OutboxDrainResult> {
  // The registry of the channels carries the saved configuration of the
  // administration: the mailbox of the office counts as a configured channel
  // even while the environment of the installation carries no SMTP key
  // (ADR-0046, WP-M41-01).
  const email = await readEmailChannelConfiguration(database, env)
  const effective = emailEnvironment(
    await withWebPushKeys(database, effectiveEnv(env, ntfy)),
    email,
  )
  const channelsByName = new Map<string, NotificationChannel>(
    configuredChannels(effective).map((channel) => [channel.name, channel]),
  )
  const chain = escalationChain(effective)
  const result: OutboxDrainResult = { sent: 0, failed: 0, fallback: 0, attempts: 0 }

  while (true) {
    const row = await claimOutboxRow(database)

    if (row === undefined) {
      return result
    }

    result.attempts += 1

    const channel = channelsByName.get(row.channel)
    const isShiftRow = row.shiftId !== null && row.shiftId !== undefined
    const ticketNo = isShiftRow ? '' : String(row.target.ticketNo ?? '')

    if (channel === undefined) {
      await finishRow(database, row, 'FAILED', 'notification_failed', undefined, 'channel_unconfigured')

      await finishMessage(database, row, 'FAILED')

      await alarmOfFailedDelivery(database, row, 'channel_unconfigured', ticketNo)

      log?.warn(
        {
          queue: NOTIFICATION_OUTBOX_QUEUE,
          channel: row.channel,
          ticketNo,
          attempts: row.attempts,
          code: 'channel_unconfigured',
        },
        'notification channel not configured',
      )

      result.failed += 1
      continue
    }

    try {
      // A per-user ntfy row carries its topic; the ticket rows carry the deep
      // link into the ticket of §11.5 (WP-M14-68) and the readiness rows the
      // link into the on-call calendar (WP-M14-28). Every channel of the chain
      // gets the link of the row it sends, so a fallback row keeps the same
      // ticket link. An older row without `ticketNo` keeps the PWA root.
      const recipientTarget =
        typeof row.target.recipientTarget === 'string' ? row.target.recipientTarget : ''
      const topic =
        typeof row.target.ntfyTopic === 'string' && row.target.ntfyTopic !== ''
          ? row.target.ntfyTopic
          : row.channel === 'ntfy'
            ? recipientTarget
            : ''
      const deepLink = isShiftRow
        ? oncallDeepLink(env.PWA_URL)
        : ticketDeepLink(env.PWA_URL, ticketNo)
      const options: MessageOptions = {}

      if (topic !== '') {
        options.topic = topic
      }

      if (deepLink !== '') {
        options.deepLink = deepLink
      }

      // The target of the user (ADR-0045): the row of a personal delivery names
      // the address of the user, the drain reads the write-only secret of his
      // account (the Matrix token) from the account itself — the secret never
      // enters the row of the outbox (§11.13).
      if (recipientTarget !== '') {
        options.recipientTarget = recipientTarget
      }

      const userId = await messageUserId(database, row.notificationMessageId)

      if (userId !== null) {
        options.userId = userId

        const secret = await readAccountSecret(database, userId, row.channel)

        if (secret !== '') {
          options.recipientSecret = secret
        }
      }

      await channel.send(
        { ...messageOf(row.target, row.eventType), kind: messageKindOf(row.target, row.eventType), params: row.target },
        options,
      )
      await finishRow(database, row, 'SENT', 'notification_sent')

      await finishMessage(database, row, 'SENT')

      result.sent += 1
    } catch (error) {
      const errorCode =
        error instanceof Error &&
        typeof (error as unknown as { code?: unknown }).code === 'string'
          ? (error as unknown as { code: string }).code
          : 'send_failed'

      log?.warn(
        {
          queue: NOTIFICATION_OUTBOX_QUEUE,
          channel: row.channel,
          ticketNo,
          attempts: row.attempts,
          code: errorCode,
          err: {
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
          },
        },
        'notification send failed',
      )
      if (row.attempts >= NOTIFICATION_OUTBOX_MAX_ATTEMPTS) {
        // A warning of a broken channel never falls back (§11.15): the warning
        // is the last word about the channel, a fallback of the warning would
        // only hide the failure behind a second failure.
        const nextChannel =
          row.eventType === CHANNEL_HEALTH_WARNING_EVENT
            ? undefined
            : chain.at(chain.indexOf(row.channel) + 1)
        const fallbackQueued = await finishRow(
          database,
          row,
          'FAILED',
          'notification_failed',
          nextChannel,
          errorCode,
        )

        await finishMessage(database, row, 'FAILED')

        // A delivery that ends `FAILED` becomes a task of the administration
        // (§11.18, ADR-0052, ADR-0062) — also when a later channel of the
        // chain still carries the message.
        await alarmOfFailedDelivery(database, row, errorCode, ticketNo)

        if (fallbackQueued) {
          log?.info(
            {
              queue: NOTIFICATION_OUTBOX_QUEUE,
              channel: row.channel,
              ticketNo,
              attempts: row.attempts,
              code: 'channel_fallback',
            },
            'notification escalated to next channel',
          )

          result.fallback += 1
        } else {
          result.failed += 1
        }
      } else {
        // The row stays `PENDING`; the next loop iteration claims it again.
        await sleep(NOTIFICATION_OUTBOX_RETRY_BACKOFF_MS * 2 ** (row.attempts - 1))
      }
    }
  }
}

/**
 * Starts pg-boss, creates the outbox drain queue, registers the worker and the
 * per-minute schedule; returns the instance so the caller can `stop()` it.
 * Each run opens its own short-lived pool, so the worker never shares the
 * request pool — `buildServer()` stays job-free.
 */
export async function startNotificationOutboxJob(
  connectionString: string,
  env: Env,
  log?: QrCleanupLogger,
): Promise<PgBoss> {
  const boss = new PgBoss({ connectionString })

  boss.on('error', (error: Error) => {
    // Message and stack only: pg-boss errors never carry credentials.
    log?.error(
      { err: { message: error.message, stack: error.stack }, queue: NOTIFICATION_OUTBOX_QUEUE },
      'notification outbox job failed',
    )
  })

  await boss.start()
  await boss.createQueue(NOTIFICATION_OUTBOX_QUEUE)

  await boss.work(NOTIFICATION_OUTBOX_QUEUE, async () => {
    const { client, database } = createDatabase(connectionString)

    try {
      // Only a verified ntfy target receives the rows; a channel that was
      // never confirmed is absent from the registry and its rows end `FAILED`.
      const ntfy = await effectiveNtfyConfig(database, env, { requireVerified: true })
      const { sent, failed, fallback, attempts } = await drainOutbox(database, env, log, ntfy)

      log?.info(
        { queue: NOTIFICATION_OUTBOX_QUEUE, sent, failed, fallback, attempts },
        'notification outbox drain finished',
      )
    } finally {
      await client.end({ timeout: 5 })
    }
  })

  await boss.schedule(NOTIFICATION_OUTBOX_QUEUE, NOTIFICATION_OUTBOX_CRON)

  log?.info(
    { queue: NOTIFICATION_OUTBOX_QUEUE, cron: NOTIFICATION_OUTBOX_CRON },
    'notification outbox job scheduled',
  )

  // A new row is drained right away instead of at the next minute (WP-M60-06):
  // the trigger of migration 0095 notifies, the wake drains over a pool of its
  // own. The schedule above stays the safety net for a lost notification.
  const wakePool = createDatabase(connectionString)
  const wake = createOutboxWake(async () => {
    const ntfy = await effectiveNtfyConfig(wakePool.database, env, { requireVerified: true })
    const { sent, failed, fallback, attempts } = await drainOutbox(wakePool.database, env, log, ntfy)

    if (attempts > 0) {
      log?.info(
        { queue: NOTIFICATION_OUTBOX_QUEUE, sent, failed, fallback, attempts, wake: true },
        'notification outbox drain finished',
      )
    }
  }, log)
  const closeListener = await listenForOutboxRows(connectionString, wake, log)

  boss.on('stopped', () => {
    void closeListener()
      .then(() => wake.idle())
      .finally(() => wakePool.client.end({ timeout: 5 }))
  })

  // The daily health check (§11.15, ADR-0028): it names the broken channels and
  // writes one warning row per broken channel over another channel — at most
  // one per channel and per day. The check reads the rows of the outbox, it
  // never pushes a message into a browser.
  await boss.createQueue(NOTIFICATION_HEALTH_QUEUE)

  await boss.work(NOTIFICATION_HEALTH_QUEUE, async () => {
    const { client, database } = createDatabase(connectionString)

    try {
      const warnings = await enqueueChannelHealthWarnings(database, env)

      log?.info({ queue: NOTIFICATION_HEALTH_QUEUE, warnings }, 'notification health check finished')
    } finally {
      await client.end({ timeout: 5 })
    }
  })

  await boss.schedule(NOTIFICATION_HEALTH_QUEUE, NOTIFICATION_HEALTH_CRON)

  log?.info(
    { queue: NOTIFICATION_HEALTH_QUEUE, cron: NOTIFICATION_HEALTH_CRON },
    'notification health job scheduled',
  )

  return boss
}

/**
 * One personal delivery of the internal notification layer (WP-M14-120b): the
 * message for a user and the outbox row that carries it to its channel. The
 * message is recorded before it leaves, so the inbox can show what went to
 * which channel and whether it arrived.
 */
export interface PersonalDelivery {
  /** The addressee of the message. */
  userId: string
  channel: string
  eventType: string
  /** The title of the message — the ticket number or the pool name. */
  title: string
  /** The body of the message — the machine-readable params of §11.5. */
  body: string
  /** Exactly one of the two: the ticket of the row or the readiness shift. */
  ticketId?: string | null
  shiftId?: string | null
  /**
   * The shift the **outbox row** points at — null for a row that has to
   * survive the delete of its shift (the release of a deleted shift,
   * `ADR-0058`). Without the field the row points at the shift of the
   * delivery, and the foreign key of the row deletes it with the shift.
   */
  outboxShiftId?: string | null
  /** The machine-readable params of the row (§11.5). */
  target: Record<string, unknown>
}

/**
 * Writes the message row of every personal delivery and the outbox row next to
 * it: the outbox row points at its message, so the drain flips the state of
 * the message to `SENT` or `FAILED` and the inbox shows the outcome. An
 * instance-chain row (a delivery without a single addressee) is written by the
 * caller and carries no message.
 *
 * Since phase 30 (ADR-0052) the row of the message is the **delivery attempt**
 * — the protocol of the administration (§11.16). The **task** of the user is
 * written next to it: one task per user and event, no matter how many channels
 * carry the message (§11.18). Every attempt points at its task, so the
 * administration reads the attempts under the task.
 *
 * Returns the number of the written outbox rows.
 */
export async function enqueuePersonalDeliveries(
  database: DbLike,
  deliveries: readonly PersonalDelivery[],
): Promise<number> {
  if (deliveries.length === 0) {
    return 0
  }

  const itemDeliveries = deliveries.map((delivery) => ({
    userId: delivery.userId,
    eventType: delivery.eventType,
    target: delivery.target,
    shiftId: delivery.shiftId ?? null,
  }))
  const items = await writeItems(database, itemDeliveries)

  const messages = await database
    .insert(notificationMessages)
    .values(
      deliveries.map((delivery) => ({
        userId: delivery.userId,
        channel: delivery.channel,
        eventType: delivery.eventType,
        state: 'PENDING',
        title: delivery.title,
        body: delivery.body,
        notificationItemId:
          items.get(
            itemKeyOf({
              userId: delivery.userId,
              eventType: delivery.eventType,
              target: delivery.target,
              shiftId: delivery.shiftId ?? null,
            }),
          ) ?? null,
      })),
    )
    .returning({ id: notificationMessages.id })

  await database.insert(outbox).values(
    deliveries.map((delivery, index) => ({
      ticketId: delivery.ticketId ?? null,
      // The row of a released shift must survive the delete of its shift
      // (`ADR-0058`): the delivery names the shift, the row points at no
      // shift.
      shiftId:
        delivery.outboxShiftId === undefined
          ? (delivery.shiftId ?? null)
          : delivery.outboxShiftId,
      eventType: delivery.eventType,
      channel: delivery.channel,
      target: delivery.target,
      notificationMessageId: messages[index]?.id,
    })),
  )

  return deliveries.length
}

/**
 * Writes the notification outbox rows for a freshly created ticket, inside the
 * same transaction the caller is in. It only inserts — there is deliberately no
 * HTTP call, so a channel failure can never lose the ticket event (`PLAN.md` §12).
 * Returns the number of rows written; an unconfigured environment writes none.
 *
 * The rows of the new ticket go to the **channels of the installation** — the
 * chain of §11.1 — the way the office is reached (ADR-0045). The channels of a
 * *user* carry the messages that name him: the assignment, the answer of the
 * assignment, the escalation that addresses him and the readiness of his shift
 * (`enqueuePersonalDeliveries`). The former selection per event type and the
 * mandatory channels of the critical tickets are gone: the rule of the
 * administration says what a user must have set up (§11.9), it does not decide
 * the way of a message.
 */
export async function enqueueOutbox(
  database: DbLike,
  ticket: OutboxTicket,
  env: Env,
  _eventType: string = 'ticket.created',
  ntfy?: NtfyConfig | null,
): Promise<number> {
  const rows = await outboxRows(database, ticket, env, ntfy)

  if (rows.length === 0) {
    return 0
  }

  await database.insert(outbox).values(rows)

  return rows.length
}

/**
 * Writes the notification outbox rows for a readiness shift inside the
 * transaction the caller is in. One `PENDING` row is written per selected
 * channel of the technician (`notification_preferences` for `eventType`);
 * without a selection the configured instance chain of §11.1 is used. A
 * second call while a row for the same shift and event is still `PENDING`
 * writes no additional row (`ADR-0021`, WP-M14-28). Returns the number of
 * rows written; an unconfigured environment writes none.
 */
export async function enqueueOncallOutbox(
  database: DbLike,
  {
    shift,
    eventType,
    userId,
    reminderNumber,
    release,
    standalone,
    actorUserId,
    successorUserId,
    extra,
    repeatable,
  }: {
    shift: OutboxShift
    eventType: NotificationEventType
    userId: string
    /** How often the office asked already (WP-M23-09b) — the urgency of the
     * message follows the number. */
    reminderNumber?: number
    /** The cause of the release of the shift (`ADR-0058`): the technician
     * learns that his duty is gone. */
    release?: 'deleted' | 'reassigned'
    /** The shift of the row is deleted with the row — the release of a
     * **deleted** shift writes a row that points at no shift, so the row
     * survives the delete (`ADR-0058`). */
    standalone?: boolean
    /** The user who acted — the message names him (ADR-0068). */
    actorUserId?: string
    /** Where a handed-over shift went: the new technician, or `null` when it
     * went back to the pool (ADR-0068). */
    successorUserId?: string | null
    /** Further machine params of the row (ADR-0078): the author and the
     * excerpt of a mention, the loudness of a personal reminder. */
    extra?: Record<string, unknown>
    /** A row that may repeat while an earlier one is pending — every mention
     * is a message of its own (ADR-0078). */
    repeatable?: boolean
  },
  env: Env,
): Promise<number> {
  const [pool] = await database
    .select({ poolName: oncallPools.name })
    .from(oncallPools)
    .where(eq(oncallPools.id, shift.poolId))
    .limit(1)

  if (pool === undefined) {
    throw new Error('oncall_pool_not_found')
  }

  const target: Record<string, unknown> = {
    poolName: pool.poolName,
    // The pool names the user group of the task in the inbox (ADR-0068).
    poolId: shift.poolId,
    startsAt: shift.startsAt.toISOString(),
    endsAt: shift.endsAt.toISOString(),
    state: shift.state,
    shiftId: shift.id,
    // The technician the row belongs to (WP-M23-08): the guard of a second
    // announcement asks for the row of *this* technician, so a reassignment
    // after a decline reaches the new one.
    assignedTo: userId,
    // How often the office asked already (WP-M23-09b): the urgency of the
    // message follows the number.
    ...(reminderNumber === undefined ? {} : { reminderNumber }),
    // The cause of the release of the shift (`ADR-0058`): `deleted` or
    // `reassigned`. The message names it in words.
    ...(release === undefined ? {} : { release }),
    ...(extra ?? {}),
  }

  // Who acted and where the shift went (ADR-0068): display names of the
  // installation, never a contact value.
  if (actorUserId !== undefined) {
    const actorName = await userDisplayName(database, actorUserId)

    if (actorName !== null) target.actorName = actorName
  }

  if (successorUserId !== undefined) {
    const successorName =
      successorUserId === null ? null : await userDisplayName(database, successorUserId)

    if (successorName === null) {
      target.releasedToPool = true
    } else {
      target.successorName = successorName
    }
  }

  // The channels of the technician (§11.4, ADR-0045): his confirmed
  // accounts and his web-push devices. Without a confirmed channel the message
  // goes over the chain of the installation — the fallback of §11.7: a message
  // never stays in the queue because a user has no channel of his own.
  const personal = await personalRecipients(database, [userId])
  const email = await readEmailChannelConfiguration(database, env)
  const channels =
    personal.length > 0
      ? personal
      : configuredChannels(emailEnvironment(env, email))
          // Never a mail as a fallback (ADR-0075): see `personalRecipients`.
          .filter((channel) => channel.name !== 'email')
          .map((channel) => ({
            userId,
            channel: channel.name as NotificationChannelKind,
            target: '',
          }))

  // The rows of this technician for this shift and event that are still
  // `PENDING` (WP-M23-08): a row of another technician does not block the
  // announcement of this one — a reassignment after a decline must reach the
  // new technician.
  const pending = await database
    .select({ channel: outbox.channel })
    .from(outbox)
    .where(
      and(
        eq(outbox.shiftId, shift.id),
        eq(outbox.eventType, eventType),
        eq(outbox.state, 'PENDING'),
        sql`${outbox.target}->>'assignedTo' = ${userId}`,
      ),
    )

  const pendingChannels = new Set(repeatable === true ? [] : pending.map((row) => row.channel))

  // Personal deliveries for the readiness of the technician (WP-M14-120b): each
  // channel gets a message row next to the outbox row, so the inbox of the
  // technician shows the message and its state.
  const deliveries: PersonalDelivery[] = []

  for (const channel of channels) {
    if (pendingChannels.has(channel.channel)) {
      continue
    }

    const rowTarget: Record<string, unknown> = { ...target }

    if (channel.target !== '') {
      rowTarget.recipientTarget = channel.target
    }

    if (channel.channel === 'ntfy' && channel.target !== '') {
      rowTarget.ntfyTopic = channel.target
    }

    deliveries.push({
      userId,
      channel: channel.channel,
      eventType,
      title: String(target.poolName ?? ''),
      body: [
        ...(release === undefined ? [] : [release]),
        String(target.state ?? ''),
        String(target.startsAt ?? ''),
        String(target.endsAt ?? ''),
      ]
        .filter((value) => value !== '')
        .join(' · '),
      shiftId: shift.id,
      // The row of a released shift that is deleted points at no shift: the
      // foreign key of the row would delete the message with the shift
      // (`ADR-0058`).
      ...(standalone === true ? { outboxShiftId: null } : {}),
      target: rowTarget,
    })
  }

  if (deliveries.length === 0) {
    return 0
  }

  await enqueuePersonalDeliveries(database, deliveries)

  return deliveries.length
}
