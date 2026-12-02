# WP-M50-01: the admin offers a shift to the pool (API)

format: ctx-256k
status: planned
depends-on: none
phase: 50
milestone: m50
context-budget: 80k tokens
spec: specs/04-oncall.md §4a.11.1
spec-lines: 60
changed-lines: 620

files-read:

- PLAN.md §3, §6, §8, §17
- docs/DECISIONS/0072-the-readiness-works-together.md
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/routes.ts
- apps/api/src/oncall/members.ts
- apps/api/src/notifications/outbox.ts

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0072_oncall_offer.sql
- apps/api/src/db/migrations/meta/_journal.json
- packages/shared/src/schemas/oncall.ts
- packages/shared/src/schemas/notification.ts
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/routes.ts
- apps/api/src/notifications/outbox.ts
- packages/shared/src/i18n/server.de.json
- packages/shared/src/i18n/server.en.json
- apps/api/src/oncall/__tests__/offer.integration.spec.ts

interfaces:

- `POST /api/v1/oncall/shifts/:id/offer` (`oncall.admin`)
- `POST /api/v1/oncall/shifts/:id/claim` (`oncall.confirm`)
- `GET /api/v1/oncall/offers` (`oncall.read`)
- shift row `offeredAt`
- event types `oncall.offered`, `oncall.mentioned`, `oncall.shift_reminder`

## Task

1. Migration `0072`: `oncall_shifts.offered_at`, `offered_by_user_id`; the
   outbox and preference checks gain the three readiness events of ADR-0072.
2. `offerShift` and `claimShift` in the service (§4a.11.1); `updateShift`
   clears the offer.
3. The three routes; the shift row answers `offeredAt`.
4. `enqueueOncallOutbox` takes extra params and a repeatable row; `messageOf`
   writes the translated messages of the three events.
5. Integration test: offer, notify the members, first claim wins, the second
   gets 409, a non-member 403, a started shift 409.

## Non-goals

- No web interface (WP-M50-02), no comment and no reminder logic.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: WP-M50-02
