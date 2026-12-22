# StörDesk — Implementation Plan

Status: binding working plan · Version: 2.0 · Audience: coding agents and developers

This file is the single entry point for the project. It replaces the raw
`PFLICHTENHEFT.md` that was never committed. Detailed slices live in `specs/`;
implementation units live in `work-packages/`.

## 0. Reading order and source of truth

Every agent reads, in this order:

1. `PLAN.md` — scope, stack, phases, current state, open decisions.
2. `specs/README.md` and the spec chapter referenced by the current work package.
3. `work-packages/README.md` and the current work package.
4. `docs/REPO-MAP.md` — where the code lives.
5. `docs/DECISIONS.md` — accepted architecture decisions.

Rules:

- Implementation happens only inside a work package (WP).
- One WP = one model run = one commit.
- A WP reads only the files and spec sections named in the WP.
- If a WP exceeds the limits of its profile (§17) — more than 4 source files
  and 30k tokens of context for `ctx-128k`, more than 10 source files and 100k
  tokens of context for `ctx-256k` — stop and split it before writing code.
- If the plan is ambiguous, add an ADR or ask; do not invent requirements.

## 1. Product scope

StörDesk is a malfunction desk for buildings and technical safety systems
(fire alarm, nurse call, smoke vent, burglar alarm, voice alarm, others).

Customers and staff report malfunctions in seconds via QR code or an internal
form. The office creates the external work order (AA/SA number), the on-call
technician accepts, acknowledges and documents the fix. The system measures
response times, frequencies and deadline compliance. An on-call calendar decides
who is notified first.

In scope:

- installable, offline-capable PWA for reporters and internal users,
- ticket workflow with immutable audit trail,
- objects and systems with QR codes and printable stickers,
- on-call calendar with confirmations and swaps,
- 72-hour timeline, escalation rules and pg-boss jobs,
- notifications through external systems only,
- dashboard, statistics, CSV export and REST API.

Out of scope for phase 1:

- billing, time tracking, stock or warehouse management,
- native apps,
- replacing the external work-order system (only the AA/SA number is stored),
- emergency dispatch or alarm transmission.

## 2. Emergency notice

StörDesk accepts malfunction reports only. It is never an emergency call path.

The notice on the report form and on every printed QR sticker is exactly:

> **Bei Brand oder Gefahr: Notruf 112. Dieses Formular ersetzt keinen Notruf.**

The notice is multilingual through i18n. The German text above is the reference;
the English text must carry the same meaning. No other emergency number is part
of the product text.

## 3. Language and error contract

- Code, identifiers, comments, JSDoc, test names, commit messages, logs and
  developer documentation are English.
- User-facing text is multilingual: German is the default and reference locale,
  English must be complete.
- UI text is never hard-coded. Use i18n keys only.
- API and logs never contain translated text. Errors use `{ code, params }`.
- Seed data and standard text templates are localized resources, not German
  string literals in code.

### 3.1 i18n mechanics

- Web namespaces: `common`, `errors`, `validation`, `ticket`, `object`, `oncall`,
  `stats`, `settings`, `customer`.
- `de` is the default and the reference locale, `en` must be complete.
- No literal strings in JSX: the ESLint rule `i18next/no-literal-string` is active.
- A new namespace file must be registered in `apps/web/src/i18n/index.ts`,
  otherwise `npm run i18n:check` fails. That check also verifies de/en key parity
  and that every key referenced in `apps/web/src` exists.
- Server text goes through the shared `t()` of `packages/shared/src/i18n/t.ts`
  (`server.{de,en}.json`, `seed.{de,en}.json`); API errors and logs stay English.

## 4. Architecture and stack

| Area            | Decision                                                                                                  |
| --------------- | --------------------------------------------------------------------------------------------------------- |
| Language        | TypeScript strict everywhere                                                                              |
| Monorepo        | npm workspaces: `apps/web`, `apps/api`, `packages/shared`                                                 |
| Web             | React 19 + Vite + `vite-plugin-pwa` + Tailwind + TanStack Query + React Router                            |
| Offline storage | IndexedDB via Dexie                                                                                       |
| API             | Node.js 22 LTS, Fastify 5, Zod 4, Pino                                                                    |
| Database        | PostgreSQL 16, Drizzle ORM and `drizzle-kit`                                                              |
| Files           | Photos in the `/data/uploads` volume, metadata in PostgreSQL                                              |
| Auth            | Session cookie (httpOnly, SameSite=Lax), Argon2id password hashing                                        |
| Jobs            | `pg-boss` in PostgreSQL; no Redis                                                                         |
| Push            | Web Push with VAPID; external Matrix, Signal, ntfy, SMTP, Telegram                                        |
| Deployment      | Docker Compose: `db`, `api`, `web`, optional `backup`; migrations run inside the `api` container at start |
| Network         | internal `backend` network; only `web` publishes a host port, `api` and `db` stay unpublished             |
| Reverse proxy   | nginx in the web container; TLS is provided by an external proxy                                          |
| Tests           | Vitest for unit/integration, Playwright for E2E                                                           |

Binding technical choices for decisions that were still open:

- **Password hashing:** `@node-rs/argon2` (prebuilt binaries, works on Alpine).
  The alternative `argon2` is documented in `docs/DECISIONS.md` if the native
  build is preferred.
- **Time zones:** `date-fns-tz`. All timestamps are stored in UTC, displayed in
  `Europe/Berlin`; on-call slots are calculated in local time and stored as UTC.
- **QR stickers:** printable HTML view with `@media print` and A6/A4 page sizes.
  A real PDF download (`pdf-lib`) is optional and only added if needed.
- **OpenAPI:** `@fastify/swagger`, `@fastify/swagger-ui` and
  `fastify-type-provider-zod`.
- **Messengers:** integrations only. StörDesk never ships Matrix, Signal, ntfy,
  SMTP or Telegram containers.

### 4.1 Coding conventions

These are the project conventions a work package has to follow; the agent workflow
around them is in `AGENTS.md`.

- TypeScript strict, no `any` (ESLint warning), no untyped code. Web and API keep
  their own `tsconfig.json` because they need different `lib` sets.
- Code, identifiers, comments, JSDoc, test names, error and log messages, commit
  messages and developer documentation are English (§3); the repository
  documentation (README, `AGENTS.md`, `docs/`) is English too.
- Errors are `{ code, params }` — never translated text in a log or an API payload.
- Logging is Pino, structured, never PII in plain text.
- Money amounts: none. StörDesk tracks no amounts, no stock and no time
  (§1) — do not copy amount or stock patterns from other projects.
- IDs are UUIDs with UUID v7 as the database default, never sequential numbers
  (§6, ADR-0002).
- Timestamps are `timestamptz` in UTC; the server clock is authoritative (§15).
- User-facing web text only through i18n keys (§3.1).
- Tests: Vitest (one project per workspace) for unit/integration, Playwright for
  E2E.

## 5. Roles and permissions

`reporter_anon` is a public capability, not a database role. Authenticated users
have one of five roles:

| Role                | Purpose                                                                         |
| ------------------- | ------------------------------------------------------------------------------- |
| `reporter_internal` | Staff member; creates reports and sees own tickets                              |
| `office`            | Reviews tickets, sets AA/SA, assigns, offers, closes, maintains objects         |
| `oncall`            | Accepts, declines, acknowledges assigned or offered tickets; manages own shifts |
| `manager`           | Read access to everything, statistics, export, escalation oversight             |
| `admin`             | Users, roles, groups, settings, on-call planning, channels, API keys            |

Effective permissions are the union of role permissions minus explicit user
denials. Permission keys are constants in `packages/shared/src/permissions.ts`
and are validated by typecheck and tests.

Permission categories:

- `ticket.*`: read, create, review, assign, offer, claim, accept, decline,
  acknowledge, close, reopen, cancel, comment, photo.read, photo.write
- `object.*`: read, write, delete, regenerate_qr, import
- `oncall.*`: read, plan, confirm, swap, admin
- `user.*`, `role.*`, `settings.*`, `apikey.*`
- `stats.read`, `stats.export`, `notification.read`, `notification.write`,
  `notification.read_all` (the messages of other users; the key belongs to no
  default role, `specs/01-rbac.md` §3.3)

The full role-permission matrix is maintained in `specs/01-rbac.md`.

## 6. Data model

All domain tables use UUID v7 primary keys and UTC timestamps. Exceptions:
join tables use composite keys, `settings` uses `key`, and event tables are
append-only.

Core tables:

- `objects` — object number, name, address, contact, `qr_token`, `external_id`,
  active, notes
- `systems` — object reference, type (`BMA`, `LICHTRUF`, `RWA`, `EMA`,
  `SPRACHALARM`, `SONSTIGE`), label, optional own `qr_token`
- `contracts_refs` — optional object-level AA/SA default and service level
- `object_priority_overrides` — the priority of an object deviates from the
  standard (ADR-0029): the object reference and the deviation; the standard
  itself is the setting `ticket.default_priority`
- `tickets` — readable `ticket_no`, object/system, status, priority, title,
  description, `reported_at`, `received_at`, source, reporter data, work-order
  type/number, assignment data, response timestamps, `client_uuid`, flags,
  `parent_ticket_id`, `deadline_at`
- `ticket_events` — append-only audit log with actor, type, payload
- `ticket_photos` — file path, MIME type, size, dimensions, uploader
- `ticket_pauses` — wait reason, start/end, actor
- `text_templates` and `text_template_translations` — localized standard texts
- `escalation_stages`, `escalation_rules`, `escalation_actions` — the escalation
  configuration (ADR-0017, ADR-0023): the stages as a configurable chain
  (`key`, `predecessor` nullable, `reached_by` jsonb), the rules with their
  deadlines per priority and their conditions, the actions of a rule;
  `escalation_rules.stage_key` cascades onto the stage, so removing a stage
  removes its rules (migration `0037_escalation_stage_chain`)
- `escalation_firings` — the firing log of the escalation: unique over
  `(ticket_id, rule_key, threshold_at)`, so a rule fires once per threshold
- `ticket_statuses` — the statuses as configuration (ADR-0025, WP-M14-35): the status
  rows (`key`, `names` de/en, `color`, `position`, `active`; no „final“ flag — a ticket
  is finished with `CLOSED` or `CANCELLED`, WP-M68-02). The steps
  between the statuses are not stored: the workflow events set their status in code and
  the escalation stages set it by `status_change` (ADR-0041, `0053` drops the former
  `ticket_transitions` table)
- `users`, `groups`, `user_groups`, `sessions`, `api_keys`
  - `users.theme` — `auto` (follows `prefers-color-scheme`), `light` or `dark`
    (WP-M2-92)
  - `users.given_name` / `users.family_name` — sortable klarmname, `''` when unset,
    max. 64 characters, stored trimmed, indexed by `users_name_idx` over
    `lower(family_name), lower(given_name)`; the seed and the migration derive the
    family name from the e-mail local part (WP-M2-93)
- `notification_channels`, `push_subscriptions`, `outbox`
- `settings`
- `oncall_pools`, `oncall_shifts`, `oncall_swap_requests`, `oncall_events`
- `old_qr_tokens` — redirects for regenerated QR codes

Required fields beyond the raw specification:

- `tickets.reviewed_by_user_id`, `tickets.review_started_at`
- `tickets.offered_to_user_id`, `tickets.offer_escalated_at`
- `tickets.status_token` for the public status page
- `tickets.ticket_no` generated by a concurrency-safe counter that carries no
  calendar year (ADR-0027: `ST-0001`, one global counter row, a customer must not
  infer the frequency of the disturbances from the number the customer sees)
- `ticket_pauses` for the 72-hour timeline
- `ticket_events` and `oncall_events` protected against UPDATE/DELETE by trigger

Indexes at minimum:

- `tickets(object_id, reported_at)`
- `tickets(status)`
- `tickets(assigned_user_id, status)`
- `tickets(client_uuid)` unique
- `objects(object_no)` unique, `objects(qr_token)` unique
- `oncall_shifts(pool_id, start_at, end_at)`

### 6.1 Data model lessons

- **No stock logic.** StörDesk manages no stock and no amounts (§1); an import or
  sync never changes a stock-like quantity.
- **Changes stay traceable.** Event tables are append-only: a correction is a new
  event, never an edit of an old one, and a database trigger blocks `UPDATE` and
  `DELETE` on `ticket_events` and `oncall_events` (§15 Audit).
- **Quarantine.** Import or sync errors that cannot be resolved automatically are
  isolated as quarantine rows and never block the processing of the remaining rows
  (§11 CSV import, §10 spam and duplicate handling).

## 7. Ticket workflow

Status values are English in code, database and API; German and English labels
come from i18n.

`NEW` → `IN_REVIEW` → `WORK_ORDER_CREATED` → (`OFFERED` | `ASSIGNED`) →
`ACCEPTED` → `ACKNOWLEDGED` → `CLOSED`

Additional status: `CANCELLED`.

`DECLINED` is an event, not a persisted status. A decline returns the ticket to
the previous distribution step.

Rules:

1. **Create:** QR or internal form creates `NEW` and a `created` event.
   Notification to `office`. The internal form may choose the reserved object
   „Ohne Objekt" (`OHNE-OBJEKT`): the ticket then has no object of the
   installation, stores the free data of the foreign object in
   `object_info_text` and gets priority `low` through the priority deviation of
   that object (ADR-0042).
2. **Review:** office sets `IN_REVIEW` and `reviewed_by_user_id`. Other office
   users see who is working on it.
3. **Work order:** office enters AA/SA type and number. Mandatory before the
   next step. Event `work_order_set`.
4. **Distribution:** office can assign directly, offer to the on-call person or
   group, or technicians can claim from the pool.
   - `ASSIGNED` for a direct assignment.
   - `OFFERED` for an offer. The current on-call person is notified first; after
     the configured timeout the whole group is notified.
   - Claiming is atomic: `UPDATE ... WHERE status = 'OFFERED'`; the loser gets a
     conflict response.
5. **Accept:** technician accepts; set `accepted_at` and `first_response_at`.
6. **Decline:** reason is mandatory (min. 5 characters). Event `declined` with
   reason. Ticket returns to `OFFERED` or `WORK_ORDER_CREATED`.
7. **Acknowledge:** technician enters a mandatory note, optional photos and a
   result (`fixed`, `partially_fixed`, `follow_up_required`, `no_fault_found`).
   Set `acknowledged_at`; timeline stops.
8. **Close:** office closes; set `closed_at`.
9. **Reopen:** office or manager reopens with a reason; event `reopened`.
10. **Cancel:** office or admin cancels with a reason; event `cancelled`.

All workflow events run through `transitionTicket(ticketId, event, actor, payload)`.
The event sets its target status (`WORKFLOW_EVENT_STATUS` in `tickets/workflow.ts`)
and writes the event in the same database transaction. There is no check of the
previous status (ADR-0041); the history records every change.

Critical priority shortens deadlines and triggers immediate escalation.

## 8. On-call calendar

Admins plan shifts per pool. Technicians confirm, decline or request a swap.
The calendar decides who is notified first when a ticket is offered.

Defaults:

| Setting                               | Default          |
| ------------------------------------- | ---------------- |
| `oncall.week_start_weekday`           | Monday (1)       |
| `oncall.start_time`                   | 07:00 local time |
| `oncall.duration_days`                | 7                |
| `oncall.swap_requires_admin_approval` | true             |
| `oncall.escalate_to_group_after_min`  | 10               |
| `oncall.reminder_unconfirmed_h`       | 24               |
| `oncall.unfilled_warning_days`        | 14               |

Slots are calculated in `Europe/Berlin` local time, not as fixed 168-hour
blocks, so DST changes remain correct. Start and end are stored as UTC.

**Duty windows (WP-M15-01 … WP-M15-05, WP-M15-07, ADR-0035).** The plan of a
readiness pool has two shapes. The **continuous plan** is the one above: a
global week start, a start time and a duration in days — one shift covers
`duration_days` days. The **window plan** describes the duty of every weekday
on its own and lives on the pool (`oncall_pools.weekly_windows`): one window per
weekday with a start and an end in `Europe/Berlin` (the office: Monday to
Thursday 07:30–17:00, Friday 07:00–12:00). Every pool carries its own windows,
so „Verwaltung" and „Servicetechniker" keep different duty times. A stored pool
window makes the window plan the plan for that pool; without a window the pool
uses the continuous plan. Every window is a shift of its own — state,
technician, confirmation, swap and iCal entry — and outside the windows there is
no on-call person, so the offer of a ticket goes to the group.

**Duty blocks (WP-M20-01 … WP-M20-08, ADR-0040).** A **duty block** replaces
the one-day window as the unit of the plan: a block spans consecutive weekdays
with a daily start and end, and it is one shift per week. The office plan is
therefore two shifts a week (Monday to Thursday 07:00–17:00, Friday
07:00–12:00) instead of five, and the technician confirms a block once. The
block stores its pattern (`weekdays`, `daily_start`, `daily_end`); the coupling
and the personal iCal feed read it.

**The normalisation of the plan (WP-M21-01 … WP-M21-04, ADR-0044).** The plan
of a pool is normalised: blocks with the same daily window on consecutive
weekdays become one block, the weekdays in between must not be covered by
another block, and a plan that covers a weekday twice with different windows
stays as it is. The normalisation happens where the plan is read and written —
the answer of the pool list, the plan of the generator and the stored plan of a
pool — so a pool whose plan was written in the older form (one entry per
weekday) shows its plan as blocks and creates one shift per block per week.
The shifts of the older plan stay until the admin deletes them (§4a.9).

Shift states: `DRAFT` → `PLANNED` → `CONFIRMED` | `DECLINED` |
`SWAP_REQUESTED`; a slot without a technician is `UNFILLED`. The technician can
also accept an assigned `DRAFT` readiness — the acceptance publishes it (ADR-0021).

Swap rules:

- A technician can ask one colleague or the whole pool.
- The first acceptance wins atomically.
- With admin approval enabled, the slot changes only after approval.
- The original technician remains responsible until approval.
- A confirmed shift can be swapped until it starts; after that only an admin can
  reassign it (partial handover is phase 2).

Ticket coupling:

- The current on-call person is the technician of the confirmed shift covering
  now. A merely planned shift also counts, but the admin receives a warning.
- Offers go to the on-call person first. After the timeout or a decline they go
  to the group.
- Without an on-call person, the offer goes to the group immediately and the
  admin is warned.
- Readiness notifications (ADR-0021, WP-M14-27 … WP-M14-32): allocating a
  technician enqueues `oncall.assigned`, an open swap enqueues
  `oncall.swap_requested` and the escalation scan enqueues one
  `oncall.unconfirmed_reminder` per shift that still waits for a decision
  within `oncall.reminder_unconfirmed_h`; the technician selects those channels
  in `/settings/notifications` (the rules of §12 apply), the message names the
  pool, the start and end in `Europe/Berlin`, the state and the link to
  `/oncall`.
- The **release of a shift (ADR-0058, WP-M34-01)**: a shift that has not
  started is deleted in every state — also a confirmed one. The duty of a shift
  of the future was never held, so the plan belongs to the admin; a shift that
  started keeps the rule of ADR-0047 and stays in the history. The technician
  who had the shift learns that his duty is gone (WP-M34-02a, WP-M34-02b).
- The readiness has its own page `/oncall` (WP-M10-33, WP-M10-34): the
  readiness calendar shows every shift of the week, the own readiness (own
  shifts, iCal feed, confirm, decline, swap) is below it and an admin reaches
  the administration of the readiness from there. The dashboard shows no
  readiness any more (WP-M10-32).
- The **technician travels with the shift** (ADR-0032, WP-M14-151): the
  calendar range `GET /api/v1/oncall/shifts` answers `technician` — the display
  data of `user_id` — next to every shift of the range, because the technician
  of a shift need not be a member of its pool (`specs/04-oncall.md` §4a.2 names
  the pool as the candidates of a swap, §4a.3 keeps `user_id` a foreign key to
  `users`). The readiness calendar names the technician of the shift it received
  and asks for the members of a pool no more, so every role that reads the
  calendar sees who has the readiness when; a shift with a technician is never
  called "nicht besetzt".
- The **names** of the technicians in the readiness calendar are a right of
  their own: the permission `oncall.read_names` (WP-M14-131). A role without it
  reads the same calendar — the state and the pool of every shift — but the row
  answers "besetzt" instead of the name (WP-M14-132). The API keeps answering
  the names to `oncall.read` (the members of a pool are the candidates of a
  swap); the gate is in the web app.
- The **shift history** (WP-M14-154, out of band in phase 14): a click on a
  shift of the readiness calendar or on an own shift opens a dialog with the
  state, the pool, the period, the technician and the append-only history of
  the shift. The history names every step with its time and its acting person —
  created, assigned (by whom to whom), published, confirmed, declined (with the
  reason) and every swap step. `GET /api/v1/oncall/shifts/:id/history`
  (`oncall.read`) answers the named fields only, never a raw event payload; the
  name gate of `oncall.read_names` applies as in the calendar (§4a.10).
- The **current day is marked specially** in the readiness calendar (WP-M14-156):
  the cell of the Berlin calendar date of now keeps its state colour and gains
  a ring and a semibold date number; today without a shift stays ringed, so the
  office reads gaps and shifts against the wall clock without counting weeks.

- **Working together (ADR-0078, phase 53)**: offer to the pool and claim,
  mobile numbers and the contacts of a shift, shift comments with `@` mentions,
  the personal reminder and the year report (`specs/04-oncall.md` §4a.11).

## 9. Timeline and escalation

Every ticket shows a horizontal bar from `reported_at` to `deadline_at`
(default 72 h, configurable per priority).

- Markers: report, office review, work order, accept, acknowledge.
- Colors: green to 50 %, yellow 50–80 %, orange 80–100 %, red after the deadline.
- The bar stops at `ACKNOWLEDGED`.
- A wait reason can pause the clock; pauses are stored in `ticket_pauses` and
  reported separately in statistics.
- Lists show a mini timeline and sort by least remaining time.
- The client updates every minute; the server is authoritative.
- pg-boss timers calculate thresholds and trigger escalation notifications.

Default escalation rules — the stages are the milestones of the workflow
(ADR-0017), a stage is reached when the ticket enters the following workflow
state, and the waiting clock of a rule is a condition (ADR-0064): the leaf
`timer_expired` names a start value and a delay per priority; the defaults of
ADR-0008 are the seed of those timers:

| Stage (milestone)                        | Waiting state          | Default (critical)       | Rule key                                    |
| ---------------------------------------- | ---------------------- | ------------------------ | ------------------------------------------- |
| Prüfung (review)                         | `NEW`                  | 15 min (5 min)           | `review`                                    |
| Auftrag angelegt (work order created)    | `IN_REVIEW`            | 30 min                   | `work_order`                                |
| Zuweisen oder Anbieten (assign or offer) | `WORK_ORDER_CREATED`   | 30 min                   | `assignment`                                |
| Angenommen (accepted)                    | `OFFERED` / `ASSIGNED` | 20 min (10 min) / 15 min | `acceptance_offer`, `acceptance_assignment` |
| Quittiert (acknowledged)                 | `ACCEPTED`             | 60 min                   | `acknowledgement`                           |
| 80 % of total deadline                   | —                      | —                        | `deadline_80_percent`                       |
| total deadline exceeded                  | —                      | —                        | `deadline_exceeded`                         |

The stages, the timer and the other conditions of a rule and its actions are
configuration in the administration (`/admin/escalation`); there is no
„Zeitliche Abfolge“ box of the rule any more — the waiting clock belongs to the
condition (ADR-0064). The rules run 24/7, pause with the ticket and fire
exactly once per ticket, rule and threshold: once the timer has expired and the
condition holds, one `escalated` event is written and the actions of the rule
run; a rule of a reached stage never fires again. The actions of the first version are non-mutating: `notify` (a subset
of the configured channels), `webhook` (selected endpoints) and `history` (an
append-only note). Since ADR-0026 two more actions distribute a ticket: `offer`
(the ticket is offered to a readiness pool or to a user group) and `assign` (the
technicians of that target are assigned). Both carry the target as
`{ kind, id }`, perform a step of the transition table and are configured like
every other action; the assignment is recorded in `ticket_assignees`. Since
ADR-0033 the target of both actions may also be a single technician of the
installation (`kind: 'user'`), and the target of a `notify` action may be
`assigned` — the assignees of the ticket, that is the technician the escalation
assigned and the technician who took the ticket himself after an offer.

The stage set itself is configuration too (ADR-0023, `specs/07-escalation.md`
§7.11): the administration adds and removes stages and every stage names its
predecessor or none. A stage without predecessor waits from `received_at`, a
stage with predecessor waits from the moment that predecessor was reached — the
latest event of its `reached_by`. The chain is validated as one graph (unique
keys, predecessor exists, no cycle, order consistent with `position`), replacing
the whole set in one transaction; removing a stage removes its rules through the
foreign key `escalation_rules.stage_key`, the firing log keeps the audit. The
seed of the five stages of the table above is the default chain of a new
installation, not a law. Since ADR-0064 the clock of a rule comes from the
`timer_expired` leaf of its condition — the stage rule without a timer waits
from the moment its stage waits with a delay of zero.

Since ADR-0030 the conditions of a rule may also ask for the readiness service:
the field `shift` names a readiness pool and matches when the pool has a staffed
shift at that moment — a confirmed, a swapped or a planned shift that covers
now. A `notify` action with a readiness pool as its target reaches the
technicians who have a shift in that pool; the members of the pool without a
shift receive nothing.

Since ADR-0037 the target of a `notify` action answers the _who_ and the
selection of the recipient answers the _how_: a technician, a readiness pool or
the assignees of the ticket receive the escalation over the channels they
selected for `ticket.escalated` under `/settings/notifications`; without a
selection the notification arrives on their own ntfy topic. The channels of the
installation belong to the `notify` action **without** a target — the broadcast
of the escalation.

## 10. Report form and offline

Public route: `/m/<qr_token>`. Status page: `/s/<status_token>`.

Fields:

- object (prefilled from QR, searchable internally),
- system (prefilled for system QR codes),
- fault type from localized standard templates (multi-select) and/or free text,
  at least one required,
- up to 6 photos, compressed client-side to max. 1600 px and JPEG quality 0.8,
- contact name plus phone or e-mail (at least one),
- priority: the internal user chooses it; a QR report takes the deviation of the
  object, else the standard (ADR-0029).

Behaviour:

- one screen, large send button, mobile-first,
- confirmation page with ticket number and status link,
- offline: store report and compressed photos in Dexie `outbox` with
  `client_uuid`; show "saved, will be sent automatically",
- idempotency: the server accepts a `client_uuid` only once and returns the
  existing ticket on repeat,
- `reported_at` is the device capture time; the server also stores `received_at`;
  if the device clock differs by more than 10 minutes, the server uses
  `received_at` for deadlines and flags the ticket,
- spam protection: honeypot, rate limit per IP and per QR token, Altcha only
  when suspicious; suspicious reports are still stored with `suspected_spam`,
- duplicate hint for an open ticket on the same object/system with "create
  anyway" and "add to existing",
- the scan of a code opens the **landing page** of the object (`/m/<qr_token>`):
  the open tickets of the object come first, the report form is one tap away
  (`/m/<qr_token>/neu`), and the public view of an open ticket of the object
  (`/m/<qr_token>/tickets/<ticket_no>`) shows the number, the status, the
  deadline, the public events and the public comments — never the description,
  the contact or the photos of another reporter. The QR token of the object is
  the capability of a comment on an open ticket of that object (ADR-0061).

Offline architecture:

- Workbox `injectManifest` precaches the app shell, JS, CSS, icons and standard
  text catalog.
- API responses for objects and text templates use stale-while-revalidate with
  an IndexedDB fallback.
- Update strategy: load the new version in the background and show "update
  available – reload"; never force a reload during input.
- Internal users can read assigned tickets, pool, object data and the on-call
  calendar offline.
- Offline writes (acknowledge, comment, decline, confirm/decline shift) go into
  the outbox and are replayed in order.
- The server validates replay; conflicts are returned and shown to the user.
- Claiming from the pool and accepting a swap are online-only.
- iOS/Safari has no Background Sync: sync on app start, `online` event and a
  manual button must work reliably.

## 11. Objects, QR codes and printable stickers

Object list:

- search and filters (active, city, system type),
- detail page with systems, QR display, ticket history and 12-month metrics.

QR rules:

- QR contains only the URL with `qr_token`, never the object number.
- Token: 22 characters, URL-safe, cryptographically random, unique.
- Regeneration: old token redirects for 30 days or is blocked immediately,
  selectable by the admin.

Printable stickers:

- HTML print view for A6 and A4 sheets.
- The sticker is a **template of the installation** (ADR-0050): a geometry (sheet,
  grid, label size, margins, distance between the labels) and an appearance (error
  correction and size of the QR, the lines that are printed). The template is the
  settings row `sticker.template` and is edited in the administration next to the
  stickers.
- The catalog of the sheet formats is data: A6, A4 with four A6 labels, A4 with
  21, 52 or 104 labels of a label roll, and a free grid for every other measure.
  Every geometry must fit on its sheet.
- The sheet is printed in blocks of `columns × rows` labels per page.
- Contains QR code, object name, object number, "Störung melden: QR-Code scannen"
  and the 112 notice. The 112 notice is not configurable and stays visible on
  every sticker.
- The list of the objects to print is filtered on the server (search, active,
  city).
- Browser print is the primary path. PDF download is optional and only added
  with a separate WP if needed.

CSV import:

- upload, column mapping and preview (new/changed/unchanged),
- upsert by `object_no`.

BMAcloud object sync:

- Daily read-only pull of the BMAcloud Anlagen (`GET /anlagen`) into the object
  table; one Anlage becomes exactly one object, `object_no = nr` (dots allowed).
- BMAcloud wins for name and address on objects it owns (`external_id` set);
  locally maintained objects are never overwritten, disappeared Anlagen are
  soft-deactivated.
- Configurable cron (`BMA_SYNC_CRON`, default `15 3 * * *`) plus a manual
  "Jetzt abgleichen" trigger; run history in `bma_sync_runs`.
- Bearer key resolvable per run: the `settings` row `bma.api.key` (set on the admin
  page) first, `BMA_API_BASE_URL` / `BMA_API_KEY` in `.env` as fallback; the key is
  write-only — never answered, never logged (ADR-0005). The client allows `GET`
  only. Contract in `specs/17-bmacloud-sync.md`, decisions ADR-0003 and ADR-0005.

REST API `/api/v1`:

- Bearer API key with scopes `objects:read`, `objects:write`, `tickets:read`,
  `tickets:write`,
- `GET /objects?updated_since=`, `PUT /objects/{object_no}`,
  `POST /objects/bulk`, `DELETE /objects/{object_no}`,
- `GET /tickets`, `POST /tickets`, `PATCH /tickets/{ticket_no}/work-order`,
- `POST /webhooks` for `ticket.created` and `ticket.status_changed`,
- OpenAPI generated from Zod schemas, served under `/api/docs`,
- webhooks signed with HMAC-SHA256, retries with backoff.

## 12. Notifications

All notifications go through the `outbox` table in the same transaction as the
ticket event, then through a worker. A channel failure never loses the event.

Channel adapters implement:

```ts
interface NotificationChannel {
  readonly name: string
  send(message: NotificationMessage): Promise<void>
}
```

The target of a message travels in the row of the outbox, not in the call of
the adapter, so a retry reaches the same target again.

Channels, all external integrations:

- **Web Push (VAPID):** for installed PWAs; iOS 16.4+ only in Safari after
  "add to home screen".
- **ntfy:** external server, topic per user or group, `urgent` for critical
  tickets.
- **Telegram:** external bot, account linking via one-time code.
- **E-mail (SMTP):** external mail server, fallback and escalation.
- **Matrix:** external homeserver, account linking per user.
- **Signal:** external signal-cli bridge.
- **WhatsApp Web:** external bridge of the operator (ADR-0020) — StörDesk
  ships no browser and no WhatsApp session.

Rules:

- the configuration of a channel lives in `notification_channels`, the
  environment is the fallback; the accounts of the users live in
  `notification_accounts`; both secrets are write-only (ADR-0019),
- the event types are `ticket.created`, `ticket.assigned`, `ticket.escalated`
  and `ticket.resolved` plus the readiness types `oncall.assigned`,
  `oncall.swap_requested` and `oncall.unconfirmed_reminder` (ADR-0021);
- **a user has channels, not a selection per event type** (ADR-0045): the
  channels of a user are his linked and **confirmed** accounts (a one-time code
  over the channel proves that the address works) and his web-push devices;
  every event goes over these channels, the channels of the installation are
  the fallback,
- the **administration names the reach**: `notifications.required_channels` and
  `notifications.minimum_channel_count` say what a user must have set up; the
  rule warns the user (with a link to his setup) and the administration (who
  does not fulfil it) and blocks nothing (ADR-0045),
- the escalation rule decides the recipient of an escalation — the recipient's
  channels decide the way (ADR-0037),
- 3 retries with backoff, then the next channel in the escalation chain,
- `notification_sent` and `notification_failed` events in the ticket history,
- message content: ticket number, priority, object name/location, system type,
  short text, AA/SA number if present, the deep link into the ticket (WP-M14-68); a readiness message names pool,
  start and end in `Europe/Berlin`, state and the link to `/oncall` (ADR-0021);
  no photos,
- the **e-mail is HTML** with a template per kind of message; the mailbox of
  the instance (SMTP, sender, templates, test mail, delivery log) is
  administered in `/admin/email` (ADR-0046),
- the **alarm of the instance** (ADR-0048): whether a sound is played and how
  often it repeats are settings of the installation (`/admin/channels`); the
  **silence of one hour** is the decision of the user and silences the sound
  only; the alarm band and the warning of an unfulfilled setup stand on every
  internal page (§11.17),
- dashboard tile with channel status and last successful delivery,
- admin warning on channel failure,
- **a message is a task, the delivery attempt is the protocol** (ADR-0052):
  the inbox `/notifications` shows **one task per user and event** — the
  readable text, the deep link into the ticket or into the readiness and the
  read receipt — and no channel and no delivery state; the protocol of the
  attempts belongs to the administration and is read on `/admin/delivery` beside the problems of the channels
  (`notification.read_all`); the bell and the alarm band count the tasks, not
  the attempts,
- **every failed delivery becomes a task of the administration** (ADR-0052,
  ADR-0062): the event type `notification.delivery_failed` writes a task for the
  users with `notification.read_all` **into their mailbox only** — no channel
  carries it — also when a later channel of the chain still delivers the
  message; throttled to one task per channel and machine code per hour, and the
  alarm writes no outbox row and never alarms itself; the settings page carries
  no warning badge of a failed delivery.

The contract of the channels is `specs/10-notifications.md` §11.1–§11.18. No
notification server is part of the Compose stack.

## 13. Dashboard and statistics

Dashboard:

- "no malfunction since …" counter from the latest non-test, non-cancelled
  ticket; record for the longest fault-free period,
- tiles: open tickets by status, overdue, without review, pool size, current
  on-call, channel status,
- "burning now" list sorted by remaining time with mini timelines,
- `/tv` token-protected wall display: it renders the **same display as the start
  page** (statistics first, then the open tickets) with the links switched off —
  a wall monitor is a display only (WP-M10-36); object names stay optionally
  anonymized,
- live updates via Server-Sent Events.

Statistics:

- filters: week, month, quarter, year, custom range; object, system type,
  priority, technician,
- reaction times: report → review, report → acknowledge; median, average, p90,
  count; pauses reported separately; a phase without a data source is no phase
  (ADR-0049),
- frequency: tickets per day/week/month, by system type, by standard text, by
  source, by detected error — the groupings name the readable text, not the
  machine key (ADR-0049),
- trends: the average reaction time and the average processing time per bucket
  over the chosen range, drawn as inline SVG with an axis (ADR-0049),
- top objects by ticket count, drilldown, "conspicuous" flag above a configurable
  90-day threshold (default 3),
- deadline compliance, decline rate and top decline reasons,
- SQL views or materialized views, never load all tickets into the client,
- CSV export.

## 14. User interface

Public:

- report form `/m/:token`,
- status page `/s/:token`.

Internal:

- dashboard,
- ticket list with filters, search and saved views ("mine", "pool", "overdue"),
- ticket detail with history, photos, timeline and role/status actions,
- on-call calendar,
- object list,
- statistics,
- the inbox of the tasks of the signed-in user `/notifications` (ADR-0052),
- the delivery page `/admin/delivery` — the problems of the channels and
  the protocol of the attempts, the answers to „what went wrong“ and to
  „who got what“ (ADR-0052),
- settings (users, groups, standard texts, deadlines, on-call grid, channels,
  API keys).

Requirements:

- mobile-first, one-hand usable report form,
- desktop two-column layout (list left, detail right),
- fixed action bar at the bottom on mobile ticket detail,
- photo gallery with fullscreen and download,
- accessibility: AA contrast, touch targets at least 44 px, status not conveyed
  by color alone,
- a double tap on the screen of a phone does not zoom the page; the pinch zoom
  stays available (`touch-action: manipulation`) (WP-M40-01),
- dark mode via `prefers-color-scheme`, plus a theme per user (`auto`, `light`,
  `dark`) that the user management sets (WP-M2-92),
- one accent colour for the whole interface, configured by the administration
  under „Darstellung“ and carried to the shell as `--brand-accent` (ADR-0036),
- „Darstellung“ also sets the background colour (mixed into the page of each
  theme as a tint so the text keeps its contrast), a background gradient
  (none, linear, radial) with its colour, the logo of the header and the app
  icon of the tab and the home screen; the page is ordered in the sections
  Marke, Farben and Ticketansicht (WP-M54-03); every page sits in one frame
  whose colour is set under Darstellung (WP-M55-01),
- the colours of a part of the domain stand where that part is set up: the
  colour of a readiness pool in the pool, of a workflow stage in the stage, of
  a notification kind in the notification settings (WP-M54-04 … WP-M54-06),
- on a touch screen a form field keeps 16 px (no focus zoom of iOS), the
  double-tap zoom is off in every scroll container and the header respects the
  safe areas (WP-M54-01),
- the inbox of the internal notification layer is an entry of the header menu,
  right after the readiness entry, with its unread badge (WP-M14-120e),
- every list of the administration that names an entry shows the name of the
  set language only; the actions of the row sit behind one `…` button and the
  edit shows the key and every translation (ADR-0043),
- all text through i18n,
- every part of the ticket view stands in the **same tile**: the frame with the
  name of its content in the header row and the content below it — the object
  row, the row of the people of a report, the title, the description, the
  reported faults, the photos and the history (WP-M72-01),
- the menu of the settings is single-column: every entry carries a symbol and a
  short description, a search field filters name and description, the sections
  never fold away — every entry stands visible; work surfaces live in the header
  menu and do not stand in the settings menu a second time; **every module of the administration keeps its
  path in the menu** — the groups sort the entries, they do not hide them
  (WP-M29-02 … WP-M29-03, WP-M29-06, ADR-0051),
- every settings and administration page renders exactly one `<main>` landmark
  inside the shell, one heading and a back link to the settings (WP-M29-06 … WP-M29-08),
- every channel of the administration gets its own page
  (`/admin/channels/:kind`), reachable by one link from the channels overview
  (WP-M29-05),
- the page of the own channels `/settings/notifications` is an **overview**:
  every channel stands in the list with its state, the mandatory channels of
  the rule of the administration carry their badge, the page names the number
  of the channels that are set up and what is still missing, and the setup of a
  channel opens only when its own button is clicked (WP-M37-01 … WP-M37-03),
- the ticket overview at `/tickets` opens **open only**: without a filter the
  page asks the API with `open=true`, the option „nur offene“ is gone and the
  checkbox „Erledigte anzeigen“ takes the completed tickets in; the filters
  live in a menu behind the Filter button beside „Neue Meldung“
  (ADR-0059, `specs/13-ui.md` §14.12, WP-M35-03).
- every explanation of a place stands in **one mechanism** (`specs/13-ui.md`
  §14.13, ADR-0060, WP-M36-01 … WP-M36-08): an info symbol that opens a
  **panel at the place** — never a hover-only `title=`; an explanation exists
  in two tiers in the namespace `help` (a summary where a line must stay
  visible, the panel body); the entry of the settings menu shows **the name
  alone** — no description under it, the whole explanation opens behind the ⓘ
  of the row, and the name is bigger because the line is short now; every
  guarded page carries **one** page-level ⓘ in the shell whose panel explains
  the page, and a page that explains itself carries none; `title=` is no
  content carrier any more;
  the interface reads one step bigger (`styles.css` root font size, `text-slate-300`
  for the meta text) — and the 112 notice, the report form, the action bar, the
  bands, the mandatory badges, the reason of a blocked action and the settings
  sections that never fold away never move behind a symbol.
  **Amended 2026-12-15 (WP-M60-17):** inside the shell a field carries no ⓘ
  and no grey hint text; `<HelpPopover topic=… text=…>` registers its
  explanation into the „Hilfe“ panel of the header, which lists the page text
  and then every field of the page in page order. Only outside the shell (the
  public report form, the portal login) the ⓘ at the place stays.
  `apps/web/src/__tests__/no-inline-help-text.test.ts` guards it.

## 15. Non-functional requirements

Security:

- TLS enforced by the external proxy, HSTS, CSP, CSRF protection for cookie auth,
- Argon2id password hashing, rate limits on login and public endpoints,
- server-side file type check by magic bytes, max 10 MB per compressed photo,
- upload directory never served directly; access through authenticated endpoints
  or short-lived signed URLs,
- QR and status tokens at least 128 bits of randomness.

Privacy:

- data minimization for anonymous reporters,
- privacy notice on the form,
- configurable retention: reporter contact data anonymized 24 months after
  closing, photos deleted after 24 months,
- export and deletion of personal data by an admin,
- no plaintext contact data in logs,
- processing record template in `docs/`,
- data hosting in Germany/EU.

Availability and operations:

- daily `pg_dump` and a backup of the uploads volume,
- documented restore procedure,
- health endpoints: API `/api/v1/health`, web `/healthz`,
- structured logs.

Performance:

- report form interactive under 2 s on a mid-range phone over 4G,
- ticket list paginated and usable with 50,000 tickets.

Maintainability:

- versioned migrations,
- complete `.env.example`,
- ESLint and Prettier,
- `npm run check` (typecheck, lint, tests, i18n) green after every WP,
- `docs/REPO-MAP.md` updated after every WP.

Time:

- all server times UTC,
- display and on-call calculations in `Europe/Berlin`,
- DST tests for March and October.

Audit:

- `ticket_events` and `oncall_events` are append-only; a database trigger blocks
  UPDATE and DELETE.

## 16. Phase roadmap

The raw milestone numbers are replaced by phases so that "M6" no longer needs
explanation. Offline is a core feature and appears early.

| Phase  | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Exit criteria                                                                                                                                                                                                                                                                                                                                                                                    |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **0**  | Startability and plan integrity: `.env`, Compose, migrate, volumes, Docker CI, `PLAN.md`, `AGENTS.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `docker compose config`, build, `up -d`, `/healthz` and `/api/v1/health` work; plan is anchored                                                                                                                                                                                                                                                                                                  |
| **1**  | Foundation: monorepo, DB, i18n, RBAC, auth, admin UI, CI                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | login as admin works, `npm run check` and `npm run build` green                                                                                                                                                                                                                                                                                                                                  |
| **2**  | Report online: objects, QR, printable stickers, report form, status page, spam, duplicates                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | QR report creates a ticket and shows the status page                                                                                                                                                                                                                                                                                                                                             |
| **3**  | Offline report and sync: PWA shell, Dexie outbox, `client_uuid`, idempotency, online sync                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | offline report creates exactly one ticket after reconnect                                                                                                                                                                                                                                                                                                                                        |
| **4**  | Ticket workflow online: state machine, review, AA/SA, assign/offer/claim, accept/decline, acknowledge/close                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | complete E2E workflow with audit trail                                                                                                                                                                                                                                                                                                                                                           |
| **5**  | Offline internal actions: acknowledge/comment/decline offline, sync, conflicts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | offline acknowledge syncs and conflicts are shown                                                                                                                                                                                                                                                                                                                                                |
| **6**  | Timeline and escalation: pauses, 72-h bar, pg-boss timers, rules                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | overdue ticket escalates and appears in the history                                                                                                                                                                                                                                                                                                                                              |
| **7**  | Notifications: outbox, worker, Web Push, ntfy, Matrix, Signal, SMTP, Telegram                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | channel failure retries and falls back; history shows it                                                                                                                                                                                                                                                                                                                                         |
| **8**  | On-call calendar: pools, slots, planning, confirm/decline, swaps, ticket coupling, iCal                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | DST tests and atomic swap tests pass                                                                                                                                                                                                                                                                                                                                                             |
| **9**  | Dashboard and statistics: counter, SSE, tiles, TV, queries, charts, CSV                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | counter resets on new ticket; statistics match reference data                                                                                                                                                                                                                                                                                                                                    |
| **10** | API and hardening: API keys, object/ticket API, webhooks, OpenAPI, CSV import, privacy, backup/restore                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | API contract tests and restore drill pass                                                                                                                                                                                                                                                                                                                                                        |
| **11** | Detected errors: admin catalog (CRUD, archive), close with comment + detected errors, statistics `byDetectedError`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Close stores detected errors; statistics groups by detected error; admin catalog editable                                                                                                                                                                                                                                                                                                        |
| **12** | Acceptance: criteria slice, end-to-end acceptance suite for the items of §20                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | every acceptance item is `PASS` or `UNVERIFIED` by design, never a green skip                                                                                                                                                                                                                                                                                                                    |
| **13** | Escalation logic: the workflow stages, the waiting deadlines per priority, the conditions and the actions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | a stage fires its rule once, the actions run, the old stage system is gone                                                                                                                                                                                                                                                                                                                       |
| **14** | Administration consolidation and messenger channels: the administration home disappears into the settings menu, the channels become configurable (ntfy, Telegram, Matrix, WhatsApp Web), the accounts are linked and the users choose their channels; the workflow and the escalation stages become a configurable chain (WP-M14-35 … WP-M14-44, WP-M14-58 … WP-M14-67)                                                                                                                                                                                                                                                                                                                                                  | every channel is configured in the administration, a linked account receives a ticket notification and a failure stays visible; a stage or a status can be added, removed and chained to a predecessor                                                                                                                                                                                           |
| **15** | Duty windows of the readiness: the plan knows a duty window per weekday beside the continuous plan (WP-M15-01 … WP-M15-05)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | a pool with office hours is expressible; every window is a shift of its own and the coupling names the technician only inside a window                                                                                                                                                                                                                                                           |
| **16** | Facelift of the interface: one server-wide accent colour under „Darstellung“ (ADR-0036), the inbox as an entry of the header menu, the shell on a phone (WP-M16-00 … WP-M16-05)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | the administration paints the whole interface with one saved colour, the bell sits in the menu next to the readiness and the shell fits a phone                                                                                                                                                                                                                                                  |
| **17** | The way of the escalation: the recipient of an escalation decides over which channel it arrives (ADR-0037, WP-M17-00 … WP-M17-03)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | an escalation that names a technician arrives over the channel that technician selected; without a selection it arrives on their own ntfy topic                                                                                                                                                                                                                                                  |
| **18** | The entries of the house in the ticket history: the internal event types as one shared list, the frame in the colour of the internal entries under „Darstellung“ (ADR-0038, WP-M18-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | every internal row of the history carries a frame in the saved colour and none of those rows reaches the printout or the e-mail of the customer                                                                                                                                                                                                                                                  |
| **19** | The assignment of the office: one technician per ticket with a status (`offered`, `accepted`, `declined`), the pool of the office as a setting, a refusal passes the ticket to the next member of the pool, the assigner is notified (ADR-0039, WP-M19-01 … WP-M19-08) — the pool of the office is superseded by ADR-0057 (phase 32)                                                                                                                                                                                                                                                                                                                                                                                     | the office assigns the ticket to one member of the pool, the technician answers the assignment, a refusal passes the ticket to the next member and the assigner is notified about the answer                                                                                                                                                                                                     |
| **20** | Duty blocks of the readiness: a block spans consecutive weekdays with a daily pattern, one shift per block per week, blocks replace the day windows of a pool (ADR-0040, WP-M20-01 … WP-M20-08)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | the office week holds two shifts (Mo–Do 07:00–17:00, Fr 07:00–12:00), the technician week one shift; the coupling and the iCal feed read the pattern                                                                                                                                                                                                                                             |
| **21** | The normalisation of the duty plan: consecutive days with the same duty window form one block; the plan of a pool is normalised where it is read and written (ADR-0044, WP-M21-01 … WP-M21-04)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | a pool with the plan of Monday to Friday shows one block and creates one shift per week; the plan of a pool of the older version needs no manual work                                                                                                                                                                                                                                            |
| **22** | The installability of the web app: a new service worker takes over at once, the shell of the app never comes from a stale cache (WP-M22-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | the browser offers the install of the app (no "Page has no manifest `<link>` URL"), the installed app holds the subscription of the web push                                                                                                                                                                                                                                                     |
| **23** | The readiness view plans the shifts: the share button of the calendar replaces the section of the iCal URL, the weekly plan moves from the administration into the readiness view (WP-M23-01), the iCal URL is complete and visible (WP-M23-04), the admin assigns and deletes the shifts that were not accepted (WP-M23-05 … WP-M23-08), and the reminder of a shift that was not accepted repeats with a rising urgency (WP-M23-09)                                                                                                                                                                                                                                                                                    | the office plans the week where the calendar shows the shifts, the share button copies the complete iCal URL, the admin assigns and deletes a shift that nobody accepted, and a shift that was not accepted is reminded again louder                                                                                                                                                             |
| **25** | The alarm of the instance: the sound and its interval are settings of the installation, the silence of one hour is the decision of the user, the alarm band shines on every page and the warning of an unfulfilled setup is a large band that cannot be dismissed (WP-M25-01 … WP-M25-09, ADR-0048)                                                                                                                                                                                                                                                                                                                                                                                                                      | the sound repeats in the interval of the installation while messages are unhandled, the silence of the user stops the sound for an hour and the warning of the setup stands on every page                                                                                                                                                                                                        |
| **24** | The user owns the channels: the selection of the channels per event type ends, a channel counts only when a code over the channel confirmed it, the administration names the required channels and the minimum number, the e-mail is an HTML mail with a template per kind of message and the mailbox of the instance is administered in `/admin/email` (WP-M24-01 … WP-M24-19, ADR-0045, ADR-0046)                                                                                                                                                                                                                                                                                                                      | the message of a user goes over his confirmed channels, a user without a confirmed channel gets the chain of the installation, the code over the channel confirms the account and the rule of the administration names the missing channels                                                                                                                                                      |
| **26** | The statistics read themselves: a phase without a data source is no phase, the groupings name the readable text instead of the machine key, the page shows the trends of the reaction time and of the processing time and the diagrams carry an axis (WP-M26-01 … WP-M26-05, ADR-0049)                                                                                                                                                                                                                                                                                                                                                                                                                                   | the statistics page names the system type, the fault type and the detected error in words, the trend of the reaction times over the months is readable, and no column of the page is empty without a reason                                                                                                                                                                                      |
| **27** | The sticker is a template: the sticker carries the geometry of the sheet and the look of the label as a setting of the installation, the label sheets of an A4 (21, 52 or 104 labels) and a free grid replace the two formats of today, the sheet is printed in blocks of the grid and the list of the objects to print is filtered on the server (WP-M27-01 … WP-M27-06, ADR-0050)                                                                                                                                                                                                                                                                                                                                      | every sheet of the catalog prints in its own grid, every label carries the 112 notice, and the administration decides the geometry and the look of the sticker of the installation                                                                                                                                                                                                               |
| **28** | The gate answers in a minute: the tests of the web share one environment per worker, the integration tests of the API share one migrated template database instead of building one per file, the static gates of the check run in parallel, and the assertions of the migrations read the schema of the database instead of the text of the migration files (WP-M28-01 … WP-M28-04)                                                                                                                                                                                                                                                                                                                                      | the check run needs less than three minutes on a machine with four cores, and every case of the suite proves the behaviour of the code against the real database                                                                                                                                                                                                                                 |
| **29** | The settings are operable: the settings menu is single-column with a symbol and a description per entry, a search field and visible sections that never fold away; every path of the settings stays in the menu, every channel gets its own page; every page renders exactly one `<main>` landmark (WP-M29-01 … WP-M29-09, ADR-0051)                                                                                                                                                                                                                                                                                                                                                                                     | every entry of the settings menu has a symbol and a description, every module of the administration keeps its path, the Matrix server sits on its own page behind one link, and no internal page renders more than one `<main>`                                                                                                                                                                  |
| **30** | The message is a task and the delivery attempt is the protocol: the inbox of a user shows one task per user and event with its readable text and its deep link, the administration reads the attempts of the delivery on its own page, and a delivery that fails finally becomes a task of the administration (WP-M30-01 … WP-M30-06, ADR-0052)                                                                                                                                                                                                                                                                                                                                                                          | a technician with three channels sees one task and not three, the bell and the alarm band count the tasks, the administration sees which message arrived at which user over which channel, and a message that never arrived reaches the administration                                                                                                                                           |
| **31** | The customer portal: the customer is a user with the role `customer`, the office assigns the trained person of an object, the customer registers himself over a link in the mail, the portal shows his own open tickets, the report by QR code registers him and confirms the trained person, and the mail to the reporter is an action of the escalation (WP-M31-01 … WP-M31-11, ADR-0053 … ADR-0056)                                                                                                                                                                                                                                                                                                                   | the customer registers, confirms himself over the link in the mail and sees his open tickets in the portal, the office assigns the trained person of an object, the report by QR code offers the registration and the confirmation of the trained person, and the mail to the reporter is configured in the stages of the escalation                                                             |
| **32** | The assignment uses the pools of the installation: the assignment names a readiness pool, a user group or one technician (ADR-0057); the members of the target are the chain of the refusal; the setting `escalation.assignee_pool` and the tab _Pool der Office_ are gone (WP-M32-01 … WP-M32-05)                                                                                                                                                                                                                                                                                                                                                                                                                       | the office assigns a ticket to a pool or a group of the installation, a refusal passes the ticket to the next member of that list, and the administration knows no third pool of technicians                                                                                                                                                                                                     |
| **33** | The templates of the e-mail carry a standard text: the mailbox offers a localized standard text per kind of message and a reset-to-standard button above every template field (WP-M33-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | a reset fills the standard text of the field in the language of the interface; an empty field still uses the built-in text                                                                                                                                                                                                                                                                       |
| **34** | The release of a shift: a shift that has not started is deleted in every state, and the technician who had the shift is informed (ADR-0058, WP-M34-01 … WP-M34-02b)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | the admin deletes a confirmed shift of the coming week; the technician who confirmed it learns that his duty is gone                                                                                                                                                                                                                                                                             |
| **37** | The overview of the own channels: the page `/settings/notifications` names every channel with its state, marks the mandatory channels of the rule of the administration, names the number of the channels that are set up and what is still missing, and the setup of a channel opens only when its own button is clicked (WP-M37-01 … WP-M37-03)                                                                                                                                                                                                                                                                                                                                                                        | the page shows the list of the channels and not a column of forms; the mandatory channels carry their badge; the topic of a channel appears only when the channel is opened                                                                                                                                                                                                                      |
| **38** | The way of the code and the landing page of the customer: the scan of a QR code opens the landing page of the object — the open tickets of the object come first, the report form is one tap away (`/m/<qr_token>/neu`) — the public view of an open ticket of the object shows the number, the status, the deadline, the public events and the public comments, and the QR token of the object is the capability of a comment on such a ticket; the portal of the customer gets its landing page `/portal` with the open tickets first and the closed ones below, and exactly one open ticket opens its detail directly (WP-M38-01 … WP-M38-04, ADR-0061) — **out of band**, the phase 36 (the help popover) stays open | a second scan of a code shows the ticket that is open instead of a form; a customer lands in his portal and sees his one open ticket without a click                                                                                                                                                                                                                                             |
| **36** | An explanation of a place is a help popover: one component with the info symbol opens a panel at the place — never a hover-only tooltip; the explanation exists in two tiers in the namespace `help` (a visible summary and a panel body); the entry of the settings menu keeps symbol, label and summary visible with the detail behind the ⓘ of the row; every guarded page carries one page-level ⓘ in the shell and a page that explains itself carries none; the 27 `title=` tooltips migrate; the interface reads one step bigger (ADR-0060, WP-M36-01 … WP-M36-08)                                                                                                                                                | no explanation travels in a `title=` any more; on a phone every explanation opens with a tap and is reachable by keyboard; the summary of a settings entry is readable, the detail is one click away; every guarded page has exactly one ⓘ or none where the page explains itself; the 112 notice, the report form, the action bar and the badges of the rules stay visible outside every symbol |
| **39** | The update starts without a comparison: the update menu of the administration offers the button „Update starten“ also when the versions cannot be compared — a comparison that GitHub refuses is an unknown state, not a proof that nothing is newer (WP-M39-01, out of band)                                                                                                                                                                                                                                                                                                                                                                                                                                            | the administration can start the update even when the installed version is not part of the upstream history; only a comparison that proves the up-to-date state refuses the start                                                                                                                                                                                                                |
| **40** | The double tap does not zoom the page: the report form and the ticket list stay at the place the finger touched, while the pinch zoom of a reader who needs a bigger type stays available (WP-M40-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | a double tap in a phone browser does not bring the page closer; a pinch zoom still does                                                                                                                                                                                                                                                                                                          |
| **41** | The mailbox of the administration is a configured channel: the row of the e-mail channel wins over the environment of the SMTP keys — the test send, the notifications of the tickets and the escalation chain use the mailbox that the office saved (ADR-0046, WP-M41-01, WP-M41-02)                                                                                                                                                                                                                                                                                                                                                                                                                                    | the test message of a saved mailbox reaches the mail server instead of naming a missing configuration; a ticket of the instance is announced over the mailbox of the administration                                                                                                                                                                                                              |
| **43** | The customer portal is switched on: the administration decides in `/admin/customers` whether the instance has a customer portal and whether a customer may register himself — both are off by default, and the registration stays locked while the mailbox of the instance is not cleanly set up (ADR-0062, WP-M43-01 … WP-M43-04)                                                                                                                                                                                                                                                                                                                                                                                       | the portal of the customer is off until the office switches it on, a customer may sign in only then, and the registration of a customer works only with a cleanly set up mailbox — a mailbox without host, sender or password keeps the registration locked                                                                                                                                      |
| **44** | The explanations of the escalation administration stand behind the ⓘ of their place: the always-visible paragraphs of `/admin/escalation` move into the panels of the mechanism of ADR-0060, the intro into the panel of the page-level ⓘ (WP-M44-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | no explanation paragraph of the escalation page is always visible; every one opens with a tap, a mouse and a keyboard beside the thing it explains, in a text one step bigger than the meta text of the page                                                                                                                                                                                     |
| **45** | The waiting clock of an escalation rule is a condition (ADR-0064): the leaf `timer_expired` names a start value and a delay per priority (or a percent of the timeline); the rule fields `reference`/`minutes`/`percent` and the frame „Zeitliche Abfolge“ are gone, installed rules are migrated with `0069` and the administration offers the timer in the condition builder (WP-M45-00 … WP-M45-04)                                                                                                                                                                                                                                                                                                                   | a stage rule shows its condition and its actions only — the timer, when the rule has one, sits in the condition with its start value and its delay per priority; once the timer expired the rule fires exactly once and the actions run; a rule without a timer waits with zero delay from its predecessor                                                                                       |
| **46** | The escalation administration saves a draft (specs/13-ui.md §14.14): no field of the stage tab sends a request on its own, „Speichern“ validates the draft and saves stages and rules one after the other, and the two writers of the configuration serialize on one advisory lock (WP-M46-01); the channel settings save what was typed (WP-M46-02), „open“ follows the final flag of the status (WP-M46-03, WP-M46-04), the German locale is German (WP-M46-05) and the public entry asks once (WP-M46-06); the readiness planning keeps its free days, its range and its technician (WP-M46-08 … WP-M46-12)                                                                                                                                                                                                             | typing in the stage tab sends no request, an invalid draft sends nothing and marks its field, and concurrent writes of the configuration answer `200` only                                                                                                                                                                                                                                       |
| **62** | The ticket view names the contact and the way to the object: the detail answer carries the address of the object, the view shows the phone (`tel:`) and the e-mail (`mailto:`) of the reporter as one tap and links the address into the map app of the device — Apple Maps on iOS/macOS, Google Maps otherwise (WP-M62-01)                                                                                                                                                                                                                                                                                                                             | the contact of the reporter is a working `tel:` and `mailto:` link, the address opens the map app of the device in a new tab, and an object without an address shows no dead link                                                                                                                                                                                                                |
| **63** | The workflow stage asks what the administration configured: the action „Text erfassen“ names a field per language, the button of the stage asks it and the history carries the value; the hardcoded input of the work order is gone and the stage of the work order names the action (WP-M63-01 … WP-M63-03)                                                                                                                                                                                                                            | the office fills the fields of the stage it enters and the value stands in the history as „Auftragsnummer: 0815“; the input of the work order is gone and every stage asks what its rule defines                                                                                                                                                                                                                                    |
| **64** | The size of the photo stays in its tile: the bar with the size of a photo lies over the image of the ticket and never over the page (WP-M64-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | the size bar of a photo of the ticket detail page lies over its image and not as a black band over the page                                                                                                                                                                                                                                                            |
| **65** | The refusal is a stage of the workflow: the default chain carries the stage „Ablehnen“ reached by `declined`, the administration chooses the workflow action of a stage, the ticket view shows only the stages of the workflow (WP-M65-01) | the section „Eskalation & Aktionen“ carries no hard-coded button; „Ablehnen“ stands while the ticket is offered or assigned and only while its stage is active |
| **66** | The status text and colour everywhere: every status has a fixed keyword, a name per language and a colour in the administration, every page draws the status as one badge from it, the colour of a workflow stage is gone (WP-M66-01 … WP-M66-05) | the list, the ticket view, the wall display and the public pages show a status in the name and colour of `/admin/statuses`; a change there shows on every page; the workflow administration offers no stage colour |
| **67** | Pinned fields of the workflow: the action „Text erfassen“ carries „Anpinnen“, the ticket view shows the last captured value of each pinned field at the top as „Name: Wert“ (WP-M67-01, WP-M67-02) | a pinned field captured by the workflow stands at the top of the ticket view; a field never captured or no longer pinned stands nowhere |
| **68** | Statuses are one thing: the status change of the workflow names a status of the status administration, a status carries no „final“ flag, a ticket is finished by its key `CLOSED`/`CANCELLED` (WP-M68-01 … WP-M68-04) | the workflow offers the statuses of `/admin/statuses` as the target of a status change; no page shows a „final“ flag; a status the office created is open |
| **69** | The readiness answers first: the answer block with the offers and an empty list keeps its place, the own shifts stand above the calendar, every long list stays bounded and the weekly plan adds an overlapping shift by hand (WP-M69-01) | the offered or assigned shift is found and answered at the top of `/oncall` without a search, the plan stays reachable without a long scroll, and a second technician of the same hours can be planned in the same pool |
| **70** | The offer follows the end of the duty: the weekly plan offers the running week to the pool or to a group again, a member takes it, and the confirmation and the swap of a running week follow (WP-M70-01, WP-M70-02, ADR-0088) | the plan of the running week offers its unstaffed shift to the pool or to a group, a member of the target takes it, and a shift whose duty is over is refused with `409 oncall_shift_ended` |
| **71** | The position of a colleague: the action „Standort teilen“ asks a technician for his position in the rule of a stage, the colleague decides on his phone, the office and the QR-code reader of the ticket see the request and the answer, and the map of the instance draws the position (WP-M71-01 … WP-M71-07, ADR-0089) | the office configures the action in the rule of a stage, the colleague is asked over his channels, nothing is read without his tap, and the position stands in the ticket and on the map of the instance |
| **72** | The ticket view speaks German and stands in tiles: the history names the event and the reason of the workflow in the language of the interface, and every part of the view — the title, the description, the reported faults, the photos and the history — stands in the same tile (WP-M72-01) | the history of a ticket shows no machine key of the workflow, and every part of the ticket view carries the frame with the name of its content |
| **46** | The escalation administration saves a draft (specs/13-ui.md §14.14): no field of the stage tab sends a request on its own, „Speichern“ validates the draft and saves stages and rules one after the other, and the two writers of the configuration serialize on one advisory lock (WP-M46-01); the channel settings save what was typed (WP-M46-02), „open“ follows the final flag of the status (WP-M46-03, WP-M46-04), the German locale is German (WP-M46-05) and the public entry asks once (WP-M46-06); the readiness planning keeps its free days, its range and its technician (WP-M46-08 … WP-M46-12)                                                                                                           | typing in the stage tab sends no request, an invalid draft sends nothing and marks its field, and concurrent writes of the configuration answer `200` only                                                                                                                                                                                                                                       |
| **62** | The ticket view names the contact and the way to the object: the detail answer carries the address of the object, the view shows the phone (`tel:`) and the e-mail (`mailto:`) of the reporter as one tap and links the address into the map app of the device — Apple Maps on iOS/macOS, Google Maps otherwise (WP-M62-01)                                                                                                                                                                                                                                                                                                                                                                                              | the contact of the reporter is a working `tel:` and `mailto:` link, the address opens the map app of the device in a new tab, and an object without an address shows no dead link                                                                                                                                                                                                                |
| **63** | The workflow stage asks what the administration configured: the action „Text erfassen“ names a field per language, the button of the stage asks it and the history carries the value; the hardcoded input of the work order is gone and the stage of the work order names the action (WP-M63-01 … WP-M63-03)                                                                                                                                                                                                                                                                                                                                                                                                             | the office fills the fields of the stage it enters and the value stands in the history as „Auftragsnummer: 0815“; the input of the work order is gone and every stage asks what its rule defines                                                                                                                                                                                                 |
| **64** | The size of the photo stays in its tile: the bar with the size of a photo lies over the image of the ticket and never over the page (WP-M64-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | the size bar of a photo of the ticket detail page lies over its image and not as a black band over the page                                                                                                                                                                                                                                                                                      |
| **65** | The refusal is a stage of the workflow: the default chain carries the stage „Ablehnen“ reached by `declined`, the administration chooses the workflow action of a stage, the ticket view shows only the stages of the workflow (WP-M65-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | the section „Eskalation & Aktionen“ carries no hard-coded button; „Ablehnen“ stands while the ticket is offered or assigned and only while its stage is active                                                                                                                                                                                                                                   |
| **66** | The status text and colour everywhere: every status has a fixed keyword, a name per language and a colour in the administration, every page draws the status as one badge from it, the colour of a workflow stage is gone (WP-M66-01 … WP-M66-05)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | the list, the ticket view, the wall display and the public pages show a status in the name and colour of `/admin/statuses`; a change there shows on every page; the workflow administration offers no stage colour                                                                                                                                                                               |
| **67** | Pinned fields of the workflow: the action „Text erfassen“ carries „Anpinnen“, the ticket view shows the last captured value of each pinned field at the top as „Name: Wert“ (WP-M67-01, WP-M67-02)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | a pinned field captured by the workflow stands at the top of the ticket view; a field never captured or no longer pinned stands nowhere                                                                                                                                                                                                                                                          |
| **68** | Statuses are one thing: the status change of the workflow names a status of the status administration, a status carries no „final“ flag, a ticket is finished by its key `CLOSED`/`CANCELLED` (WP-M68-01 … WP-M68-04)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | the workflow offers the statuses of `/admin/statuses` as the target of a status change; no page shows a „final“ flag; a status the office created is open                                                                                                                                                                                                                                        |
| **69** | The readiness answers first: the answer block with the offers and an empty list keeps its place, the own shifts stand above the calendar, every long list stays bounded and the weekly plan adds an overlapping shift by hand (WP-M69-01)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | the offered or assigned shift is found and answered at the top of `/oncall` without a search, the plan stays reachable without a long scroll, and a second technician of the same hours can be planned in the same pool                                                                                                                                                                          |
| **70** | The offer follows the end of the duty: the weekly plan offers the running week to the pool or to a group again, a member takes it, and the confirmation and the swap of a running week follow (WP-M70-01, WP-M70-02, ADR-0088)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | the plan of the running week offers its unstaffed shift to the pool or to a group, a member of the target takes it, and a shift whose duty is over is refused with `409 oncall_shift_ended`                                                                                                                                                                                                      |
| **71** | A swap is accepted in the interface: the answer block of `/oncall` lists the swap requests of colleagues with „Übernehmen“, a route names what waits for the caller and the header counts it (WP-M71-01, WP-M71-02; first implementation in PR #127)                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | a technician accepts a swap request asked of him or of his pool on `/oncall` without the API; the entry „Bereitschaft“ shows the number of open answers                                                                                                                                                                                                                                          |
| **74** | The overlapping duty of a technician is a normal plan: the weekly plan offers a technician who already holds an overlapping duty in another pool without a marker and names the parallel pool as a fact (WP-M74-01, ADR-0078); the version of the shell reads the repository of its own directory, never an inherited `GIT_DIR` (WP-M74-02); a new workflow stage is created without an action (WP-M74-03)                                                                                                                                                                                                                                                                                                                                                                                                                                                                | the office staffs the administration, the security technology and the electrical emergency service of the same hours side by side; the plan shows the parallel duty without a warning and the assignment stays possible                                                                                                                                                                                                                                        |
| **75** | One corner and one distance for every tile: the ticket view splits „Eskalation & Aktionen“ and „Kommentar erfassen“ into two tiles, every tile reads one corner and one gap, the corner is set under „Darstellung“ (WP-M75-01) |
| **78** | The colours carry a rating of their readability: „Darstellung“ rates the contrast of the chosen colours for the dark and the light theme (WP-M78-01) |
| **79** | One build for every page: link back, title, action and one tile per section on all pages, one look of fields and buttons, a readable light theme and a guard test for new pages (WP-M79-01) |

Each phase is split into small WPs before implementation. A phase is done only
when its exit criteria and its acceptance tests pass.

### Current state and open backlog

**Phase 72 is running (WP-M72-01).** The owner looked at the history of a
ticket and read three lines where two should have been German: the event type
`offer_escalated` — the offer of the readiness that ran out — and the reason
`oncall_timeout` the workflow wrote into its payload. Both are machine keys
that reached the office untranslated; the office reads the history of every
ticket. The second part of the request was the look of the view: everything
under the tickets stands in a tile, the description, the reported faults and
the history did not. The package gives the history its texts (the name of the
event type and the text of a machine reason — the free text of a colleague
stays as it was written) and the view one frame for every part of it: the
tile `DetailTile` carries the name of its content in the header row, and the
title, the description, the reported faults, the photos, the information about
an object without one and the history stand in it.

**Phase 71 is closed (WP-M71-01 … WP-M71-07, ADR-0089).** The owner asked for a
position of a colleague in the ticket: an action under „Workflow“ named
„Standort teilen“, a stage named „Standort freigeben“, a map of OpenStreetMap in
the ticket — „aber nur wenn er das aktiviert!“. The instance knew none of the
three: the catalogue of the actions had no action that asks a person for
something, the ticket stored no position (`objectLocation` is the address of the
object, not a position of a person) and the app answered with
`default-src 'self'`, so an embedded OpenStreetMap frame or a tile from
`tile.openstreetmap.org` was blocked by the policy of the app. **ADR-0089**
decided and the phase built it:

- the request for a position is the action `request_location` of the catalogue
  (§7.5), offered in the rule of every stage like `capture_text` (ADR-0087); the
  stage „Standort freigeben“ is a stage like every other one and the office
  adds it to the chain,
- **who sees the button is a condition**: the new leaf `assignedToMe`
  („Zugewiesener Techniker = angemeldeter Benutzer“) lets only the technician of
  the ticket press the stage, and the minute scan of the escalation fires
  nothing,
- the colleague decides — a confirmation names the visibility (30 minutes), the
  deadline and the circle of recipients, the browser asks for the permission,
  and nothing is read without his tap; a position is a snapshot and never a
  track (a PWA cannot track in the background, native apps are out of scope per
  §1),
- the map is served by the instance (a proxy of the API fills the tiles of a
  configured source), so the tile server never sees the browser of the reader
  and the CSP of the app stays untouched; the public page carries a short-lived
  capability of the ticket and asks only the tiles around the visible position,
- **everybody who may see the ticket sees the position while it is visible —
  the reporter over the QR code included**, and the confirmation names this
  circle,
- there is **one** deadline for the deletion: it is set under `/admin/legal` and
  counts from the closing of the ticket,
- a comment can carry a position as well — text, photo or position, and the
  switch „nur intern“ applies to all of them.

The phase was split into eight packages: the action and the request
(WP-M71-01), the condition that names the technician (WP-M71-02), the answer of
the colleague on his phone (WP-M71-03), the map of the instance (WP-M71-04), the
public view of the QR code (WP-M71-05), the map of the public page
(WP-M71-05b), the deadline (WP-M71-06) and the position in the comment
(WP-M71-07). The security audit of the phase stands in `docs/SECURITY-PLAN.md`
— no new finding.

**WP-M71-01 — the request for a position is an action of the workflow.** The
action `request_location` joins the catalogue of the actions (§7.5) and is
offered in the rule of **every** stage: it names the target of the colleagues
who are asked (a technician, a readiness pool, a user group or the technician
of the ticket) and the visibility of the position in minutes (30 by default).
The action writes a **request**, never a position: the tables
`location_requests` and `locations` (migration `0104`) hold the request of the
workflow and the position the colleague shares after his tap, the new
permission `ticket.location` is the right to share **his own** position, and
the dispatcher writes one request per colleague with the task in his inbox. The
answer of the colleague, the map, the public view and the position in a comment
are the packages WP-M71-03 … WP-M71-07.

**WP-M71-02 — the condition names the technician of the ticket.** The action
of WP-M71-01 is free to configure for everybody; **who sees the button is a
condition**. The new leaf `assignedToMe` („Zugewiesener Techniker = angemeldeter
Benutzer“) matches when the signed-in user is the technician of the ticket
(`tickets.assigned_user_id`): the button of the stage stands for him alone, and
the server refuses the press of everybody else with `409 stage_not_available`
(ADR-0073). The leaf needs the fact `assignedUserId` of the facts of the
escalation — the press of a stage knows the signed-in user, the minute scan
does not: without the fact the leaf never matches, so a rule with the leaf
fires through the press of the assigned technician and through nothing else.
The facts of the escalation carry the ticket, not the reader: `factsFor` takes
the reader as one option of its parameters, and the stages of the ticket view
(`visibleStages`) and the press of a stage (`prepareStageEntry`,
`withStageEntry`) take the id of the signed-in user. The administration offers
the leaf like every other field of §7.4.

**WP-M71-03 — the colleague shares his position.** The request of the workflow
exists (WP-M71-01) and the button stands for the assigned technician
(WP-M71-02); this package builds the **answer**. The three routes of the
position are live: `GET /api/v1/tickets/:ticketNo/location` answers the
request of the ticket with its state, the deadline, the time of the answer and
— while the visibility lasts — the position (`ticket.read`);
`POST /api/v1/tickets/:ticketNo/location/share` takes the answer of the
colleague with the position and `POST /api/v1/tickets/:ticketNo/location/decline`
his refusal (`ticket.location`). The colleague alone decides: another colleague
gets `403 forbidden`, a request that was answered or whose deadline is past
`409 location_request_closed`, a ticket without a request
`404 location_request_not_found`. The share and the refusal write the state of
the request and an **internal** entry into the history of the ticket („Standort
geteilt von …“ / „Standort nicht freigegeben von …“) — the numbers never reach
the history, and the share is an entry of the protocol of the instance as well.
The ticket view carries the request of the position with its state: the
colleague the request names sees the panel with „Standort freigeben“ and „Nicht
freigeben“, the press of the first button opens the **confirmation** — the
visibility, the deletion deadline and the circle of recipients („für alle, die
das Ticket sehen dürfen — auch für die Betrachter über den QR-Code“) — and only
after his consent does the app read the position with
`navigator.geolocation.getCurrentPosition`; a refusal of the browser, a timeout
and an error of the device lead to the refusal path, nothing is sent. Every
other reader sees the state of the request: „wartet auf die Freigabe“ with the
deadline, „freigegeben um …“, „nicht freigegeben“ und „keine Antwort“. The map
(WP-M71-04), the public view (WP-M71-05), the deadline (WP-M71-06) and the
position in a comment (WP-M71-07) follow.

**WP-M71-04 — the map of the instance.** The position of the colleague stands
on a map — the map of the **instance**, not of a third party (ADR-0089). The
tiles come from a **proxy of the API** (`GET /api/v1/maps/tiles/:z/:x/:y.png`):
the server fetches them from the configured source (`MAP_TILE_URL` with `{z}`,
`{x}` and `{y}`, `MAP_TILE_ATTRIBUTION`, `MAP_TILE_USER_AGENT`) and answers
them as its own file. The CSP of the app therefore stays `default-src 'self'`
— no `frame-src` and no `img-src` for a foreign host — and the source never
sees the address of the reader. The route checks the three numbers (the zoom
level 0…19, the column and the row in the range of the zoom level) and never
proxies an arbitrary address: only the template of the source is filled. The
tile stays in the memory of the process for ten minutes, and the answer
carries the attribution of the source as a header. Without a source the route
answers `404 map_disabled` and the ticket view shows the link „Karte öffnen“
into the map app of the device only (Apple Maps on iOS/macOS, Google Maps
otherwise — the way of WP-M62-01). The component of the map needs no library
of its own: it computes the tile of the position (Web Mercator, zoom 16), draws
the tiles as `<img>` elements of the same origin, the marker and the circle of
the accuracy and places the attribution of the source; a broken tile leaves
the attribution and the link. **The technician of the readiness carries the
permission `ticket.location` now** — without the right to share his own
position he could not answer the request of the workflow at all; the matrix of
`specs/01-rbac.md` §3.3 and the count of the rights follow. The public view of
the QR code (WP-M71-05), the deadline (WP-M71-06) and the position in a
comment (WP-M71-07) follow.

**WP-M71-05 — the QR-code user sees the position too.** The circle of
recipients of a position is every reader of the ticket — the reporter of the
fault over the QR code included (ADR-0089 decision 7, §20.7). The public
answer of a ticket therefore carries the position as the field `location`: the
coordinates, the accuracy of the browser and the time until the position is
visible (`publicTicketLocationSchema`). The public route delivers it **only**
while `visible_until` lies ahead: after it the answer keeps the sentence of the
public page and loses the coordinates — not even in the history of the public
page. The event type `location_shared` joins `PUBLIC_TICKET_EVENT_TYPES` and
keeps its internal framing in the house (`INTERNAL_TICKET_EVENT_TYPES`): the
entry of the history names the colleague, the public answer is the sentence
„Der Techniker ist unterwegs“. The name of the colleague and the request of
the workflow never reach the public answer, and the answers of the capability
tokens stay out of the shared cache (`cache-control: no-store` — the narrow
ticket view of an object gets the header now as well). The public pages have
no session, and the route of the tiles needs `ticket.read`: they show the
marker of the position with the link into the map app of the device. The
position in a comment (WP-M71-07) follows.

**WP-M71-05b — the public page shows the map too.** The public pages have no
session, and the route of the tiles needs the permission `ticket.read`: they
showed the marker of the position with the link into the map app of the device
and no map. The public answers now carry the field `tileCapability` — a
**short-lived capability** of the ticket: an HMAC over the ticket and the
deadline of the visibility of its position, signed with the secret of the
instance (the pattern of the iCal token) and compared with `timingSafeEqual`.
The new route `GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png` serves
**only the tiles around the visible position** — a window of a few tiles per
zoom level: a capability is no open tile proxy for the internet. The tile
comes from the same source and the same cache as the internal route, and the
answer carries the attribution of the source and `cache-control: no-store`.
The capability stands in the answer **only while the position is visible**:
after the deadline the page keeps the marker and the link and asks for no
tile. Every failure of the route answers the same `404
tile_capability_invalid` — a malformed, a forged and an expired capability, a
ticket without a visible position and a tile outside the window — so the route
tells a caller neither whether a ticket exists nor where the position of the
colleague lies. The capability never enters a log line: the framework writes
no request line for the route, and the protocol of the instance records the
route pattern and never the URL. The position in a comment (WP-M71-07)
follows.

**WP-M71-06 — the deadline of the positions.** There is **one** deadline for the
positions of the colleagues (§20.9, ADR-0089 decision 8): the administration
sets it under `/admin/legal` — the group „Speicherdauer“ with the field
„Positionen von Kollegen (Monate nach Abschluss der Meldung)“ writes the
setting `privacy.location_retention_months` (default 3 months). The window
counts from the **closing of the ticket**, the start the other windows of the
instance use: the daily retention run deletes the positions and the requests of
the workflow of a closed ticket after the window (`locationsDeleted` in the log
line), an open ticket keeps its position. The generated privacy notice names the
window in its retention section, and the confirmation of the colleague on his
phone names the **effective** value of the instance — the route
`GET /api/v1/settings/location-retention` answers it — and not the constant of
the contract.

**WP-M71-07 — the position as an attachment of a comment.** The comment of a
ticket carries text, a photo or a position — one of them or all three (§20.8,
ADR-0089 decision 9). The body of a comment takes the optional field
`location` (the coordinates, the accuracy and the time the browser read the
position), and a comment with a position and **without a text** is a valid
comment. The service writes the position into `locations` — without a request
of the workflow — and the comment into the history, in one transaction; the
comment names the position it carries (`locationId` in the payload), and the
detail answer of the ticket hands the position to the readers of the comment.
The switch „nur intern“ (ADR-0034) applies to **everything** the comment
carries: the position of an internal comment stays in the house — it is no
public event and no position for the customer — while the position of a normal
comment reaches everybody who may see the ticket, the reporter over the QR code
included. The comment area carries the attachment „Standort“ next to the text:
the press opens the **confirmation** — the visibility, the storage time (the
effective window of the instance) and the consent of the colleague — and only
after it does the app read the position with the browser; a refusal of the
browser, a timeout and an error of the device attach nothing. A comment with a
position needs the network: it is never queued offline (ADR-0089 decision 10).

**Phase 45 is closed (WP-M45-00 … WP-M45-04).** The four packages of the
split are done: the shared contract evaluates the leaf `timer_expired` and
derives the threshold of the firing log from it (WP-M45-01), the escalation
scan fires a rule from its timers — a rule without a timer from the start of
its wait, the first stage still with the ticket (WP-M45-03, run before
WP-M45-02 so no gate stayed red between the commits), migration `0069`
converted the installed rules and dropped the three columns, the seed writes
the deadlines of ADR-0008 as timers (WP-M45-02), and the rule form of
`/admin/escalation` shows the condition and the actions only — the timer is
the frame „Wartezeit“ of the condition builder with the start value and the
minutes per priority or the percentage of the ticket deadline, and its ⓘ says
what happens after the expiry (WP-M45-04). The contract no longer knows
`reference`, `minutes` or `percent`; an old body that still sends them is
stored as the timer of its condition.

**WP-M45-05: a rule without a timer announces a state of the ticket
(ADR-0069).** The office wrote a rule of the stage „Prüfung“ with the
condition „the ticket has the status Prüfung“ and the action „notify the
readiness pool“, changed a ticket from „Neu“ to „Prüfung“ — and no
notification came. The cause was not a lost notification but a rule that could
never fire: the stage „Prüfung“ is reached by the workflow event
`review_started`, and that event is written in the same transaction that sets
the status „Prüfung“ — the gate of the stage and the condition of the rule
excluded each other. Every rule of a stage whose condition names the status of
that stage was dead. **ADR-0069** decides: the reached gate belongs to the rule
that **waits** for the milestone of its stage (the rule with a timer — it says
„the milestone was missed“); a rule **without** a timer announces a state of
the ticket and fires as soon as its condition holds, also after the milestone
was reached (§7.3, §7.11). The seeded rules all carry a timer, so an installed
installation changes nothing.

`/admin/escalation` again: „vor allem aber soll dieser Kasten mit Zeitliche
Abfolge aus den eskalationsstufen Feldern raus!!! nicht jede Stufe hat oder
braucht das! also rein in die Bedingung damit … dann wird es wieder ein Stück
übersichtlicher“ — and it asked for a condition that answers true once a timer
it defines has elapsed: a start value chosen from the times of the ticket and
a delay per priority. No ADR had ever decided that step — ADR-0017 and ADR-0023
kept the clock as the trigger of the rule and WP-M14-94 only framed it in the
UI. **ADR-0064** decides it now: the waiting clock is the leaf `timer_expired`
in the condition, the rule fields `reference`, `minutes` and `percent` and the
frame „Zeitliche Abfolge“ are gone, and migration `0069` converts the rules of
installed configurations. The phase is split into WP-M45-01 (the shared
contract and evaluator), WP-M45-02 (the migration and the seed), WP-M45-03
(the engine) and WP-M45-04 (the administration, the condition builder and the
texts). Every file exists in the commit of the split.

**Phase 45 is running (WP-M45-01 … WP-M45-03 are implemented).** WP-M45-01 (the
shared contract and the evaluator), WP-M45-02 (the migration `0069` and the
seed) and WP-M45-03 (the engine and the configuration service) are implemented:
the columns `reference`, `minutes` and `percent` of a rule fall, the installed
rules come out of the migration with a `timer_expired` leaf in their condition,
the seed of a fresh installation writes the same conditions (§7.2), and the
engine reads the leaf — the fact `sinceEvent` counts the minutes since an event
of the ticket (the pauses excluded), a rule with an `expired` timer is due when
**all** its timers reached their delay of the priority of the ticket, and a rule
**without** a timer waits from the start of its stage. WP-M45-02 and WP-M45-03
landed in one commit: the schema of the rule and the engine that reads it are
one unit. **WP-M45-04** (the administration, the condition builder and the
texts) stays open.

**Older phases (44 and before, 46 and later):** their record moved verbatim to [`docs/history/plan-phase-history.md`](docs/history/plan-phase-history.md) (WP-M60-10). A new phase adds its row to the table above and, when it needs prose, a short paragraph here; the backlog of record stays the `Open follow-ups` table of `work-packages/README.md`.

**The public write paths share one brake (WP-M61-01, ADR-0086, done).**
`POST /api/v1/public/auth/register` and `POST /api/v1/public/auth/password-reset`
were the second group of unauthenticated write paths of the API and their only
brake was five requests per minute and IP — each accepted request writes an
account and starts a mail. ADR-0086 puts them on the machinery of the report
path: one append-only throttle table counts the attempts over one window per IP
**and** per shared dimension, and the table gains the `account` column of
migration `0094`, which holds the SHA-256 hex of the normalised address — never
an address. A filled honeypot field is refused silently and writes nothing, a
suspicious attempt has to carry a solved Altcha challenge, and without a
configured captcha a suspicious attempt is refused with `409 registration_suspicious`
/ `409 password_reset_suspicious`, because an account has no place that marks it
as suspected spam for the office. The portal of the web app answers `400
captcha_required` with the widget of the report form, so the second captcha
system and the new route never exist.

**The ticket view names the contact and the way to the object (WP-M62-01, done).**
The report already stored the phone and the e-mail of the contact (WP-M51-03) and
the object carried its address, but the detail page showed the name of the
reporter only and no address at all — on a phone the ticket was a dead end. The
detail answer now carries `objectStreet`, `objectHouseNumber`,
`objectPostalCode` and `objectCity`; the object table gets the row „Anschrift“
with the link „Karte öffnen“ (Apple Maps on an iPhone, an iPad and a Mac, Google
Maps otherwise, in a new tab, no embedded map) and the cell of the reporter
carries the phone as a `tel:` link and the e-mail as a `mailto:` link under the
name. An object without an address shows „–“ and no link.

**Phase 63 is closed (WP-M63-01 … WP-M63-03).** The ticket view shows one
button per reachable workflow stage and the button carries the name of its stage
(§7.10) — the office reads the buttons as the actions of the workflow. The stage
of the work order said „Auftrag angelegt“ (a state) and is named „Auftrag
anlegen“ (the action) from now on; migration `0097` renames an installed stage
that still carries the former default, a stage the office renamed keeps its name
(WP-M63-01).

What the office has to fill when it enters a stage was hardcoded: the press of
the stage „Auftrag anlegen“ opened a fixed input field for the text of the work
order, and the other stages asked what their workflow event means. The owner
asked for the opposite — **every** stage asks what its own rule defines, the
name of the stage is only the label of the button, and the hardcoded input
disappears.

The action `capture_text` („Text erfassen“) is the piece: it names a field per
language (`de`/`en`), says whether the field is required and whether the entry
stays internal. The administration offers it in the rule of **every** stage
(WP-M63-02) — the office adds it where it is needed and removes it where it is
not. The runtime follows in WP-M63-03: the detail answer carries the fields of
the reachable stages, the button asks them, the press carries the values, and
the dispatcher writes them into the history as „Auftragsnummer: 0815“ — the
entry of the office member who pressed the button. A required field that is
empty refuses the press; the hardcoded input of the work order is gone.

**The size of the photo stays in its tile (WP-M64-01, done).** The ticket detail
page shows the photos of a ticket as a grid of tiles, and every tile carries the
size of its photo as a bar over the image. The bar was placed with `absolute`,
but the tile was not positioned — so the bar had no containing block inside the
tile, left it and lay over the whole page as a black band below the image. The
tile is positioned now, so the bar lies over its image at the lower edge.

**The refusal is a stage of the workflow (WP-M65-01, done).** The section
„Eskalation & Aktionen“ of the ticket view carried a hard-coded button
„Ablehnen“. The default chain carries the stage `decline` now, reached by the
event `declined`; its rule shows the button while the ticket is offered or
assigned. The administration chooses the workflow action of every stage
(„Workflow-Aktion“), so a stage „Ablehnen“ can be added, renamed or switched
off like every other stage.

**The status text and colour everywhere (WP-M66-01 … WP-M66-05, done).** The status
administration had names and a colour per status, but every page drew the
status with a fixed colour and the built-in text. Every page uses the badge of
the administration now (`GET /api/v1/statuses`), the status form has a colour
picker with a preview, and the colour of a workflow stage is removed (migration
`0100`; migration `0099` keeps the colours the badges showed so far).

**Pinned fields of the workflow (WP-M67-01, WP-M67-02, done).** The action „Text erfassen“
carries the checkbox „Anpinnen“. The entry of the capture names its action, the
ticket detail answers the last value of every pinned action, and the ticket
view shows them at the very top as „Name: Wert“.

**Statuses are one thing (WP-M68-01 … WP-M68-04, done).** The owner wants the
statuses defined in one place: the action „Statuswechsel“ of the workflow picks
a status of the status administration instead of a workflow stage (migration
`0102` converts stored actions), and a status no longer carries the flag
„final“ (migration `0103`): the API treats `CLOSED` and `CANCELLED` as finished
and every other status as open.

**Phase 70 is running (WP-M70-01 is done, WP-M70-02 is planned).** The office
reported the loss of the offer of a group: „wir hatten das doch mal so, dass
man schichten unter oncall nicht nur personen zuweisen kann sondern auch
schichtgruppen, diese werden dann angeboten … und einer aus der schichtgruppe
kann das dann annehmen … jetzt kann man nur noch fest zuweisen !!?“ Nothing was
removed — the offer to a user group (WP-M53-08) stands in the code. The option
had disappeared from the weekly plan: **ADR-0080** made the plan of a pool one
shift per week (Monday 07:00 to Friday 12:00), while the offer of **ADR-0078**
was written for a shift that had not started. From Monday morning the shift
„has started“, so the plan offered nothing and the server answered
`409 oncall_shift_started`. **ADR-0088** decides that the offer follows the
**end** of the duty: a shift that holds no duty may be offered to its pool or
to a group while `ends_at` lies ahead, a member takes the rest of the week, and
a shift whose duty is over is refused with the new code
`409 oncall_shift_ended` (WP-M70-01). The rules that protect the history — the
delete of a shift that started (ADR-0047, ADR-0058) — stay as they are.
WP-M70-02 gives the confirmation and the swap of a running week the same rule.

**Phase 74 is running (WP-M74-01).** The office reported that a technician
cannot be planned in two pools at the same time: „ich will in der Schicht
Verwaltung sein und zusätzlich in der Schicht Sicherheitstechnik“ — the weekly
plan marked every candidate who already held an overlapping duty in another
pool with „Bereits eingeteilt in {pool}“ and showed the same word in an amber
line under the row. Nothing was removed and nothing was refused: the server
never knew an overlap (`updateShift` of `apps/api/src/oncall/service.ts` has no
such check), the assignment was and is possible — **ADR-0078** decided that the
administration, the security technology and the electrical emergency service of
the same hours work together, so the overlap is the plan of the office and not
a fault of the plan. WP-M74-01 takes the fault out of the plan: the choice of
the technician offers the colleague without a marker, and the row names the
parallel pool as a fact („Zusätzlich im Pool {pool} im Dienst“). The server
keeps its rule — an overlapping duty is never refused.

**WP-M74-02: the version reads the repository of its own directory.** The
pre-push hook runs the whole test suite, and a git hook exports `GIT_DIR` to
its children. `gitVersion(cwd)` described the repository of the hook instead of
the one in `cwd`, and the test of the app version built its throwaway
repository with `git init` — with the inherited `GIT_DIR` that `git init`
reinitialized the **shared** repository: it set `core.bare = true` in the
configuration of the developer, so every linked worktree lost its working tree
and the commit of the test failed. Both git calls now run without `GIT_DIR`
and `GIT_WORK_TREE`: the environment of a hook can never change which
repository they answer.

**WP-M74-03: a new stage starts without an action.** The form „Stufe
hinzufügen“ asked for a „Workflow-Aktion“. A stage is created first; its action
and its rules are defined on the stage after it exists, never in the form that
creates it. The select left the form, a new stage is written with
`reachedBy: []`, and the tab of an existing stage keeps the select.

## 17. Work package rules

Two profiles exist. The profile is named in the header of the work package
(`format: ctx-128k` or `format: ctx-256k`) and decides the limits. The name
says the context window the package is written for, not the size of the model.

**`ctx-128k` — a 64k–128k context window.** The package is a narrow slice; the
model must finish it without losing the thread.

- max. 3–4 changed source files (tests and fixtures excluded),
- max. about 300 changed lines,
- max. 6 source files read,
- WP document max. 120 lines,
- spec excerpt max. 200 lines,
- context target 12–20k tokens, hard limit 30k for 64k models; 25–40k target and
  60k hard limit for 128k models.

**`ctx-256k` — a 256k context window.** The package is one vertical slice: the
database, the service, the route and the user interface of one feature in one
commit. The context of such a model holds it, and one commit per feature keeps
the history, the CI runs and the version tags readable.

- max. 10 changed source files (tests and fixtures excluded),
- max. 800 changed lines (the header names the number in `changed-lines`),
- max. 12 source files read,
- WP document max. 200 lines,
- spec excerpt max. 600 lines,
- context target 40–60k tokens, hard limit 100k.

Both profiles share the rules that do not depend on the size of the context
window:

- one WP = one commit = one model run,
- if a WP exceeds the limits of its profile, split it before writing code.

A new work package carries `format: ctx-256k`: the model of this repository
works with a context window of 256k and holds one feature from the database to
the user interface in one run. `ctx-128k` is the fallback for a feature that
does not fit into ten source files or 800 changed lines — and a feature that
does not fit is split, not shrunk to a layer.

Every WP contains:

- `depends-on`
- `milestone` / phase
- `context-budget`
- `spec` reference with section
- `files-read`
- `files-write`
- `interfaces`
- `task`
- `non-goals`
- `acceptance` with exact commands
- `handoff`

A `ctx-256k` package names its `changed-lines` in the header as well.

Template: `docs/WP-TEMPLATE.md` (narrow slice) and `docs/WP-TEMPLATE-256k.md`
(vertical slice). Validation: `scripts/wp-check.mjs` (added in Phase 0); it
holds the limits of every profile, accepts `small-model` as the former name of
`ctx-128k` and skips a package without a known `format`.

Layer order:

1. database schema and migration,
2. service/domain function,
3. API route and Zod schema,
4. UI and i18n,
5. tests and docs.

The layers of one feature belong together. A `ctx-256k` package may hold the
layers 1 to 5 of one feature in one commit; the order inside the package stays
as written above. A `ctx-128k` package takes one layer at a time. Do not mix
unrelated features in one WP.

## 18. Quality gates

After every WP:

```bash
npm run check
npm run build
```

### 18.1 The `check` gate

`npm run check` runs these gates in order:

1. `npm run typecheck --workspaces --if-present` — TypeScript per workspace.
   **Deviation from WP-M1-01:** the root script uses the per-workspace typechecks
   instead of one `tsc --noEmit` across all packages, because the API (Node) and
   the web (DOM) need different `lib` sets; the root `tsconfig.json` remains for
   editor and IDE support.
2. `eslint .` — flat config `eslint.config.js`, including
   `i18next/no-literal-string`.
3. `vitest run` — one Vitest project per workspace.
4. `npm run i18n:check` — de/en key parity and referenced keys (§3.1).
5. `npm run wp:check` — work-package size, context budget and required fields.
6. `npm run test:e2e` — Playwright smoke test on a throwaway database
   (`WP-M1-12`); without a reachable database or a startable browser it prints one
   notice and stays green locally, but in CI (`CI=true`) a missing prerequisite is
   an error.

**The order of the gates (WP-M28-03).** `npm run check` calls
`scripts/check.mjs`, which runs the four static gates — the typecheck, the
lint, the i18n check and the check of the work packages — **beside each
other**: they read the sources and need neither the database nor the ports of
the machine. The tests and the E2E wait for them and run one after the other,
because the tests need the database and the E2E needs the ports (3174 and 5174) and a browser. The first failure ends the gate with the exit code of the
gate that failed; no gate is skipped and none is weakened.

The Chromium of that gate is installed in the `check` job with
`npx playwright install --with-deps chromium`, whose `--with-deps` part downloads the
browser dependencies through apt from the Ubuntu package mirrors of the runner. A mirror
that cannot be resolved there (`Temporary failure resolving 'azure.archive.ubuntu.com'`,
apt exit `100`) is an infrastructure failure, not a code failure — **ADR-0018**: the step
writes `Acquire::Retries` and the apt timeouts into `/etc/apt/apt.conf.d`, caps one attempt
with `timeout 300` and repeats the install once; if the mirror stays unreachable it takes
the browser alone from the Playwright CDN and states that reduced prerequisite in the run
summary. The gate stays strict: a browser that neither apt nor the CDN can provide fails
the job, the version stays unpublished and nothing is skipped.

Phase 0 and every Docker-related WP additionally:

```bash
docker compose config
docker compose build
docker compose up -d
curl -fsS http://localhost:3080/healthz
curl -fsS http://localhost:3080/api/v1/health
docker compose down
```

The stack publishes only the web port (`WEB_PORT`). A work package must not
publish an API or database host port; direct API access for curl or monitoring
goes through the optional override `docker-compose.debug.yml`.

### 18.2 Database, migrations and seeds in development

- Local PostgreSQL 16: `docker compose -f docker-compose.dev.yml up -d db`
  (credentials as in `.env.example`).
- Migrations: `npm run db:migrate -w @stoerdesk/api`; change the schema with
  `npm run db:generate -w @stoerdesk/api` (drizzle-kit, output folder
  `apps/api/src/db/migrations`).
- Seeds are idempotent and ordered: `npx tsx src/db/seed-rbac.ts`, then
  `src/db/seed-base.ts` (bootstrap administrator from `SEED_ADMIN_EMAIL` /
  `SEED_ADMIN_PASSWORD`), then `src/db/seed-demo.ts`. Seed output never contains an
  e-mail or a password.
- API integration tests run against a real database through `TEST_DATABASE_URL`
  (fallback `DATABASE_URL`); CI provides PostgreSQL 16. Without a reachable
  database they are skipped and `npm run check` stays green — the skip verifies
  nothing, it is reported as unverified.
- The E2E (`npm run test:e2e`, `scripts/e2e-check.mjs`) uses the same connection to
  create its own throwaway database `stoerdesk_e2e_<run>`, migrates and seeds it,
  runs Playwright and drops it again — it never writes into a shared database, and
  it skips when the account may not `CREATE DATABASE`. The bundled Playwright
  Chromium is a glibc build: in a musl (Alpine) container point
  `E2E_CHROMIUM_PATH` at a distribution browser, e.g.
  `E2E_CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`.
- `scripts/docker-smoke.sh` (CI job `docker-smoke`) is the only Docker-level test;
  it runs in CI, never in an environment without a Docker daemon.

### 18.3 CI pipeline, run names and version tags

- The quality gates hang on the **version tag**: `check.yml` triggers on
  `push: tags: ['v[0-9]*']` plus `pull_request` and sets
  `run-name: ${{ github.ref_name }}`, so the run title is `v0.0.NN`. A commit
  pushed **without** its tag starts no quality-gate run and publishes nothing.
- **A run label cannot be renamed afterwards.** GitHub offers no endpoint for it, so
  the text must be in the event payload when the run starts. A tag-push payload
  carries the version but no usable single line (`head_commit.message` is the whole
  multiline message, and Actions expressions have no `substring()`). Therefore the
  publish run is **dispatched**: the `Dispatch publish run` job of a green tag
  `check` run calls
  `POST /repos/<repo>/actions/workflows/build.yml/dispatches` with the inputs
  `version`, `notes` (the commit subject), `source_run` and `mode=check`, because a
  `workflow_dispatch` payload is the only one that carries free text. `build.yml`
  titles itself `publish v0.0.NN · <commit subject>`; a manual run titles itself
  `publish <version> · manual · <ref>`. The publish job names
  (`Publish <service> image <version>`) and their job summaries (what is new,
  publisher, image names, tags, version, source SHA, source run URL) are the second
  carrier of that information.
- The dispatch is **repeated three times**: GitHub answers the endpoint sporadically
  with the server error `500` ("Failed to run workflow dispatch"), and the version of
  such a run would never publish its images although every gate of it is green (the
  run `v1.2.225` on 2026-11-25). A double dispatch of the same version is harmless —
  both runs publish the same images and promote the same `latest`, and the concurrency
  group `publish-<version>` keeps the runs apart. After the third attempt the job
  fails, the run stays red and the version keeps its missing images until a person
  dispatches the publish run by hand.
- A publish run writes the version tags of its commit (`v0.0.NN`, `0.0.NN`,
  `sha-<sha>`) and then **promotes `latest`** to the newest version that exists in
  the registry: the promotion reads the tags, takes the highest one and points
  `latest` at that manifest (`docker buildx imagetools create`). `latest` therefore
  never depends on which build finished last, and a failed build leaves it on the
  newest version that was really published. The promotions of one image are serialised
  (concurrency group `latest-<image>`), so the read of the registry and the write of
  `latest` never interleave with another promotion and `latest` can only move forward.
- **What a run and a release say.** The check run of a tag push keeps the bare version
  as its title (the push payload has no usable one-line subject). The check run that
  `tag-main.yml` dispatches for a GitHub merge hands the commit subject over as the
  `notes` input, so its title reads `v0.0.NN · <subject>`. Each published version gets
  a GitHub **release** from the `release` job of `build.yml`: its title is
  `v0.0.NN · <subject>`, its notes carry the full commit message, the commits since the
  previous version tag, the images and the publish run. An existing release is updated.
- Publish runs do **not** share one concurrency group. GitHub keeps only one
  pending run per group and cancels the previous pending one when a new run is
  queued, so a shared group made a queued publish run disappear without publishing
  its version. Each run gets the group `publish-<version>`, so no run can cancel
  another.
- **One annotated tag per commit** (`v0.0.1`, `v0.0.2`, …). `.husky/post-commit`
  reads the highest existing version tag, bumps the patch number and creates the
  annotated tag on the new commit; `.husky/post-merge` does the same for merge
  commits; rebases and already-tagged HEADs are skipped, no double tags. The hook
  prints `commit <short-hash> successful - version v0.0.N` and the hint to run
  `npm run release:push`. The tag is the version of record; the `version`
  fields in the `package.json` files stay on the current release line. Annotated
  tags are required so the push publishes them; tags are never
  pushed automatically.
- **One tag per push.** GitHub creates no tag push event when more than three tags
  are pushed at once ("Events will not be created for tags when more than three tags
  are pushed at once"), and the quality gates hang on that event: a batch push would
  leave the older commits without a check run and without published images.
  `npm run release:push` therefore pushes the branch first and every missing version
  tag in its own push, so every commit gets its own run.
- **The pre-push hook enforces it.** `.husky/pre-push` counts the `refs/tags/*`
  lines on stdin and refuses a push with more than three tags. Every work package is
  pushed immediately with `git push --follow-tags`, never batched (WP-M1-28).
- **The hooks run the same gate as CI.** `.husky/pre-commit` calls
  `npm run check:static` (typecheck, lint, i18n, wp) before the version is written,
  and `.husky/pre-push` calls `npm run check:push` (the static gates plus the
  tests, everything but the browser E2E) before the refs leave the machine. Both
  scripts call `scripts/check.mjs`, the same entry point as `npm run check`, so the
  local gate can never be weaker than the CI gate: a red typecheck in GitHub means
  the commit hook did not run, never that the local check was narrower. The E2E
  needs the runner's database and Chromium and stays in the `check` job.
- **Promotion requires a successful publish, and a deploy follows it.** The `promote`
  job runs only when `needs.publish.result == 'success'`, so a failed image build
  cannot split `latest`. The `deploy` job runs after `promote`, only for the highest
  `v[0-9]*` tag, and calls `DEPLOY_WEBHOOK_URL` (HMAC `X-Signature-256` plus the
  `X-Deploy-Token` of the documented receiver); a missing target is a skipped
  notice, never a red run (WP-M1-28).
- The version in the web shell is the application version produced by the
  development workflow. `.husky/pre-commit` writes the next version into the
  tracked `VERSION` file and stages it; `.husky/post-commit` tags exactly that
  value. Docker builds read `VERSION` from the context, so no git metadata and no
  `.env` entry is required (WP-M1-16).
- **GitHub push credentials:** the fine-grained PAT lives in the git credential
  store — file `~/.git-credentials` (helper `store`, host `github.com`, user
  `icem0`), set up once per environment. The token itself never appears in the
  repository, docs, logs or commits.

Definition of done:

- code, tests, lint, typecheck and docs agree,
- `docs/REPO-MAP.md` updated,
- no secrets or PII in the diff,
- WP acceptance commands executed and reported,
- commit follows Conventional Commits with DCO sign-off.

## 19. Open decisions

These decisions need an ADR or explicit approval before the related WP starts:

- mandatory messenger set for production — **resolved by ADR-0019**: every
  channel (ntfy, Telegram, Matrix, Signal, SMTP, Web Push, WhatsApp Web) is
  available; the admin configures them in the administration and names the
  channels that every critical ticket is notified through
  (`notifications.minimum_channels`); the environment stays the fallback,
- how the allocation of a readiness reaches the technician — **resolved by
  ADR-0021**: `oncall.assigned`, `oncall.swap_requested` and
  `oncall.unconfirmed_reminder` are notification events, the technician selects
  the channels in `/settings/notifications`, an allocated `DRAFT` readiness is
  confirmable and the outbox gains `event_type` plus a nullable `shift_id`
  (migration `0034`),
- hosting model (homelab behind Cloudflare vs. external server) — **resolved for
  the running instance**: a host checkout deployed with `docker compose up -d
--build` (ADR-0004, `docs/DEPLOYMENT.md`). The admin self-update is an
  out-of-band host update agent, never shell execution in the `api` container and
  never an OS password (ADR-0004, `specs/18-self-update.md`).
- multi-tenancy (default: no),
- contract-type deadlines stay deferred (ADR-0008); per-priority defaults resolved by ADR-0008 (WP-M6-03), editable in the administration (WP-M6-16); per-object-type deadlines (Objektart) are undecided — they need an ADR before a work package,
- the priority per object — **resolved by ADR-0029**: the standard is the setting
  `ticket.default_priority` (default `normal`), the deviations live in
  `object_priority_overrides` (WP-M14-134 … WP-M14-134i); the scope per object
  type (Objektart) stays undecided and needs its own ADR,
- the shape of the escalation configuration — **resolved by ADR-0017**: the workflow
  milestones are the stages, the deadlines per priority, the conditions and the
  actions live in the database and are maintained in `/admin/escalation`; the
  former manual stage catalogue is removed; the number of stages and the
  predecessor of a stage — **resolved by ADR-0023**: the stage set is a validated
  chain in the database, a stage names its predecessor or none; the waiting clock
  of a rule — **resolved by ADR-0064**: the clock is the leaf `timer_expired` in
  the condition — a start value and a delay per priority or a percent of the
  timeline —, the rule fields and the frame „Zeitliche Abfolge“ are gone and
  migration `0069` converts installed configurations,
- the ticket workflow as configuration — **proposed in ADR-0065**, draft in
  `specs/03-ticket-workflow.md`: status and stage are independent, buttons and
  automations share one action catalogue, a ticket ends only by a `status_change`
  into a terminal status, the deadlines leave the workflow area; needs the
  office's acceptance before phase 47 (proposed split in §3.12 of the slice),
- whether shift swaps require admin approval by default (default: yes) — **resolved by
  ADR-0011**: approval defaults to `true`, the first acceptance stays atomic and the
  original technician remains responsible until approval,
- the shape of the ticket workflow transitions — **resolved by ADR-0025**: the steps are
  rows of `ticket_transitions` (migration `0041`) whose `from_status` and `to_status` are
  foreign keys onto `ticket_statuses.key` with `ON DELETE cascade`, the 22 steps of
  `PLAN.md` §7 are seeded by that migration and `transitionTicket()` reads the table
  (WP-M14-38a … WP-M14-38c),
- the remaining hard-coded buttons of the ticket view — **open (2026-12-16)**:
  „Ablehnen“ became a stage of the workflow (WP-M65-01) and the section
  „Eskalation & Aktionen“ shall show only stages of the workflow; „Schließen“
  (`ACKNOWLEDGED`), „Wieder eröffnen“ (`CLOSED`) and „Löschen“ (`CANCELLED`)
  are still hard-coded. Converting them the same way was offered and not yet
  decided; no WP before the office decides,
- name and logo (working title: StörDesk).

Technical defaults already chosen in this plan:

- `@node-rs/argon2` for password hashing,
- `date-fns-tz` for time zones and DST,
- printable HTML QR stickers; optional `pdf-lib` later,
- Fastify OpenAPI stack,
- external notification services only,
- `nodemailer` as the SMTP transport of the e-mail channel (ADR-0009, WP-M7-07),
- `web-push` as the Web Push transport of the Web Push channel (ADR-0010, WP-M7-09).

## 20. Acceptance summary

The full, testable acceptance criteria will live in `specs/16-acceptance.md`
once that slice is filled; until then this section is authoritative. The
minimum end-to-end acceptance for the first complete release:

1. Scan a QR code, submit a report with two photos, see the ticket in the office
   list within 3 s, receive an office notification.
2. Enable flight mode, submit a report, disable flight mode: exactly one ticket
   is created, `reported_at` is the capture time.
3. Two technicians claim the same offer: exactly one wins, the other sees
   "already claimed".
4. Decline without a reason is impossible (UI and API return 422).
5. Acknowledge without a note is impossible; with note and photo the timeline
   stops.
6. An unclaimed ticket escalates after the configured deadline and the event is
   in the history.
7. Object API upsert, update and deactivate works; invalid payload returns 422
   with field errors.
8. The "no malfunction since" counter resets on a new report and ignores test
   tickets.
9. Statistics median matches the reference value from seeded test data.
10. A failed notification channel retries, then falls back; the failure is
    visible in the history and on the dashboard.
11. iPhone test: install to home screen, grant push, receive push while the app
    is closed.
12. On-call calendar: DST slot calculation, decline without reason, atomic swap,
    on-call-first offer, unstaffed warning.
