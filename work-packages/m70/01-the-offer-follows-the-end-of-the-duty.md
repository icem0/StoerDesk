# WP-M70-01: the offer follows the end of the duty

format: ctx-256k
status: done
depends-on: WP-M69-01
phase: 70
context-budget: 60k tokens
spec: specs/04-oncall.md §4a.11.1
spec-lines: 40
changed-lines: 189

files-read:

- PLAN.md §3, §16, §17
- specs/04-oncall.md §4a.3.3, §4a.11.1
- docs/DECISIONS/0078-the-readiness-works-together.md
- docs/DECISIONS/0080-one-plan-of-a-pool-is-one-shift-per-week.md
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/confirm.ts
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/oncall/shift-admin-actions.tsx
- apps/web/src/features/oncall/shift-answer-actions.tsx
- apps/web/src/features/oncall/offered-shifts-section.tsx
- apps/web/src/i18n/locales/de/oncall.json

files-write:

- apps/api/src/oncall/service.ts
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/oncall/shift-admin-actions.tsx
- apps/web/src/features/oncall/shift-answer-actions.tsx
- apps/web/src/features/oncall/offered-shifts-section.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/api/src/oncall/__tests__/offer.integration.spec.ts
- apps/web/src/features/oncall/__tests__/planning-section.test.tsx

interfaces:

- `POST /api/v1/oncall/shifts/:id/offer` — the offer while the duty lies ahead
- `POST /api/v1/oncall/shifts/:id/claim` — the claim while the duty lies ahead
- `GET /api/v1/oncall/offers` — the open offers of the running week
- the error code `oncall_shift_ended`

## Task

The office reported the loss of the offer of a group:

> „wir hatten das doch mal so, dass man schichten unter oncall nicht nur personen
> zuweisen kann sondern auch schichtgruppen, diese werden dann angeboten … und
> einer aus der schichtgruppe kann das dann annehmen … jetzt kann man nur noch
> fest zuweisen !!?“

Nothing was removed: the offer to a user group (WP-M53-08) stands. The option
disappeared from the weekly plan, because **ADR-0080** made the plan of a pool
one shift per week — the shift starts on Monday 07:00 and ends on Friday 12:00
— while the offer of **ADR-0078** was written for a shift that had not started.
From Monday morning the shift „has started“, the plan showed no offer at all
and the server answered `409 oncall_shift_started`.

1. **ADR-0088 decides** that the offer follows the **end** of the duty and not
   its start: a shift that holds no duty (`UNFILLED`, `DRAFT`, `PLANNED`,
   `DECLINED`) may be offered to its pool or to a user group while its duty
   still lies ahead (`ends_at > now`). A shift whose duty is over is closed
   with the new code `409 oncall_shift_ended`.
2. **The service** (`apps/api/src/oncall/service.ts`) asks for the end of the
   duty in three places: `offerShift` refuses an offer only when the duty is
   over, `claimShift` takes the shift in its conditional update while the duty
   lies ahead, and `listOffers` answers the offers of the running week.
3. **The interface** shows the offer while the duty lasts: the option group
   „Anbieten statt zuweisen“ of the weekly plan
   (`apps/web/src/features/oncall/planning-section.tsx`), the button „Anbieten“
   of the shift dialog (`shift-admin-actions.tsx`) and the button „Übernehmen“
   of an offered shift (`shift-answer-actions.tsx`) ask for the end of the duty.
   The confirmation of an assigned shift keeps its own rule — a shift that has
   begun is not confirmed any more (WP-M70-02).
4. **The texts** name the new code and say that the offer is possible while
   the week lasts (de/en).

## Non-goals

- No change of the delete rules: a shift that started keeps its place in the
  history (ADR-0047, ADR-0058, §4a.3).
- No change of the confirmation and of the swap — they are work of their own
  (WP-M70-02).
- No change of the states, of the notifications and of the ticket coupling.

## Acceptance

```bash
npm run check
```

Expected result: all green; the new tests fail before the change and pass
after it.

## Handoff

- Files changed: see `files-write`.
- Interfaces added: the error code `oncall_shift_ended`; the offer, the claim
  and the list of the offers follow the end of the duty (ADR-0088).
- Verified: `npm run check` (see the commit).
- Follow-up WP: WP-M70-02 — the confirmation and the swap of a week that has
  begun.
- Open question: none.
