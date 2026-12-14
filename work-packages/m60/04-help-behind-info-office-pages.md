# WP-M60-04: the help of the office pages stands behind the info symbol

format: ctx-256k
status: done
depends-on: WP-M60-01
phase: 60
milestone: m60
context-budget: 40k tokens
spec: specs/13-ui.md
spec-lines: 60
changed-lines: 90

files-read:

- specs/13-ui.md §14.13
- apps/web/src/components/help-popover.tsx
- apps/web/src/__tests__/no-inline-help-text.test.ts

files-write:

- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/oncall/offered-shifts-section.tsx
- apps/web/src/features/oncall/reminder-section.tsx
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/settings/NtfySubscription.tsx
- apps/web/src/features/settings/__tests__/ntfy-subscription.test.tsx
- apps/web/src/admin/consent-page.tsx
- apps/web/src/admin/legal-page.tsx

interfaces:

- none (text moves from the page into the ⓘ panel of `HelpPopover`)

## Task

The rule of `specs/13-ui.md` §14.13 says that a description never stands as text
inside a form or page: it opens in the panel of the ⓘ beside the label or the
heading. The guard test read only `src/admin` and `src/settings`, so the pages
under `src/features` still carried grey hint lines.

1. My shifts, the offered shifts, the reminder and the planning grid carry their
   hint in the ⓘ of their heading; the planning grid adds the group note to it.
2. The ntfy subscription card moves its selection hint into the ⓘ of its heading.
3. The pages „Cookies & Einwilligung“ and „Rechtliches“ move their intro into the
   ⓘ that already stood beside the title.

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
