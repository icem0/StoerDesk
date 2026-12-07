# WP-M56-05: the storage guard test and the privacy templates

format: ctx-256k
status: done
depends-on: WP-M56-03
phase: 56
milestone: m56
context-budget: 50k tokens
spec: docs/DECISIONS/0081-legal-notices-and-data-protection-of-the-instance.md
spec-lines: 90
changed-lines: 380

files-read:

- docs/COMPLIANCE.md
- apps/web/index.html

files-write:

- apps/web/src/__tests__/storage-inventory.test.ts
- docs/COMPLIANCE.md
- docs/privacy/RECORD-OF-PROCESSING.md
- docs/privacy/PROCESSORS.md

interfaces:

- test `storage-inventory` (fails on an unlisted storage key or an external host)

## Task

ADR-0081 §7, §8: the guard test reads the source for `localStorage`, `sessionStorage`, `document.cookie` and external hosts in `index.html`, and compares them with the inventory of `docs/COMPLIANCE.md`; the templates for the record of processing (Art. 30) and the list of processor agreements.

## Non-goals

- No legal text beyond the templates.

## Acceptance

```bash
npm run check
```

## Handoff

- Phase 56 is closed. Not done, deliberately small: the legal footer on the shell and the TV page, the footer in the customer portal mails, and the mail footer is German only. These are remarks, not announced work packages.
- The inventory in `docs/COMPLIANCE.md` now lists `outbox` (IndexedDB), which the earlier table missed.
