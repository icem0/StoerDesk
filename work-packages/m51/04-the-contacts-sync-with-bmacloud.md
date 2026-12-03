# WP-M51-04: the contacts sync with BMAcloud in both directions (API)

format: ctx-256k
status: done
depends-on: WP-M51-02
phase: 51
milestone: m51
context-budget: 100k tokens
spec: specs/17-bmacloud-sync.md §17.8
spec-lines: 40
changed-lines: 640

files-read:

- docs/DECISIONS/0003-bmacloud-object-sync.md
- docs/DECISIONS/0076-the-contacts-of-an-object.md
- https://www.bmacloud.de/api-spec/v2/api.yaml

files-write:

- specs/17-bmacloud-sync.md
- docs/DECISIONS/0003-bmacloud-object-sync.md
- docs/DECISIONS/0076-the-contacts-of-an-object.md
- packages/shared/src/schemas/bmacloud.ts
- apps/api/src/integrations/bmacloud/client.ts
- apps/api/src/integrations/bmacloud/contacts-sync.ts
- apps/api/src/integrations/bmacloud/sync.ts
- apps/api/src/integrations/bmacloud/**tests**/contacts-sync.integration.spec.ts
- apps/api/src/objects/contacts.ts
- apps/api/src/objects/**tests**/contacts.integration.spec.ts
- apps/api/src/index.ts

interfaces:

- pull: Ansprechpartner and Auftraggeber of an Anlage → `object_contacts`
  (`source = bma`, `external_id = <aid>:ansprechp|auftraggeber`)
- push: `PATCH /api/v1/object-contacts/:id` of a mirrored row → `PUT /anlagen/{id}`
  with the setting `bma.contacts.push = true`; otherwise `409 object_contact_managed_by_bma`
- `BmaCloudClient.updateAnlageContacts(aid, patch)`

## Task

The spec of BMAcloud was read (one Ansprechpartner and one Auftraggeber per
Anlage, writable with `PUT /anlagen/{id}`, no change time, no webhook). The
pull mirrors both slots on every run; the edit of a mirrored contact writes it
into BMAcloud first, behind the switch `bma.contacts.push` (off by default).

## Non-goals

- No switch on the page `/admin/bma-sync` (Follow-up WP: WP-M51-04b).
- No push of contacts from reports: BMAcloud has no slot for them.

## Acceptance

```bash
npm run check
```

## Handoff

- The push was verified against a mocked BMAcloud only: the development
  container has no tenant key. The spec says `wartungstyp`, `ab_quartal`,
  `ab_jahr` and `tid` cannot be changed after the start; the push sends them back
  unchanged. The first real push should be watched on a test Anlage.
