# WP-M67-01: the ticket detail answers the pinned fields

format: ctx-256k
status: done
depends-on: WP-M63-03, WP-M66-05
phase: 67
milestone: m67
context-budget: 40k tokens
spec: specs/07-escalation.md §7.11
spec-lines: 12
changed-lines: 400

files-read:

- specs/07-escalation.md §7.11
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/stage-entry.ts
- apps/api/src/tickets/detail.ts

files-write:

- packages/shared/src/schemas/escalation-config.ts
- packages/shared/src/schemas/ticket.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/config.ts
- apps/api/src/escalation/stage-entry.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/escalation/__tests__/capture-text-action.integration.spec.ts
- specs/07-escalation.md
- work-packages/m67/01-pinned-fields-of-the-workflow.md

interfaces:

- `capture_text.pinned` (boolean, optional)
- `payload.field = { ruleKey, key, value }` of the entry a capture writes
- `TicketDetailResponse.pinnedFields` (`{ key, names, value, setAt }[]`)
- `pinnedFieldsOf`, `readPinnedActions` (`apps/api/src/escalation/stage-entry.ts`)

## Task

The owner wants values the workflow captures — e. g. the number of a work
order — to stand at the top of the ticket view, not only in the history.

1. The action `capture_text` gets `pinned` („Anpinnen“), saved by the
   administration like `internal`.
2. The dispatcher writes `field = { ruleKey, key, value }` into the payload of
   the entry, so the value can be found again without parsing the text.
3. The ticket detail answers `pinnedFields`: for every active pinned action of
   an active rule the last value the ticket captured, with the current name.

## Decisions

- A new capture replaces the shown value; the history keeps every entry.
- The name shown is the current name of the action, so renaming it renames the
  pinned field in every ticket. Clearing „Anpinnen“ hides it everywhere.
- Entries written before this change carry no `field` and are not pinned.

## Non-goals

- No migration: `pinned` lives in the JSON configuration of the action.
- No pinned value for entries written before this change (they carry no
  `field`).
- No change of the press of a stage or of the required check.

## Acceptance

- `capture-text-action.integration.spec.ts`: no pinned field before the press,
  `0815` pinned after it, nothing once the action is no longer pinned.

## Handoff

- Files changed: the schema of `capture_text`, the dispatcher, the stored
  configuration, the ticket detail, the test and the spec.
- Interfaces added: `pinned`, `payload.field`, `pinnedFields`.
- Verified: the API integration tests with a database.
- Follow-up WP: WP-M67-02 (the checkbox and the area of the ticket view).
