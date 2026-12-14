# WP-M60-13: the report form page loses its helpers

format: ctx-256k
status: done
depends-on: WP-M60-11
phase: 60
milestone: m60
context-budget: 40k tokens
spec: AGENTS.md
spec-lines: 20
changed-lines: 120

files-read:

- apps/web/src/features/tickets/**tests**/report-form-page.test.tsx

files-write:

- apps/web/src/features/tickets/report-form-page.tsx
- apps/web/src/features/tickets/report-form-helpers.ts
- apps/web/src/features/tickets/report-form-parts.tsx

interfaces:

- `report-form-helpers.ts`: `TEXT_MAX_LENGTH`, `jsonHeaders`, `verificationOf`, `useAltchaChallenge`, `usePublicQr`, `useOpenTickets`, `useRegistrationAvailable`, `useLegalComplete`, `localeOf`, `addressLine`, `errorMessage`
- `report-form-parts.tsx`: `ObjectHeader`, `FaultChips`, `TitleField`, `FreeText`, `ContactFields`, `AltchaCaptcha`, `Confirmation`, `DuplicateHint`, `CommentConfirmation`

## Task

The handoff of WP-M60-11: `report-form-page.tsx` (about 1,150 lines) mixed the
constants, loaders and pure helpers and the presentational parts of the public
report form with the page component. Each block moves verbatim into a module of
its own:

1. The constants, the queries and the pure helpers go to
   `report-form-helpers.ts`.
2. The presentational parts, which take their state through props, go to
   `report-form-parts.tsx`.
3. `report-form-page.tsx` keeps `ReportFormPage` and imports both.

No behaviour changes; the existing tests prove it.

## Non-goals

- The escalation files stay untouched (phase 45).
- No split of `ReportFormPage` itself: its handlers share the state of the page.

## Acceptance

```bash
npm run check
```

## Handoff

- None.
