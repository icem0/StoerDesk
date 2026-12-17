# WP-M71-01: the request for a position is an action of the workflow

format: ctx-256k
status: done
depends-on: —
phase: 71
context-budget: 48k tokens
spec: specs/20-location-sharing.md §20.1–§20.2, §20.4
spec-lines: 90
changed-lines: 781

files-read:

- PLAN.md §2, §3, §6, §16, §17
- specs/20-location-sharing.md
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- docs/DECISIONS/0087-the-stage-asks-the-fields-of-its-rule.md
- packages/shared/src/schemas/escalation-config.ts
- packages/shared/src/permissions.ts
- apps/api/src/db/schema.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/config.ts
- apps/api/src/escalation/distribution.ts
- apps/api/src/notifications/items.ts
- apps/web/src/admin/escalation-action-editor.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- packages/shared/src/permissions.ts (with the matrix of `specs/01-rbac.md` §3.3)
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0104_location_requests.sql (with the journal `meta/_journal.json`)
- apps/api/src/locations/service.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/config.ts
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/i18n/locales/de/settings.json and apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/help.json and apps/web/src/i18n/locales/en/help.json
- apps/api/src/locations/__tests__/request.service.integration.spec.ts
- apps/web/src/admin/__tests__/escalation-action-editor.test.tsx
- packages/shared/src/__tests__/escalation-config.test.ts
- packages/shared/src/__tests__/permissions.test.ts

interfaces:

- the action type `request_location` in `ESCALATION_ACTION_TYPES`
- `escalationLocationTargetSchema` — the target of the action (`user`, `pool`,
  `group`, `assigned`)
- `requestLocation(database, ctx): Promise<LocationRequestRow[]>` — the request of the workflow
- the tables `location_requests` and `locations`
- the permission `ticket.location`

## Task

The owner asked for an action under „Workflow“ named „Standort teilen“ and a
stage named „Standort freigeben“ (`specs/20-location-sharing.md`, ADR-0089).
This package builds the **request**: the action, the table, the dispatcher and
the administration. The condition that decides who sees the button is
WP-M71-02, the answer of the colleague is WP-M71-03.

1. **The shared contract** (`packages/shared/src/schemas/escalation-config.ts`):
   `request_location` joins `ESCALATION_ACTION_TYPES`, and the union of the
   action configurations gains a member with the target (`user`, `pool`,
   `group`, `assigned`) and the visibility `minutes` (default 30, maximum
   1440). The contract of the action is a discriminated union, so the type
   needs no `any`.
2. **The permission** (`packages/shared/src/permissions.ts`): `ticket.location`
   — the right to share **his own** position. The roles `admin` and `office`
   carry it, the role `customer` never does.
3. **The tables** (`apps/api/src/db/schema.ts`, migration
   `0104_location_requests.sql`): `location_requests` and `locations` with the
   columns of §20.4 — the ticket, the rule, the action, the colleague, the one
   who asked, the state (`pending`, `accepted`, `declined`, `expired`), the
   deadline, the time of the answer, the latitude, the longitude, the
   accuracy, `visible_until`, the time the browser read the position and the
   time the server received it. A unique index over `(ticket_id, user_id)` for
   an open request keeps the minute scan from writing a second one. The CHECK
   of the action types learns the new type (as migration `0098` did for
   `capture_text`), the CHECK of the event types of the outbox learns
   `ticket.location_requested`, and both tables carry the log trigger of the
   instance. Both tables belong to one migration: the data model of the
   feature is one unit.
4. **The service** (`apps/api/src/locations/service.ts`): `requestLocation`
   resolves the target of the action like the target of a `notify` action
   (`apps/api/src/escalation/distribution.ts`), writes one request per
   colleague and writes the task of the colleague into his inbox
   (`notification_items`, event type `ticket.location_requested`) with the
   deep link to the ticket.
5. **The dispatcher** (`apps/api/src/escalation/actions.ts`): the branch for
   `request_location` calls the service and counts the requests in
   `EscalationActionResult`. The branch sits beside the branch of
   `capture_text` and follows the same rules: the action carries its own
   condition, a firing without a target writes nothing.
6. **The administration** (`apps/web/src/admin/escalation-action-editor.tsx`):
   the action is offered in the rule of **every** stage (ADR-0087) with the
   picker of the target and the field of the visibility. The texts of the
   action and of the target come from the namespace `admin` (de/en).
7. **The tests**: the dispatcher writes one request per colleague and one task
   per colleague; a second firing writes no second request; the editor offers
   the action in every stage.

## Non-goals

- No answer of the colleague, no button, no permission prompt — WP-M71-03.
- No condition leaf, no map, no tile proxy — the packages WP-M71-02 and
  WP-M71-04.
- No stage of the default chain: the office adds „Standort freigeben“ to the
  chain under „Workflow“ like every other stage.
- No position, no history of positions, no track, no comment attachment.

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

- Files changed: the shared contract, the permission catalogue and the matrix
  of the RBAC chapter, the schema and the migration `0104` with the journal,
  the service `apps/api/src/locations/service.ts`, the dispatcher, the
  configuration of the action (`apps/api/src/escalation/config.ts`), the action
  editor, the texts of `settings` and `help` (de/en), the tests.
- Interfaces added: the action type `request_location`, the target schema
  `escalationLocationTargetSchema`, the tables `location_requests` and
  `locations`, the permission `ticket.location`, the service function
  `requestLocation`, the counter `locationRequests` of
  `EscalationActionResult`.
- Verified: the commands of the acceptance — typecheck, lint, the tests,
  `i18n:check` and `wp:check` are green; the new tests fail without the
  change (the table of the request does not exist and the action type is
  unknown) and pass with it.
- Follow-up WP: WP-M71-02 (the condition `assignedToMe`), WP-M71-03 (the
  answer of the colleague), WP-M71-04 (the map), WP-M71-05 (the public view),
  WP-M71-06 (the deadline), WP-M71-07 (the position in the comment) — every
  file exists in this commit.
- Deviations from the plan of this document:
  - **The texts live in the namespace `settings`, not in a namespace `admin`.**
    The repository knows no namespace `admin`: the administration reads its
    texts with `useTranslation('settings')` under the key prefix `admin.` —
    the tree `admin.escalation.action.*` of `settings.json`. A new namespace
    would have to be registered in `apps/web/src/i18n/index.ts` and would
    carry a second, partial copy of the administration. The names of the
    action, the label of the visibility and the explanation of the ⓘ stand
    therefore in `de/settings.json`, `en/settings.json` and in the namespace
    `help` (the explanations of ADR-0060).
  - **`apps/api/src/escalation/config.ts` joins the files of this package.**
    The configuration service writes the `config` jsonb of an action per its
    type and reads it back into the shared contract: without the new case the
    target and the visibility of the action would be lost on every save and
    the read of the configuration would answer `config_invalid`.
  - **`specs/01-rbac.md` §3.3 joins the files of this package.** The matrix
    carries every key of the catalogue: the new permission changes the totals
    to 47 keys (`of` 20, `ad` 47).
  - The profile of `ctx-256k` allows ten source files; the feature needs
    eleven (the migration and its journal, the two locales of a namespace and
    the RBAC chapter are one entry each).
- Open questions:
  - **The deadline of the request** is the hour of
    `LOCATION_REQUEST_MINUTES` (the constant of the service) — the chapter
    names no setting for it. The visibility of the position is the `minutes`
    of the action, the deletion deadline is the setting of WP-M71-06.
  - **The readable text of the task in the inbox** belongs to WP-M71-03: the
    inbox composes the text of a task from its event type
    (`ticket.location_requested` falls back to the generic text until then).
  - **The import plan of the workflow configuration** does not name the target
    of a `request_location` action yet (`apps/web/src/admin/escalation-transfer.ts`);
    the server refuses an unknown target with `400 invalid_target`.
