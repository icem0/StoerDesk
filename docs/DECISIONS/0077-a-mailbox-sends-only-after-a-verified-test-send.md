# ADR-0077: A mailbox sends only after a verified test send

- Status: accepted
- Date: 2026-12-02
- Stakeholders: office, administration
- Amends: ADR-0046, ADR-0069

## Context

The e-mail channel counted as configured as soon as the host and the sender
were set, and as verified always: the flow of verification existed for ntfy
only. A mailbox that was never tested, or whose settings had changed since the
last test, sent anyway — and every such message ended in a delivery failure
(`send_failed`) that the office saw as a fault of the system.

## Decision

1. **The gate is central.** A mailbox — from the saved row or from the
   environment — sends only when its settings have been verified. The gate sits
   in `readEmailChannelConfiguration`: every send path (outbox, fallback chain,
   readiness, escalation) reads the mailbox through it.
2. **A successful test send verifies the mailbox.** The test of the
   administration (`POST /api/v1/admin/channels/email/test`) reads the mailbox
   without the gate, because the test is what verifies it. When the recipient
   received the test, `notification_channel_verifications` (kind `email`) takes
   the fingerprint of the sending settings and the time.
3. **The fingerprint is a hash of the sending settings** — transport, host,
   port, user, sender, tenant, client, authentication mode. Never the secret,
   never an address in clear text. A change of one of them closes the gate again
   until the next successful test.
4. **The other kinds keep their rule** (ntfy as in WP-M14-47; the others count
   as verified as before). Their own verification flows follow the same pattern.

## Consequences

- After the update the mailbox sends nothing until the administration runs a
  successful test. The first test is the step that puts the mailbox into use.
- A failed test keeps the gate closed; the answer names the cause as before.
