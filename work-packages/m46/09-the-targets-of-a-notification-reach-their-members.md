# WP-M46-09: the targets of a notification reach their members

format: ctx-256k
status: planned
depends-on: WP-M46-08
phase: 46
milestone: m46
context-budget: 55k tokens
spec: specs/07-escalation.md §7.5; specs/10-notifications.md §11.4; ADR-0066 decisions 1, 3, 4
spec-lines: 120
changed-lines: 480

files-read:

- PLAN.md §3, §4.1, §17
- docs/DECISIONS/0066-every-message-has-a-user-as-its-recipient.md
- specs/07-escalation.md §7.5, specs/10-notifications.md §11.4
- packages/shared/src/schemas/escalation-config.ts (`escalationNotifyTargetSchema`)
- apps/api/src/escalation/actions.ts, apps/api/src/escalation/config.ts
- apps/api/src/oncall/coupling.ts (`resolveOnDutyUserIds`), apps/api/src/db/schema.ts (`oncallPools`, `userGroups`)
- apps/web/src/admin/escalation-action-editor.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/recipients.ts (new: `resolveNotifyRecipients`)
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/config.ts
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/admin/escalation-transfer.ts
- apps/web/src/i18n/locales/de/settings.json and apps/web/src/i18n/locales/en/settings.json
- tests: `apps/api/src/escalation/__tests__/recipients.integration.spec.ts`, action editor test

interfaces:

- `escalationNotifyTargetSchema` gains `{ kind: 'group', id }`; the `notify` action requires a target
- `resolveNotifyRecipients(database, ticketId, target): Promise<string[]>` — user, group members,
  pool members (group of the pool, or every active `oncall` user without a group), `assigned`, `assigner`

## Task

1. **Group target.** `notify` accepts `{ kind: 'group', id }`; the editor offers
   „Benutzergruppe“ next to „Bereitschaftspool“, „Person“, „Zugewiesene“ and
   „Zuweisende“; the reference check of the configuration and of the import
   knows the group.
2. **Pool = its members.** A pool target reaches the active members of the
   group of the pool; a pool without a group reaches every active user with the
   role `oncall`. The running shift no longer filters — the staffing is the
   `shift` condition. The help text of the editor says so in de/en.
3. **Target required.** A `notify` without a target is rejected by the schema;
   the read of ADR-0063 shows a stored target-less action as an incomplete row
   the administration must complete (no silent broadcast).
4. Every resolved user goes through `personalRecipients` and
   `enqueuePersonalDeliveries` (one inbox item per user, one message per
   channel). Duplicates (a user in group and pool) are removed.

## Non-goals

- No change of `offer` and `assign` targets (§7.14).
- No change of the delivery fallback (WP-M46-11) or of action timers (WP-M46-10).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Integration test: a user in the group of pool P without a shift receives an inbox
item for a `notify` → P; a `notify` → group G reaches all members of G once.

## Handoff

- Files changed: see `files-write`
- Verified: —
- Follow-up WP: none
- Open question (if any): none
