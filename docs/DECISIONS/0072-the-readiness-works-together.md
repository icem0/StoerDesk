# ADR-0072: The readiness works together — pool offers, contacts, comments, reminders and the year report

- Status: accepted
- Date: 2026-12-02
- Stakeholders: administration of the readiness, technicians, office

## Context

The office runs overlapping readiness duties: the administration, the security
technology and a downstream electrical emergency service. The parties of one
period have to reach each other, and the plan has to be shown in an audit. The
office asked for five things:

1. The admin of the readiness can only assign a shift to one technician; he
   wants to **offer** a shift to the pool instead, so a member takes it.
2. Every user wants a **personal reminder** of his own shifts — a number of
   days or hours before the start, with a priority of his own.
3. The **mobile number** of a user belongs to his own settings; an open shift
   names its technician with that number and the parties of the overlapping
   shifts with theirs.
4. The **whole year** of the readiness is printed as a PDF for an audit: the
   date of the print, the version of the tool and every shift with every
   detail.
5. A shift carries **comments** from the moment it is planned. Nobody is
   notified by a comment — except a user who is named with `@`.

## Decision

1. **Offer to the pool.** A shift that holds no duty (`UNFILLED`, `DRAFT`,
   `PLANNED`, `DECLINED` — the offer clears its technician) and has not started
   is offered with `POST /api/v1/oncall/shifts/:id/offer` (`oncall.admin`). The
   shift stores `offered_at` and `offered_by_user_id`, writes the event
   `shift_offered` and notifies every member of the pool with the event
   `oncall.offered`. A member takes it with
   `POST /api/v1/oncall/shifts/:id/claim` (`oncall.confirm`): one conditional
   update — the first claim wins, a later one answers
   `409 oncall_shift_already_taken`. A claimed shift is `CONFIRMED` with the
   claimer — taking an offer is the acceptance — and writes `shift_claimed`.
   An assignment by the admin and the delete end the offer.
   `GET /api/v1/oncall/offers` answers the open offers of the pools of the
   caller.
2. **Three new readiness events** join `oncall.*`: `oncall.offered`,
   `oncall.mentioned` and `oncall.shift_reminder`. Their messages are
   translated like the release of ADR-0058 — they announce a duty, not a
   ticket — and carry no contact value.
3. **The mobile number** is `users.mobile_phone` (nullable, at most 32
   characters of digits, spaces and `+ ( ) / -`). The user writes it in
   `/settings/me` through `PATCH /api/v1/users/me`; `/me` answers it.
   `GET /api/v1/oncall/shifts/:id/contacts` answers the technician of the shift
   and the technicians of every shift of another pool whose span overlaps it,
   each with name and mobile number. The route needs `oncall.read` **and**
   `oncall.read_names` on the server: a number is personal data, so the gate is
   not left to the web app.
4. **Comments** live in `oncall_shift_comments` — append-only like the ticket
   comments: author, text (1–2000 characters), the ids of the mentioned users,
   time. Every state of a shift takes comments, `UNFILLED` and `DRAFT`
   included. `GET`/`POST /api/v1/oncall/shifts/:id/comments` need
   `oncall.read`; a comment notifies nobody but the users of its `mentions`
   (event `oncall.mentioned`, never the author). The web field opens the list
   of the users after `@` (`GET /api/v1/oncall/mentionable`, every active user
   with `oncall.read`, guarded by `oncall.read_names`); the server keeps only
   mentions of such users.
5. **The personal reminder** is one row per user in
   `oncall_reminder_preferences`: on/off, the lead (1–99) and its unit
   (`hours`, `days`), the priority (`low`, `normal`, `high`, `urgent`). The
   escalation scan sends `oncall.shift_reminder` once per shift and user
   (`oncall_shift_reminders_sent`) for every published or confirmed shift of
   the user whose start lies inside the lead. The priority maps to ntfy
   (2, 3, 4, 5) and to the urgency `high` of the browser push for `high` and
   `urgent`. `GET`/`PUT /api/v1/oncall/reminder` read and write the own row.
6. **The year report** is a PDF the API renders with `pdfkit`:
   `GET /api/v1/oncall/report/:year.pdf` (`oncall.admin`). Every page names
   the date of the print in `Europe/Berlin`, the version of the tool and the
   page number; the report lists every shift of the year in order — pool,
   period, pattern, state, technician with mobile number, confirmation, the
   offer, the history and the comments. A server PDF keeps the version of the
   tool and the content in one document that the browser cannot change.

7. **Parallel shifts (WP-M50-09).** Overlapping and parallel shifts are part of
   the plan — across pools and inside one pool. The key `(pool_id, starts_at)`
   becomes `(pool_id, starts_at, ends_at, slot)`, a weekday covered twice keeps
   its blocks in the normalisation, and every list answers in the fixed order
   start, pool name, slot, id.

## Consequences

- Migrations `0072` (offer and events), `0073` (mobile number), `0074`
  (comments), `0075` (reminder), `0076` (offer to a group) and `0077`
  (parallel shifts).
- The API gains the dependency `pdfkit`.
- The readiness stays no emergency call path (`PLAN.md` §2): no message of it
  names an emergency number.
