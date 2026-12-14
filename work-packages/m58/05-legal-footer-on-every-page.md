# WP-M58-05: the legal footer and the cookie settings on the shell, the status page, the history, the portal and the wall display (UI)

format: ctx-256k
status: done
depends-on: WP-M58-03
phase: 58
milestone: m58
context-budget: 40k tokens
spec: docs/DECISIONS/0084-consent-banner-and-service-register.md
spec-lines: 70
changed-lines: 200

files-read:

- apps/web/src/features/legal/legal-footer.tsx
- apps/web/src/routes/index.tsx
- apps/web/src/components/Shell.tsx

files-write:

- apps/web/src/features/legal/legal-footer.tsx
- apps/web/src/features/legal/**tests**/legal-footer.test.tsx
- apps/web/src/routes/index.tsx
- apps/web/src/components/Shell.tsx

interfaces:

- `WithLegalFooter`, `TvLegalLinks`

## Task

Handoff of WP-M56-03 and WP-M58-03: the footer „Impressum · Datenschutz · Cookie-Einstellungen“ was missing on the shell, the status page, the history, the ticket view of an object, the portal pages and the wall display. A visitor of those pages could not withdraw a consent or reach the imprint.

## Non-goals

- No change of the banner or of the register.

## Acceptance

```bash
npm run check
```

## Handoff

- `WithLegalFooter` wraps the history, the object ticket view, the status page and the portal pages (list, ticket, activation); the shell carries `LegalFooter` below the main area (hidden in print).
- The wall display gets `TvLegalLinks` (two small links in the corner, no consent button).
- Phase 58 has no open follow-up left.
