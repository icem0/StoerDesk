# WP-M71-06: the deadline of the positions

format: ctx-256k
status: planned
depends-on: WP-M71-05
phase: 71
context-budget: 42k tokens
spec: specs/20-location-sharing.md §20.9–§20.10
spec-lines: 45
changed-lines: 340

files-read:

- PLAN.md §3, §15, §17
- specs/20-location-sharing.md
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- docs/DECISIONS/0081-legal-notices-and-data-protection-of-the-instance.md
- apps/api/src/settings/privacy.ts
- apps/api/src/settings/legal.ts
- apps/api/src/jobs/privacy-retention.ts
- apps/web/src/admin/legal-page.tsx
- packages/shared/src/legal-render.ts

files-write:

- apps/api/src/settings/privacy.ts
- apps/api/src/settings/legal.ts
- apps/api/src/jobs/privacy-retention.ts
- apps/web/src/admin/legal-page.tsx
- packages/shared/src/legal-render.ts
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/api/src/jobs/**tests**/location-retention.integration.spec.ts

interfaces:

- the setting `privacy.location_retention_months` (default 3)
- the counter `locationsDeleted` of the retention run

## Task

There is **one** deadline for the positions: the administration sets it under
`/admin/legal`, the clock starts at the **closing of the ticket** (§20.9,
§20.10).

1. **The setting** (`apps/api/src/settings/privacy.ts`): the third retention
   window `privacy.location_retention_months` joins the two existing ones
   (`privacy.contact_retention_months`, `privacy.photo_retention_months`). The
   read answers the default (3 months) where no row exists or a row is
   malformed; the store writes it. The window counts from the **closing of the
   ticket** — the same start as the other windows of the instance.
2. **The administration** (`apps/web/src/admin/legal-page.tsx`): the page
   carries the field for the new window next to the fields it already has.
3. **The live data** (`apps/api/src/settings/legal.ts`): the answer of the
   legal settings carries the new window, so the privacy notice and the page
   read the effective value.
4. **The retention job** (`apps/api/src/jobs/privacy-retention.ts`): a step
   deletes the positions and the requests of a **closed** ticket after the
   window — a ticket that is open keeps its position. The run counts the
   deleted rows (`locationsDeleted`) and writes them into its log line.
5. **The privacy notice** (`packages/shared/src/legal-render.ts`): the
   retention section of the generated notice names the window of the positions
   next to the windows of the contacts and the photos.
6. **The texts** in the namespace `settings` (de/en).

## Non-goals

- No change of the start of the other windows — the positions only.
- No deletion of the comments that carried a position — WP-M71-07.
- No export or erasure of the positions in the routes of the privacy — a
  separate package when the operator asks for it.

## Acceptance

Run and report the exact commands:

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected result: all green; the new test fails before the change and passes
after it.

## Handoff

- Files changed: the settings of the privacy, the legal answer, the retention
  job, the legal page, the render of the privacy notice, the texts of
  `settings` (de/en), the test.
- Interfaces added: the setting `privacy.location_retention_months`, the
  counter `locationsDeleted`.
- Verified: the commands of the acceptance.
- Follow-up WP: WP-M71-07 (the position in the comment) — the file exists in
  this commit.
- Open question: none.
