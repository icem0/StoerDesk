# WP-M69-02: the personal inbox of the readiness

format: ctx-256k
status: done
depends-on: WP-M53-15
phase: 69
milestone: m69
context-budget: 40k tokens
spec: specs/04-oncall.md §4a.5, §4a.5.1
spec-lines: 20
changed-lines: 400

files-read:

- apps/api/src/oncall/swaps.ts
- apps/api/src/oncall/swap-routes.ts
- specs/04-oncall.md

files-write:

- packages/shared/src/schemas/oncall.ts
- apps/api/src/oncall/swaps.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/oncall-inbox.tsx
- apps/web/src/features/oncall/use-oncall-inbox.ts
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/components/Shell.tsx
- work-packages/m69/02-personal-inbox-of-the-readiness.md
- work-packages/README.md

interfaces:

- `GET /api/v1/oncall/inbox` (`oncall.read`): `{ awaiting, offers, swapOffers, mySwaps }`
- `data-testid="inbox-swaps"`, `inbox-swap`, `nav-oncall-todo`

## Task

Matthias found no button to take a swap a colleague offered. `POST
/api/v1/oncall/swaps/:id/accept` existed, but no page called it and no route
listed the swaps waiting for a technician. An own open swap was lost after a
reload as well.

1. `GET /api/v1/oncall/inbox` answers what waits for the caller.
2. „Zu erledigen“ lists the swap offers with „Übernehmen“.
3. A swap asked of one colleague is accepted only by that colleague.
4. The own open swap comes from the server after a reload.
5. The header entry „Bereitschaft“ carries the count of open entries.

## Non-goals

- No change to the pool offers, which stay with `OfferedShiftsSection`.
- No change to the layout of the readiness page, which stays as merged in WP-M69-01.

## Acceptance

- `swap-routes.integration.spec.ts`: a targeted swap stands in the inbox of the
  target only, a pool swap in the inbox of every other member; a non-target
  accept answers `403`; the inbox needs a session.

## Handoff

- Verified: API integration tests of the swaps and offers, web tests of the
  readiness, typecheck.
- Follow-up WP: none.
