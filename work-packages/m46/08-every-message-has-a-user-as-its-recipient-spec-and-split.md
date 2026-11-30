# WP-M46-08: every message has a user as its recipient — the decision, the spec and the split

format: ctx-256k
status: done
depends-on: WP-M46-07
phase: 46
milestone: m46
context-budget: 50k tokens
spec: specs/10-notifications.md §11.1, §11.4, §11.7, §11.18; specs/07-escalation.md §7.5
spec-lines: 140
changed-lines: 420

files-read:

- PLAN.md §17 (WP rules)
- specs/10-notifications.md §11.1, §11.4, §11.7
- specs/07-escalation.md §7.5
- docs/DECISIONS/0030-the-readiness-shift-is-a-condition-of-the-escalation.md, 0045-the-user-owns-the-channels.md
- apps/api/src/notifications/receivers.ts, apps/api/src/notifications/outbox.ts (`enqueueOutbox`, `enqueuePersonalDeliveries`)
- apps/api/src/notifications/channels/index.ts (`configuredChannels`, `webPushChannel`)
- apps/api/src/escalation/actions.ts (`dispatchEscalationActions`), apps/api/src/oncall/coupling.ts (`resolveOnDutyUserIds`)
- apps/api/src/tickets/escalation.ts (`decisionFor`, the firing key)

files-write:

- docs/DECISIONS/0066-every-message-has-a-user-as-its-recipient.md
- docs/DECISIONS.md
- specs/10-notifications.md
- specs/07-escalation.md
- work-packages/README.md
- work-packages/m46/08-every-message-has-a-user-as-its-recipient-spec-and-split.md
- work-packages/m46/09-the-targets-of-a-notification-reach-their-members.md
- work-packages/m46/10-the-timer-of-an-action-is-its-own-clock.md
- work-packages/m46/11-the-delivery-has-no-installation-fallback.md

interfaces:

- ADR-0066 — every message has a user as its recipient
- the amended rules of `specs/10-notifications.md` §11.4 and §11.7 and of
  `specs/07-escalation.md` §7.5

## Task

This package is the **decision, the spec and the split** — it writes no product
code:

1. **The report of the office.** A new ticket on an installation with the rule
   `new#1` (notify the pool „Verwaltung“ while staffed; again with `high` after
   15 minutes) produced Web Push and ntfy rows of the installation, a failed
   e-mail to the mailbox of the instance, a Web Push on the device without an
   entry under `/notifications`, and no notification of the rule for the office,
   who is a member of the group „Verwaltung“. Analysis: `ticket.created` is a
   broadcast to the installation chain without a user; a pool target reaches
   only technicians with a running shift (ADR-0030); a timer on an action of a
   first-stage rule is evaluated once at the report and never again.
2. **The model of the office:** a message always has a user as its recipient;
   the recipient's confirmed channels are the way; the rule of the
   administration decides only what a user must set up; Web Push is visible
   under `/notifications`; pool, group or person are selectable targets; a user
   without a channel gets the inbox item and the administration a task.
3. Write ADR-0066 and register it in `docs/DECISIONS.md`.
4. Amend `specs/10-notifications.md` §11.4 and §11.7 and `specs/07-escalation.md`
   §7.5 with a dated ADR-0066 note.
5. Create WP-M46-09 … WP-M46-11 **in this commit** and add them to the backlog.

## Non-goals

- No product code, no schema, no migration.
- No change of the required channels and the minimum number (§11.9).
- No change of the alarm of the instance (§11.17) or the channel health (§11.15).

## Acceptance

```bash
npm run wp:check
npm run check
```

## Handoff

- Files changed: see `files-write`
- Interfaces added: ADR-0066
- Verified: `npm run wp:check`, `npm run check`
- Follow-up WP: WP-M46-09 (`09-the-targets-of-a-notification-reach-their-members.md`)
- Follow-up WP: WP-M46-10 (`10-the-timer-of-an-action-is-its-own-clock.md`)
- Follow-up WP: WP-M46-11 (`11-the-delivery-has-no-installation-fallback.md`)
- Open question (if any): none — the office decided recipient model and fallback on 2026-11-30
