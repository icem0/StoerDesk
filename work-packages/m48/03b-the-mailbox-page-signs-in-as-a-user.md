# WP-M48-03b: the mailbox page signs in as a user (UI of the delegated way)

format: ctx-256k
status: done
depends-on: WP-M48-03
phase: 48
milestone: m48
context-budget: 40k tokens
spec: specs/10-notifications.md §11.5b
spec-lines: 40
changed-lines: 330

files-read:

- docs/DECISIONS/0072-the-microsoft-365-mailbox-can-sign-in-as-a-user.md
- apps/web/src/admin/email-page.tsx
- packages/shared/src/schemas/notification.ts

files-write:

- apps/web/src/admin/email-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- specs/10-notifications.md
- apps/web/src/admin/__tests__/email-transport.test.tsx

interfaces:

- `/admin/email`: choice „Anmeldung bei Microsoft“ (`app` | `delegated`), sign-in button

## Task

1. Under Microsoft 365 a choice „Als Anwendung“ / „Als Benutzer“ with a hint on
   „Öffentliche Clientflows zulassen“.
2. „Als Benutzer“ hides the client secret and shows „Mit Microsoft anmelden“: the code and
   the link of Microsoft, polling every interval, the signed-in account afterwards; the
   sender field is read-only.
3. Error texts of the codes of ADR-0072 in de/en.
4. `specs/10-notifications.md` §11.5b names the delegated way.
5. Tests: the choice, the code, the account, a declined sign-in.

## Non-goals

- No change of the API of WP-M48-03.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Verified: typecheck, lint, i18n:check, web tests of `src/admin`. Not verified against a
  real tenant.
- Follow-up WP: none
