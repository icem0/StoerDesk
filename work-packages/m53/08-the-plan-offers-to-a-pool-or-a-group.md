# WP-M53-08: the plan offers a shift to a pool or a user group

format: ctx-256k
status: done
depends-on: WP-M53-07
phase: 53
milestone: m53
context-budget: 80k tokens
spec: specs/04-oncall.md §4a.11.1
spec-lines: 60
changed-lines: 560

files-read:

- PLAN.md §3, §8, §17
- docs/DECISIONS/0077-the-readiness-works-together.md
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/members.ts
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/oncall/shift-admin-actions.tsx

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0080_oncall_offer_group.sql
- apps/api/src/db/migrations/meta/_journal.json
- packages/shared/src/schemas/oncall.ts
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/oncall/shift-admin-actions.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/api/src/oncall/__tests__/offer.integration.spec.ts
- apps/web/src/features/oncall/__tests__/planning-section.test.tsx

interfaces:

- `POST /api/v1/oncall/shifts/:id/offer` body `{ groupId? }`
- `GET /api/v1/oncall/offer-groups` (`oncall.admin`)
- shift row `offeredGroupId`

## Task

The office reported: „ich kann immer noch keine Schichten einem Pool oder
einer Nutzergruppe anbieten, nur zuweisen“ and „wo ist die Kommentarfunktion?“.
The offer of WP-M53-02 lived only in the dialog of a shift, the weekly plan
where the admin assigns had none, the target was the pool only, and the plan
opened no dialog — so the comments of WP-M53-05 were out of reach there.

1. Migration `0080`: `oncall_shifts.offered_group_id` (set null).
2. The offer takes an optional user group: its members receive the offer and
   may claim it; without a group the members of the pool. A new target
   re-offers an offered shift. The assignment clears both.
3. `GET /api/v1/oncall/offer-groups`: the groups by name for the choice.
4. The technician choice of every row of the weekly plan gains „Pool
   anbieten“ and „Gruppe … anbieten“; an offered row reads so. Every row
   opens the dialog of the shift („Details & Kommentare“).
5. The dialog offers to the pool or a chosen group.
6. Tests: the group receives and claims, a pool member outside the group
   gets 403; the plan sends the offer.

## Non-goals

- No offer to a single user (that is the assignment).

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
