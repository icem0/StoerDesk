# WP-M53-11b: the editor offers „Bereitschaftslage notieren“ (web)

format: ctx-256k
status: done
depends-on: WP-M53-11
phase: 53
milestone: m53
context-budget: 40k tokens
spec: specs/07-escalation.md §7.5
spec-lines: 30
changed-lines: 120

files-read:

- PLAN.md §3.1, §17
- apps/web/src/admin/escalation-action-editor.tsx

files-write:

- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- apps/web/src/admin/__tests__/escalation-actions-editor.test.tsx

interfaces:

- action type `readiness_note` in the type choice of a rule

## Task

1. The type choice of an action offers „Bereitschaftslage notieren“; the
   action carries no configuration, like „Meldung an den Melder“.
2. A short explanation beside the choice says what the note contains.
3. Texts in `de` and `en`; test: the choice saves the action.

## Non-goals

- No change of the API.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
