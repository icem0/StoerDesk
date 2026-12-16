# WP-M66-04: the colour picker of the status form

format: ctx-256k
status: done
depends-on: WP-M66-01
phase: 66
milestone: m66
context-budget: 40k tokens
spec: specs/07-escalation.md §7.13
spec-lines: 10
changed-lines: 200

files-read:

- apps/web/src/admin/status-form.tsx
- apps/web/src/admin/status-page.tsx

files-write:

- apps/web/src/admin/status-form.tsx
- apps/web/src/admin/status-page.tsx
- apps/web/src/admin/__tests__/status-create-page.test.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- work-packages/m66/04-status-form-colour-picker.md

interfaces:

- the colour picker `admin.status.fields.colorPicker`, the preview `data-testid="status-color-preview"`

## Task

The colour of a status was a bare text field.

1. The form offers a colour picker beside the `#rrggbb` field and a preview of
   the badge with the name of the interface language; the field „Schlüssel“ of
   the status is called „Schlüsselwort“ (owner's word).
2. The table shows the name as the badge and the code with a swatch.
3. The help of the page (header „Hilfe“, ADR-0060) explains keyword, names and
   colour and that every page shows them; no inline text in the form.

## Non-goals

- No new languages beyond `de` and `en`.
- No change of the status keys and of the workflow events.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run wp:check
npm run i18n:check
npx vitest run
```

Expected result: all green.

## Handoff

- Files changed: the colour picker, the preview, the texts.
- Verified: the shared, web and API tests (with a database).
- Follow-up WP: none.
