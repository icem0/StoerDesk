# WP-M69-01: the personal inbox of the readiness

format: ctx-256k
status: done
depends-on: WP-M53-15
phase: 69
milestone: m69
context-budget: 40k tokens
spec: specs/04-oncall.md §4a.5, §4a.5.1
spec-lines: 30
changed-lines: 300

files-read:

- apps/api/src/oncall/service.ts
- apps/api/src/oncall/swap-routes.ts
- specs/04-oncall.md

files-write:

- packages/shared/src/schemas/oncall.ts
- apps/api/src/oncall/swaps.ts
- apps/api/src/oncall/routes.ts
- apps/api/src/oncall/__tests__/swap-routes.integration.spec.ts
- specs/04-oncall.md
- work-packages/m69/01-personal-inbox-of-the-readiness.md
- work-packages/README.md
- PLAN.md
- CHANGELOG.md

interfaces:

- `GET /api/v1/oncall/inbox` (`oncall.read`): `{ awaiting, offers, swapOffers, mySwaps }`
- `oncallInboxResponseSchema`

## Task

Matthias found no button to take a shift that was offered to him. The offer of
the pool had „Übernehmen“, but a swap a colleague asked of him or of the whole
pool had no place in the interface at all: `POST /api/v1/oncall/swaps/:id/accept`
existed, no page called it, and no route told a technician which swaps wait for
him. The own open swap request was lost after a reload as well.

1. `GET /api/v1/oncall/inbox` answers what waits for the caller: own `DRAFT`
   and `PLANNED` shifts, the claimable offers, the pending swaps asked of the
   caller or of a pool the caller is a member of (requester by name only with
   `oncall.read_names`) and the caller's own open swaps.
2. A swap asked of one colleague is accepted only by that colleague (§4a.5 said
   so, the service did not check it).

## Non-goals

- No change to the admin swap list or to the approval of a swap.

## Acceptance

- `swap-routes.integration.spec.ts`: a targeted swap stands in the inbox of the
  target only, a pool swap in the inbox of every other member, the requester
  sees it under `mySwaps`; a non-target accept answers `403`; the inbox needs a
  session.

## Handoff

- Verified: API integration tests of the swaps, typecheck.
- Follow-up WP: none.
