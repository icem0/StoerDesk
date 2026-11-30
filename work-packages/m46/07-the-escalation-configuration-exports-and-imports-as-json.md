# WP-M46-07: the escalation configuration exports and imports as JSON

format: ctx-256k
status: done
depends-on: WP-M46-01
phase: 46
milestone: m46
context-budget: 45k tokens
spec: specs/07-escalation.md §7.1, §7.11; specs/13-ui.md §14.13
spec-lines: 60
changed-lines: 520

files-read:

- PLAN.md §3, §4.1, §17
- specs/07-escalation.md §7.1, §7.11
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/config.ts (the server numbers the keys of rules and actions)
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/i18n/locales/de/settings.json and apps/web/src/i18n/locales/en/settings.json

files-write:

- apps/web/src/admin/escalation-transfer.ts
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/__tests__/escalation-transfer.test.ts
- apps/web/src/admin/__tests__/escalation-import.test.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json

interfaces:

- `buildExport(config)`, `parseImport(text)`, `planImport(current, imported, references)` in
  `escalation-transfer.ts`
- the export file: `{ format: "stoerdesk-escalation", version: 1, stages, rules }`

## Task

The office wants to move an escalation configuration between instances.
`/admin/escalation` gets two buttons and no new API endpoint.

1. **Export** (`settings.read`): downloads `escalation-config.json`.
2. **Import** (`settings.write`): reads a file, validates it against the shared
   schemas and shows a **preview** before anything is saved.
3. **The import merges, it never replaces**: a stage whose key exists stays as
   it is, a new stage is appended; a rule the instance holds already (same
   stage, condition, actions, flag) is skipped, any other rule is appended to
   the end of its stage. The server numbers the keys on save.
4. **A missing reference blocks the import**: a stage, webhook, readiness pool,
   group, user or status the instance does not have is listed in the preview and
   the confirm button stays off. A reference list that cannot be read blocks as
   „not verifiable“ — it is never assumed to be fine.
5. On confirm the page saves the stages first, then the rules, with the two
   existing endpoints.

## Non-goals

- No new API endpoint, no change of the escalation schema.
- No overwrite of an existing stage or rule by the import.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Files changed: see `files-write`
- Interfaces added: see `interfaces`
- Verified: unit tests of the merge and the references, page test of the preview, the
  block and the save order
- Follow-up WP: none
- Open question (if any): none
