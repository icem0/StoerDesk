# WP-M50-05: the shift carries comments with mentions

format: ctx-256k
status: planned
depends-on: WP-M50-04
phase: 50
milestone: m50
context-budget: 80k tokens
spec: specs/04-oncall.md §4a.11.3
spec-lines: 60
changed-lines: 760

files-read:

- PLAN.md §3, §6, §17
- apps/api/src/oncall/routes.ts
- apps/api/src/oncall/members.ts
- apps/web/src/features/oncall/shift-detail-dialog.tsx

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0074_oncall_shift_comments.sql
- apps/api/src/db/migrations/meta/_journal.json
- packages/shared/src/schemas/oncall.ts
- apps/api/src/oncall/comments.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/shift-comments.tsx
- apps/web/src/features/oncall/shift-detail-dialog.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/api/src/oncall/__tests__/comments.integration.spec.ts
- apps/web/src/features/oncall/__tests__/shift-comments.test.tsx

interfaces:

- `GET/POST /api/v1/oncall/shifts/:id/comments`, `GET /api/v1/oncall/mentionable`

## Task

1. Migration `0074`: the append-only table.
2. `listComments`, `addComment` (mentions filtered, `oncall.mentioned` per
   mentioned user), `listMentionable`.
3. The routes.
4. The block „Kommentare“ in the dialog of every shift — also `UNFILLED` and
   `DRAFT` — with the list after `@`, keyboard selection and the chips of the
   mentioned users.
5. Tests: comment on a draft, only the mentioned user is notified, the author
   never, the list after `@`.

## Non-goals

- No edit and no delete of a comment.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
