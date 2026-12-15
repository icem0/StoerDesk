# WP-M60-04c: the help of the public pages stands behind the info symbol, guarded everywhere

format: ctx-256k
status: done
depends-on: WP-M60-01
phase: 60
milestone: m60
context-budget: 40k tokens
spec: specs/13-ui.md
spec-lines: 60
changed-lines: 160

files-read:

- specs/13-ui.md §14.13
- apps/web/src/components/help-popover.tsx
- apps/web/src/__tests__/no-inline-help-text.test.ts

files-write:

- apps/web/src/features/tickets/report-form-page.tsx
- apps/web/src/features/tickets/photo-upload.tsx
- apps/web/src/features/tickets/report-registration.tsx
- apps/web/src/features/tickets/__tests__/report-form-page.test.tsx
- apps/web/src/features/customer/portal-activate-page.tsx
- apps/web/src/features/customer/portal-auth-page.tsx
- apps/web/src/features/customer/portal-tickets-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/web/src/__tests__/no-inline-help-text.test.ts

interfaces:

- none (text moves from the page into the ⓘ panel of `HelpPopover`)

## Task

The rule of `specs/13-ui.md` §14.13 says that a description never stands as text
inside a form or page: it opens in the panel of the ⓘ beside the label or the
heading. The guard test read only `src/admin` and `src/settings`, so the pages
under `src/features` still carried grey hint lines.

1. The report form moves the hints of faults, photos and contact into an ⓘ; the
   contact block gets the small heading „Kontakt“ (`report.contact.title`).
2. The registration after the report and the customer portal (activation, sign-in,
   registration, own reports) move their hints into an ⓘ.
3. The guard reads the whole web app (`src/admin`, `src/settings`, `src/features`,
   `src/components`, `src/routes`) and also catches `intro` keys; the allow list
   names every text that stays visible with its reason.

## Non-goals

- Warnings, states, captions of a QR code, field labels and pointers that carry a
  link stay visible (§14.13 item 4).
- The escalation part of the ticket detail (phase 45) is not touched.

## Acceptance

```bash
npm run check
```

## Handoff

- none
