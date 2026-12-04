# WP-M53-15: the answer waits on top

format: ctx-256k
status: done
depends-on: WP-M53-14
phase: 53
milestone: m53
context-budget: 60k tokens
spec: specs/04-oncall.md §4a.11.1
spec-lines: 20
changed-lines: 300

files-read:

- PLAN.md §3, §17
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/members.ts
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/oncall/shift-detail-dialog.tsx
- apps/web/src/features/oncall/use-shift-actions.ts

files-write:

- apps/api/src/oncall/service.ts
- apps/api/src/oncall/__tests__/offer.integration.spec.ts
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/oncall/shift-detail-dialog.tsx
- apps/web/src/features/oncall/shift-answer-actions.tsx
- apps/web/src/features/oncall/__tests__/my-shifts-page.test.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json

interfaces:

- block „Warten auf deine Antwort“ at the top of `/oncall`
- `ShiftAnswerActions` in the shift dialog: „Bestätigen“ / „Übernehmen“
- offer candidates of a pool without a group: active users with `oncall.confirm`

## Task

The office: „auf /oncall sehe ich nirgendwo, wo ich meine angebotenen oder
zugewiesenen Schichten bestätigen oder annehmen kann.“

1. The own upcoming shifts in state DRAFT or PLANNED stand in a block
   „Warten auf deine Antwort“ at the top of the page, with „Bestätigen“ and
   „Ablehnen“; the offers („Angebotene Schichten“) follow right below it. Both
   stay hidden while nothing waits. „Kommende Schichten“ keeps the answered
   shifts.
2. The shift dialog (calendar, plan, own card) offers „Bestätigen“ for an own
   shift that waits and „Übernehmen“ for an offered shift without a
   technician — with `oncall.confirm`, before the start.
3. An offer of a pool without a group reaches every active user with
   `oncall.confirm`, not only the users of the role `oncall`; an administrator
   sees and claims it. The members of a pool for the tickets
   (`resolvePoolMemberIds`) stay unchanged.

## Non-goals

- No change of the claim rule (first wins) or of the offer to a user group.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
