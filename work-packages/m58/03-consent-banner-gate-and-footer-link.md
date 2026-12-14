# WP-M58-03: the consent banner, the gate, the script loader and the footer link (UI)

format: ctx-256k
status: done
depends-on: WP-M58-01
phase: 58
milestone: m58
context-budget: 90k tokens
spec: docs/DECISIONS/0084-consent-banner-and-service-register.md
spec-lines: 70
changed-lines: 600

files-read:

- PLAN.md §3, §14, §17
- apps/web/src/features/legal/legal-footer.tsx
- apps/web/src/**tests**/storage-inventory.test.ts

files-write:

- apps/web/src/features/consent/consent-store.ts
- apps/web/src/features/consent/consent-banner.tsx
- apps/web/src/features/consent/consent-gate.tsx
- apps/web/src/features/consent/**tests**/consent.test.tsx
- apps/web/src/features/legal/legal-footer.tsx
- apps/web/src/main.tsx
- apps/web/src/features/tickets/**tests**/report-form-page.test.tsx
- apps/web/src/**tests**/storage-inventory.test.ts
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- docs/COMPLIANCE.md
- docs/DEPLOYMENT.md

interfaces:

- `useConsent()`, `<ConsentGate service>`
- footer link „Cookie-Einstellungen“

## Task

ADR-0084 §2–§4: the banner (accept all / reject all of equal prominence, settings with all switches off), the stored choice `stoerdesk.consent` with version and renewal, the gate and the loader of `scriptUrl`s after consent, withdrawal through the footer link, the inventory entry and the CSP note.

## Non-goals

- No server-side proof (WP-M58-04).

## Acceptance

```bash
npm run check
```

## Handoff

- `ConsentBanner` is mounted in `main.tsx` beside the router; the footer link „Cookie-Einstellungen“ is in `LegalFooter` (public pages only — the shell and the TV page still carry no footer, as noted in WP-M56-03).
- The gate is per service (`<ConsentGate service>`); a category switch in the banner sets all its services. `ConsentScripts` loads granted `scriptUrl`s and reloads the page after a withdrawal.
- The choice is stored under `stoerdesk.consent` (inventory row added). WP-M58-04 posts the anonymous proof from `consent-banner.tsx` `decide()`.
- The test of the report form counts the buttons: 9 → 10 for the footer link.
