# WP-M53-11: the action „Bereitschaftslage notieren“ (API)

format: ctx-256k
status: planned
depends-on: WP-M53-10
phase: 53
milestone: m53
context-budget: 80k tokens
spec: specs/07-escalation.md §7.5
spec-lines: 60
changed-lines: 420

files-read:

- PLAN.md §3, §17
- docs/DECISIONS/0079-the-readiness-shift-condition-means-reachable.md
- apps/api/src/escalation/actions.ts

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0082_escalation_readiness_note.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/oncall/readiness-report.ts
- apps/api/src/escalation/actions.ts
- packages/shared/src/i18n/server.de.json
- packages/shared/src/i18n/server.en.json
- apps/api/src/oncall/__tests__/readiness-report.integration.spec.ts

interfaces:

- action type `readiness_note`, `buildReadinessReport(db, at, locale)`

## Task

The office: „eine Aktion, die bei Aktivierung einen internen Kommentar in den
Verlauf des Tickets postet, welcher die Erreichbarkeit kommentiert: welche
Schichten sind gerade aktiv, wer hat gerade Schicht, Anzeigename und
Telefonnummer, ob die Schicht schon zugewiesen ist und wenn ja wem.“

1. The action type `readiness_note` (no configuration); migration `0082`.
2. `buildReadinessReport`: every active pool, its shifts covering the moment
   with period, state, technician, mobile number, reachable — or not staffed,
   offered, no active shift.
3. The dispatcher writes it as an `internal_comment` of the system.
4. The test: the note names the shifts, the people, the numbers and the reachability.

## Non-goals

- No notification; the note is a comment of the history.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: WP-M53-11b
