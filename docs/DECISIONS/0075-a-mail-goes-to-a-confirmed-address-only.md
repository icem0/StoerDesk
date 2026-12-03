# ADR-0075: A mail goes to a confirmed address only

- Status: accepted
- Date: 2026-12-02
- Stakeholders: office, administration, every user
- Amends: ADR-0046 decision 5, WP-M41-02 (the mailbox as a fallback of a user)

## Context

The office received a failed delivery „E-Mail, m365_forbidden“ for a ticket although
nobody had set up the e-mail channel for himself and nobody had confirmed an address
with the code. Two paths sent mail anyway:

1. **The broadcast of the installation** (a new ticket, a `notify` without a target):
   the e-mail channel sent to the **login address of every active user** (ADR-0046
   decision 5).
2. **The fallback of a user** without a confirmed channel (§11.7, WP-M41-02): the
   chain of the installation included the mailbox; the mail had no target and so
   reached the login address of every active user again.

A channel the user never set up must never carry a message to him.

## Decision

1. **A broadcast mail reaches the confirmed addresses only** — the e-mail accounts of
   active users with `verified_at`. The login address is no channel.
2. **Without one confirmed address the broadcast writes no e-mail row** — a mail nobody
   may receive is no delivery, and its failure would alarm the office.
3. **The mail is never a fallback.** A user without a confirmed channel is notified over
   the other channels of the installation (ntfy topic, web push), not by mail.
4. A personal message keeps its rule: it goes over the confirmed channels of the user.

## Consequences

- A user who wants mail confirms his address once on `/settings/notifications`.
- The tests that held the old rule (`receivers.unit.spec.ts`, phase-41 exit) now hold
  this one.
