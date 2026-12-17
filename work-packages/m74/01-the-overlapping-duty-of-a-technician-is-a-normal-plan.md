# WP-M74-01: the overlapping duty of a technician is a normal plan

format: ctx-256k
status: done
depends-on: WP-M69-01
phase: 74
context-budget: 50k tokens
spec: specs/04-oncall.md §4a.11.6
spec-lines: 20
changed-lines: 220

files-read:

- PLAN.md §3, §8, §16, §17, §18
- specs/04-oncall.md §4a.11.6
- docs/DECISIONS/0078-the-readiness-works-together.md
- docs/repo-map/web-features.md
- apps/web/src/features/oncall/planning-section.tsx
- apps/api/src/oncall/service.ts

files-write:

- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/web/src/features/oncall/__tests__/planning-section.test.tsx
- apps/api/src/oncall/__tests__/parallel-shifts.integration.spec.ts
- specs/04-oncall.md
- docs/repo-map/web-features.md
- CHANGELOG.md
- PLAN.md
- work-packages/README.md

interfaces:

- the weekly plan: a technician who already holds an overlapping duty in
  another pool is offered without a warning — the assignment was always
  possible, the plan only called it a mistake

## Task

The office runs overlapping readiness duties: the administration, the security
technology and a downstream electrical emergency service (ADR-0078). A
technician may hold the duty in two pools at the same time, and the plan has
to show that as a normal plan.

1. The weekly plan of the readiness (`apps/web/src/features/oncall/planning-section.tsx`)
   marks every candidate who already holds an overlapping duty in another pool
   with „Bereits eingeteilt in {pool}“ — in the choice of the technician and in
   a line under the row. The server never refused such an assignment
   (`updateShift` in `apps/api/src/oncall/service.ts` knows no overlap), so the
   plan showed a mistake that never existed: the office could not plan the
   overlapping duties of ADR-0078 without a warning on every row.
2. The plan names the overlap as a fact instead of a fault: the choice of the
   technician carries no marker, and the row names the pool of the parallel
   duty in a neutral tone — „Zusätzlich im Pool {pool} im Dienst“ — so the
   office reads what it planned and not what it did wrong.
3. The texts of the de/en locale follow (de default, en complete).
4. The test of the plan proves that a technician with an overlapping duty in
   another pool is offered without a marker and that the row names the parallel
   pool; the integration test of the API proves the rule the plan rests on — the
   server never refuses the same technician in two pools at the same time.

## Non-goals

- No change of the server: the assignment of an overlapping duty was and stays
  possible — no refusal, no new error code.
- No change of the parallel shifts of one pool (§4a.11.6) and of the contacts
  of the overlapping shifts (ADR-0078 §3).
- No change of the ticket coupling: a technician on duty in two pools stays the
  on-call person of his pool.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected: all green; the new test fails before the change and passes after it.

## Handoff

- Files changed: see `files-write`.
- Interfaces added: none — the plan loses the warning of the double booking.
- Verified: `npm run check` (see the commit).
- Follow-up WP: none.
- Open question: none.
