# WP-M51-04b: the BMAcloud page switches the contact push (API, UI)

format: ctx-256k
status: done
depends-on: WP-M51-04
phase: 51
milestone: m51
context-budget: 60k tokens
spec: specs/17-bmacloud-sync.md §17.8
spec-lines: 40
changed-lines: 300

files-read:

- apps/api/src/integrations/bmacloud/routes.ts
- apps/web/src/admin/bma-sync-page.tsx

files-write:

- packages/shared/src/schemas/bmacloud.ts
- apps/api/src/integrations/bmacloud/routes.ts
- apps/web/src/admin/bma-sync-page.tsx
- apps/web/src/admin/contacts-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/api/src/objects/**tests**/contacts.integration.spec.ts

interfaces:

- `GET/PUT /api/v1/admin/bma-sync/contacts-push` (`object.import`, like the key)

## Task

The switch „Ansprechpartner nach BMAcloud zurückschreiben“ on `/admin/bma-sync`;
the page of the contacts explains `object_contact_managed_by_bma` and marks a
mirrored contact.

## Non-goals

- No change of the sync itself (WP-M51-04).

## Acceptance

```bash
npm run check
```

## Handoff

- The switch is off by default; the contacts page explains the `409` and the
  BMAcloud errors of a push.
