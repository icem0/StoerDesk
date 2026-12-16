# 04 — On-call

**Chapter:** 5a
**Scope:** ~280 lines
**Status:** reviewed for phase 8 (WP-M8-01), amended for the readiness rules of
WP-M14-26 (ADR-0021) and for the duty windows of WP-M15-01 (ADR-0035)

The binding summary is `PLAN.md` §8. This slice details the settings, pools,
weekly slots, the shift state machine, confirm/decline, swaps, ticket coupling
and the personal iCal feed. The decisions that `PLAN.md` left open are
ADR-0011.

## 4a.1 Settings

All on-call settings live as scalar jsonb values in the existing `settings`
table. A missing or invalid row falls back to the default; no migration is
needed for them.

| Key | Default | Validation |
| --- | --- | --- |
| `oncall.week_start_weekday` | `1` (Monday) | integer `0`–`6`, `0` = Sunday |
| `oncall.start_time` | `"07:00"` | `^([01]\d\|2[0-3]):[0-5]\d$` |
| `oncall.duration_days` | `7` | integer `1`–`28` |
| `oncall.swap_requires_admin_approval` | `true` | boolean |
| `oncall.escalate_to_group_after_min` | `10` | positive integer, max. 1440 |
| `oncall.reminder_unconfirmed_h` | `24` | positive integer, max. 720 |
| `oncall.reminder_repeat_h` | `4` | positive integer, max. 72 |
| `oncall.unfilled_warning_days` | `14` | positive integer, max. 365 |
| `oncall.default_pool_id` | — | UUID of an active pool for ticket offers and the dashboard tile |

`readOncallSettings(database)` returns the resolved values once per request and
is the only reader; it never writes. The administration page writes the keys
through `PUT /api/v1/settings/oncall` (`settings.write`), validated against the
table above.

The plan of a readiness pool has two shapes (§4a.3.2): the **continuous plan**
of ADR-0011 — the global week start, start time and duration in days — and the
**window plan**, a duty window per weekday stored on the pool (§4a.2). A stored
pool window makes the window plan the plan for that pool; without a window the
pool uses the continuous plan. The two plans belong to different scopes: the
continuous plan is global, the windows are per pool, so „Verwaltung" and
„Servicetechniker" can keep different duty times at the same time.

## 4a.2 Pools

A pool is one on-call calendar (for example "fire alarm" or "nurse call").

| Column | Type | Rule |
| --- | --- | --- |
| `id` | UUID v7 | primary key |
| `name` | text, not null | trimmed, 1–100 characters, unique case-insensitively |
| `group_id` | UUID, nullable | foreign key to `groups`, `ON DELETE SET NULL` |
| `active` | boolean, not null, default `true` | inactive pools keep their shifts but offer no new slots |
| `weekly_windows` | jsonb, not null, default `[]` | the duty windows of this pool — §4a.3.2 |
| `created_at`, `updated_at` | timestamptz | as `specs/02-data-model.md` §4.2 |

The optional `group_id` defines the pool membership: "ask the whole pool" means
the current members of that group. A pool without a group uses every active
user holding the `oncall` role. This avoids a fifth on-call table.

Pools are maintained with `oncall.admin`; reading needs `oncall.read`. A pool may
be deactivated but not deleted while it has shifts (`409 oncall_pool_in_use`).

## 4a.3 Shifts and weekly slots

| Column | Type | Rule |
| --- | --- | --- |
| `id` | UUID v7 | primary key |
| `pool_id` | UUID, not null | foreign key to `oncall_pools`, `ON DELETE CASCADE` |
| `user_id` | UUID, nullable | responsible technician, foreign key to `users`, `ON DELETE SET NULL` |
| `state` | text, not null, default `UNFILLED` | check over the six states below |
| `starts_at`, `ends_at` | timestamptz, not null | stored in UTC; `ends_at > starts_at` |
| `confirmed_at`, `declined_at` | timestamptz, nullable | set by the matching action |
| `created_by_user_id` | UUID, nullable | foreign key to `users`, `ON DELETE SET NULL` |
| `created_at`, `updated_at` | timestamptz | as §4.2 |

Indexes: `oncall_shifts(pool_id, starts_at, ends_at)` as `PLAN.md` §6 requires,
plus a unique index on `(pool_id, starts_at)` so regenerating a range is
idempotent. A shift that has not started is released by the delete; a shift
that held the duty is never deleted after it started; a shift that nobody ever
confirmed may be deleted (ADR-0047, ADR-0058, §4a.3).

States:

| State | Meaning | Counts for ticket coupling |
| --- | --- | --- |
| `UNFILLED` | slot without a technician | no |
| `DRAFT` | technician assigned, not published, still acceptable (ADR-0021) | no |
| `PLANNED` | published, technician has not confirmed | yes, with a warning |
| `CONFIRMED` | technician confirmed | yes |
| `DECLINED` | technician declined, admin must reassign | no |
| `SWAP_REQUESTED` | confirmed shift with an open swap | yes, original technician |

Transitions (admin actions carry `oncall.admin`, technician actions
`oncall.confirm` / `oncall.swap`):

```
UNFILLED / DRAFT / PLANNED / DECLINED --admin assign--> DRAFT | PLANNED
DRAFT --admin publish--> PLANNED
DRAFT --technician confirm--> CONFIRMED (ADR-0021: the acceptance publishes)
PLANNED --technician confirm--> CONFIRMED
PLANNED / CONFIRMED --technician decline (reason)--> DECLINED
CONFIRMED --technician swap request--> SWAP_REQUESTED
SWAP_REQUESTED --swap accepted/approved--> CONFIRMED (new technician)
SWAP_REQUESTED --swap rejected/withdrawn--> CONFIRMED (original technician)
```

An admin may reassign any shift before it starts and only an admin may reassign
a shift after it started (`PLAN.md` §8). A reassign of a `SWAP_REQUESTED` shift
cancels the open swap and writes `swap_cancelled`. A shift that is `CONFIRMED`
or `SWAP_REQUESTED` and that **started** cannot be deleted
(`409 oncall_shift_locked`).

**The handover of the admin (WP-M23-10).** An admin may hand a `CONFIRMED` or
a `SWAP_REQUESTED` shift over to another technician — the handover of a duty
that the office has to cover otherwise. The shift goes to `PLANNED` with the
new technician: it counts for the ticket coupling (§4a.6) again, the new
technician has to accept it, and the announcement reaches him. The handover of
a `SWAP_REQUESTED` shift cancels the open swap and writes `swap_cancelled`, as
the transitions above demand. The handover belongs to the admin alone: a
request without `oncall.admin` answers `403 forbidden`.

**The delete of a shift (ADR-0047, ADR-0058).** A shift that **has not started**
is released by the delete: every state is deletable while `starts_at` lies in
the future — `UNFILLED`, `DRAFT`, `PLANNED`, `DECLINED`, `CONFIRMED` and
`SWAP_REQUESTED`. The duty of a shift of the future was never held: nobody was
on duty, no ticket was coupled to it, and the history of the office has nothing
to record about it.

A shift that **started** keeps its place in the history: a `CONFIRMED` or
`SWAP_REQUESTED` shift is locked, and so
is every shift that was confirmed at some moment — also when the technician
declined afterwards, the confirmation stays in the row. A shift that nobody
ever confirmed may be deleted even after it started: the admin removes the
slots that were offered and never accepted. The state `UNFILLED`, `DRAFT` and
`DECLINED` are deletable that way. A `PLANNED` shift that started stays locked,
because it counted for the ticket coupling (§4a.6) and the office may have
offered a ticket on it. Every lock answers `409 oncall_shift_locked` with the
reason in its params: `state` for a confirmed or swapped shift that started,
`confirmed`
for a shift that held the duty, `started` for a published shift that started.
The events of a deleted shift go with it, as they do for every deleted shift.

**The delete of the past (ADR-0066, WP-M46-13).** A user with the right
`oncall.delete_past` removes a locked shift that started as well:
`DELETE /api/v1/oncall/shifts/:id?past=true`. The route keeps the guard
`oncall.admin`; the service checks `oncall.delete_past` and answers
`403 forbidden` without it. Without `past=true` the lock answers `409` as
above, so nobody removes the history by accident. The technician is not
informed (the duty was held already), the event `shift_deleted` carries
`past: true` before it goes with the shift, and the API log names who removed
it. The interface asks three times: the confirmation of the delete, the
warning that the shift lies in the past, and a last warning that the history
of the duty is lost for good.

**The release of a shift tells the technician (ADR-0058, WP-M34-02a).** A
technician who confirmed a shift learns that his duty is gone: the delete of a
confirmed shift and the handover of a confirmed shift to another technician
enqueue the event `oncall.released` for him. The message names the pool, the
period and the cause of the release.

The weekly plan — generating the slots of a week, assigning or reassigning a
technician, publishing a draft and deleting a slot that did not start — belongs
to the readiness view, not to the administration: the admin works on the plan
where the calendar already shows who is on duty. The view shows the plan only
with `oncall.plan` or `oncall.admin`; every action of the plan is guarded by
the server as before (`oncall.plan` for the generation, `oncall.admin` for the
assignment, the publication and the deletion). A role without those keys reads
the same calendar without the plan.

The calendar range `GET /api/v1/oncall/shifts` answers the **technician** next to
the shift (ADR-0032, WP-M14-151): the row of a shift carries `technician` with
the display data of `user_id` (`{ id, givenName, familyName, email }`, the shape
of a pool member) or `null` while the slot has no technician. The technician of
a shift need not be a member of its pool — §4a.2 makes the pool the candidates of
a swap, not the owners of a shift — so the readiness calendar reads the name from
the shift and never resolves it over the members of a pool. The answer stays
guarded by `oncall.read` like the members route of a pool; the gate to the names
is in the web app (`oncall.read_names`, WP-M14-131/132).

### 4a.3.1 Slot calculation

Slots are local wall-clock weeks, not fixed 168-hour blocks. For a requested
range the generator emits one start per `oncall.duration_days` beginning at the
configured `week_start_weekday` and `start_time` in `Europe/Berlin`; `ends_at`
is the same local time `duration_days` later. Both ends are converted to UTC
with `date-fns-tz`, so a week that contains a DST transition is 167 or 169
hours long instead of 168.

Examples (Europe/Berlin, Monday 07:00):

| Local week | UTC interval | Length |
| --- | --- | --- |
| 2026-03-23 07:00 → 2026-03-30 07:00 | 06:00Z → 05:00Z | 167 h |
| 2026-10-19 07:00 → 2026-10-26 07:00 | 05:00Z → 06:00Z | 169 h |

`generateOncallSlots({ from, to, weekStartWeekday, startTime, durationDays })`
is a pure shared function; it returns `{ startsAt, endsAt }` pairs and is the
only place the local-time rule lives. The planning service uses it and
`INSERT … ON CONFLICT (pool_id, starts_at) DO NOTHING`, so a repeated
generation never moves or overwrites an existing slot.

### 4a.3.2 Duty windows

> Amended by §4a.3.3 (ADR-0040): a window is a block that may span consecutive
> weekdays, and one block is one shift per week. The text below describes the
> one-day form, which is the block with `from` = `to`.

The continuous plan of §4a.3.1 describes a duty that never ends: one shift
covers `duration_days` days. A pool with office hours — the „Verwaltung" of the
office, on Monday from 07:30 to 17:00 and on Friday from 07:00 to 12:00 —
cannot be expressed that way, because the plan knows no end of a duty. The
window plan describes the duty of every weekday on its own and belongs to one
pool (`oncall_pools.weekly_windows`, §4a.2): every pool carries its own windows,
so two pools can keep different duty times.

A window is

| Field | Type | Rule |
| --- | --- | --- |
| `weekday` | integer | `0`–`6`, `0` = Sunday (the numbering of `week_start_weekday`) |
| `start` | text | `^([01]\d|2[0-3]):[0-5]\d$`, wall clock of `Europe/Berlin` |
| `end` | text | the same pattern, later than `start` on the same day |

At most one window per weekday; a weekday without a window is a free day. A
window that ends before it starts (a night duty) is not part of this version —
the continuous plan covers a duty around the clock.

The generator `generateOncallWindowSlots({ from, to, weeklyWindows })` is a
pure shared function beside `generateOncallSlots`. For a requested range it
emits one slot per window per week: the start is the `start` of the window on
that weekday, the end its `end` on the same day, both converted to UTC with
`date-fns-tz`. A window that contains a DST change is one hour shorter or
longer than its wall-clock length.

Example (Europe/Berlin, the windows of Monday to Thursday 07:30–17:00 and of
Friday 07:00–12:00):

| Window | Local | UTC (winter) | Length |
| --- | --- | --- | --- |
| Monday | 2026-11-02 07:30 → 17:00 | 06:30Z → 16:00Z | 9.5 h |
| Friday | 2026-11-06 07:00 → 12:00 | 06:00Z → 11:00Z | 5 h |

Every window is a shift of its own: it has a state, a technician, a
confirmation, a swap and an entry in the personal iCal feed (§4a.3, §4a.4,
§4a.5, §4a.7). Outside the windows there is no shift and therefore no on-call
person: the offer of a ticket goes to the group (§4a.6).

The window plan does not change the shifts that exist. A shift of the
continuous plan keeps its times until the admin deletes it (§4a.3); the
windows create new shifts next to it. The administration edits the windows per
pool with `PATCH /api/v1/oncall/pools/:id`; a pool without windows uses the
global continuous plan.

### 4a.3.3 Duty blocks (ADR-0040)

A duty block replaces the one-day window of §4a.3.2 as the unit of the window
plan. It is the target model; it takes effect with WP-M20-03.

| Field | Type | Rule |
| --- | --- | --- |
| `from_weekday` | integer | `0`–`6`, `0` = Sunday |
| `to_weekday` | integer | `0`–`6`, not earlier than `from_weekday` within Monday to Sunday |
| `start` | text | `HH:MM`, wall clock of `Europe/Berlin` |
| `end` | text | `HH:MM`, later than `start` |

A block that spans days is one shift per week. Its span runs from the first day
at `start` to the last day at `end`; the shift stores the pattern `weekdays`
(the covered weekdays), `daily_start` and `daily_end`. Inside the span the duty
is the daily window only: a time on a covered weekday between `daily_start` and
`daily_end` is covered, every other time of the span is not.

Example (office): Monday to Thursday 07:00–17:00 is one block, Friday 07:00–12:00
is a second block. **The plan of a pool is one shift per week** (ADR-0080,
WP-M53-13): the shift runs from the start of the first duty window of the week
to the end of the last one — Monday 07:00 to Friday 12:00 — and carries every
block of the plan as its pattern (`pattern_blocks`: the covered weekdays with
the daily window per block). The instant belongs to the duty when it lies in the
span and inside one block; the time between the blocks is not covered. A plan
with one block creates the shift of ADR-0040; equal blocks are one block. The
duty around the clock is the block Monday to Sunday, 00:00–24:00.

Parallel shifts of the same hours are created by hand (§4a.11.6). The shifts of
the older plan (one per block) are not changed; the admin deletes the future
ones before he generates the range again.

Coupling (§4a.6) and the personal iCal feed (§4a.7) read the pattern list: the
iCal feed names one recurring entry per block of the shift (`RRULE` with
`BYDAY`, the first block keeps the UID of the shift).

Confirmation, decline, swap and history (§4a.4, §4a.5, §4a.10) act on the whole
weekly shift; one technician holds it. Single days cannot be swapped in this
version.

### 4a.3.4 The plan is normalised (ADR-0044)

The plan of a pool is normalised: blocks that share the same daily window and
lie on consecutive weekdays of the week of Monday to Sunday become one block.
The weekdays between two such blocks must not be covered by another block; a
block that is separated from its neighbour by a covered weekday stays as it is.

The normalisation never changes the duty — the covered weekdays and the daily
window stay the same, only the number of blocks changes. A plan that covers a
weekday twice with different daily windows is contradictory; the normalisation
returns it unchanged and the administration resolves it.

The normalisation happens where the plan is read and written: the answer of
`GET /api/v1/oncall/pools` and the plan of the generator use the normalised
blocks, and a plan that is written with `PATCH /api/v1/oncall/pools/:id` is
stored normalised. A pool whose plan was written in the older form of §4a.3.2
(one entry per weekday) therefore shows its plan as blocks and creates one
shift per block per week — without a migration.

The shifts of the older plan stay as they are (§4a.9); the admin deletes them
and generates the blocks.

## 4a.4 Confirmation and decline

`POST /api/v1/oncall/shifts/:id/confirm` and
`POST /api/v1/oncall/shifts/:id/decline`:

- only the assigned technician or an admin may act; anyone else gets `403
  forbidden`,
- only a `DRAFT` or `PLANNED` shift can be confirmed, only a `PLANNED` or
  `CONFIRMED` shift can be declined, and never after `starts_at` (`409
  oncall_shift_started`) — the acceptance of a `DRAFT` readiness publishes it
  (ADR-0021),
- a decline requires a reason of 5–500 characters (`422
  oncall_decline_reason_required`); the ticket decline rule of `PLAN.md` §7
  applies unchanged,
- both accept an optional `clientUuid`. The `oncall_events.client_uuid` unique
  column makes a replay idempotent: the second request answers `200` with the
  current shift and does not write a second event,
- both write one append-only `oncall_events` row: `confirmed` or `declined` with
  `{ reason? }`.

The allocation announces itself (ADR-0021, WP-M14-29): `POST /api/v1/oncall/shifts`
with a `userId` and `PATCH /api/v1/oncall/shifts/:id` with a `userId` enqueue
`oncall.assigned` for that technician, `POST /api/v1/oncall/shifts/:id/swap`
enqueues `oncall.swap_requested` for the requester and for a named target. The
rows are written in the same transaction as the shift write, through the outbox
rules of `specs/10-notifications.md` §11.7 — never in a channel call. The
channel selection of the technician (`notification_preferences`, §11.4) decides
which channels they are notified through; without a selection the instance chain
of §11.1 applies.

One announcement per shift **and technician** (WP-M23-08): the target of the
row carries the id of its technician (`assignedTo`), so the guard of a second
announcement asks for the row of *this* technician. A reassignment after a
decline therefore reaches the new technician — the announcement of the first
assignment does not silence it. A row without the field — one written before
this change — belongs to nobody and blocks nothing.

Confirm and decline are the only offline writes of phase 8 (`PLAN.md` §9). The
web outbox stores them under a new Dexie table row kind; claiming from the pool
and accepting a swap stay online-only.

## 4a.5 Swap requests

| Column | Type | Rule |
| --- | --- | --- |
| `id` | UUID v7 | primary key |
| `shift_id` | UUID, not null | foreign key to `oncall_shifts`, `ON DELETE CASCADE` |
| `requested_by_user_id` | UUID, nullable | foreign key to `users`, `ON DELETE SET NULL` |
| `target_user_id` | UUID, nullable | one colleague; `NULL` asks the whole pool |
| `status` | text, not null, default `PENDING` | check over `PENDING`, `ACCEPTED`, `APPROVED`, `DECLINED`, `CANCELLED`, `EXPIRED` |
| `accepted_by_user_id` | UUID, nullable | foreign key to `users`, `ON DELETE SET NULL` |
| `accepted_at`, `approved_at` | timestamptz, nullable | |
| `approved_by_user_id` | UUID, nullable | foreign key to `users`, `ON DELETE SET NULL` |
| `created_at`, `updated_at` | timestamptz | as §4.2 |

A partial unique index allows at most one `PENDING` request per shift. Only the
confirmed technician of a shift that has not started may request a swap; the
original technician remains responsible until the swap is approved.

- `POST /api/v1/oncall/shifts/:id/swap` (`oncall.swap`) creates the request and
  moves the shift to `SWAP_REQUESTED`.
- `POST /api/v1/oncall/swaps/:id/accept` (`oncall.swap`) is atomic:
  `UPDATE oncall_swap_requests SET status='ACCEPTED', accepted_by_user_id=… WHERE
  id=… AND status='PENDING' RETURNING …`; the loser gets `409 swap_taken`. The
  request is limited to a colleague (`target_user_id`) or to pool members.
- With `oncall.swap_requires_admin_approval = true` the acceptance only records
  the candidate; `POST /api/v1/oncall/swaps/:id/approve` (`oncall.admin`) moves
  the shift to the accepting technician and the request to `APPROVED`. With the
  setting `false` the acceptance is immediately effective.
- `POST /api/v1/oncall/swaps/:id/reject` (`oncall.admin`) and
  `POST /api/v1/oncall/swaps/:id/cancel` (requester or admin) close the request
  as `DECLINED`/`CANCELLED` and return the shift to `CONFIRMED` with the
  original technician.
- A pending request cannot be accepted after `starts_at` (`409
  oncall_shift_started`); the admin then reassigns directly.

Every step writes one `oncall_events` row: `swap_requested`, `swap_accepted`,
`swap_approved`, `swap_rejected`, `swap_cancelled`.

The acceptance of a request with `target_user_id` is that colleague's alone: any
other member answers `403 forbidden` (WP-M69-01).

### 4a.5.1 The personal inbox (WP-M69-02)

- `GET /api/v1/oncall/inbox` (`oncall.read`) answers in one request what waits
  for the answer of the caller, every list only with shifts that have not
  started: `awaiting` (the own `DRAFT` and `PLANNED` shifts), `offers` (the
  offers of §4a.11.1 the caller may claim), `swapOffers` (the `PENDING` swap
  requests of colleagues asked of the caller by name or of a pool the caller is
  a member of, with `requestedBy` by name only with `oncall.read_names`) and
  `mySwaps` (the open requests the caller sent or accepted, `PENDING` or
  `ACCEPTED`).
- „Zu erledigen“ on `/oncall` lists the swap offers with „Übernehmen“, which
  calls `POST /api/v1/oncall/swaps/:id/accept`. The server refuses a request
  asked of somebody else with `403`.
- An own shift shows its open swap from `mySwaps` after a reload; „Zurückziehen“
  cancels it.
- The header entry „Bereitschaft“ carries the number of open entries (`awaiting`,
  `offers` and `swapOffers`).

## 4a.6 Ticket coupling

`resolveOnCallPerson(database, { at, poolId? })` resolves the default pool
(`oncall.default_pool_id`, otherwise the first active pool by lower-case name)
and returns one of:

- `{ kind: 'confirmed', userId, shiftId, poolId, endsAt }` — a `CONFIRMED` shift
  covers `at`,
- `{ kind: 'planned', userId, shiftId, poolId, endsAt }` — only a `PLANNED`
  shift covers `at`; the admin gets a warning,
- `{ kind: 'unstaffed', poolId }` — no confirmed or planned shift covers `at`.

`DRAFT`, `UNFILLED` and `DECLINED` never count, and a `SWAP_REQUESTED` shift
still counts with its original technician.

The existing `POST /api/v1/tickets/:ticketNo/offer` route accepts an optional
`poolId` and applies the result:

- `confirmed`/`planned`: set `tickets.offered_to_user_id` to that technician and
  `offer_escalated_at = now + oncall.escalate_to_group_after_min`;
- `unstaffed`: clear `offered_to_user_id` and append the `offered` event with
  `payload.onCall = 'unstaffed'` and `payload.warning = 'oncall_unstaffed'`;
  the response carries the same warning so the office sees it immediately;
- both set `payload.onCall`, `payload.shiftId` and `payload.poolId` on the
  `offered` event.

When the offer timeout passes while the ticket is still `OFFERED`, the minute
escalation scan clears `offered_to_user_id` and writes one `offer_escalated`
event (`PLAN.md` §8: "after the timeout or a decline they go to the group"). A
decline already returns the ticket to `WORK_ORDER_CREATED`.

`GET /api/v1/oncall/warnings` (`oncall.read`) answers the unstaffed shifts
inside `oncall.unfilled_warning_days` and the `PLANNED` shifts that start within
`oncall.reminder_unconfirmed_h`, plus the resolved default pool. The phase-9
dashboard tile reads `resolveOnCallPerson`; it is not part of phase 8.

**The reminder of a shift that was not accepted (WP-M23-09b).** The minute
escalation scan reminds the technician of a `DRAFT` or `PLANNED` shift that
starts inside `oncall.reminder_unconfirmed_h`. The scan counts the reminders of
the shift and reminds again after `oncall.reminder_repeat_h` hours, as long as
the shift waits for a decision; the row carries the number of the reminder, so
the office sees how often it asked. A row that is still on its way holds the
next reminder back — one at a time.

## 4a.7 Personal iCal feed

`GET /api/v1/oncall/ical/:token.ics` is public (no session) and answers the
`PLANNED` and `CONFIRMED` shifts of one user from 30 days ago to 180 days ahead
as an RFC 5545 calendar with UTC `DTSTART`/`DTEND`. `SUMMARY` and `DESCRIPTION`
come from the server locale of the user.

The token is `<userId>.<base64url(HMAC-SHA256(userId, SESSION_SECRET))>`, stable
per user and never stored. The route verifies the signature with a timing-safe
comparison and answers `404 ical_not_found` on any mismatch. The URL is offered
on the "my on-call" page by the share button of the readiness calendar: the
button copies the URL into the clipboard, so the user can subscribe in a
calendar app.

## 4a.8 API summary

| Method and path | Permission | Purpose |
| --- | --- | --- |
| `GET/POST /api/v1/oncall/pools` | `oncall.read` / `oncall.admin` | list and create pools |
| `PATCH/DELETE /api/v1/oncall/pools/:id` | `oncall.admin` | rename, deactivate, delete, edit the pool duty windows |
| `GET /api/v1/oncall/shifts?from=&to=&poolId=` | `oncall.read` | calendar range with the technician |
| `POST /api/v1/oncall/shifts` | `oncall.plan` | create one shift |
| `POST /api/v1/oncall/shifts/generate` | `oncall.plan` | idempotent weekly generation |
| `PATCH /api/v1/oncall/shifts/:id` | `oncall.admin` | assign, publish, reassign |
| `DELETE /api/v1/oncall/shifts/:id` | `oncall.admin` | delete a shift that has not started and a shift that was never confirmed (ADR-0047, ADR-0058) |
| `POST /api/v1/oncall/shifts/:id/remind` | `oncall.admin` | remind the technician of one shift by hand |
| `POST /api/v1/oncall/shifts/:id/confirm` | `oncall.confirm` | technician confirms |
| `POST /api/v1/oncall/shifts/:id/decline` | `oncall.confirm` | technician declines with reason |
| `POST /api/v1/oncall/shifts/:id/swap` | `oncall.swap` | request a swap |
| `POST /api/v1/oncall/swaps/:id/accept` | `oncall.swap` | atomic first acceptance |
| `POST /api/v1/oncall/swaps/:id/(approve\|reject)` | `oncall.admin` | approval decision |
| `POST /api/v1/oncall/swaps/:id/cancel` | `oncall.swap` / `oncall.admin` | withdraw |
| `GET /api/v1/oncall/shifts/:id/history` | `oncall.read` | the append-only history of one shift |
| `GET /api/v1/oncall/warnings` | `oncall.read` | unstaffed and unconfirmed slots |
| `GET /api/v1/oncall/ical/:token.ics` | — | personal calendar feed |

`oncall_events` is append-only and protected against `UPDATE`/`DELETE` by the
trigger of `PLAN.md` §15, like `ticket_events`.

## 4a.9 Boundaries

- No notification delivery in phase 8: the allocation of a readiness, a swap
  request and the reminder of an unconfirmed shift notify the technician in
  phase 14 through the outbox rules of `specs/10-notifications.md` §11.4 and
  §11.7 (ADR-0021, WP-M14-27 … WP-M14-32); the coupling of a ticket keeps
  setting target and payload only.
- The dashboard tile and statistics of `PLAN.md` §13 are phase 9; they read the
  coupling function and the shift table.
- Claiming from the pool and accepting a swap remain online-only.
- Offline support covers confirm and decline only, through the existing outbox
  mechanism.
- The iCal feed is read-only; it never writes shifts.
- The window plan creates new shifts next to the shifts of the continuous
  plan; it never changes a shift that exists. The admin deletes the future
  shifts of the old plan — a shift that has not started is released by the
  delete, and a shift that held the duty is never deleted after it started
  (§4a.3, ADR-0047, ADR-0058).
- The duty blocks of §4a.3.3 replace the day windows of a pool in the plan,
  but they never touch the shifts that exist: the shifts of the day windows of
  ADR-0035 keep their times and cover their whole span, until the admin
  deletes them. A shift without a pattern — of the continuous plan or of an
  older version — keeps covering its whole span; only the shifts of a block
  carry a pattern.

## 4a.10 Shift history

Every shift carries its append-only history (`oncall_events`, §4a.4, §4a.5) in
the shift view and in the readiness calendar: `GET /api/v1/oncall/shifts/:id/history`
(`oncall.read`) answers the events of one shift oldest first with the type, the
timestamp, the acting person, the person an assignment or a swap refers to, the
state transition of an assignment and the decline reason. A raw event payload
never leaves the route. The history names no technician to a role without
`oncall.read_names`: the API answers the people like the shift list of §4a.3 and
the web app gates the names (`WP-M14-131/132`). A click on a shift of the
readiness calendar or on an own shift opens the dialog with the state, the pool,
the period, the technician and that history.

## 4a.11 Working together (ADR-0078)

The office runs overlapping duties — administration, security technology and a
downstream electrical emergency service — so the readiness carries five tools
of cooperation (phase 53).

### 4a.11.1 Offer to the pool

- `POST /api/v1/oncall/shifts/:id/offer` (`oncall.admin`): a shift that holds
  no duty (`UNFILLED`, `DRAFT`, `PLANNED`, `DECLINED`) and **whose duty still
  lies ahead** (`ends_at > now`) is offered to its pool. The shift becomes
  `UNFILLED` without a technician,
  stores `offered_at` and `offered_by_user_id` and writes `shift_offered`; every
  member of the pool (§4a.2) receives `oncall.offered`. The technician of a
  drafted or published shift receives `oncall.released` („wieder für den Pool
  freigegeben“). A second offer of an
  offered shift answers the shift unchanged. Any other state answers
  `409 oncall_shift_invalid_transition`, a shift whose duty is over
  `409 oncall_shift_ended`.
- **The duty, not the start (ADR-0088, WP-M70-01).** The plan of a pool is one
  shift per week (§4a.3.3, ADR-0080), so the shift starts on Monday and runs to
  Friday. The offer therefore follows the **end** of the shift and not its
  start: an unstaffed week may be offered to the pool or to a user group on
  every day of the week, and a member takes the rest of it. A shift whose duty
  is over is closed (`409 oncall_shift_ended`); the rules that keep the history
  — the delete of a shift that started (§4a.3) — stay as they are.
- `POST /api/v1/oncall/shifts/:id/claim` (`oncall.confirm`): a member of the
  pool takes the offer. One conditional update (`offered_at IS NOT NULL`,
  `user_id IS NULL`, the duty still lies ahead) — the first claim wins, a later
  one answers
  `409 oncall_shift_already_taken`, a non-member `403 forbidden`. The shift is
  `CONFIRMED` with the claimer and `confirmed_at`, `offered_at` is cleared and
  `shift_claimed` is written.
- The body of the offer may name a user group (`{ groupId }`, WP-M53-08): the
  members of the group receive the offer and only they may claim it; without a
  group the members of the pool. The shift stores `offered_group_id`; another
  target offers an offered shift anew, an unknown group answers
  `400 invalid_target`. `GET /api/v1/oncall/offer-groups` (`oncall.admin`)
  answers the groups by name. The weekly plan offers „Pool … anbieten“ and
  „Gruppe … anbieten“ in the technician choice of every row and opens the
  dialog of a shift with its comments („Details & Kommentare“).
- An assignment (`PATCH`) clears `offered_at` and `offered_group_id`; the
  delete ends the offer with the shift.
- `GET /api/v1/oncall/offers` (`oncall.read`): the offered shifts whose duty
  still lies ahead in the pools the caller is a member of.
- The shift row answers `offeredAt` (nullable).

### 4a.11.2 Mobile number and contacts

- `users.mobile_phone`: nullable, 3–32 characters of `0-9`, space and
  `+ ( ) / -`. `PATCH /api/v1/users/me` takes `mobilePhone` (`null` or an empty
  string clears it); `/me` answers it.
- `GET /api/v1/oncall/shifts/:id/contacts` (`oncall.read` and
  `oncall.read_names`, both checked by the server): the technician of the shift
  with name and mobile number, and every other shift whose span overlaps the
  span of the shift and whose technician holds or is about to hold the duty
  (`DRAFT`, `PLANNED`, `CONFIRMED`, `SWAP_REQUESTED`) — pool, period, state,
  technician and number — ordered by start. The shift list of the calendar
  (`GET /api/v1/oncall/shifts`) adds `technician.mobilePhone` for a role with
  `oncall.read_names`, and the calendar cell names it as a `tel:` link beside
  the technician (ADR-0079, WP-M53-12). The dialog of a shift shows them as
  „Kontakte“ with `tel:` links to a role with `oncall.read_names`.

### 4a.11.3 Comments and mentions

- `oncall_shift_comments`: `id`, `shift_id` (cascade), `author_user_id`
  (set null), `body` (1–2000 characters, trimmed), `mentions` (uuid array),
  `created_at`. Append-only: a trigger rejects `UPDATE` and a direct `DELETE`;
  the cascade of a deleted shift removes them.
- `GET /api/v1/oncall/shifts/:id/comments` (`oncall.read`): oldest first, with
  the author and the mentioned users as display data.
- `POST /api/v1/oncall/shifts/:id/comments` (`oncall.read`), body
  `{ body, mentions? }`: every state takes a comment. The server keeps the
  mentions of active users with `oncall.read` other than the author and sends
  each of them `oncall.mentioned`. Without a mention nobody is notified.
- `GET /api/v1/oncall/mentionable` (`oncall.read_names`): every active user with
  `oncall.read`, by name — the list that opens after `@`.

### 4a.11.4 Personal reminder

- `oncall_reminder_preferences`: `user_id` (primary key), `enabled`,
  `lead_amount` (1–99), `lead_unit` (`hours`, `days`), `priority` (`low`,
  `normal`, `high`, `urgent`), `updated_at`.
- `GET`/`PUT /api/v1/oncall/reminder` (`oncall.read`): the own row; without a
  row the answer is off, 1 day, `normal`.
- The escalation scan sends `oncall.shift_reminder` for each shift of the user
  in `PLANNED`, `CONFIRMED` or `SWAP_REQUESTED` whose start is in the future
  and at most the lead away — once per shift and user
  (`oncall_shift_reminders_sent`). ntfy level: `low` 2, `normal` 3, `high` 4,
  `urgent` 5; `high` and `urgent` ask the browser push for the urgency `high`.

### 4a.11.5 The year report

- `GET /api/v1/oncall/report/:year.pdf` (`oncall.admin`), `year` 2000–2100:
  an A4 PDF rendered by the API. Every page names the date of the print in
  `Europe/Berlin`, the version of the tool and the page number. The report
  lists every shift that starts in the year (Berlin) in order of start: pool,
  period, pattern, state, technician with mobile number, confirmation, offer,
  the history of §4a.10 and the comments of §4a.11.3.
- The page `/oncall` offers the download with a choice of the year to an admin
  of the readiness.

### 4a.11.6 Parallel and overlapping shifts (WP-M53-09)

- Shifts of different pools may overlap and may start at the same time; one
  pool may hold parallel shifts of the same hours as well. The key of a shift is
  `(pool_id, starts_at, ends_at, slot)`: the generator numbers equal slots of
  one plan 0, 1, … and stays idempotent on that key, the single create takes the
  next free slot.
- The normalisation of §4a.3.4 leaves a plan untouched when a weekday is covered
  twice — with the same window (two technicians of the same hours) or with
  another one.
- The shift list answers in a fixed order — start, pool name, slot, id — and
  the calendar and the weekly plan sort the same way, so a parallel shift keeps
  its place after every write.
- The weekly plan creates the parallel shift by hand (WP-M69-01): „Schicht
  hinzufügen“ takes start and end in `Europe/Berlin`, `POST
  /api/v1/oncall/shifts` numbers the next free slot, and the assignment follows
  from the technician choice of the row. The double-booking hint of the plan
  names an overlap of the same technician across pools, but it never blocks the
  save — overlapping duties are allowed.
