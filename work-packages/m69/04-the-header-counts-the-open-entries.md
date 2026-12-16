# WP-M69-04: the header counts the open entries of the readiness

format: ctx-256k
status: done
depends-on: WP-M69-02
phase: 69
milestone: m69
context-budget: 15k tokens
spec: specs/04-oncall.md §4a.5.1
spec-lines: 2
changed-lines: 60

files-read:

- apps/web/src/features/oncall/use-oncall-inbox.ts

files-write:

- apps/web/src/components/Shell.tsx
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- work-packages/m69/04-the-header-counts-the-open-entries.md

interfaces:

- `data-testid="nav-oncall-todo"`

## Task

1. The header entry „Bereitschaft“ carries the number of entries that wait for
   the user (own shifts to confirm, offers, swaps of colleagues); nothing
   without `oncall.read` or without an open entry.
2. The page text of the „Hilfe“ panel of `/oncall` explains the order of the
   page, „Zu erledigen“, the counter and the overlapping shifts.

## Non-goals

- No counter on other entries of the header.

## Acceptance

- The shell tests stay green; the counter reads the same query as the page.

## Handoff

- Verified: web tests of the shell, typecheck, lint.
- Follow-up WP: none.
