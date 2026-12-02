# ADR-0074: A system disruption has its own frame in the inbox

- Status: accepted
- Date: 2026-12-02
- Stakeholders: office, administration
- Amends: ADR-0068

## Context

The inbox shows the messages about tickets and the disruptions of the system
itself — a failed delivery (`notification.delivery_failed`) — in the same card.
A failed e-mail looked like a ticket message, and the office could not tell at a
glance which entries needed a look at the channels and which at the tickets.

## Decision

1. **A disruption is recognised by its event type.** `SYSTEM_DISRUPTION_EVENT_TYPES`
   in `packages/shared` lists the events that report the system and not a ticket
   or a readiness; `isSystemDisruption(eventType)` answers for an entry.
2. **The entry carries a red frame and a badge** („Systemstörung“), so that the
   kind is read without the colour alone. A ticket message never takes the frame.
3. The filter „System“ of the inbox keeps its meaning (no ticket, no readiness).

## Consequences

- A new kind of disruption joins the list in one place (the shared constant).
- Installed entries change nothing in their data; only their frame changes.
