# WP-M60-11: the biggest files lose their helpers

format: ctx-256k
status: done
depends-on: WP-M60-10
phase: 60
milestone: m60
context-budget: 60k tokens
spec: AGENTS.md
spec-lines: 20
changed-lines: 120

files-read:

- apps/api/src/notifications/__tests__/routes.unit.spec.ts

files-write:

- apps/api/src/notifications/outbox.ts
- apps/api/src/notifications/outbox-messages.ts
- apps/api/src/notifications/routes.ts
- apps/api/src/notifications/routes-support.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/ticket-detail-helpers.ts

interfaces:

- `outbox-messages.ts`: `messageOf`, `messageKindOf`, `ticketDeepLink`, `oncallDeepLink`
- `routes-support.ts`: `channelPatch`, `saveChannelConfiguration`, `sendTestMessage`
- `ticket-detail-helpers.ts`: `useTicket`, `STATUS_COLORS`, `parseAssignTarget`

## Task

The three biggest source files after the schema (`ticket-detail-page.tsx` with
about 2,000 lines, `notifications/routes.ts` and `notifications/outbox.ts` with
about 1,500 and 1,400) mixed pure helpers with the component, the plugin and
the job. Each helper block moves verbatim into a module of its own:

1. The message texts of the outbox (`messageOf` and its per-event builders) go
   to `outbox-messages.ts`; `outbox.ts` re-exports the public names, so no
   importer changes.
2. The helpers of the notification routes go to `routes-support.ts`; `routes.ts`
   keeps the plugin and re-exports `channelPatch`, `saveChannelConfiguration`,
   `sendTestMessage` and the options type.
3. The constants and helpers of the ticket detail page go to
   `ticket-detail-helpers.ts`.

No behaviour changes; the existing tests prove it.

## Non-goals

- The escalation files stay untouched (phase 45).
- No split of a component or of the route plugin itself: their closures share
  the state of the page and the options of the plugin.

## Acceptance

```bash
npm run check
```

## Handoff

- `report-form-page.tsx` (about 1,150 lines) can lose its helpers the same way.
