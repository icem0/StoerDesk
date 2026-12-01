# ADR-0070: The protocol of the instance — who did what, and when

- Status: accepted
- Date: 2026-12-01
- Stakeholders: administration, office

## Context

The administration asked for a log: „wann bekomme ich mein Log-System“. The
instance keeps histories of its own — `ticket_events`, `oncall_events`,
`ticket_purges`, `escalation_firings`, `bma_sync_runs`, `update_runs` and the
delivery protocol of ADR-0052 — but **no** record of what the administration
changed (users, roles, groups, statuses, the workflow, channels, settings, API
keys, webhooks) and **no** record of the sign-ins. There was no page that shows
any of it in one place; the menu entry „Zustellprotokoll“ (v1.2.294) leads to
the delivery protocol only, which names notifications, not actions.

## Decision

1. **One table `audit_events`** holds the changes of the administration and
   the sign-ins: time, area, action, actor (kind, id, label at the time), IP
   address, method and route, target, HTTP status, outcome (`ok`, `denied`,
   `failed`), the changed fields and details. The actor id has **no** foreign
   key: a deleted user leaves the row as it is.
2. **Append-only, 365 days.** A trigger rejects every `UPDATE`; a `DELETE`
   passes only for a row older than 365 days. The recorder drops the expired
   rows at most once an hour.
3. **One recorder for every writing request.** A Fastify hook records each
   `POST`, `PUT`, `PATCH` and `DELETE` of `/api/v1` by a signed-in user or an
   API key, and the anonymous sign-in, registration and password reset. The
   routes whose history is kept elsewhere stay out: tickets (`ticket_events`),
   shifts and swaps (`oncall_events`), the reports of the public form, and the
   noise of a user's own inbox (read marks, mute, web-push check).
4. **Before and after, as the user sees it.** For a `PUT`, `PATCH` or `DELETE`
   the recorder reads the target with `GET` before the handler and again after
   it, with the credentials of the request — the same address, or the item of
   the parent list whose id or key is the last parameter of the route. The row
   stores the fields that differ. The read passes the guards of the route, so
   the protocol never holds more than the user could see, and the answers of
   the API carry no secret; a field whose name says secret (password, token,
   secret, hash, credential, private) reads `***` all the same. A `POST` stores
   the fields of its body, redacted the same way. A sign-in stores no field.
   The row is written before the answer leaves, and a failing write never
   fails the request.
5. **The IP address is stored** for every row. It identifies attacks on the
   sign-in; it is personal data and lives only in the protocol, with the
   protocol's retention.
6. **One read, one page.** `GET /api/v1/audit` answers `audit_events` together
   with the existing histories as one list, newest first, with the filters
   source, area, user, time range and a search, paged by time. The page
   „Protokoll (Log)“ (`/admin/protocol`) stands first in the administration
   section of the settings.
7. **A right of its own: `audit.read`.** The admin role holds it by the seed;
   another role gets it in the role administration.

## Consequences

- Every write of the administration costs one or two internal reads; the
  writes of the administration are rare, the cost is accepted.
- A route without a readable state (an action such as „Testnachricht senden“)
  records its body, not a difference.
- The delivery protocol of ADR-0052 stays where it is; it answers „who got
  which message“, the protocol answers „who did what“.
