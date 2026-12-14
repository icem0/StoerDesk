import { ONCALL_TIMEZONE, t } from '@stoerdesk/shared'

import type { NotificationMessage } from './channels/index'
import { CHANNEL_HEALTH_WARNING_EVENT } from './health'
import { DELIVERY_FAILURE_EVENT } from './alarm'

/**
 * The text of a notification (`specs/10-notifications.md` §11.5): the subject,
 * the body, the deep link and the loudness that a channel sends for one outbox
 * row. Pure functions of the stored target — split out of `outbox.ts`
 * (WP-M60-11), which keeps the claim, the drain and the job.
 */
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
    body: t('de', 'notification.channel_health_warning', {
      channel: t('de', `notification.channels.${channel}`),
      code,
    }),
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
    body: [param(target.state), `${berlinTime(target.startsAt)} – ${berlinTime(target.endsAt)}`]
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
