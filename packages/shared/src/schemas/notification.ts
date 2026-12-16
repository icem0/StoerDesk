import { z } from 'zod'

/**
 * The channel configuration API (`specs/10-notifications.md` §11.2, §11.11,
 * WP-M14-05). The secret of a channel is write-only: a request may carry it, an
 * answer never does — it only reports `secretSet` (ADR-0005 rule, §11.13).
 */

export const NOTIFICATION_CHANNEL_KINDS = [
  'signal',
  'matrix',
  'ntfy',
  'email',
  'telegram',
  'webpush',
  'whatsapp',
] as const

export const notificationChannelKindSchema = z.enum(NOTIFICATION_CHANNEL_KINDS)

/**
 * The channels that are announced but not yet ready for the users of the
 * installation (WP-M48-04): the administration lists them as „coming soon“,
 * offers no configuration for them and cannot make them mandatory.
 */
export const COMING_SOON_CHANNEL_KINDS: ReadonlyArray<(typeof NOTIFICATION_CHANNEL_KINDS)[number]> =
  ['signal', 'telegram', 'matrix', 'whatsapp']

/** The order of the administration: the ready channels first, then the announced ones. */
export const ADMIN_CHANNEL_ORDER: ReadonlyArray<(typeof NOTIFICATION_CHANNEL_KINDS)[number]> = [
  'email',
  'ntfy',
  'webpush',
  'signal',
  'telegram',
  'matrix',
  'whatsapp',
]

/** True while a channel is announced but not yet ready (WP-M48-04). */
export const isComingSoonChannel = (kind: string): boolean =>
  (COMING_SOON_CHANNEL_KINDS as readonly string[]).includes(kind)

export type NotificationChannelKind = z.infer<typeof notificationChannelKindSchema>

const channelConfigSchema = z.record(z.string(), z.string())

export const channelConfigurationSchema = z.object({
  kind: notificationChannelKindSchema,
  enabled: z.boolean(),
  label: z.string(),
  /** Public settings of the channel (url, topic, homeserver …). */
  config: channelConfigSchema,
  /** Whether a secret is stored — the secret itself is never answered. */
  secretSet: z.boolean(),
  /**
   * True once the target was reached with a one-time code and the code was
   * entered back (§11.2, WP-M14-47). Until then the channel is not
   * "configured", even if all settings are present.
   */
  verified: z.boolean(),
})

export const channelConfigurationListResponseSchema = z.object({
  channels: z.array(channelConfigurationSchema),
})

export const updateChannelConfigurationRequestSchema = z.object({
  enabled: z.boolean().optional(),
  label: z.string().trim().max(200).optional(),
  config: channelConfigSchema.optional(),
  /** A non-empty value replaces the stored secret; empty or missing leaves it untouched. */
  secret: z.string().max(4096).optional(),
})

/** Starts the sign-in of the delegated Microsoft 365 way (ADR-0072). */
export const m365LoginStartRequestSchema = z.object({
  tenantId: z.string().trim().min(1).max(200),
  clientId: z.string().trim().min(1).max(200),
})

export const m365LoginStartResponseSchema = z.object({
  /** The code the user types at `verificationUri`. */
  userCode: z.string(),
  verificationUri: z.string(),
  expiresIn: z.number(),
  /** Seconds between two polls. */
  interval: z.number(),
})

export const m365LoginPollResponseSchema = z.object({
  state: z.enum(['pending', 'done', 'failed']),
  /** The signed-in mailbox once `state` is `done`. */
  account: z.string().optional(),
  /** The machine code of a failed sign-in. */
  code: z.string().optional(),
  /** The `AADSTS…` number Microsoft named for a failed sign-in, if any. */
  detail: z.string().optional(),
})

export const channelTestRequestSchema = z.object({
  /** Optional target for the test message, for example an ntfy test topic. */
  topic: z.string().trim().min(1).max(500).optional(),
  /**
   * The recipient of a test mail (`specs/10-notifications.md` §11.12, ADR-0046):
   * the address the test message goes to. Without it the test reaches the mail
   * addresses of the users of the instance.
   */
  address: z.string().trim().min(3).max(320).optional(),
})

export const channelTestResponseSchema = z.object({
  delivered: z.boolean(),
  /** The machine-readable failure code of the adapter; absent on success. */
  code: z.string().optional(),
})

/**
 * The verification of a channel target (§11.2, WP-M14-47): request a one-time
 * code that is sent to the channel, then confirm it. Only a confirmed target
 * appears as configured and is used for ticket notifications.
 */
export const channelVerificationResponseSchema = z.object({
  /** Deadline of the pending code; the code itself is never in the answer. */
  expiresAt: z.string(),
})

export const confirmChannelVerificationRequestSchema = z.object({
  code: z.string().trim().min(1).max(20),
})

export const confirmChannelVerificationResponseSchema = z.object({
  verified: z.literal(true),
})

/**
 * The status of the channels (`specs/10-notifications.md` §11.8, WP-M14-19):
 * per channel the pending rows, the failed rows, the time of the last success
 * and the time of the last failure — the same numbers the dashboard tile reads
 * from the outbox. A failed channel is a warning, never an error of the API.
 */
export const channelStatusItemSchema = z.object({
  name: z.string(),
  lastSentAt: z.iso.datetime().nullable(),
  lastFailedAt: z.iso.datetime().nullable(),
  pending: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  lastError: z.string().nullable(),
})

export const channelStatusListResponseSchema = z.object({
  channels: z.array(channelStatusItemSchema),
})

export type ChannelStatusItem = z.infer<typeof channelStatusItemSchema>
export type ChannelStatusListResponse = z.infer<typeof channelStatusListResponseSchema>

/**
 * The delivery problems of the channels (`specs/10-notifications.md` §11.8,
 * WP-M14-161a): a channel with failed deliveries that nobody acknowledged.
 *
 * The acknowledgement carries the time of the last quittature — a failure
 * after it opens the problem again, so a solved problem stays solved and a
 * new one is never silent. The times are the times of the failure itself
 * (`updated_at` of the outbox row), not the time the row was queued.
 */
export const deliveryProblemSchema = z.object({
  channel: z.string(),
  /** The failed deliveries of the channel in total. */
  failed: z.number().int().nonnegative(),
  /** The failures that happened after the acknowledgement — the open problem. */
  unacknowledged: z.number().int().nonnegative(),
  /** The time of the last failure; null when the channel never failed. */
  lastFailureAt: z.iso.datetime().nullable(),
  /** The time of the last success; null when the channel never delivered. */
  lastSuccessAt: z.iso.datetime().nullable(),
  /** The machine code of the last failure; never translated text. */
  lastError: z.string().nullable(),
  /** The time of the last quittature; null when nobody acknowledged it. */
  acknowledgedAt: z.iso.datetime().nullable(),
  /** The name of the user that acknowledged the problem the last time. */
  acknowledgedBy: z.string().nullable(),
  /** True while the problem waits for a quittature. */
  open: z.boolean(),
})

/**
 * One lost message: a failed row of the outbox (`specs/10-notifications.md`
 * §11.8). The row names the ticket the message announced — never a contact
 * value, never a photo and never a secret of the channel.
 */
export const deliveryFailureSchema = z.object({
  id: z.uuid(),
  channel: z.string(),
  eventType: z.string(),
  failedAt: z.iso.datetime(),
  attempts: z.number().int().nonnegative(),
  error: z.string().nullable(),
  /** The ticket the message announced; null for a readiness or a health warning. */
  ticketNo: z.string().nullable(),
})

/** The answer of the delivery problems: the problems and the lost messages. */
export const deliveryProblemsResponseSchema = z.object({
  problems: z.array(deliveryProblemSchema),
  failures: z.array(deliveryFailureSchema),
})

/**
 * The quittature of the problems (`specs/10-notifications.md` §11.8): the named
 * channels, or every open problem when the list is missing or empty.
 */
export const acknowledgeDeliveryRequestSchema = z.object({
  channels: z.array(z.string().trim().min(1).max(64)).max(64).optional(),
})

/** The answer of the quittature: the time and the channels it closed. */
export const acknowledgeDeliveryResponseSchema = z.object({
  acknowledgedAt: z.iso.datetime(),
  channels: z.array(z.string()),
})

export type DeliveryProblem = z.infer<typeof deliveryProblemSchema>
export type DeliveryFailure = z.infer<typeof deliveryFailureSchema>
export type DeliveryProblemsResponse = z.infer<typeof deliveryProblemsResponseSchema>
export type AcknowledgeDeliveryRequest = z.infer<typeof acknowledgeDeliveryRequestSchema>
export type AcknowledgeDeliveryResponse = z.infer<typeof acknowledgeDeliveryResponseSchema>

/**
 * The account of a user at one channel (`specs/10-notifications.md` §11.3,
 * WP-M14-08). The secret is write-only: a request may carry it, an answer never
 * does — it only reports `secretSet` (ADR-0005 rule, §11.13).
 *
 * The state of the account is the answer of the question „is the user really
 * reachable over this channel“ (ADR-0045): `missing` — there is no account,
 * `linked` — the account is there but the address was never confirmed,
 * `ready` — the user proved the address with a one-time code (§11.3a).
 */
export const NOTIFICATION_CHANNEL_STATES = ['missing', 'linked', 'ready'] as const

export const notificationChannelStateSchema = z.enum(NOTIFICATION_CHANNEL_STATES)

export type NotificationChannelState = z.infer<typeof notificationChannelStateSchema>

export const notificationAccountSchema = z.object({
  channel: notificationChannelKindSchema,
  /** The address at the channel (chat id, matrix id, topic, bridge chat id). */
  externalId: z.string(),
  label: z.string(),
  /** Whether a secret is stored — the secret itself is never answered. */
  secretSet: z.boolean(),
  /** The target of the user at the channel — the room of the user for Matrix. */
  target: z.string(),
  /** The time of the confirmation of the account; null while it is only linked. */
  verifiedAt: z.string().nullable(),
  /** The state of the channel of this user: missing, linked or ready. */
  state: notificationChannelStateSchema,
})

export const notificationAccountListResponseSchema = z.object({
  accounts: z.array(notificationAccountSchema),
})

export const storeNotificationAccountRequestSchema = z.object({
  channel: notificationChannelKindSchema,
  externalId: z.string().trim().min(1).max(500),
  label: z.string().trim().max(200).optional(),
  /** A non-empty value replaces the stored secret; empty or missing leaves it untouched. */
  secret: z.string().max(4096).optional(),
  /** The target of the user at the channel — the room of the user for Matrix. */
  target: z.string().trim().max(1000).optional(),
})

/**
 * The web-push device of a user (`specs/10-notifications.md` §11.1, §11.3,
 * WP-M14-124). A browser subscription is a capability URL plus two keys the
 * push service hands out; the payload itself stays encrypted (RFC 8291), so
 * the server never stores a secret of the user. The endpoint is never echoed
 * by an answer and never logged.
 */
export const webPushSubscriptionRequestSchema = z.object({
  endpoint: z.url().max(2000),
  keys: z.object({
    p256dh: z.string().min(1).max(500),
    auth: z.string().min(1).max(500),
  }),
})

export const webPushUnsubscribeRequestSchema = z.object({
  endpoint: z.url().max(2000),
})

/**
 * The question whether the server still holds the device of this browser
 * (`specs/10-notifications.md` §11.3, WP-M14-144): the browser knows its own
 * subscription, the server knows its rows — only both together say whether a
 * push can arrive. The endpoint is a capability URL, so it travels in the body
 * of the request and never in the answer.
 */
export const webPushSubscriptionCheckRequestSchema = z.object({
  endpoint: z.url().max(2000),
})

/** The answer of the check: a boolean, never the endpoint itself. */
export const webPushSubscriptionCheckResponseSchema = z.object({
  registered: z.boolean(),
})

/** The own state of the channel: the VAPID public key and the device count. */
export const webPushConfigResponseSchema = z.object({
  /** URL-safe base64 VAPID public key; empty while the channel is not configured. */
  publicKey: z.string(),
  /** How many devices the signed-in user has registered on this server. */
  subscribed: z.boolean(),
  subscriptions: z.number().int().nonnegative(),
})

export const webPushSubscriptionResponseSchema = z.object({
  subscribed: z.literal(true),
})

/**
 * The event types a user selects channels for (`specs/10-notifications.md`
 * §11.4, WP-M14-16, ADR-0021): the five ticket events and the readiness
 * events. Migration `0039` of WP-M14-27 widens the check of
 * `notification_preferences` to these seven; migration `0057` of WP-M19-07 adds
 * the answer of an assignment; migration `0068` of WP-M34-02 adds the release
 * of a shift.
 */
export const NOTIFICATION_EVENT_TYPES = [
  'ticket.created',
  'ticket.assigned',
  // ADR-0085 (migration `0093`): the mention of a user in a comment of a ticket.
  'ticket.mentioned',
  'ticket.assignment_answered',
  'ticket.escalated',
  'ticket.resolved',
  'oncall.assigned',
  'oncall.swap_requested',
  'oncall.unconfirmed_reminder',
  'oncall.released',
  // ADR-0078 (migration `0076`): the offer to the pool, the mention in a
  // comment of a shift and the personal reminder before a shift.
  'oncall.offered',
  'oncall.mentioned',
  'oncall.shift_reminder',
] as const

export const notificationEventTypeSchema = z.enum(NOTIFICATION_EVENT_TYPES)

export type NotificationEventType = z.infer<typeof notificationEventTypeSchema>

/**
 * The Telegram linking of a user (`specs/10-notifications.md` §11.3, §11.11,
 * WP-M14-09). The code is bound to the requesting user, valid for ten minutes
 * and used once; the answer carries the code and its deadline only — the
 * settings row behind it stays write-only.
 */
export const telegramLinkCodeResponseSchema = z.object({
  code: z.string(),
  expiresAt: z.string(),
})

export const redeemTelegramLinkCodeRequestSchema = z.object({
  code: z.string().trim().min(1).max(64),
})

/**
 * The Matrix linking of a user (`specs/10-notifications.md` §11.3, §11.11,
 * WP-M14-11): the homeserver, the matrix id and the access token are verified
 * against the homeserver before the account is stored. The token is write-only:
 * the request may carry it, an answer never does — the answer is a
 * `notificationAccountSchema` with `secretSet`.
 */
export const matrixLinkingRequestSchema = z.object({
  homeserver: z.string().trim().min(1).max(500),
  matrixId: z.string().trim().min(1).max(500),
  accessToken: z.string().trim().min(1).max(4096),
  /**
   * The room of the user — the target of the messages (§11.3a): a room id
   * (`!abc:example.org`) or a room alias (`#office:example.org`), which the
   * server resolves with the token of the user.
   */
  room: z.string().trim().min(1).max(500).optional(),
})

/**
 * The mail address of a user (`specs/10-notifications.md` §11.3, ADR-0046):
 * the address is the account of the e-mail channel of the user. The user
 * proves the address with the one-time code of §11.3a.
 */
export const emailAccountRequestSchema = z.object({
  address: z.string().trim().min(3).max(320),
})

export type TelegramLinkCodeResponse = z.infer<typeof telegramLinkCodeResponseSchema>
export type RedeemTelegramLinkCodeRequest = z.infer<typeof redeemTelegramLinkCodeRequestSchema>
export type MatrixLinkingRequest = z.infer<typeof matrixLinkingRequestSchema>
export type EmailAccountRequest = z.infer<typeof emailAccountRequestSchema>

/**
 * The rule of the administration (`specs/10-notifications.md` §11.9, ADR-0045):
 * the channels every user must have set up and the number of channels a user
 * must have set up in total. A user fulfils the rule when every required
 * channel is *ready* and the number of the ready channels reaches the minimum.
 */
export const channelPolicySchema = z.object({
  /** The channel kinds every user must have set up. */
  requiredChannels: z.array(notificationChannelKindSchema).max(100),
  /** How many channels a user must have set up in total. */
  minimumChannelCount: z.number().int().nonnegative().max(100),
})

export const channelPolicyResponseSchema = channelPolicySchema

export const updateChannelPolicyRequestSchema = channelPolicySchema

export type ChannelPolicy = z.infer<typeof channelPolicySchema>
export type ChannelPolicyResponse = z.infer<typeof channelPolicyResponseSchema>
export type UpdateChannelPolicyRequest = z.infer<typeof updateChannelPolicyRequestSchema>

/**
 * The channels of one user for the administration (`specs/10-notifications.md`
 * §11.9, §11.13): the state of every channel of the user — never the address
 * of the user. A channel of a user that is not confirmed is `linked`, a
 * channel without an account is `missing`.
 */
export const notificationComplianceSchema = z.object({
  userId: z.uuid(),
  /** The display name of the user — the name, never the mail address. */
  name: z.string(),
  /** The state of every channel of the user. */
  channels: z.array(
    z.object({
      channel: notificationChannelKindSchema,
      state: notificationChannelStateSchema,
    }),
  ),
  /** The required channels the user does not have set up. */
  missing: z.array(notificationChannelKindSchema),
  /** How many channels the user has set up. */
  channelCount: z.number().int().nonnegative(),
  /** Whether the user fulfils the rule. */
  compliant: z.boolean(),
})

export const notificationComplianceListResponseSchema = z.object({
  users: z.array(notificationComplianceSchema),
})

/**
 * The compliance of the **signed-in** user with the rule of the administration
 * (`specs/10-notifications.md` §11.9, §11.19, WP-M35-01): the answer of
 * `GET /api/v1/notifications/compliance` carries the rule itself — the
 * required channels and the minimum number of channels — so the own page can
 * name what is mandatory and how many channels are needed without a second
 * request and without the right of the administration.
 */
export const notificationUserComplianceSchema = notificationComplianceSchema.extend({
  /** The rule of the administration (§11.9). */
  policy: channelPolicySchema,
})

export type NotificationUserCompliance = z.infer<typeof notificationUserComplianceSchema>

/**
 * One delivery of a channel (`specs/10-notifications.md` §11.8, ADR-0046): the
 * log of the mailbox of the instance shows the time, the recipient and the
 * result of the last deliveries. A mail address is masked — the log of the
 * administration never carries a contact value in full (§11.13).
 */
export const notificationDeliverySchema = z.object({
  id: z.uuid(),
  channel: z.string(),
  eventType: z.string(),
  state: z.string(),
  /** The masked recipient of the delivery — the address of a user never in full. */
  recipient: z.string(),
  /** The time of the delivery. */
  sentAt: z.iso.datetime(),
})

export const notificationDeliveryListResponseSchema = z.object({
  deliveries: z.array(notificationDeliverySchema),
})

/** The query of the log of the deliveries: the channel and the number of rows. */
export const deliveryLogQuerySchema = z.object({
  channel: notificationChannelKindSchema.default('email'),
  limit: z.coerce.number().int().positive().max(100).default(20),
})

export type NotificationDelivery = z.infer<typeof notificationDeliverySchema>
export type NotificationDeliveryListResponse = z.infer<
  typeof notificationDeliveryListResponseSchema
>

/**
 * The alarm of the instance (`specs/10-notifications.md` §11.17, ADR-0048):
 * whether the installation alarms with a sound at all and how often the sound
 * comes again while unhandled messages exist. The interval governs the **sound
 * only** — the visual alarm is a state, not a repetition.
 */
export const alarmSettingsSchema = z.object({
  /** Whether the installation plays the alarm tone at all. */
  toneEnabled: z.boolean(),
  /** The interval of the repetition of the sound in seconds (15 … 600). */
  repeatSeconds: z.number().int().min(15).max(600),
})

export const updateAlarmSettingsRequestSchema = alarmSettingsSchema

/**
 * The silence of a user (`specs/10-notifications.md` §11.17, ADR-0048): the end
 * of the silence of one hour, or `null` while the user hears the alarm. The
 * silence follows the user, not the device.
 */
export const notificationMuteSchema = z.object({
  /** The end of the silence; null while the alarm is audible. */
  mutedUntil: z.iso.datetime().nullable(),
})

export type AlarmSettings = z.infer<typeof alarmSettingsSchema>
export type UpdateAlarmSettingsRequest = z.infer<typeof updateAlarmSettingsRequestSchema>
export type NotificationMute = z.infer<typeof notificationMuteSchema>

export type NotificationCompliance = z.infer<typeof notificationComplianceSchema>
export type NotificationComplianceListResponse = z.infer<
  typeof notificationComplianceListResponseSchema
>

/**
 * The confirmation of a channel of a user (`specs/10-notifications.md` §11.3a,
 * ADR-0045): the server sends a one-time code over the channel and the user
 * enters it. The answer carries the deadline of the code — the code itself
 * travels to the user over the channel, never over the API.
 */
export const notificationVerificationResponseSchema = z.object({
  /** The deadline of the pending code. */
  expiresAt: z.iso.datetime(),
})

export const confirmNotificationVerificationRequestSchema = z.object({
  code: z.string().trim().min(1).max(20),
})

export type NotificationVerificationResponse = z.infer<
  typeof notificationVerificationResponseSchema
>
export type ConfirmNotificationVerificationRequest = z.infer<
  typeof confirmNotificationVerificationRequestSchema
>

/**
 * The machine-readable parameters of a readiness message (`specs/10-notifications.md`
 * §11.5, WP-M14-28, ADR-0021): pool name, start and end in `Europe/Berlin`
 * formatted from the stored UTC values, shift state and shift id. No photo,
 * no contact data, no translated UI text.
 */
export const oncallShiftMessageSchema = z.object({
  poolName: z.string().trim().min(1).max(100),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  state: z.string().min(1).max(32),
  shiftId: z.uuid(),
})

export type OncallShiftMessage = z.infer<typeof oncallShiftMessageSchema>

export type ChannelConfiguration = z.infer<typeof channelConfigurationSchema>
export type ChannelConfigurationListResponse = z.infer<
  typeof channelConfigurationListResponseSchema
>
export type UpdateChannelConfigurationRequest = z.infer<
  typeof updateChannelConfigurationRequestSchema
>
export type M365LoginStartRequest = z.infer<typeof m365LoginStartRequestSchema>
export type M365LoginStartResponse = z.infer<typeof m365LoginStartResponseSchema>
export type M365LoginPollResponse = z.infer<typeof m365LoginPollResponseSchema>
export type ChannelTestRequest = z.infer<typeof channelTestRequestSchema>
export type ChannelTestResponse = z.infer<typeof channelTestResponseSchema>
export type ChannelVerificationResponse = z.infer<typeof channelVerificationResponseSchema>
export type ConfirmChannelVerificationRequest = z.infer<
  typeof confirmChannelVerificationRequestSchema
>
export type ConfirmChannelVerificationResponse = z.infer<
  typeof confirmChannelVerificationResponseSchema
>
export type NotificationAccount = z.infer<typeof notificationAccountSchema>
export type NotificationAccountListResponse = z.infer<typeof notificationAccountListResponseSchema>
export type StoreNotificationAccountRequest = z.infer<typeof storeNotificationAccountRequestSchema>
export type WebPushSubscriptionRequest = z.infer<typeof webPushSubscriptionRequestSchema>
export type WebPushUnsubscribeRequest = z.infer<typeof webPushUnsubscribeRequestSchema>
export type WebPushSubscriptionCheckRequest = z.infer<typeof webPushSubscriptionCheckRequestSchema>
export type WebPushSubscriptionCheckResponse = z.infer<
  typeof webPushSubscriptionCheckResponseSchema
>
export type WebPushConfigResponse = z.infer<typeof webPushConfigResponseSchema>
export type WebPushSubscriptionResponse = z.infer<typeof webPushSubscriptionResponseSchema>

/**
 * One addressee of the answer of the inbox (WP-M14-141a): the user and the
 * number of the messages of the user under the filter of the answer.
 */
export const notificationRecipientSummarySchema = z.object({
  userId: z.uuid(),
  name: z.string(),
  count: z.number().int().nonnegative(),
})

/**
 * One addressee of the protocol (`specs/10-notifications.md` §11.16): the user
 * and the number of his delivery attempts.
 */
export type NotificationRecipientSummary = z.infer<typeof notificationRecipientSummarySchema>

/**
 * The number of the unread messages of the user (WP-M14-120c) — the badge of
 * the bell in the shell.
 */
export const notificationUnreadCountResponseSchema = z.object({
  count: z.number().int().nonnegative(),
})

export type NotificationUnreadCountResponse = z.infer<typeof notificationUnreadCountResponseSchema>

/**
 * The task of a user (`specs/10-notifications.md` §11.18, ADR-0052): one row
 * per user and event — the message of StörDesk to a user, not the delivery of
 * it.
 *
 * The **text** of the task is not part of the answer: the interface composes it
 * from the event type and the params in the language of the user (§3.1). The
 * params carry no address of a user and no secret (§11.13).
 */
export const notificationItemSchema = z.object({
  id: z.uuid(),
  eventType: z.string().trim().min(1).max(64),
  /** The machine-readable params of the message (§11.5). */
  params: z.record(z.string(), z.unknown()),
  /** The ticket of the task — null for a task of the readiness. */
  ticketNo: z.string().nullable(),
  /** The shift of the task — null for a task of a ticket. */
  shiftId: z.uuid().nullable(),
  /** The time of the first message of the task. */
  createdAt: z.iso.datetime(),
  /** The time of the latest message of the task — the order of the inbox (ADR-0068). */
  lastAt: z.iso.datetime(),
  /** How often the message reached the user — one task, not one row per message. */
  occurrences: z.number().int().min(1),
  /** The read receipt of the user; null while the task is unread. */
  readAt: z.iso.datetime().nullable(),
  /**
   * The ticket of the task as it stands **now** (ADR-0068): the status with its
   * configured names and color, the priority, the object and the short text.
   * `terminal` — the ticket is closed or cancelled (WP-M67-02); a task of a
   * finished ticket is done and no longer counts as unread. Null for a task without a
   * ticket.
   */
  ticket: z
    .object({
      status: z.string(),
      statusNames: z.record(z.string(), z.string()),
      statusColor: z.string().nullable(),
      terminal: z.boolean(),
      priority: z.string(),
      objectName: z.string(),
      objectLocation: z.string().nullable(),
      shortText: z.string().nullable(),
    })
    .nullable(),
  /** The configured names of the escalation stage of the task, per locale. */
  stageNames: z.record(z.string(), z.string()).nullable(),
  /** The user group the task came through — the group of the readiness pool. */
  group: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  /** The latest delivery state per channel — the compact line of the way. */
  deliveries: z.array(
    z.object({ channel: z.string(), state: z.enum(['PENDING', 'SENT', 'FAILED']) }),
  ),
})

/**
 * The events that report a disruption of the system itself, not a ticket or a
 * readiness (ADR-0074): they stand in the inbox with a frame of their own and
 * never mix with the messages about tickets.
 */
export const SYSTEM_DISRUPTION_EVENT_TYPES = ['notification.delivery_failed'] as const

export const isSystemDisruption = (eventType: string): boolean =>
  (SYSTEM_DISRUPTION_EVENT_TYPES as readonly string[]).includes(eventType)

/** The kind of a task — the filter of the inbox (ADR-0068). */
export const NOTIFICATION_ITEM_CATEGORIES = ['ticket', 'oncall', 'system'] as const

export type NotificationItemCategory = (typeof NOTIFICATION_ITEM_CATEGORIES)[number]

/**
 * The answer of the list of the tasks (`specs/10-notifications.md` §11.18): the
 * tasks of the signed-in user, the newest first.
 */
export const notificationItemListResponseSchema = z.object({
  items: z.array(notificationItemSchema),
  /** The user groups of the tasks of the user — the choices of the group filter. */
  groups: z.array(z.object({ id: z.uuid(), name: z.string() })),
  /** Whether more tasks follow the page — the „load more“ of the inbox. */
  hasMore: z.boolean(),
  /**
   * The configured names of the ticket statuses per locale (ADR-0068) — the
   * words of a status change („von … zu …“) of an escalation.
   */
  statuses: z.record(z.string(), z.record(z.string(), z.string())),
})

/**
 * The filter of the list of the tasks (`specs/10-notifications.md` §11.18): the
 * event type and the unread tasks. The event type is a free text — the tasks
 * carry the event types of §11.4 and the instance events (§11.15, §11.18), and
 * a type that no task carries answers an empty list.
 */
export const notificationItemFilterSchema = z.object({
  eventType: z.string().trim().min(1).max(64).optional(),
  unread: z.boolean().optional(),
  category: z.enum(NOTIFICATION_ITEM_CATEGORIES).optional(),
  groupId: z.uuid().optional(),
})

/**
 * The answer of the read receipt of one task (`specs/10-notifications.md`
 * §11.18): the id of the task and the moment it was marked as read.
 */
export const notificationItemReadResponseSchema = z.object({
  id: z.uuid(),
  readAt: z.iso.datetime().nullable(),
})

/** The answer of „mark everything read“: the number of the marked tasks (ADR-0068). */
export const notificationItemReadAllResponseSchema = z.object({
  count: z.number().int().min(0),
})

export type NotificationItemReadAllResponse = z.infer<typeof notificationItemReadAllResponseSchema>
export type NotificationItem = z.infer<typeof notificationItemSchema>
export type NotificationItemListResponse = z.infer<typeof notificationItemListResponseSchema>
export type NotificationItemFilter = z.infer<typeof notificationItemFilterSchema>
export type NotificationItemReadResponse = z.infer<typeof notificationItemReadResponseSchema>

/**
 * One **delivery attempt** of the protocol (`specs/10-notifications.md` §11.16,
 * ADR-0052): the message of StörDesk to a user over one channel, with the
 * state of the delivery and the machine code of a failure.
 *
 * The row names the recipient — the protocol belongs to the administration,
 * and the right `notification.read_all` guards it. It never names an address
 * of a user (§11.13).
 */
export const notificationDeliveryAttemptSchema = z.object({
  id: z.uuid(),
  recipient: z.object({
    userId: z.uuid(),
    /** The name of the user — the e-mail only as the fallback. */
    name: z.string(),
  }),
  eventType: z.string().trim().min(1).max(64),
  channel: z.string(),
  state: z.enum(['PENDING', 'SENT', 'FAILED']),
  /** The subject of the message — the ticket number or the name of the pool. */
  title: z.string(),
  /** The machine code of the failure, empty while the delivery works. */
  errorCode: z.string().nullable(),
  /** The number of the attempts of the send. */
  attempts: z.number().int().nonnegative(),
  /** The time of the attempt. */
  createdAt: z.iso.datetime(),
  /** The time of the outcome — the last attempt of the send. */
  updatedAt: z.iso.datetime(),
})

/**
 * The answer of the protocol (`specs/10-notifications.md` §11.16): the
 * delivery attempts and the recipients with their number of attempts.
 */
export const notificationDeliveryAttemptListResponseSchema = z.object({
  attempts: z.array(notificationDeliveryAttemptSchema),
  recipients: z.array(notificationRecipientSummarySchema).default([]),
})

/**
 * The filter of the protocol (`specs/10-notifications.md` §11.16): the
 * recipient, the channel, the event type and the state of the delivery.
 */
export const notificationDeliveryAttemptFilterSchema = z.object({
  userId: z.uuid().optional(),
  channel: notificationChannelKindSchema.optional(),
  eventType: z.string().trim().min(1).max(64).optional(),
  state: z.enum(['PENDING', 'SENT', 'FAILED']).optional(),
})

export type NotificationDeliveryAttempt = z.infer<typeof notificationDeliveryAttemptSchema>
export type NotificationDeliveryAttemptListResponse = z.infer<
  typeof notificationDeliveryAttemptListResponseSchema
>
export type NotificationDeliveryAttemptFilter = z.infer<
  typeof notificationDeliveryAttemptFilterSchema
>
