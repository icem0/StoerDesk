# WP-M49-01: a shift is offered to its pool and a member claims it (API)

format: ctx-256k
status: open
depends-on: none
phase: 49
milestone: m49
context-budget: 70k tokens
spec: specs/04-oncall.md §4a.3, §4a.8
spec-lines: 90
changed-lines: 650

files-read:

- PLAN.md §3, §4, §4.1, §8, §17
- docs/DECISIONS/0070-a-shift-is-offered-to-its-pool.md
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/routes.ts
- apps/api/src/oncall/swaps.ts
- apps/api/src/oncall/events.ts
- packages/shared/src/schemas/oncall.ts
- packages/shared/src/permissions.ts

files-write:

- packages/shared/src/permissions.ts
- packages/shared/src/schemas/oncall.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0071_oncall_shift_offered.sql
- apps/api/src/oncall/offers.ts
- apps/api/src/oncall/offer-routes.ts
- apps/api/src/oncall/events.ts
- apps/api/src/oncall/**tests**/offers.integration.spec.ts

interfaces:

- permission `oncall.offer`; state `OFFERED`
- `POST|DELETE /api/v1/oncall/shifts/:id/offer`, `POST /api/v1/oncall/shifts/:id/claim`

## Task

1. Key `oncall.offer` in `PERMISSIONS` and `PERMISSION_KEYS` (admin only by default).
2. Migration: add `OFFERED` to the state check of `oncall_shifts`.
3. Offer, withdraw and claim as in ADR-0070 (atomic claim, `409 oncall_shift_taken`,
   pool membership, no claim after `starts_at`, approval by
   `oncall.swap_requires_admin_approval`).
4. Events `shift_offered`, `shift_offer_withdrawn`, `shift_claimed`.
5. Tests: guarded by the key, race of two claimants (one 409), both approval
   settings, `OFFERED` does not count for the ticket coupling.

## Non-goals

- No UI and no notification (WP-M49-02).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run wp:check
```

## Handoff

- Follow-up WP: WP-M49-02
