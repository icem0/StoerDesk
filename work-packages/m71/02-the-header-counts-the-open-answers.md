# WP-M71-02: the header counts the open answers

format: ctx-256k
status: done
depends-on: WP-M71-01
phase: 71
context-budget: 40k tokens
spec: specs/04-oncall.md §4a.11.1
spec-lines: 20
changed-lines: 120

files-read:

- PLAN.md §3, §16, §17
- specs/04-oncall.md §4a.11.1
- apps/web/src/features/oncall/use-oncall-inbox.ts
- apps/web/src/components/Shell.tsx

files-write:

- apps/web/src/components/Shell.tsx
- apps/web/src/features/oncall/use-oncall-inbox.ts
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json

interfaces:

- the count beside „Bereitschaft“ in the header menu

## Task

The office should see that a shift waits for an answer without opening
`/oncall`. The entry „Bereitschaft“ of the header carries the number of the
open entries of the answer block (shifts to confirm, offers, swap requests of
WP-M71-01); with nothing open it carries no badge.

A first implementation exists in PR #127; it is a source, not a base.

## Non-goals

- No new route: the count comes from `GET /api/v1/oncall/inbox`.
- No sound and no band (the alarm of the instance stays as it is).

## Acceptance

```bash
npm run check
```

Expected result: all green; the badge shows the count of the answer block and
disappears when it is empty.

## Handoff

- Files changed: see `files-write`; the swap inbox and the header badge are one change of this branch (PR for WP-M71-01 … 02).
- Interfaces added: the count beside „Bereitschaft“.
- Verified: API integration tests of the swaps and offers (67), web tests of the readiness and the shell (192), typecheck, i18n check, WP check.
- Follow-up WP: none.
