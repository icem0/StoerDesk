# ADR-0068: The inbox is a notification system — one entry per message

- Status: accepted
- Date: 2026-12-01
- Stakeholders: office, on-call technicians, administration
- Amends: ADR-0052 decisions 1 and 2, ADR-0062 (throttle), `specs/10-notifications.md` §11.18

## Context

ADR-0052 made `/notifications` a list of **tasks**: one row per user and
event, no matter how many channels carry the message. In use the inbox still
reads like a log:

1. **One message, several entries.** The task is written per *call* of the
   notification layer. An escalation rule with three `notify` actions (a pool,
   a user, the assignees), two rules that fire for the same ticket, a later
   stage of the same escalation — each writes its own row. The office saw
   three entries for one message.
2. **An entry says nothing.** „Meldung ST-2026-0042 ist eskaliert.“ — no
   priority, no object, no status, no reason why the user got it. The user
   has to open every entry to learn whether it concerns him.
3. **The inbox is operated like a log.** An entry stays unread after the
   ticket was opened, there is no „mark all as read“, the tasks of a finished
   ticket count on the bell, and the list is a page size instead of a
   timeline.

## Decision

1. **One entry per user, event and subject.** The subject is the ticket
   (`ticket:<no>`), the shift (`shift:<id>`) or — for the alarm of a failed
   delivery — the channel and its machine code (`channel:<channel>:<code>`),
   else `none`. `notification_items` carries `subject_key` with a unique
   index on (user, event, subject). A repeated message **updates** the entry:
   it takes the params of the newest message, moves to the top (`last_at`),
   counts the message (`occurrences`) and is unread again. Several writes in
   one transaction — the actions of one firing — count as one message.
   Migration `0070` merges the duplicates that already exist into the newest
   one.
2. **An entry carries what the user needs to act.** The list answers the
   ticket as it stands **now** (status with its configured names and color,
   priority, object, location, short text), the configured name of the
   escalation stage, the reason (the target kind of the action: pool, user,
   assignee, assigner — written into the params by the escalation), the user
   group it came through (the group of the readiness pool; the entry names only
   the pool, the group is the filter of the page) and the latest
   delivery state per channel. The compact line of the way returns to the
   inbox — the user asked for it; the full protocol stays on
   `/admin/delivery` (amends ADR-0052 decision 2).
3. **A finished ticket finishes its entries.** An entry whose ticket has a
   status with `is_terminal` is *done*: it no longer counts on the bell and
   the alarm band and leaves the filter „open only“. Which status is final is
   configuration, never a list in the code.
4. **The inbox is operated like a notification system.** Opening an entry
   marks it as read; „mark all as read“
   (`POST /api/v1/notifications/items/read-all`) clears the inbox; the entries
   are grouped by today, yesterday and older; the filters are the kind
   (ticket, readiness, system) and the user group; „load more“ replaces the
   page size.
5. **An entry names its ticket.** Every entry of a ticket shows the ticket
   number as a link into the ticket. The alarm of a failed delivery is a
   problem of the channel: its text leads to `/admin/delivery`, filtered to
   the failed attempts of the channel; the ticket number of the failed
   message leads to the ticket.
6. **An entry says what happened, where to and who did it.** An entry of a
   ticket names its object — from the ticket as it stands now, or from the
   params of the message when the ticket is gone. An escalation names the
   status change of its rule („von … zu …“, `fromStatus`/`toStatus` in the
   params, names from the configured statuses), else the workflow stage whose
   rule fired. The release of a shift names who acted (`actorName`) and where
   the shift went: the new technician (`successorName`) or back to the pool
   (`releasedToPool`). Names are display names, never contact values.
7. **The throttle of the alarm reads the latest message.** One alarm entry per
   channel and machine code; a failure after the hour of the throttle updates
   the same entry instead of writing a new one (amends ADR-0062).

## Consequences

- The bell counts things to do, not messages: a ticket that escalates three
  times is one unread entry with „3× gemeldet“.
- A read entry that gets a new message is unread again — a new escalation
  stage is news.
- The escalation and the readiness write two more params (`targetKind`,
  `targetId`, `poolId`); they are ids and kinds, never a contact value.
