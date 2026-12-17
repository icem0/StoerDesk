# WP-M71-06: the deadline of the positions

format: ctx-256k
status: done
depends-on: WP-M71-05
phase: 71
context-budget: 42k tokens
spec: specs/20-location-sharing.md §20.9–§20.10
spec-lines: 45
changed-lines: 670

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
- packages/shared/src/i18n/server.de.json
- packages/shared/src/i18n/server.en.json
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/features/tickets/location-share-panel.tsx
- apps/api/src/jobs/**tests**/privacy-retention.integration.spec.ts
- apps/api/src/settings/**tests**/legal.integration.spec.ts
- apps/web/src/admin/**tests**/legal-page.test.tsx
- apps/web/src/features/tickets/**tests**/location-share-panel.test.tsx
- packages/shared/src/**tests**/legal-render.test.ts
- packages/shared/src/**tests**/consent.test.ts

interfaces:

- the setting `privacy.location_retention_months` (default 3)
- the counter `locationsDeleted` of the retention run
- the route `GET /api/v1/settings/location-retention` — the effective window
- the contracts `legalRetentionSchema` (`{ locationMonths }`),
  `legalAdminResponseWithRetentionSchema` and `legalAdminUpdateSchema` (the body
  of `PUT /api/v1/admin/legal`)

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
2. **The administration** (`apps/web/src/admin/legal-page.tsx`): the page carries
   the field for the new window next to the fields it already has.
3. **The live data** (`apps/api/src/settings/legal.ts`): the answer of the legal
   settings carries the new window, so the privacy notice and the page read the
   effective value.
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

- Files changed: the settings of the privacy (`privacy.location_retention_months`,
  the third window), the legal answer (the live data, the retention in the answer
  of the administration, the route of the effective window, the body of the
  administration), the retention job (the step of the positions, the counter
  `locationsDeleted`), the legal page (the group „Speicherdauer“ with the field
  of the positions), the render of the privacy notice, the texts of the shared
  bundle (`server.{de,en}.json`) and of the namespace `settings` (de/en), the
  panel of the colleague (the effective value in the confirmation) and the tests.
- Interfaces added: the setting `privacy.location_retention_months`, the counter
  `locationsDeleted`, the route `GET /api/v1/settings/location-retention` (the
  right `ticket.location` — the colleague and the office carry it), the
  contracts `legalRetentionSchema`, `legalAdminResponseWithRetentionSchema` and
  `legalAdminUpdateSchema` of the shared package.
- Files read beyond the list: the shared schemas of the legal and of the
  location, the service of the locations, the locales of the namespace
  `settings` and the tests of the feature.
- Verified: the commands of the acceptance — typecheck, lint (0 errors), the
  tests (the integration test of the retention run, the integration test of the
  legal routes, the test of the legal page, the test of the panel, the test of
  the renderer), the i18n check and the check of the work packages. The new
  tests fail before the change: the renderer knows no window of the positions,
  the run knows no step of the positions and the panel names the constant.
- Deviation (the ten-file budget of the profile): the effective window reaches
  the confirmation of the colleague through the route of the legal settings
  (`GET /api/v1/settings/location-retention`) and not through the answer of the
  location of the ticket — the answer of the location would have cost two more
  source files (the shared schema of the answer and the service of the
  locations) and the ten files of the profile were spent. The path is the one
  the other retention windows take: the live data of the instance. The answer of
  the administration carries the window as well (§20.9, step 3 of the package),
  so the page reads it from the answer it already fetches.
- Deviation (the test file): the step of the positions is tested in the existing
  integration spec of the retention run
  (`apps/api/src/jobs/__tests__/privacy-retention.integration.spec.ts`) and not
  in a separate `location-retention.integration.spec.ts` — the counters of the
  run are asserted in that spec.
- Open question: the comment of a colleague reads the JSDoc of the constant
  `LOCATION_RETENTION_MONTHS_DEFAULT` in
  `packages/shared/src/schemas/location.ts` — it still names this package as
  pending. The file was outside the budget of the profile; the constant stays
  the default of the setting and the fallback of the panel.
- Follow-up WP: WP-M71-07 (the position in the comment) — the file exists in
  this commit.
