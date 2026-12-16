# WP-M70-02: the confirmation and the swap of a week that has begun

format: ctx-256k
status: planned
depends-on: WP-M70-01
phase: 70
context-budget: 60k tokens
spec: specs/04-oncall.md §4a.4, §4a.5
spec-lines: 60
changed-lines: 320

files-read:

- PLAN.md §3, §16, §17
- specs/04-oncall.md §4a.3.3, §4a.4, §4a.5, §4a.11.1
- docs/DECISIONS/0080-one-plan-of-a-pool-is-one-shift-per-week.md
- docs/DECISIONS/0088-the-offer-follows-the-end-of-the-duty.md
- apps/api/src/oncall/confirm.ts
- apps/api/src/oncall/swaps.ts
- apps/web/src/features/oncall/shift-answer-actions.tsx

files-write:

- apps/api/src/oncall/confirm.ts
- apps/api/src/oncall/swaps.ts
- apps/web/src/features/oncall/shift-answer-actions.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json

interfaces:

- `POST /api/v1/oncall/shifts/:id/confirm` — the confirmation while the duty lies ahead
- `POST /api/v1/oncall/shifts/:id/swap` — the swap while the duty lies ahead

## Task

WP-M70-01 gave the offer of a running week back to the pool and to a group
(ADR-0088). Two neighbours of that rule still ask for a shift that has **not
started**, and with ADR-0080 the shift of the week starts on Monday:

1. **The confirmation** (`apps/api/src/oncall/confirm.ts`): a technician who was
   assigned the week on Monday cannot confirm it any more — the answer is
   `409 oncall_shift_started`. The acceptance of a shift that has begun is
   refused as long as the duty lasts.
2. **The swap** (`apps/api/src/oncall/swaps.ts`): a pending request cannot be
   accepted after the start of the shift, so a technician who wants to give the
   rest of the week away cannot ask for it.

The decision is the same as ADR-0088: the rules that ask about the **history**
(the delete of a shift that started) stay as they are, the rules that ask about
the **duty** follow its end.

1. The confirmation answers while the duty of the shift lies ahead; a shift
   whose duty is over is refused with `409 oncall_shift_ended`.
2. The swap request, the acceptance and the approval follow the end of the
   duty as well; the request of a technician whose duty has begun is answered
   as long as the shift lasts.
3. The interface shows „Bestätigen“ and the swap button while the duty lasts;
   the texts of the refusal are the ones of ADR-0088.

## Non-goals

- No change of the delete rules and of the states.
- No change of the offer (WP-M70-01).
- No new notification.

## Acceptance

```bash
npm run check
```

Expected result: all green; the new tests fail before the change and pass
after it.

## Handoff

- Files changed: see `files-write`.
- Interfaces added: the confirmation and the swap follow the end of the duty.
- Verified: —
- Follow-up WP: none.
- Open question: the swap of a week that has begun needs the decision of the
  owner — the original technician holds the duty until the swap is approved
  (§4a.5) or the shift goes back to `PLANNED` with the new technician.
