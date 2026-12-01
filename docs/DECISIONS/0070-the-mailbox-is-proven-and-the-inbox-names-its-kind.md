# ADR-0070: The mailbox is proven before it sends, and the inbox names the kind of a task

- Status: accepted
- Date: 2026-12-01
- Stakeholders: office, on-call technicians, administration
- Amends: ADR-0046 (the mailbox of the instance), ADR-0068 (the inbox), `specs/10-notifications.md` §11.2, §11.18

## Context

1. **A mailbox that was never proven sent anyway.** The e-mail channel entered
   the chain as soon as a host and a sender were set, and the broadcast of a
   ticket went to the login address of every user. Nobody had proved that the
   server works and nobody had confirmed an address with the one-time code, yet
   every ticket produced a failed delivery (`send_failed`), five times in a row.
2. **The inbox mixed two readers.** The addressee of the inbox is first of all a
   receiver of disturbance tickets, and only in second line an administrator.
   The task „a delivery failed“ carries the ticket number of the failed message,
   so it was filed as a ticket task and stood between the real tickets with a
   ticket number, an object and a delivery line.

## Decision

1. **The mailbox counts as a channel only when it is proven.** A test mail of
   `/admin/email` that reaches the mail server records the proof
   (`notification_channel_verifications`, kind `email`) for the fingerprint of
   host and sender. A change of host or sender drops the proof. The test mail
   itself reads the mailbox without the proof it is about to produce.
2. **Only confirmed addresses are recipients.** The mailbox is a channel only
   while at least one user confirmed his address with the one-time code, and the
   broadcast of the instance goes to confirmed addresses only — never to the
   login address. Without both conditions no e-mail delivery is queued, so no
   failed delivery and no task of the administration is produced.
3. **`/admin/email` says whether the mailbox is proven.** One line states
   „proven“ or „not proven“ and what that means.
4. **A task has a kind, and the system is not a ticket.** The kind is `ticket`,
   `oncall` or `system`. Every task of the inbox shows it as a colored badge
   („Art: System“) and a colored border. An event of the family
   `notification.*` — the alarm of a failed delivery — is always `system`, even
   though it names the ticket of the failed message; the filter of the server and
   the inbox agree. A task of the system carries no ticket data, and the inbox
   shows the tasks of the system in a block of their own below the tickets.

## Consequences

- A fresh installation sends no e-mail until the administration proved the
  mailbox and one user confirmed an address. That is the intended behaviour.
- The proof is a fact of the table, not of the process: it survives a restart.
- The ticket of a failed delivery stays readable on `/admin/delivery`.
