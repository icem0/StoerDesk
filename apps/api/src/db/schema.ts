import { sql } from 'drizzle-orm'
import type { OncallBlockInput, OncallBlockPattern, OncallWindow } from '@stoerdesk/shared'
import {
  type AnyPgColumn,
  boolean,
  check,
  doublePrecision,
  index,
  inet,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

/**
 * UUID v7 is generated in the database (see migration 0001, function
 * `gen_uuid_v7()`). Postgres 16 has no built-in uuidv7, so the function is
 * created by the first migration and used as the column default below.
 */
export const uuidDefault = sql`gen_uuid_v7()`

const timestampOptions = { withTimezone: true, mode: 'date' } as const

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    email: text('email').notNull(),
    givenName: text('given_name').notNull().default(''),
    familyName: text('family_name').notNull().default(''),
    passwordHash: text('password_hash').notNull(),
    locale: text('locale').notNull().default('de'),
    theme: text('theme').notNull().default('auto'),
    active: boolean('active').notNull().default(true),
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    /**
     * How the account came into existence (`specs/19-customer-portal.md`
     * §19.9, ADR-0053): `admin` is an account of the administration, a
     * `registration` came from the registration form of the portal and a
     * `qr_registration` from the report form of the QR code.
     */
    createdVia: text('created_via').notNull().default('admin'),
    /**
     * The mobile number of the user (`specs/04-oncall.md` §4a.11.2, ADR-0078):
     * written in the own settings, named to the parties of a readiness shift.
     */
    mobilePhone: text('mobile_phone'),
    /**
     * Whether the history of the ticket view shows the internal entries
     * (WP-M64-01): the switch „Intern“ above the history, remembered per user.
     */
    historyShowInternal: boolean('history_show_internal').notNull().default(true),
    /**
     * The version of the privacy notice the customer acknowledged at the
     * registration and when (ADR-0081 §4, WP-M56-04); `NULL` for accounts of the
     * administration and for registrations before the notice existed.
     */
    privacyAcceptedVersion: integer('privacy_accepted_version'),
    privacyAcceptedAt: timestamp('privacy_accepted_at', timestampOptions),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('users_email_key').on(table.email),
    index('users_name_idx').on(sql`lower(${table.familyName})`, sql`lower(${table.givenName})`),
    check('users_locale_check', sql`${table.locale} IN ('de', 'en')`),
    check('users_theme_check', sql`${table.theme} IN ('auto', 'light', 'dark')`),
    check(
      'users_created_via_check',
      sql`${table.createdVia} IN ('admin', 'registration', 'qr_registration')`,
    ),
    check(
      'users_mobile_phone_check',
      sql`${table.mobilePhone} IS NULL OR ${table.mobilePhone} ~ '^[0-9+()/ -]{3,32}$'`,
    ),
    check('users_given_name_length_check', sql`LENGTH(${table.givenName}) <= 64`),
    check('users_family_name_length_check', sql`LENGTH(${table.familyName}) <= 64`),
    check(
      'users_klarmname_trimmed_check',
      sql`TRIM(${table.givenName}) = ${table.givenName} AND TRIM(${table.familyName}) = ${table.familyName}`,
    ),
  ],
)

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', timestampOptions).notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_key').on(table.tokenHash),
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
)

/**
 * The one-time links of the customer portal (`specs/19-customer-portal.md`
 * §19.3, §19.9, ADR-0054): the registration of a customer and the forgotten
 * password of an account. Only the SHA-256 hash of the token is stored — the
 * plain text exists once, in the mail. A consumed token stays as the proof
 * that it was used; the expiry is checked by the service.
 */
export const accountTokens = pgTable(
  'account_tokens',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    purpose: text('purpose').notNull(),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', timestampOptions).notNull(),
    consumedAt: timestamp('consumed_at', timestampOptions),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('account_tokens_token_hash_key').on(table.tokenHash),
    index('account_tokens_user_id_idx').on(table.userId),
    index('account_tokens_expires_at_idx').on(table.expiresAt),
    check(
      'account_tokens_purpose_check',
      sql`${table.purpose} IN ('registration', 'password_reset')`,
    ),
  ],
)

/**
 * Machine credentials of the external API (`specs/08-objects-api.md` §9.5,
 * ADR-0013, WP-M10-02). Only the SHA-256 hash of a token is stored; the plaintext
 * exists once in the create answer and never again.
 */
export const apiKeys = pgTable(
  'api_keys',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    tokenHash: text('token_hash').notNull(),
    prefix: text('prefix').notNull(),
    name: text('name').notNull(),
    scopes: text('scopes').array().notNull(),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    lastUsedAt: timestamp('last_used_at', timestampOptions),
    expiresAt: timestamp('expires_at', timestampOptions),
    revokedAt: timestamp('revoked_at', timestampOptions),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('api_keys_token_hash_key').on(table.tokenHash),
    index('api_keys_created_at_idx').on(table.createdAt),
    check(
      'api_keys_scopes_check',
      sql`${table.scopes} <@ ARRAY['objects:read','objects:write','tickets:read','tickets:write']::text[] AND cardinality(${table.scopes}) > 0`,
    ),
  ],
)

export const WEBHOOK_EVENT_TYPES = ['ticket.created', 'ticket.status_changed'] as const

/**
 * The event types a delivery may carry: the two types an endpoint subscribes
 * to and `ticket.escalated`, which the escalation delivers to the endpoints
 * that its rule selected (`specs/07-escalation.md` §7.5, ADR-0017).
 */
export const WEBHOOK_DELIVERY_EVENT_TYPES = [...WEBHOOK_EVENT_TYPES, 'ticket.escalated'] as const

export const WEBHOOK_DELIVERY_STATUSES = ['PENDING', 'SENT', 'FAILED'] as const

/**
 * Admin-managed webhook endpoints of the external API
 * (`specs/08-objects-api.md` §9.5, ADR-0013, WP-M10-09). Delivery is a separate
 * subsystem and never part of the ticket transaction.
 */
export const webhookEndpoints = pgTable(
  'webhook_endpoints',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    url: text('url').notNull(),
    secret: text('secret').notNull(),
    events: text('events').array().notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('webhook_endpoints_active_idx').on(table.active),
    check(
      'webhook_endpoints_events_check',
      sql`${table.events} <@ ARRAY['ticket.created','ticket.status_changed']::text[] AND cardinality(${table.events}) > 0`,
    ),
  ],
)

/**
 * One delivery attempt chain per endpoint and ticket event. The unique
 * `(endpoint_id, event_id)` key makes the collection scan idempotent. A deleted
 * endpoint keeps its delivery history: the reference is set to `NULL`.
 */
export const webhookDeliveries = pgTable(
  'webhook_deliveries',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    endpointId: uuid('endpoint_id').references(() => webhookEndpoints.id, {
      onDelete: 'set null',
    }),
    eventId: uuid('event_id')
      .notNull()
      .references(() => ticketEvents.id, { onDelete: 'cascade' }),
    eventType: text('event_type').notNull(),
    status: text('status').notNull().default('PENDING'),
    attempts: integer('attempts').notNull().default(0),
    lastStatus: integer('last_status'),
    lastDurationMs: integer('last_duration_ms'),
    nextAttemptAt: timestamp('next_attempt_at', timestampOptions).notNull().defaultNow(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('webhook_deliveries_endpoint_event_key').on(table.endpointId, table.eventId),
    index('webhook_deliveries_status_next_attempt_idx').on(table.status, table.nextAttemptAt),
    index('webhook_deliveries_event_id_idx').on(table.eventId),
    check(
      'webhook_deliveries_event_type_check',
      sql`${table.eventType} IN (${checkList(WEBHOOK_DELIVERY_EVENT_TYPES)})`,
    ),
    check(
      'webhook_deliveries_status_check',
      sql`${table.status} IN (${checkList(WEBHOOK_DELIVERY_STATUSES)})`,
    ),
  ],
)

export const groups = pgTable(
  'groups',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    name: text('name').notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('groups_name_key').on(table.name)],
)

export const userGroups = pgTable(
  'user_groups',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    groupId: uuid('group_id')
      .notNull()
      .references(() => groups.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.groupId], name: 'user_groups_pk' }),
    index('user_groups_group_id_idx').on(table.groupId),
  ],
)

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
})

/**
 * RBAC (`specs/01-rbac.md` §4.1). Roles and permissions are seeded from
 * `packages/shared/src/permissions.ts`; `is_system` roles are protected against
 * DELETE by the `protect_system_roles` trigger of migration 0001.
 */
export const roles = pgTable(
  'roles',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    key: text('key').notNull(),
    /** Bezeichnung in beiden Sprachen (`specs/01-rbac.md` §3.8, migration 0088). */
    labelDe: text('label_de').notNull(),
    labelEn: text('label_en').notNull(),
    isSystem: boolean('is_system').notNull().default(false),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('roles_key_key').on(table.key)],
)

export const permissions = pgTable(
  'permissions',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    key: text('key').notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('permissions_key_key').on(table.key)],
)

export const rolePermissions = pgTable(
  'role_permissions',
  {
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    permissionId: uuid('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.roleId, table.permissionId], name: 'role_permissions_pk' }),
    index('role_permissions_permission_id_idx').on(table.permissionId),
  ],
)

export const userRoles = pgTable(
  'user_roles',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.roleId], name: 'user_roles_pk' }),
    index('user_roles_role_id_idx').on(table.roleId),
  ],
)

/** Explicit per-user overrides; `deny` always wins over the role union. */
export const userPermissions = pgTable(
  'user_permissions',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    permissionId: uuid('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade' }),
    effect: text('effect').notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.permissionId], name: 'user_permissions_pk' }),
    index('user_permissions_permission_id_idx').on(table.permissionId),
    check('user_permissions_effect_check', sql`${table.effect} IN ('allow', 'deny')`),
  ],
)

/**
 * Core object tables (`specs/02-data-model.md` §4.3–§4.6). The object list is
 * the maintained list of maintenance objects; `object_no` is the user input
 * natural key, unique case-insensitively through a `lower()` index (§4.3.1).
 * Internal links use the UUID primary key, external referencing uses
 * `object_no`. `qr_token` stays NULL until WP-M2-02 fills it.
 */
export const objects = pgTable(
  'objects',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    objectNo: text('object_no').notNull(),
    name: text('name').notNull(),
    street: text('street'),
    houseNumber: text('house_number'),
    postalCode: text('postal_code'),
    city: text('city'),
    contactName: text('contact_name'),
    contactPhone: text('contact_phone'),
    contactEmail: text('contact_email'),
    qrToken: text('qr_token'),
    externalId: text('external_id'),
    externalType: text('external_type'),
    active: boolean('active').notNull().default(true),
    notes: text('notes'),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('objects_object_no_lower_key').on(sql`lower(${table.objectNo})`),
    uniqueIndex('objects_qr_token_key').on(table.qrToken),
    index('objects_name_idx').on(table.name),
    index('objects_active_idx').on(table.active),
  ],
)

/**
 * The contacts of an object (ADR-0076, WP-M51-02): name plus e-mail or phone,
 * unique per object on the lower e-mail and on the phone. `source` names where
 * the contact came from; `external_id` is the key of BMAcloud (WP-M51-04).
 */
export const objectContacts = pgTable(
  'object_contacts',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    objectId: uuid('object_id')
      .notNull()
      .references(() => objects.id, { onDelete: 'cascade' }),
    /** The display name: first and last name (ADR-0082 §3). */
    name: text('name').notNull(),
    /** First name(s) and last name in the shape of BMAcloud (WP-M57-02). */
    givenName: text('given_name').notNull().default(''),
    familyName: text('family_name').notNull().default(''),
    email: text('email'),
    phone: text('phone'),
    role: text('role'),
    source: text('source').notNull(),
    externalId: text('external_id'),
    /** When a report last named or used this contact — the retention of contacts from reports runs on it (ADR-0081 §6). */
    lastUsedAt: timestamp('last_used_at', timestampOptions).notNull().defaultNow(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('object_contacts_object_id_idx').on(table.objectId),
    uniqueIndex('object_contacts_object_email_key')
      .on(table.objectId, sql`lower(${table.email})`)
      .where(sql`${table.email} IS NOT NULL`),
    uniqueIndex('object_contacts_object_phone_key')
      .on(table.objectId, table.phone)
      .where(sql`${table.phone} IS NOT NULL`),
  ],
)

/**
 * „Ich bin der neue Ansprechpartner“ (ADR-0082 §4–§6, WP-M57-03): a reporter only
 * proposes; the office approves (written into BMAcloud) or rejects. A pull of
 * BMAcloud that already holds the proposal closes it as `superseded`.
 */
export const contactChangeRequests = pgTable(
  'contact_change_requests',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    objectId: uuid('object_id')
      .notNull()
      .references(() => objects.id, { onDelete: 'cascade' }),
    slot: text('slot').notNull().default('ansprechp'),
    givenName: text('given_name').notNull().default(''),
    familyName: text('family_name').notNull(),
    email: text('email'),
    phone: text('phone'),
    status: text('status').notNull().default('pending'),
    decidedByUserId: uuid('decided_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    decidedAt: timestamp('decided_at', timestampOptions),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [index('contact_change_requests_object_status_idx').on(table.objectId, table.status)],
)

/**
 * The trained person of an object (`specs/19-customer-portal.md` §19.2, §19.9,
 * ADR-0053): the pair of the object and the customer. An object may have
 * several trained people, a customer may be trained for several objects. The
 * pair is unique.
 */
export const objectAssignments = pgTable(
  'object_assignments',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    objectId: uuid('object_id')
      .notNull()
      .references(() => objects.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('object_assignments_object_id_user_id_key').on(table.objectId, table.userId),
    index('object_assignments_user_id_idx').on(table.userId),
  ],
)

/**
 * Retired QR tokens (`specs/02-data-model.md` §4.7, WP-M2-02). A regenerated
 * object token keeps redirecting through this table until `expires_at`; the
 * daily pg-boss job of WP-M2-02b deletes expired rows.
 */
export const oldQrTokens = pgTable(
  'old_qr_tokens',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    objectId: uuid('object_id')
      .notNull()
      .references(() => objects.id, { onDelete: 'cascade' }),
    token: text('token').notNull(),
    expiresAt: timestamp('expires_at', timestampOptions).notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('old_qr_tokens_token_key').on(table.token),
    index('old_qr_tokens_object_id_idx').on(table.objectId),
    index('old_qr_tokens_expires_at_idx').on(table.expiresAt),
  ],
)

/**
 * Localized standard texts of the report form
 * (`specs/02-data-model.md` §4.5). The `de`/`en` content comes from
 * `STANDARD_TEXTS` in `@stoerdesk/shared`, never from literals in API code.
 */
export const textTemplates = pgTable(
  'text_templates',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    key: text('key').notNull(),
    archivedAt: timestamp('archived_at', timestampOptions),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('text_templates_key_key').on(table.key),
    index('text_templates_archived_at_idx').on(table.archivedAt),
  ],
)

export const textTemplateTranslations = pgTable(
  'text_template_translations',
  {
    templateId: uuid('template_id')
      .notNull()
      .references(() => textTemplates.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    text: text('text').notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [table.templateId, table.locale],
      name: 'text_template_translations_pk',
    }),
    check('text_template_translations_locale_check', sql`${table.locale} IN ('de', 'en')`),
  ],
)

/** Status values of the ticket state machine (`PLAN.md` §7). */
export const TICKET_STATUSES = [
  'NEW',
  'IN_REVIEW',
  'WORK_ORDER_CREATED',
  'OFFERED',
  'ASSIGNED',
  'ACCEPTED',
  'ACKNOWLEDGED',
  'CLOSED',
  'CANCELLED',
] as const

export const TICKET_PRIORITIES = ['low', 'normal', 'high', 'critical'] as const

/** Report source, used by the statistics of `PLAN.md` §13. */
export const TICKET_SOURCES = ['QR', 'INTERNAL', 'API'] as const

/** Meldungskanal einer intern erfassten Meldung (WP-M2-98). */
export const TICKET_REPORTER_CHANNELS = ['phone', 'email', 'messenger'] as const

/** Ob der Melder ein interner Mitarbeiter oder eine externe Person ist (WP-M2-98). */
export const TICKET_REPORTER_KINDS = ['internal', 'external'] as const

export const TICKET_EVENT_ACTOR_KINDS = ['user', 'public', 'system'] as const

export const PHOTO_MIME_TYPES = ['image/jpeg', 'image/png'] as const

/**
 * The file types a comment may carry (WP-M73-01): photos as a preview, every
 * other file as a download. The server derives the type from the bytes (and,
 * for the Office containers, from the extension), never from the client claim.
 */
export const ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.spreadsheet',
] as const

const checkList = (values: readonly string[]) =>
  sql.raw(values.map((value) => `'${value}'`).join(', '))

/**
 * Global counter of `ticket_no` (`specs/02-data-model.md` §4.11, ADR-0027). One
 * row with the key `global`, allocated by the `next_ticket_no()` function of
 * migration 0004 — redefined without the calendar year by migration
 * `0048_ticket_no_counter_global` — which is also the column default of
 * `tickets.ticket_no`. The number is a readable key, not an invoice number: a
 * rolled back transaction may leave a gap.
 */
export const ticketNoCounter = pgTable('ticket_no_counter', {
  key: text('key').primaryKey(),
  nextValue: integer('next_value').notNull(),
})

/**
 * The priority of an object deviates from the standard (`specs/02-data-model.md`
 * §4.3.2, ADR-0029, WP-M14-134a). The standard itself is the setting
 * `ticket.default_priority`; this table holds only the objects whose priority
 * differs from it — a row that equals the standard is not stored.
 */
export const objectPriorityOverrides = pgTable(
  'object_priority_overrides',
  {
    objectId: uuid('object_id')
      .primaryKey()
      .references(() => objects.id, { onDelete: 'cascade' }),
    priority: text('priority').notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    check(
      'object_priority_overrides_priority_check',
      sql`${table.priority} IN (${checkList(TICKET_PRIORITIES)})`,
    ),
  ],
)

/**
 * One malfunction report (`specs/02-data-model.md` §4.8`). The public report
 * endpoint of WP-M2-04b writes the first row; every later state change is a new
 * `ticket_events` row, never a rewrite of the history. Status and priority values
 * are English in code and database, the labels come from i18n (`PLAN.md` §7).
 */
export const tickets = pgTable(
  'tickets',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    ticketNo: text('ticket_no')
      .notNull()
      .default(sql`next_ticket_no()`),
    /** Objects are only soft-deleted, so a report never loses its object. The
     * reserved row „Ohne Objekt" (OHNE-OBJEKT) stands in for customers without
     * a contract of the installation (ADR-0042). */
    objectId: uuid('object_id')
      .notNull()
      .references(() => objects.id, { onDelete: 'restrict' }),
    status: text('status').notNull().default('NEW'),
    priority: text('priority').notNull().default('normal'),
    title: text('title'),
    /** Free text about the object of a ticket without an object (WP-M18-03). */
    description: text('description'),
    objectInfoText: text('object_info_text'),
    /** `text_templates.key` values — machine keys, never translated text. */
    faultTemplateKeys: text('fault_template_keys')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    source: text('source').notNull().default('QR'),
    reportedAt: timestamp('reported_at', timestampOptions).notNull(),
    receivedAt: timestamp('received_at', timestampOptions).notNull().defaultNow(),
    clockSkewed: boolean('clock_skewed').notNull().default(false),
    deadlineAt: timestamp('deadline_at', timestampOptions).notNull(),
    reporterName: text('reporter_name'),
    reporterPhone: text('reporter_phone'),
    reporterEmail: text('reporter_email'),
    /** Meldungskanal der internen Erfassung (WP-M2-98). */
    reporterChannel: text('reporter_channel'),
    /** Interner Mitarbeiter oder externe Person als Melder (WP-M2-98). */
    reporterKind: text('reporter_kind'),
    /** Der interne Benutzer, der die Meldung an den Erfasser gegeben hat. */
    reportedByUserId: uuid('reported_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    /**
     * Der Kunde der Meldung (`specs/19-customer-portal.md` §19.7, ADR-0055):
     * die eingewiesene Person des Objekts. Die Referenz ist `ON DELETE SET
     * NULL` — ein gelöschter Kunde lässt seine Meldungen mit der Historie
     * stehen.
     */
    customerUserId: uuid('customer_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    /**
     * Die Einwilligung des Melders für die Nachrichten über seine Meldung
     * (`specs/19-customer-portal.md` §19.6, ADR-0056): die Aktion
     * `notify_reporter` sendet nur bei dieser Zustimmung.
     */
    customerEmailNotifications: boolean('customer_email_notifications').notNull().default(false),
    /**
     * Die Bestätigung des Melders, die vom Betreiber benannte eingewiesene
     * Person zu sein (`specs/19-customer-portal.md` §19.6, ADR-0055).
     */
    trainedPersonConfirmed: boolean('trained_person_confirmed').notNull().default(false),
    /** Idempotency key of the offline outbox replay — unique over all tickets. */
    clientUuid: uuid('client_uuid'),
    statusToken: text('status_token'),
    suspectedSpam: boolean('suspected_spam').notNull().default(false),
    /**
     * Test data of the reference-data seed (ADR-0012 decision 5) — the fault-free counter
     * of `specs/11-dashboard.md` §11.3 and the filters of `specs/12-stats.md` §12.1 exclude
     * these rows by default; spam stays a separate flag. A ticket inserted without the flag
     * counts as real data, so the default is `false` and no row is backfilled (migration
     * 0023).
     */
    isTest: boolean('is_test').notNull().default(false),
    parentTicketId: uuid('parent_ticket_id').references((): AnyPgColumn => tickets.id, {
      onDelete: 'set null',
    }),
    /** Festgestellte Fehler bei Abschluss (WP-M11-02): Keys aus `detected_errors`, leer bei unbekannt. */
    detectedErrorKeys: text('detected_error_keys')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /**
     * Workflow columns of `PLAN.md` §7 — added by the hand-written migration 0006
     * (WP-M2-19a) and declared here so the snapshot chain describes the real database.
     */
    assignedUserId: uuid('assigned_user_id').references(() => users.id, { onDelete: 'set null' }),
    /**
     * The status of the assignment (`specs/07-escalation.md` §7.14, ADR-0039,
     * WP-M19-02): `offered`, `accepted` or `declined`; NULL when the ticket has
     * no assignment.
     */
    assignmentStatus: text('assignment_status'),
    /**
     * The user who made the assignment — the _Sachbearbeiter_ the acceptance
     * notice reaches (ADR-0039, decision 2). NULL for a rule-made assignment.
     */
    assignedByUserId: uuid('assigned_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    /**
     * The kind of the target of the assignment (`specs/07-escalation.md` §7.14,
     * ADR-0057): `pool`, `group` or `user`. The target is the list the refusal
     * walks; NULL when the assignment carries no target.
     */
    assignmentTargetKind: text('assignment_target_kind'),
    /**
     * The id of the target of the assignment — a row of `oncall_pools`, of
     * `groups` or of `users` (ADR-0057). The jsonb of the target carries no
     * foreign key, so the column keeps no reference either.
     */
    assignmentTargetId: uuid('assignment_target_id'),
    reviewedByUserId: uuid('reviewed_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    reviewStartedAt: timestamp('review_started_at', timestampOptions),
    offeredToUserId: uuid('offered_to_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    offerEscalatedAt: timestamp('offer_escalated_at', timestampOptions),
    workOrderType: text('work_order_type'),
    workOrderNumber: text('work_order_number'),
    workOrderText: text('work_order_text'),
    acceptedAt: timestamp('accepted_at', timestampOptions),
    firstResponseAt: timestamp('first_response_at', timestampOptions),
    acknowledgedAt: timestamp('acknowledged_at', timestampOptions),
    closedAt: timestamp('closed_at', timestampOptions),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('tickets_ticket_no_key').on(table.ticketNo),
    uniqueIndex('tickets_client_uuid_key').on(table.clientUuid),
    uniqueIndex('tickets_status_token_key').on(table.statusToken),
    index('tickets_object_id_reported_at_idx').on(table.objectId, table.reportedAt),
    index('tickets_status_idx').on(table.status),
    index('tickets_parent_ticket_id_idx').on(table.parentTicketId),
    index('tickets_reported_by_user_id_idx').on(table.reportedByUserId),
    index('tickets_customer_user_id_idx').on(table.customerUserId),
    index('tickets_assigned_user_id_status_idx').on(table.assignedUserId, table.status),
    index('tickets_assigned_by_user_id_idx').on(table.assignedByUserId),
    index('tickets_is_test_reported_at_idx')
      .on(table.reportedAt)
      .where(sql`${table.isTest} = false`),
    // `tickets_status_check` is dropped by migration 0041 (WP-M14-38a, ADR-0025
    // decision 5): the rows of `ticket_statuses` are the status configuration and
    // a ticket keeps its status key as history.
    check('tickets_priority_check', sql`${table.priority} IN (${checkList(TICKET_PRIORITIES)})`),
    check('tickets_source_check', sql`${table.source} IN (${checkList(TICKET_SOURCES)})`),
    check(
      'tickets_assignment_status_check',
      sql`${table.assignmentStatus} IS NULL OR ${table.assignmentStatus} IN ('offered', 'accepted', 'declined')`,
    ),
    check(
      'tickets_reporter_channel_check',
      sql`${table.reporterChannel} IS NULL OR ${table.reporterChannel} IN (${checkList(TICKET_REPORTER_CHANNELS)})`,
    ),
    check(
      'tickets_reporter_kind_check',
      sql`${table.reporterKind} IS NULL OR ${table.reporterKind} IN (${checkList(TICKET_REPORTER_KINDS)})`,
    ),
  ],
)

/**
 * Append-only audit trail (`specs/02-data-model.md` §4.9, `PLAN.md` §15 Audit).
 * There is deliberately no check on `type`: later phases add event types without
 * a migration. UPDATE and a direct DELETE are blocked by the trigger of migration
 * 0004; only the `ON DELETE CASCADE` of the ticket itself may remove the trail.
 */
export const ticketEvents = pgTable(
  'ticket_events',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    actorKind: text('actor_kind').notNull(),
    /** NULL for the `public` and `system` actors. */
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    payload: jsonb('payload').notNull().default({}),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('ticket_events_ticket_id_idx').on(table.ticketId),
    check(
      'ticket_events_actor_kind_check',
      sql`${table.actorKind} IN (${checkList(TICKET_EVENT_ACTOR_KINDS)})`,
    ),
  ],
)

/**
 * Wait reasons of the timeline (`PLAN.md` §9, `specs/05-timeline.md` §5.2,
 * WP-M6-04). A pause stops the pause clock until `ended_at`; the partial unique
 * index allows at most one open pause per ticket.
 */
export const ticketPauses = pgTable(
  'ticket_pauses',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    reason: text('reason').notNull(),
    startedAt: timestamp('started_at', timestampOptions).notNull().defaultNow(),
    endedAt: timestamp('ended_at', timestampOptions),
    startedByUserId: uuid('started_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    endedByUserId: uuid('ended_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('ticket_pauses_ticket_id_idx').on(table.ticketId),
    uniqueIndex('ticket_pauses_one_open_per_ticket')
      .on(table.ticketId)
      .where(sql`${table.endedAt} IS NULL`),
  ],
)

/**
 * Photo metadata of a report (`specs/02-data-model.md` §4.10). The bytes live on
 * the uploads volume below `UPLOAD_DIR`; the directory is never served directly
 * (`PLAN.md` §15), so the path is stored relative to it.
 */
export const ticketPhotos = pgTable(
  'ticket_photos',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    filePath: text('file_path').notNull(),
    /** Verified by magic bytes in WP-M2-04c, never by the client claim. */
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    widthPx: integer('width_px'),
    heightPx: integer('height_px'),
    /** NULL for an anonymous reporter. */
    uploaderUserId: uuid('uploader_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ticket_photos_file_path_key').on(table.filePath),
    index('ticket_photos_ticket_id_idx').on(table.ticketId),
    check(
      'ticket_photos_mime_type_check',
      sql`${table.mimeType} IN (${checkList(PHOTO_MIME_TYPES)})`,
    ),
  ],
)

/**
 * The files of a comment (WP-M73-01). One row per file, bound to the comment
 * event that carried it: the event type (`comment` or `internal_comment`)
 * decides who sees the file, exactly as it decides who sees the text. The
 * bytes live below `UPLOAD_DIR` like the report photos (§4.10).
 */
export const ticketAttachments = pgTable(
  'ticket_attachments',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    eventId: uuid('event_id')
      .notNull()
      .references(() => ticketEvents.id, { onDelete: 'cascade' }),
    filePath: text('file_path').notNull(),
    /** The name the file had on the device of the author — shown and offered for download only. */
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploaderUserId: uuid('uploader_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ticket_attachments_file_path_key').on(table.filePath),
    index('ticket_attachments_ticket_id_idx').on(table.ticketId),
    index('ticket_attachments_event_id_idx').on(table.eventId),
    check(
      'ticket_attachments_mime_type_check',
      sql`${table.mimeType} IN (${checkList(ATTACHMENT_MIME_TYPES)})`,
    ),
  ],
)

/**
 * Append-only log of permanently deleted tickets (`PLAN.md` §7 rule 10,
 * WP-M2-76). A hard-deleted ticket takes its events and photo rows with it;
 * this table keeps the accountability record without any reporter contact
 * data or ticket content. Migration 0024 makes it append-only: `UPDATE`/`DELETE`
 * raise `ticket_purges_append_only`, `reason` is capped at 1000 characters
 * on insert.
 */
export const ticketPurges = pgTable(
  'ticket_purges',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    ticketNo: text('ticket_no').notNull(),
    objectNo: text('object_no').notNull(),
    /** NULL if the deleting admin was removed afterwards. */
    actorUserId: uuid('actor_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    reason: text('reason'),
    deletedEventsCount: integer('deleted_events_count').notNull(),
    deletedPhotosCount: integer('deleted_photos_count').notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [index('ticket_purges_created_at_idx').on(table.createdAt)],
)

/**
 * The protocol of the instance (ADR-0071, `specs/14-nfr.md` §15.4): one row per
 * change of the administration, per sign-in, sign-out and password reset. The
 * actor is kept as an id **without** a foreign key plus the label it had at the
 * time, so the row survives the delete of the user and needs no cascade.
 * Migration 0071 makes it append-only: `UPDATE` raises `audit_events_append_only`,
 * a `DELETE` passes only for a row older than 365 days (the retention).
 */
export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    at: timestamp('at', timestampOptions).notNull().defaultNow(),
    area: text('area').notNull(),
    action: text('action').notNull(),
    actorKind: text('actor_kind').notNull(),
    actorUserId: uuid('actor_user_id'),
    actorLabel: text('actor_label'),
    ip: text('ip'),
    method: text('method'),
    route: text('route'),
    target: text('target'),
    statusCode: integer('status_code'),
    outcome: text('outcome').notNull(),
    changes: jsonb('changes').notNull().default([]),
    details: jsonb('details').notNull().default({}),
  },
  (table) => [
    index('audit_events_at_idx').on(table.at),
    index('audit_events_actor_at_idx').on(table.actorUserId, table.at),
  ],
)

/**
 * Admin-facing channel registry and web-push subscription store (`PLAN.md` §6,
 * §12, WP-M7-04). Rows only in this WP — the settings UI and the web-push
 * channel are later work packages. `notification_channels` names the channels
 * the admin may offer, `push_subscriptions` holds one VAPID subscription per
 * user. WP-M14-04 (ADR-0019) gives `notification_channels` the configuration
 * columns of `specs/10-notifications.md` §11.2: `kind` (unique), `enabled`,
 * `label`, `config` (jsonb) and the write-only `secret`.
 */

/** The seven channel kinds of `specs/10-notifications.md` §11.1 (§11.10). */
export const NOTIFICATION_CHANNEL_KINDS = [
  'signal',
  'matrix',
  'ntfy',
  'email',
  'telegram',
  'webpush',
  'whatsapp',
] as const

/** The event types a user selects channels for (`specs/10-notifications.md` §11.4, ADR-0021). */
export const NOTIFICATION_EVENT_TYPES = [
  'ticket.created',
  'ticket.assigned',
  /** The mention of a user in a comment of a ticket — normal or internal (ADR-0085). */
  'ticket.mentioned',
  /** The answer of an assignment (ADR-0039, migration `0057`). */
  'ticket.assignment_answered',
  'ticket.escalated',
  'ticket.resolved',
  /**
   * The request for a position of a colleague (`specs/20-location-sharing.md`
   * §20.2, ADR-0089): the task of the colleague in his inbox.
   */
  'ticket.location_requested',
  'oncall.assigned',
  'oncall.swap_requested',
  'oncall.unconfirmed_reminder',
  /** The release of a shift (§4a.3, ADR-0058) — the duty of the technician is gone. */
  'oncall.released',
  /** The offer of a shift to its pool (§4a.11.1, ADR-0078). */
  'oncall.offered',
  /** The mention of a user in a comment of a shift (§4a.11.3, ADR-0078). */
  'oncall.mentioned',
  /** The personal reminder before a shift (§4a.11.4, ADR-0078). */
  'oncall.shift_reminder',
] as const

/**
 * The event types of the instance rows — a user never selects a channel for
 * them. The warning of a broken channel (`specs/10-notifications.md` §11.15,
 * ADR-0028) belongs to no ticket and to no shift.
 */
export const NOTIFICATION_INSTANCE_EVENT_TYPES = [
  'channel.health_warning',
  /** The task of a failed delivery (§11.18, ADR-0052) — no ticket, no shift. */
  'notification.delivery_failed',
  /** The report of the reporter to his address (§19.8, ADR-0056). */
  'ticket.reporter',
] as const

/** Every event type an `outbox` row may carry: the seven of §11.4 and the instance ones. */
export const OUTBOX_EVENT_TYPES = [
  ...NOTIFICATION_EVENT_TYPES,
  ...NOTIFICATION_INSTANCE_EVENT_TYPES,
] as const

export const notificationChannels = pgTable(
  'notification_channels',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    /** Registry name kept from migration 0019; the admin-facing key is `kind`. */
    name: text('name').notNull(),
    /** The machine key of the channel, unique (§11.2). */
    kind: text('kind').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    label: text('label').notNull().default(''),
    /** The public settings of the channel (url, room, topic, homeserver …). */
    config: jsonb('config').notNull().default({}),
    /** Write-only secret (bot token, access token, bridge bearer) — never answered, never logged. */
    secret: text('secret').notNull().default(''),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('notification_channels_name_key').on(table.name),
    uniqueIndex('notification_channels_kind_key').on(table.kind),
    check(
      'notification_channels_kind_check',
      sql`${table.kind} IN (${checkList(NOTIFICATION_CHANNEL_KINDS)})`,
    ),
  ],
)

/**
 * Proof that a channel was reached successfully (`specs/10-notifications.md`
 * §11.2, WP-M14-47). A channel counts as configured only after its admin
 * received a one-time code on the channel and entered it back; the row keeps
 * the fingerprint of the verified target so a later config change invalidates
 * the proof. `code` and `expiresAt` hold the pending verification.
 */
export const notificationChannelVerifications = pgTable(
  'notification_channel_verifications',
  {
    kind: text('kind').primaryKey(),
    /** Fingerprint of the verified target (server + topic). */
    fingerprint: text('fingerprint').notNull().default(''),
    /** The pending one-time code; empty once verified. */
    code: text('code').notNull().default(''),
    expiresAt: timestamp('expires_at', timestampOptions),
    verifiedAt: timestamp('verified_at', timestampOptions),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    check(
      'notification_channel_verifications_kind_check',
      sql`${table.kind} IN (${checkList(NOTIFICATION_CHANNEL_KINDS)})`,
    ),
  ],
)

export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [index('push_subscriptions_created_at_idx').on(table.createdAt)],
)

/**
 * The link between a user and a channel (`specs/10-notifications.md` §11.3,
 * WP-M14-04, ADR-0019): the address at the channel and the write-only secret of
 * the account (the Matrix access token). A user has at most one account per
 * channel — unique over `(user_id, channel)`.
 */
export const notificationAccounts = pgTable(
  'notification_accounts',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    channel: text('channel').notNull(),
    externalId: text('external_id').notNull(),
    label: text('label').notNull().default(''),
    /** Write-only secret of the account — never answered, never logged. */
    secret: text('secret').notNull().default(''),
    /**
     * The target of the user at the channel — the room of the user for
     * Matrix, empty for every other kind (`specs/10-notifications.md` §11.1,
     * ADR-0045).
     */
    target: text('target').notNull().default(''),
    /**
     * The time of the confirmation of the account: the user proved that the
     * address works with a one-time code over the channel itself
     * (`specs/10-notifications.md` §11.3a, ADR-0045). Null while the account is
     * only linked.
     */
    verifiedAt: timestamp('verified_at', timestampOptions),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('notification_accounts_user_channel_key').on(table.userId, table.channel),
    index('notification_accounts_created_at_idx').on(table.createdAt),
    check(
      'notification_accounts_channel_check',
      sql`${table.channel} IN (${checkList(NOTIFICATION_CHANNEL_KINDS)})`,
    ),
  ],
)

/** Delivery state of an outbox row (`PLAN.md` §12, WP-M7-04). */
export const OUTBOX_STATUSES = ['PENDING', 'SENT', 'FAILED'] as const

/**
 * Notification outbox (`PLAN.md` §12, WP-M7-04). One row per configured channel
 * is written by `enqueueOutbox` in the same transaction as the ticket and its
 * `created` event; the create path never calls a channel, so a channel failure
 * can never lose the event. `target` carries only the machine-readable message
 * parameters (ticket number, priority, object name) — never a photo, never
 * contact data. The `state` check and the `(state, created_at)` index serve the
 * drain worker of WP-M7-04b. ADR-0021 widens the row to the readiness of the
 * on-call calendar (WP-M14-27, migration 0039): `event_type` names the event the
 * row announces and a row carries exactly one of `ticket_id` and `shift_id`.
 */
/**
 * The state of a delivery attempt (`specs/10-notifications.md` §11.16): the
 * row is pending, sent or failed.
 */
export const NOTIFICATION_MESSAGE_STATES = ['PENDING', 'SENT', 'FAILED'] as const

/**
 * The task of a user (`specs/10-notifications.md` §11.18, ADR-0052): one row
 * per user and event — the message of StörDesk to a user. The **delivery
 * attempt** stays in `notification_messages` (the protocol of §11.16) and points
 * at the task with `notification_item_id`.
 *
 * The task carries the machine-readable params of the message (§11.5) — never
 * the topic of a user, never a secret (§11.13). The shift is a plain uuid and
 * no foreign key: a deleted shift must not delete the task.
 */
export const notificationItems = pgTable(
  'notification_items',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    eventType: text('event_type').notNull(),
    /** The machine-readable params of the message (§11.5). */
    params: jsonb('params').notNull().default({}),
    /** The ticket of the task — empty for a task of the readiness. */
    ticketNo: text('ticket_no'),
    /** The shift of the task — empty for a task of a ticket. */
    shiftId: uuid('shift_id'),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    /** The read receipt of the user — the task knows „unread“ and „read“ only. */
    readAt: timestamp('read_at', timestampOptions),
    /**
     * The subject of the task (ADR-0068): `ticket:<no>`, `shift:<id>`,
     * `channel:<channel>:<code>` or `none`. One user, one event, one subject
     * is **one** task — a repeated message updates it instead of writing a
     * second row.
     */
    subjectKey: text('subject_key').notNull(),
    /** How often the message reached the user — `1` for a single message. */
    occurrences: integer('occurrences').notNull().default(1),
    /** The time of the latest message of the task — the order of the inbox. */
    lastAt: timestamp('last_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('notification_items_user_id_read_at_idx').on(table.userId, table.readAt),
    index('notification_items_user_id_created_at_idx').on(table.userId, table.createdAt),
    index('notification_items_user_id_last_at_idx').on(table.userId, table.lastAt),
    uniqueIndex('notification_items_user_event_subject_key').on(
      table.userId,
      table.eventType,
      table.subjectKey,
    ),
  ],
)

/**
 * Personal notification messages for users (WP-M14-120a, PLAN.md §12, §6).
 * The internal layer between the application and the external channels: one
 * row per notification that is enqueued for a specific user, so every user
 * sees which message went to which channel and whether it arrived. The outbox
 * row of that delivery points at the message (`notification_message_id`).
 *
 * Since phase 30 (ADR-0052) the row is the **delivery attempt** — the
 * protocol of the administration (§11.16). The task of the user is the row of
 * `notification_items`; the attempt points at it.
 */
export const notificationMessages = pgTable(
  'notification_messages',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    channel: text('channel').notNull(),
    eventType: text('event_type').notNull(),
    state: text('state').notNull().default('PENDING'),
    title: text('title').notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    readAt: timestamp('read_at', timestampOptions),
    /** The task of the attempt (§11.18) — null for a row of the older phase. */
    notificationItemId: uuid('notification_item_id').references(() => notificationItems.id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    index('notification_messages_user_id_state_idx').on(table.userId, table.state),
    index('notification_messages_user_id_created_at_idx').on(table.userId, table.createdAt),
    index('notification_messages_notification_item_id_idx').on(table.notificationItemId),
    check(
      'notification_messages_state_check',
      sql`${table.state} IN (${checkList(NOTIFICATION_MESSAGE_STATES)})`,
    ),
  ],
)

export const outbox = pgTable(
  'outbox',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    ticketId: uuid('ticket_id').references(() => tickets.id, { onDelete: 'cascade' }),
    /** The event the row announces; a row written before ADR-0021 keeps `ticket.created`. */
    eventType: text('event_type').notNull().default('ticket.created'),
    channel: text('channel').notNull(),
    target: jsonb('target').notNull().default({}),
    state: text('state').notNull().default('PENDING'),
    attempts: integer('attempts').notNull().default(0),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
    /** The on-call shift a readiness row announces (`ADR-0021`, §11.10). */
    shiftId: uuid('shift_id').references(() => oncallShifts.id, { onDelete: 'cascade' }),
    /** The personal message of this delivery (WP-M14-120a) — null for an instance-chain row. */
    notificationMessageId: uuid('notification_message_id').references(
      () => notificationMessages.id,
      { onDelete: 'set null' },
    ),
  },
  (table) => [
    index('outbox_state_created_at_idx').on(table.state, table.createdAt),
    index('outbox_shift_id_idx').on(table.shiftId),
    index('outbox_notification_message_id_idx').on(table.notificationMessageId),
    check('outbox_state_check', sql`${table.state} IN (${checkList(OUTBOX_STATUSES)})`),
    check('outbox_event_type_check', sql`${table.eventType} IN (${checkList(OUTBOX_EVENT_TYPES)})`),
    check(
      'outbox_ticket_or_shift_check',
      sql`(${table.ticketId} IS NOT NULL) <> (${table.shiftId} IS NOT NULL) OR (${table.eventType} IN ('channel.health_warning', 'notification.delivery_failed', 'oncall.released') AND ${table.ticketId} IS NULL AND ${table.shiftId} IS NULL)`,
    ),
  ],
)

/**
 * Server-side receipts for replayed internal actions (`PLAN.md` §10,
 * WP-M5-01/WP-M5-02). The `client_uuid` unique key mirrors the client
 * outbox and makes a replayed acknowledge/comment/decline idempotent:
 * a second insert with the same `client_uuid` is rejected.
 */
export const internalActionReceipts = pgTable(
  'internal_action_receipts',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    /** Idempotency key of the offline outbox — unique over all receipts. */
    clientUuid: text('client_uuid').notNull().unique(),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    actorUserId: uuid('actor_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    action: text('action').notNull(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => ticketEvents.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('internal_action_receipts_client_uuid_key').on(table.clientUuid),
    index('internal_action_receipts_ticket_id_idx').on(table.ticketId),
    index('internal_action_receipts_created_at_idx').on(table.createdAt),
  ],
)

/**
 * Attempt log of the public report endpoint (`specs/06-report-form.md` §7.6,
 * WP-M2-07). One row per report attempt; the 10-minute suspicion window is a
 * `count(*)` over these rows, because the stack has no cache or Redis
 * (`PLAN.md` §4) and PostgreSQL is the only shared store. The application only
 * ever inserts here — no update, no delete (see `PLAN.md` §15 for the retention
 * question of the stored IP).
 */
export const reportThrottle = pgTable(
  'report_throttle',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    /** Request IP as Fastify sees it, honouring `TRUST_PROXY`. */
    ip: inet('ip').notNull(),
    /** The QR token the attempt arrived with — null on a route that has none. */
    qrToken: text('qr_token'),
    /**
     * The attempt of a route of the customer portal (ADR-0086): the SHA-256 hex
     * of the normalised address, never the address itself.
     */
    account: text('account'),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('report_throttle_ip_created_at_idx').on(table.ip, table.createdAt),
    index('report_throttle_qr_token_created_at_idx').on(table.qrToken, table.createdAt),
    index('report_throttle_account_created_at_idx').on(table.account, table.createdAt),
  ],
)

/** Run status of the BMAcloud object sync (`specs/17-bmacloud-sync.md` §17.4). */
export const BMA_SYNC_RUN_STATUSES = ['RUNNING', 'SUCCESS', 'PARTIAL', 'FAILED'] as const

/**
 * One run of the BMAcloud Anlagen pull (`specs/17-bmacloud-sync.md` §17.4,
 * ADR-0003, WP-M2-34). A row is written once at the start and finished once;
 * unlike the event tables it is not append-only. `conflicts` keeps what the run
 * could not apply (`{ code, objectNo, aid, detail }`) and never a contact field.
 */
export const bmaSyncRuns = pgTable(
  'bma_sync_runs',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    startedAt: timestamp('started_at', timestampOptions).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', timestampOptions),
    status: text('status').notNull().default('RUNNING'),
    total: integer('total').notNull().default(0),
    created: integer('created').notNull().default(0),
    updated: integer('updated').notNull().default(0),
    unchanged: integer('unchanged').notNull().default(0),
    deactivated: integer('deactivated').notNull().default(0),
    conflicts: jsonb('conflicts').notNull().default([]),
    errorCode: text('error_code'),
  },
  (table) => [
    check(
      'bma_sync_runs_status_check',
      sql`${table.status} IN (${checkList(BMA_SYNC_RUN_STATUSES)})`,
    ),
    index('bma_sync_runs_started_at_idx').on(table.startedAt),
  ],
)

/** Run status of a host update (`specs/18-self-update.md` §18.4). */
export const UPDATE_RUN_STATUSES = ['RUNNING', 'SUCCESS', 'PARTIAL', 'FAILED'] as const

/**
 * One run of the host update: `git pull` → `docker compose up -d --build` →
 * image prune (`specs/18-self-update.md` §18.4, ADR-0006). The row is the
 * history the administration shows; the update agent reports the result, the
 * API stores it. `agentRunId` is the id of the agent run, so a `RUNNING` row
 * can be reconciled after the restart of the API. `errorDetail` is the bounded,
 * already redacted output tail of the failing step (WP-M2-69) — never a secret,
 * never a full log.
 */
export const updateRuns = pgTable(
  'update_runs',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    startedAt: timestamp('started_at', timestampOptions).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', timestampOptions),
    status: text('status').notNull().default('RUNNING'),
    beforeVersion: text('before_version'),
    afterVersion: text('after_version'),
    errorCode: text('error_code'),
    errorDetail: text('error_detail'),
    agentRunId: text('agent_run_id'),
  },
  (table) => [
    check('update_runs_status_check', sql`${table.status} IN (${checkList(UPDATE_RUN_STATUSES)})`),
    index('update_runs_started_at_idx').on(table.startedAt),
  ],
)

/** Actor kinds of on-call events (`specs/04-oncall.md` §4a.4, §4a.5). */
export const ONCALL_EVENT_ACTOR_KINDS = ['user', 'system'] as const

/** Shift states of the on-call state machine (`specs/04-oncall.md` §4a.3). */
export const ONCALL_SHIFT_STATES = [
  'UNFILLED',
  'DRAFT',
  'PLANNED',
  'CONFIRMED',
  'DECLINED',
  'SWAP_REQUESTED',
] as const

/** Swap request statuses (`specs/04-oncall.md` §4a.5). */
export const ONCALL_SWAP_STATES = [
  'PENDING',
  'ACCEPTED',
  'APPROVED',
  'DECLINED',
  'CANCELLED',
  'EXPIRED',
] as const

/**
 * One on-call calendar (`specs/04-oncall.md` §4a.2). An optional `group_id`
 * defines membership: a pool without a group uses every active user holding
 * the `oncall` role. A pool name is unique case-insensitively.
 */
export const oncallPools = pgTable(
  'oncall_pools',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    name: text('name').notNull(),
    /** NULL: every active `oncall` user is eligible for this pool. */
    groupId: uuid('group_id').references(() => groups.id, { onDelete: 'set null' }),
    active: boolean('active').notNull().default(true),
    /** The colour of the pool in the readiness calendar, `#rrggbb` (WP-M54-04); NULL: none. */
    color: text('color'),
    /**
     * The duty plan of this pool (`specs/04-oncall.md` §4a.3.2, §4a.3.3): the
     * duty blocks of ADR-0040 — or the day windows of ADR-0035 for a pool of
     * an older version — or none for the continuous plan.
     */
    weeklyWindows: jsonb('weekly_windows')
      .$type<OncallWindow[] | OncallBlockInput[]>()
      .notNull()
      .default([]),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('oncall_pools_name_key').on(sql`lower(${table.name})`),
    check(
      'oncall_pools_name_trimmed_length_check',
      sql`TRIM(${table.name}) = ${table.name} AND LENGTH(${table.name}) BETWEEN 1 AND 100`,
    ),
  ],
)

/**
 * Shifts of one pool, generated from local wall-clock weeks
 * (`specs/04-oncall.md` §4a.3 / §4a.3.1). `ends_at > starts_at`, one slot per
 * `(pool_id, starts_at)`, range index over `(pool_id, starts_at, ends_at)`.
 */
export const oncallShifts = pgTable(
  'oncall_shifts',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    poolId: uuid('pool_id')
      .notNull()
      .references(() => oncallPools.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    state: text('state').notNull().default('UNFILLED'),
    startsAt: timestamp('starts_at', timestampOptions).notNull(),
    endsAt: timestamp('ends_at', timestampOptions).notNull(),
    /**
     * The pattern of a duty block (`specs/04-oncall.md` §4a.3.3, ADR-0040):
     * the covered weekdays (`0` = Sunday, comma separated) with the daily
     * window of the block. Without a pattern the shift covers its whole span —
     * the continuous plan of ADR-0011 and the day windows of ADR-0035.
     */
    weekdays: text('weekdays'),
    /**
     * The number of the shift among the shifts of its pool with the same start
     * and end (WP-M53-09): parallel shifts of one pool are 0, 1, ….
     */
    slot: smallint('slot').notNull().default(0),
    /**
     * Every block of the duty plan as the pattern of a weekly shift
     * (ADR-0080): the covered weekdays with the daily window per block. Null for
     * a shift of an older version, which keeps its single pattern above.
     */
    patternBlocks: jsonb('pattern_blocks').$type<OncallBlockPattern[] | null>(),
    dailyStart: text('daily_start'),
    dailyEnd: text('daily_end'),
    /**
     * The offer of the shift to its pool (`specs/04-oncall.md` §4a.11.1,
     * ADR-0078): set while the shift waits for a member to claim it.
     */
    offeredAt: timestamp('offered_at', timestampOptions),
    offeredByUserId: uuid('offered_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    /** The user group the shift is offered to; null: the pool (WP-M53-08). */
    offeredGroupId: uuid('offered_group_id').references(() => groups.id, {
      onDelete: 'set null',
    }),
    confirmedAt: timestamp('confirmed_at', timestampOptions),
    declinedAt: timestamp('declined_at', timestampOptions),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('oncall_shifts_pool_id_starts_at_ends_at_idx').on(
      table.poolId,
      table.startsAt,
      table.endsAt,
    ),
    // Parallel shifts of one pool (WP-M53-09): the slot numbers the shifts of
    // the same start and end.
    uniqueIndex('oncall_shifts_pool_id_starts_at_ends_at_slot_key').on(
      table.poolId,
      table.startsAt,
      table.endsAt,
      table.slot,
    ),
    check('oncall_shifts_state_check', sql`${table.state} IN (${checkList(ONCALL_SHIFT_STATES)})`),
    check('oncall_shifts_ends_at_after_starts_at_check', sql`${table.endsAt} > ${table.startsAt}`),
  ],
)

/**
 * The comments of a shift (`specs/04-oncall.md` §4a.11.3, ADR-0078):
 * append-only, from the planning on. `mentions` names the users a comment
 * notifies; without a mention nobody is notified. The trigger of migration
 * `0078` lets only the cascades of the foreign keys change a row.
 */
export const oncallShiftComments = pgTable(
  'oncall_shift_comments',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    shiftId: uuid('shift_id')
      .notNull()
      .references(() => oncallShifts.id, { onDelete: 'cascade' }),
    authorUserId: uuid('author_user_id').references(() => users.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    mentions: uuid('mentions')
      .array()
      .notNull()
      .default(sql`'{}'`),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('oncall_shift_comments_shift_id_created_at_idx').on(table.shiftId, table.createdAt),
    check(
      'oncall_shift_comments_body_length_check',
      sql`LENGTH(${table.body}) BETWEEN 1 AND 2000 AND TRIM(${table.body}) = ${table.body}`,
    ),
  ],
)

/** The lead units and priorities of the personal reminder (§4a.11.4, ADR-0078). */
export const ONCALL_REMINDER_UNITS = ['hours', 'days'] as const
export const ONCALL_REMINDER_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const

/**
 * The personal reminder of a user before his shifts (`specs/04-oncall.md`
 * §4a.11.4, ADR-0078): on or off, how long before, how loud.
 */
export const oncallReminderPreferences = pgTable(
  'oncall_reminder_preferences',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    enabled: boolean('enabled').notNull().default(false),
    leadAmount: integer('lead_amount').notNull().default(1),
    leadUnit: text('lead_unit').notNull().default('days'),
    priority: text('priority').notNull().default('normal'),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    check(
      'oncall_reminder_preferences_lead_amount_check',
      sql`${table.leadAmount} BETWEEN 1 AND 99`,
    ),
    check(
      'oncall_reminder_preferences_lead_unit_check',
      sql`${table.leadUnit} IN (${checkList(ONCALL_REMINDER_UNITS)})`,
    ),
    check(
      'oncall_reminder_preferences_priority_check',
      sql`${table.priority} IN (${checkList(ONCALL_REMINDER_PRIORITIES)})`,
    ),
  ],
)

/** The personal reminders already sent: one per shift and user (§4a.11.4). */
export const oncallShiftRemindersSent = pgTable(
  'oncall_shift_reminders_sent',
  {
    shiftId: uuid('shift_id')
      .notNull()
      .references(() => oncallShifts.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sentAt: timestamp('sent_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ name: 'oncall_shift_reminders_sent_pk', columns: [table.shiftId, table.userId] }),
  ],
)

/**
 * Swap requests for one shift; at most one `PENDING` request per shift
 * (`specs/04-oncall.md` §4a.5).
 */
export const oncallSwapRequests = pgTable(
  'oncall_swap_requests',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    shiftId: uuid('shift_id')
      .notNull()
      .references(() => oncallShifts.id, { onDelete: 'cascade' }),
    requestedByUserId: uuid('requested_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    targetUserId: uuid('target_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    status: text('status').notNull().default('PENDING'),
    acceptedByUserId: uuid('accepted_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    acceptedAt: timestamp('accepted_at', timestampOptions),
    approvedByUserId: uuid('approved_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    approvedAt: timestamp('approved_at', timestampOptions),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('oncall_swap_requests_shift_id_idx').on(table.shiftId),
    uniqueIndex('oncall_swap_requests_one_pending_per_shift')
      .on(table.shiftId)
      .where(sql`${table.status} = 'PENDING'`),
    check(
      'oncall_swap_requests_status_check',
      sql`${table.status} IN (${checkList(ONCALL_SWAP_STATES)})`,
    ),
  ],
)

/**
 * Append-only audit trail of on-call actions (`specs/04-oncall.md` §4a.4,
 * §4a.5, `PLAN.md` §15 Audit). `client_uuid` makes confirm/decline replays
 * idempotent. UPDATE and direct DELETE are blocked by the
 * `oncall_event_append_only` trigger of migration 0020; only the `ON DELETE
 * CASCADE` of a shift removes its events.
 */
export const oncallEvents = pgTable(
  'oncall_events',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    shiftId: uuid('shift_id')
      .notNull()
      .references(() => oncallShifts.id, { onDelete: 'cascade' }),
    actorKind: text('actor_kind').notNull(),
    /** NULL for `system` actors. */
    actorUserId: uuid('actor_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    payload: jsonb('payload').notNull().default({}),
    /** Idempotency key for confirm/decline replays; NULL otherwise. */
    clientUuid: uuid('client_uuid'),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('oncall_events_shift_id_idx').on(table.shiftId),
    uniqueIndex('oncall_events_client_uuid_key').on(table.clientUuid),
    check(
      'oncall_events_actor_kind_check',
      sql`${table.actorKind} IN (${checkList(ONCALL_EVENT_ACTOR_KINDS)})`,
    ),
  ],
)

/**
 * Festgestellte Fehler (WP-M11-02): ein von der Administration gepflegter
 * Katalog, der bei Ticket-Abschluss ausgewählt wird. Archiviert statt gelöscht:
 * `archived_at` entfernt einen Key aus dem Close-Dialog, aber nicht aus
 * bestehenden Tickets.
 */
export const detectedErrors = pgTable(
  'detected_errors',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    key: text('key').notNull().unique(),
    labelDe: text('label_de').notNull(),
    labelEn: text('label_en').notNull(),
    archivedAt: timestamp('archived_at', timestampOptions),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [index('detected_errors_key_idx').on(table.key)],
)

/**
 * The escalation configuration (`specs/07-escalation.md` §7.6, ADR-0017).
 *
 * The stages are the milestones of the ticket workflow; a stage is a row with
 * a free key, a predecessor and the events that reach it (ADR-0023). The rules
 * carry the waiting deadline per priority, the condition and their actions.
 * The firing log makes a rule fire exactly once per ticket, rule and threshold.
 */
export const escalationStages = pgTable(
  'escalation_stages',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    /** The workflow milestone; the key is the identity of the stage. */
    key: text('key').notNull(),
    /** One display name per locale (`de`, `en`). */
    names: jsonb('names').notNull().default({}),
    position: integer('position').notNull().default(0),
    active: boolean('active').notNull().default(true),
    /** The stage whose completion starts this stage's clock; NULL is the report. */
    predecessor: text('predecessor'),
    /** The workflow event keys that reach this stage. */
    reachedBy: jsonb('reached_by').$type<string[]>().notNull().default([]),
    /** The symbol of the stage: a Lucide icon name, NULL is none. */
    icon: text('icon'),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('escalation_stages_key_key').on(table.key),
    index('escalation_stages_position_idx').on(table.position),
    index('escalation_stages_predecessor_idx').on(table.predecessor),
  ],
)

/**
 * One waiting deadline with its condition and its actions. A rule with a
 * `reference` and `minutes` waits for a milestone; a rule with a `percent`
 * waits for the deadline of the ticket and belongs to no stage.
 */
export const escalationRules = pgTable(
  'escalation_rules',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    key: text('key').notNull(),
    /** The stage of the rule; NULL for a deadline rule. */
    stageKey: text('stage_key').references(() => escalationStages.key, {
      onDelete: 'cascade',
    }),
    /**
     * The condition tree of the shared contract; the waiting clock of the rule
     * is its `timer_expired` leaf (ADR-0064) — the columns `reference`,
     * `minutes` and `percent` fell with `0069_escalation_rule_timer.sql`.
     */
    condition: jsonb('condition').notNull().default({ all: [] }),
    position: integer('position').notNull().default(0),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('escalation_rules_key_key').on(table.key),
    // A stage has exactly one rule (WP-M52-04); a deadline rule has no stage.
    uniqueIndex('escalation_rules_stage_key_unique')
      .on(table.stageKey)
      .where(sql`${table.stageKey} is not null`),
  ],
)

/** The actions of a rule: notify (channels), webhook (endpoints), history, status_change (`config.toStatus`, WP-M14-40). */
export const escalationActions = pgTable(
  'escalation_actions',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    /** The key of the action inside its rule. */
    key: text('key').notNull(),
    ruleKey: text('rule_key')
      .notNull()
      .references(() => escalationRules.key, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    /** The configuration of the action, per its type. */
    config: jsonb('config').notNull().default({}),
    /** The condition of the action; an empty condition always matches. */
    condition: jsonb('condition').notNull().default({ all: [] }),
    position: integer('position').notNull().default(0),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('escalation_actions_rule_key_key').on(table.ruleKey, table.key),
    index('escalation_actions_rule_key_idx').on(table.ruleKey),
    check(
      'escalation_actions_type_check',
      sql`${table.type} IN ('notify','webhook','history','status_change','offer','assign','notify_reporter','readiness_note','capture_text','request_location')`,
    ),
  ],
)

/**
 * The firing log of the escalation: the unique key over the ticket, the rule
 * and the threshold makes a rule fire exactly once, even when two scans run
 * in the same minute.
 */
export const escalationFirings = pgTable(
  'escalation_firings',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    ruleKey: text('rule_key').notNull(),
    stageKey: text('stage_key'),
    thresholdAt: timestamp('threshold_at', timestampOptions).notNull(),
    firedAt: timestamp('fired_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('escalation_firings_ticket_rule_threshold_key').on(
      table.ticketId,
      table.ruleKey,
      table.thresholdAt,
    ),
    index('escalation_firings_ticket_id_idx').on(table.ticketId),
    index('escalation_firings_rule_key_idx').on(table.ruleKey),
  ],
)

/**
 * A configurable ticket status of the installation (`specs/07-escalation.md`
 * §7.1, WP-M14-35). The status of a ticket is stored as a text key on
 * `tickets.status`; this table holds the display names, colors and flags that
 * the administration maintains.
 */
export const ticketStatuses = pgTable(
  'ticket_statuses',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    /** The machine-readable identity of the status (e. g. `NEW`, `CLOSED`). */
    key: text('key').notNull(),
    /** One display name per locale (`de`, `en`). */
    names: jsonb('names').notNull().default({}),
    /** The colour of the status badge, `#rrggbb` (WP-M66-01: shown everywhere). */
    color: text('color').notNull().default('#6b7280'),
    /** Order of the status in lists. */
    position: integer('position').notNull().default(0),
    /** Inactive statuses are hidden from the UI. */
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ticket_statuses_key_key').on(table.key),
    index('ticket_statuses_position_idx').on(table.position),
    check('ticket_statuses_key_format_check', sql`${table.key} ~ '^[A-Z][A-Z0-9_]{0,39}$'`),
  ],
)

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Session = typeof sessions.$inferSelect
export type Group = typeof groups.$inferSelect
export type UserGroup = typeof userGroups.$inferSelect
/**
 * The audit log of the installation (ADR-0075): who did what, when. Ids are
 * UUID v7, so the id order is the time order and doubles as the page cursor.
 * `actor_id` has no foreign key on purpose: the log outlives a deleted user.
 */
export const appLogs = pgTable(
  'app_logs',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
    level: text('level').notNull(),
    source: text('source').notNull(),
    action: text('action').notNull(),
    method: text('method'),
    path: text('path'),
    status: integer('status'),
    durationMs: integer('duration_ms'),
    actorId: uuid('actor_id'),
    code: text('code'),
    requestId: text('request_id'),
    details: jsonb('details')
      .notNull()
      .default(sql`'{}'::jsonb`),
  },
  (table) => [
    index('app_logs_created_at_idx').on(table.createdAt),
    index('app_logs_actor_idx').on(table.actorId, table.createdAt),
    index('app_logs_level_idx').on(table.level, table.createdAt),
    check('app_logs_level_check', sql`${table.level} in ('error', 'warn', 'info', 'debug')`),
  ],
)

export type AppLog = typeof appLogs.$inferSelect
export type NewAppLog = typeof appLogs.$inferInsert

export type Setting = typeof settings.$inferSelect
export type Role = typeof roles.$inferSelect
export type Permission = typeof permissions.$inferSelect
export type RolePermission = typeof rolePermissions.$inferSelect
export type UserRole = typeof userRoles.$inferSelect
export type UserPermission = typeof userPermissions.$inferSelect
export type MaintenanceObject = typeof objects.$inferSelect
export type NewMaintenanceObject = typeof objects.$inferInsert
export type TextTemplate = typeof textTemplates.$inferSelect
export type TextTemplateTranslation = typeof textTemplateTranslations.$inferSelect
export type Ticket = typeof tickets.$inferSelect
export type NewTicket = typeof tickets.$inferInsert
export type TicketEvent = typeof ticketEvents.$inferSelect
export type NewTicketEvent = typeof ticketEvents.$inferInsert
export type TicketPhoto = typeof ticketPhotos.$inferSelect
export type NewTicketPhoto = typeof ticketPhotos.$inferInsert
export type TicketAttachment = typeof ticketAttachments.$inferSelect
export type TicketPurge = typeof ticketPurges.$inferSelect
export type NewTicketPurge = typeof ticketPurges.$inferInsert
export type InternalActionReceipt = typeof internalActionReceipts.$inferSelect
export type NewInternalActionReceipt = typeof internalActionReceipts.$inferInsert
export type NotificationChannelRow = typeof notificationChannels.$inferSelect
export type NewNotificationChannelRow = typeof notificationChannels.$inferInsert
export type PushSubscription = typeof pushSubscriptions.$inferSelect
export type NewPushSubscription = typeof pushSubscriptions.$inferInsert
export type OutboxRow = typeof outbox.$inferSelect
export type NewOutboxRow = typeof outbox.$inferInsert
export type OutboxStatus = (typeof OUTBOX_STATUSES)[number]
/**
 * The anonymous proof of a consent choice (ADR-0084 §5, WP-M58-04; Art. 7(1)
 * GDPR). One row per choice: the version of the service register, the language
 * and the choice per service — **no IP address, no user id, no device id**, so
 * the row identifies nobody. The `privacy-retention` job deletes it after
 * `CONSENT_EVENT_RETENTION_MONTHS`.
 */
export const consentEvents = pgTable(
  'consent_events',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    registerVersion: integer('register_version').notNull(),
    lang: text('lang').notNull(),
    choices: jsonb('choices').$type<Record<string, boolean>>().notNull(),
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [index('consent_events_created_at_idx').on(table.createdAt)],
)

export type ConsentEvent = typeof consentEvents.$inferSelect
export type ReportThrottle = typeof reportThrottle.$inferSelect
export type NewReportThrottle = typeof reportThrottle.$inferInsert
export type BmaSyncRun = typeof bmaSyncRuns.$inferSelect
export type NewBmaSyncRun = typeof bmaSyncRuns.$inferInsert
export type BmaSyncRunStatus = (typeof BMA_SYNC_RUN_STATUSES)[number]
export type UpdateRun = typeof updateRuns.$inferSelect
export type NewUpdateRun = typeof updateRuns.$inferInsert
export type UpdateRunStatus = (typeof UPDATE_RUN_STATUSES)[number]
export type TicketNoCounter = typeof ticketNoCounter.$inferSelect
export type TicketStatus = (typeof TICKET_STATUSES)[number]
export type TicketPriority = (typeof TICKET_PRIORITIES)[number]
export type TicketSource = (typeof TICKET_SOURCES)[number]
export type TicketEventActorKind = (typeof TICKET_EVENT_ACTOR_KINDS)[number]
export type OnCallPool = typeof oncallPools.$inferSelect
export type NewOnCallPool = typeof oncallPools.$inferInsert
export type OnCallShift = typeof oncallShifts.$inferSelect
export type NewOnCallShift = typeof oncallShifts.$inferInsert
export type OnCallShiftState = (typeof ONCALL_SHIFT_STATES)[number]
export type OnCallSwapRequest = typeof oncallSwapRequests.$inferSelect
export type NewOnCallSwapRequest = typeof oncallSwapRequests.$inferInsert
export type OnCallSwapState = (typeof ONCALL_SWAP_STATES)[number]
export type OnCallEvent = typeof oncallEvents.$inferSelect
export type NewOnCallEvent = typeof oncallEvents.$inferInsert
export type OnCallEventActorKind = (typeof ONCALL_EVENT_ACTOR_KINDS)[number]
export type DetectedError = typeof detectedErrors.$inferSelect
export type NewDetectedError = typeof detectedErrors.$inferInsert
export type EscalationStage = typeof escalationStages.$inferSelect
export type NewEscalationStage = typeof escalationStages.$inferInsert
export type EscalationRule = typeof escalationRules.$inferSelect
export type NewEscalationRule = typeof escalationRules.$inferInsert
export type EscalationAction = typeof escalationActions.$inferSelect
export type NewEscalationAction = typeof escalationActions.$inferInsert
export type EscalationFiring = typeof escalationFirings.$inferSelect
export type NewEscalationFiring = typeof escalationFirings.$inferInsert
export type NotificationAccount = typeof notificationAccounts.$inferSelect
export type NewNotificationAccount = typeof notificationAccounts.$inferInsert
export type TicketStatusRow = typeof ticketStatuses.$inferSelect
export type NewTicketStatusRow = typeof ticketStatuses.$inferInsert

/**
 * The request for a position (`specs/20-location-sharing.md` §20.4, ADR-0089):
 * the request of the workflow that asks a colleague for his position. The
 * colleague decides — a row is a **request**, never a position; the position
 * itself lives in `locations`.
 *
 * The states are `pending`, `accepted`, `declined` and `expired`. The deadline
 * of the request is `expires_at`; an expired request is derived from it and
 * written by the service that reads it (§20.5).
 */
export const LOCATION_REQUEST_STATUSES = ['pending', 'accepted', 'declined', 'expired'] as const

export const locationRequests = pgTable(
  'location_requests',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    /** The ticket of the request. */
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    /** The rule that asked (§20.2). */
    ruleKey: text('rule_key').notNull(),
    /** The action that asked (§20.2). */
    actionKey: text('action_key').notNull(),
    /** The colleague who is asked (§20.2). */
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /**
     * The colleague of the office who pressed the stage — empty for the minute
     * scan of the escalation, which knows no reader (§20.4).
     */
    requestedByUserId: uuid('requested_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    status: text('status').notNull().default('pending'),
    /**
     * The way the position is shared (§20.2, WP-M71-08): `static` once as a
     * fixed point, `track` as a course for `minutes`.
     */
    mode: text('mode').notNull().default('static'),
    /** The length of the course in minutes — empty for a fixed point (§20.2). */
    minutes: integer('minutes'),
    /** The deadline of the request (§20.4). */
    expiresAt: timestamp('expires_at', timestampOptions).notNull(),
    /** The time of the answer — empty while the request waits. */
    answeredAt: timestamp('answered_at', timestampOptions),
    /** The time of the request. */
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('location_requests_ticket_id_idx').on(table.ticketId),
    index('location_requests_user_id_idx').on(table.userId),
    index('location_requests_status_idx').on(table.status),
    // One **open** request per colleague and ticket: a rule that fires twice
    // writes no second one (§20.2).
    uniqueIndex('location_requests_open_ticket_user_key')
      .on(table.ticketId, table.userId)
      .where(sql`${table.status} = 'pending'`),
    check(
      'location_requests_status_check',
      sql`${table.status} IN (${checkList(LOCATION_REQUEST_STATUSES)})`,
    ),
    check('location_requests_mode_check', sql`${table.mode} IN ('static', 'track')`),
  ],
)

/**
 * The position of a colleague (`specs/20-location-sharing.md` §20.4, ADR-0089):
 * the snapshot the colleague shared after his tap — never a track (§20.1).
 *
 * The rows are append-only: a second answer to the same request is a new row
 * and the newest one is shown. The position belongs to the ticket and to
 * nothing else — never to the exports, the statistics or the messages
 * (§20.10).
 */
export const locations = pgTable(
  'locations',
  {
    id: uuid('id').primaryKey().default(uuidDefault),
    /** The ticket the position belongs to. */
    ticketId: uuid('ticket_id')
      .notNull()
      .references(() => tickets.id, { onDelete: 'cascade' }),
    /** The request the position answers — empty for a position of a comment (§20.4). */
    requestId: uuid('request_id').references(() => locationRequests.id, {
      onDelete: 'set null',
    }),
    /** The colleague who shared his position. */
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    /** The accuracy in metres the browser reported — empty when it reported none. */
    accuracyM: doublePrecision('accuracy_m'),
    /**
     * The end of the course (§20.4, WP-M71-08) — empty for a fixed point, which
     * stays visible until the deadline of the deletion.
     */
    visibleUntil: timestamp('visible_until', timestampOptions),
    /** The time the browser read the position. */
    capturedAt: timestamp('captured_at', timestampOptions).notNull(),
    /** The time the server received the position. */
    createdAt: timestamp('created_at', timestampOptions).notNull().defaultNow(),
  },
  (table) => [
    index('locations_ticket_id_idx').on(table.ticketId),
    index('locations_request_id_idx').on(table.requestId),
    index('locations_user_id_idx').on(table.userId),
  ],
)

export type LocationRequest = typeof locationRequests.$inferSelect
export type NewLocationRequest = typeof locationRequests.$inferInsert
export type Location = typeof locations.$inferSelect
export type NewLocation = typeof locations.$inferInsert
export type LocationRequestStatus = (typeof LOCATION_REQUEST_STATUSES)[number]

/**
 * The reserved object standing in for tickets without an object (ADR-0042):
 * customers without a contract of the installation get a ticket with this
 * object and a free description in `tickets.object_info_text`. The row is
 * seeded by migration `0054_ticket_without_object.sql` with a fixed UUID so
 * the offline outbox can replay the same object id on every client.
 */
export const WITHOUT_OBJECT_OBJECT_ID = '00000000-0000-4000-8000-000000000001' as const
export const WITHOUT_OBJECT_OBJECT_NO = 'OHNE-OBJEKT' as const
