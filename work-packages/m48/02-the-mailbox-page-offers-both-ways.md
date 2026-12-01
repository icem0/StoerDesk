# WP-M48-02: the mailbox page offers both ways to send (UI)

format: ctx-256k
status: done
depends-on: WP-M48-01
phase: 48
milestone: m48
context-budget: 50k tokens
spec: specs/10-notifications.md §11.5a
spec-lines: 60
changed-lines: 420

files-read:

- PLAN.md §3.1, §17
- apps/web/src/admin/email-page.tsx
- apps/web/src/admin/channel-form-parts.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/api/src/settings/__tests__/notifications.integration.spec.ts

files-write:

- apps/web/src/admin/email-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- apps/web/src/admin/__tests__/email-transport.test.tsx

interfaces:

- `/admin/email`: choice „Versandart“ (`smtp` | `m365`), fields per way

## Task

1. Choice **Versandart** at the top: „Standard-SMTP“ or „Microsoft 365“.
2. SMTP shows host, port, TLS, user, write-only password (as today).
3. Microsoft 365 shows tenant ID, client ID, sender mailbox, write-only client
   secret (empty = keep), plus a help popover with the Azure portal steps
   (register app → API permission `Mail.Send` (application) → admin consent →
   create secret) and the `ApplicationAccessPolicy` hint (ADR-0060).
4. Fields of the other way are hidden, not deleted; saving sends `transport`.
5. Error codes of ADR-0069 §6 get texts in `settings.json` (de/en).
6. Test mail uses the chosen way and shows the readable error.
7. Test: switching the way, the secret stays write-only, the texts exist in both
   locales.

## Non-goals

- No change of the API contract of WP-M48-01, no templates, no log page.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Files changed: `email-page.tsx`, `settings.json` (de/en), `__tests__/email-transport.test.tsx`
  (new; the existing `email-page.test.tsx` is untouched). The help text lives in
  `settings.json` (`admin.email.m365Help`), so `help.json` stays as it is.
- Fixed on the way: the password field of the page was never read nor sent, so the
  SMTP password could not be saved here; it is now write-only state sent as `secret`
  only when typed.
- Verified: typecheck, lint (0 errors), i18n:check, web tests of `src/admin`. Not
  verified against a real Microsoft 365 tenant — unverified.
- Not mine: `admin-layout.test.tsx` (24) and `app-version.test.ts` (1) fail the same
  way on the unchanged checkout (no git tags in this container).
- Follow-up WP: none
