# WP-M53-10: the condition „Bereitschafts-Schicht“ means a reachable duty

format: ctx-256k
status: planned
depends-on: WP-M53-09
phase: 53
milestone: m53
context-budget: 70k tokens
spec: specs/07-escalation.md §7.4
spec-lines: 60
changed-lines: 360

files-read:

- PLAN.md §8, §17
- docs/DECISIONS/0030-the-readiness-shift-is-a-condition-of-the-escalation.md
- docs/DECISIONS/0079-the-readiness-shift-condition-means-reachable.md
- apps/api/src/oncall/coupling.ts
- apps/api/src/notifications/compliance.ts
- apps/api/src/tickets/escalation.ts

files-write:

- apps/api/src/oncall/coupling.ts
- apps/api/src/tickets/escalation.ts
- apps/api/src/escalation/stage-entry.ts
- packages/shared/src/schemas/escalation-config.ts
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/api/src/oncall/__tests__/reachable-pools.integration.spec.ts

interfaces:

- `resolveReachablePoolIds(db, at)` — the facts `staffedPools` of a rule

## Task

The office: „die Bedingung Bereitschafts-Schicht muss bedeuten, dass die dort
ausgewählte Schicht zum Zeitpunkt der Aktivierung erreichbar ist — die Schicht
ist aktiv, wurde von jemandem übernommen und ist grün, und in dieser Schicht
ist mindestens einer, dessen Kanäle den Vorgaben des Admins entsprechen.“

1. `resolveReachablePoolIds`: the pools with a `CONFIRMED` shift that covers
   the moment (span and pattern) and a technician who fulfils the channel rule.
2. The escalation scan and the entry of a stage feed the condition with it.
3. The field reads „Bereitschafts-Schicht erreichbar“ in the condition builder.
4. Test: planned, outside the daily window, without channels, confirmed with
   channels, one of two parallel shifts reachable.

## Non-goals

- No change of the target of a `notify` action (ADR-0030 decision 3).

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
