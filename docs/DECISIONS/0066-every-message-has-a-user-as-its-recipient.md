# ADR-0066: Every message has a user as its recipient

- Status: accepted
- Date: 2026-11-30
- Stakeholders: office, admin, technician
- Amends: ADR-0030 (a pool target reached only the technicians with a running
  shift), ADR-0037 and ADR-0045 (the chain of the installation as the fallback
  of a user without a confirmed channel and as the way of `ticket.created`),
  ADR-0046 (the mailbox of the installation as a channel of that chain).

## Context

The office created a ticket on an installation whose escalation stage „Neu“
holds the rule `new#1`: action 1 notifies the readiness pool „Verwaltung“ while
that pool is staffed, action 2 notifies the same pool with priority `high` once
15 minutes passed since the report. The office is a member of the group
„Verwaltung“ behind that pool. The history of the ticket showed:

- „Benachrichtigung gesendet“ over Web Push (twice) and ntfy, and
  „Benachrichtigung fehlgeschlagen“ over e-mail — although the user had never
  confirmed an e-mail address;
- a Web Push that arrived on the device, but no entry under `/notifications`;
- no notification of the escalation rule at all.

The code explains all three:

1. `ticket.created` has no recipient. `enqueueOutbox` writes one row per channel
   of the **installation** (`configuredChannels`): Web Push to **every** device
   of the instance, ntfy to the topic of the instance, e-mail to the mailbox of
   the instance. These rows carry no user, so no inbox item is written and
   `/notifications` stays empty.
2. A pool target reaches only the technicians with a **shift** in the pool at
   this moment (ADR-0030). Membership of the group of the pool counts for
   nothing.
3. A rule of the first stage fires exactly once, at the report
   (`decisionFor`, unique key `(ticket, rule, threshold)`). Its actions are
   evaluated only in that moment, so an action whose own condition holds a
   `timer_expired` leaf can never become true.

The office stated the intended model: „eine Nachricht geht immer an einen
Adressaten … der Adressat bestimmt dann, welche Kanäle er freischaltet und
konfiguriert … es gibt Vorgaben, welche Kanäle er nutzen muss und wie viele …
wenn er nun eine Nachricht bekommen soll, dann über diese Kanäle … und Web Push
soll unter /notifications zu sehen sein“. And: „die Eskalationsregeln können so
konfiguriert werden, dass ein Bereitschaftspool benachrichtigt wird — dann soll
jeder, der dort Mitglied ist, eine Nachricht erhalten — oder eine Benutzergruppe
oder eine Person … individuell einstellbar“.

## Decision

1. **Every message has a user as its recipient.** A notification about a
   ticket or a shift is always addressed to one or more users. There is no
   broadcast to the channels of the installation any more.
2. **`ticket.created` sends nothing of its own.** Who learns about a new ticket
   is decided by the rules of the first escalation stage („Neu“). The instance
   rows of `enqueueOutbox` are gone.
3. **The targets of a `notify` action** are a user, a user group, a readiness
   pool, the assignees (`assigned`) or the assigner (`assigner`). A **group**
   reaches every member of the group. A **pool** reaches every member of the
   pool — the members of its group (`oncall_pools.group_id`), or every active
   user with the role `oncall` when the pool has no group. Whether the pool must
   be staffed is a **condition** (the `shift` leaf of ADR-0030), not the
   resolution of the target. A `notify` action without a target is invalid.
4. **The way is the recipient's.** Every recipient gets one row per confirmed
   channel and one per Web Push device set (ADR-0045 unchanged). The rule of
   the administration (§11.9) still decides only what a user must have set up.
5. **Every personal message is an inbox item.** Each row of a recipient writes
   the inbox item and the message row (`enqueuePersonalDeliveries`), Web Push
   included — `/notifications` shows every message a user received and its
   state per channel.
6. **No fallback to the installation.** A recipient without a confirmed channel
   still gets the inbox item under `/notifications`, and the administration
   gets the task „recipient not reachable“ (§11.18). A failed channel of a
   recipient falls back to the **next confirmed channel of the same
   recipient**; when none is left, the failure task of §11.18 is the last word.
7. **The timer of an action is its own clock.** An action whose condition holds
   a `timer_expired` leaf is due when its own timer elapsed — it is evaluated by
   the scan of every minute until it ran once for the ticket, also when its rule
   fired earlier.

## Alternatives

- **Keep the chain of the installation as the fallback** (ADR-0045 as is) —
  rejected: it sends to addresses and devices that belong to nobody (all
  devices of the instance, the mailbox of the instance) and the message never
  reaches the inbox of a user.
- **A fixed recipient circle for `ticket.created`** (all users with a
  permission) — rejected: the escalation stage „Neu“ already names recipients
  per pool, group or user; a second, hidden place would decide the same.
- **Keep the pool as „on duty only“ and add the group as the „all members“
  target** — rejected: the office expects „Pool“ to mean its members; the
  staffing stays expressible through the `shift` condition.
- **Forbid timers on actions in the editor** — rejected: one rule with an
  immediate and a delayed action is what the office configured and expects.

## Consequences

- Phase 46 gains WP-M46-08 (this decision, the spec and the split) and the
  child packages WP-M46-09 (the targets reach their members), WP-M46-10 (the
  timer of an action is its own clock) and WP-M46-11 (the delivery has no
  installation fallback).
- An installation that relied on the broadcast of `ticket.created` must add a
  `notify` action to its stage „Neu“; the release notes of WP-M46-11 say so.
- Stored `notify` actions without a target are normalized by the read of
  ADR-0063 into an invalid row the administration must complete (WP-M46-09).
- The instance channels stay for the alarm of the instance (§11.17) and the
  health check of a channel (§11.15); they no longer carry ticket messages.
