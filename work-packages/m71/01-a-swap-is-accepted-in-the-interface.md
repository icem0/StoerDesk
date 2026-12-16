# WP-M71-01: a swap is accepted in the interface

format: ctx-256k
status: done
depends-on: WP-M70-01
phase: 71
context-budget: 80k tokens
spec: specs/04-oncall.md §4a.5, §4a.11.1
spec-lines: 60
changed-lines: 600

files-read:

- PLAN.md §3, §16, §17
- specs/04-oncall.md §4a.4, §4a.5, §4a.11.1
- docs/DECISIONS/0088-the-offer-follows-the-end-of-the-duty.md
- apps/api/src/oncall/swaps.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/my-shifts-page.tsx

files-write:

- packages/shared/src/schemas/oncall.ts
- apps/api/src/oncall/swaps.ts
- apps/api/src/oncall/routes.ts
- apps/api/src/oncall/**tests**/swap-routes.integration.spec.ts
- apps/web/src/features/oncall/use-oncall-inbox.ts
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/oncall/**tests**/my-shifts-page.test.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json

interfaces:

- `GET /api/v1/oncall/inbox` (`oncall.read`) — what waits for the caller
- „Übernehmen“ of a swap request in the answer block of `/oncall`

## Task

The office (2026-12-16): „Ich finde nicht, wo ich eine angebotene Schicht
annehme.“ WP-M69-01 put the offers of the pool („Übernehmen“) into the answer
block „Warten auf deine Antwort“. A **swap request** of a colleague still has no
button anywhere: `POST /api/v1/oncall/swaps/:id/accept` exists, but no page calls
it and no route tells a technician which requests wait for them.

1. `GET /api/v1/oncall/inbox` answers, for the caller, the swap requests asked of
   them or of their pool and their own open swap request.
2. The answer block of `/oncall` lists the swap requests with „Übernehmen“
   (`POST /oncall/swaps/:id/accept`), in the bounded list of WP-M69-01.
3. A swap asked of one named colleague is accepted only by that colleague
   (§4a.5 already says so; the server enforces it).
4. The own open swap request comes from the server, so „Zurückziehen“ stays
   after a reload.

A first implementation exists in PR #127 (its WP-M69-01 … WP-M69-04, written
before WP-M69-01 of main). It conflicts with main and is a source, not a base.

## Non-goals

- No change of the offer (WP-M70-01) or of the confirmation (WP-M70-02).
- No new notification event.
- The count in the header is WP-M71-02.

## Acceptance

```bash
npm run check
```

Expected result: all green; a colleague accepts a swap request from the answer
block, a request asked of someone else shows no button, and the own open
request with „Zurückziehen“ survives a reload.

## Handoff

- Files changed: see `files-write`; the swap inbox and the header badge are one change of this branch (PR for WP-M71-01 … 02).
- Interfaces added: `GET /api/v1/oncall/inbox`, „Übernehmen“ of a swap request.
- Verified: API integration tests of the swaps and offers (67), web tests of the readiness and the shell (192), typecheck, i18n check, WP check.
- Follow-up WP: none.
