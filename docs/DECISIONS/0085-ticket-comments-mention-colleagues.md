# ADR-0085: Ticket comments mention colleagues with @

- Status: accepted
- Date: 2026-12-10
- Stakeholders: office, technicians

## Context

The comments of a readiness shift already notify colleagues named with `@`
(ADR-0078). The comments of a ticket — the normal and the internal one — had no
such way: a colleague could only be reached by telephone or by an assignment.

## Decision

1. **Both comment kinds take mentions.** `POST /api/v1/tickets/:ticketNo/comments`
   and `…/comments/internal` accept `mentions` (user ids, at most 20). Typing `@`
   in the comment field opens the list of colleagues, as in the shift comments.
2. **Who may be mentioned:** active users who hold `ticket.read`, read from their
   effective permissions (§3.7). Offered by `GET /api/v1/tickets/mentionable`
   (guarded by `ticket.comment`). The author is never notified; ids of users who
   cannot read tickets are dropped, so a mention never leaks a ticket.
3. **The notice:** event type `ticket.mentioned`, sent over the channels the
   colleague chose (ADR-0037), with author, ticket number and the first 140
   characters of the text. The inbox shows „X hat dich im Ticket … erwähnt“.
   Without a mention nobody is notified.
4. **Append-only history:** the event payload keeps `mentions: [{ id, name }]` so
   the history marks the names; the comment itself stays unchangeable.
5. **Idempotency:** the notice is written in the transaction of the comment, so
   a replay of an offline write (same `clientUuid`) notifies nobody again.
6. **The customer never sees it:** `mentions` lives in the event payload only;
   the public status and the send view read the text, never the mentions.
7. A colleague without a confirmed channel receives no message — the rule of
   `ticket.assigned` (ADR-0037).
