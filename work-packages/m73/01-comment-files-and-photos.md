# WP-M73-01: photos and files on ticket comments

format: ctx-256k
status: done
depends-on: none
phase: 73
context-budget: 90k tokens
spec: specs/13-ui.md §14
spec-lines: 20
changed-lines: 800

files-read:

- apps/api/src/tickets/photos.ts
- apps/api/src/tickets/internal.ts
- apps/api/src/tickets/internal-actions.ts
- apps/web/src/features/tickets/photo-upload.tsx

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/tickets/attachments.ts
- apps/api/src/tickets/internal.ts
- apps/api/src/tickets/internal-actions.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/jobs/privacy-retention.ts
- apps/web/src/features/tickets/comment-attachments.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- packages/shared/src/schemas/ticket.ts
- apps/api/src/db/migrations/0105_ticket_attachments.sql

interfaces:

- API: `POST /api/v1/tickets/:ticketNo/comments` and `.../comments/internal` accept `attachments: [{ name, dataUrl }]` (max 5)
- API: `GET /api/v1/tickets/:ticketNo/attachments/:attachmentId` (ticket.photo.read)
- DB: `ticket_attachments` bound to the comment event

## Task

A colleague adds photos and documents to a normal or an internal comment.
The file of an internal comment is internal like its text. Photos show as a
preview in the history, other files as a download link. On phones the camera
and the gallery/file picker are one tap each.

## Non-goals

- No file in mail, print or the customer portal: the comment text only, as before.
- No editing or deleting of a comment or its file after saving (append-only).

## Decisions

- At most 5 files per comment, each at most `UPLOAD_MAX_BYTES` (10 MB default).
- Types by magic bytes: JPEG, PNG, WebP, GIF, PDF, Word, Excel, PowerPoint,
  OpenDocument, plain text and CSV. Office containers need a matching extension.
- Photos are shrunk on the device like the report photos; GIF stays as it is.
- Files live below `UPLOAD_DIR/tickets/<ticketId>/attachments/`; the file
  name is a UUID; the original name is only displayed and offered for download.
- Retention follows the photo window (closed tickets).

## Acceptance

- A normal comment with a photo and a PDF stores both, bound to the `comment` event.
- An internal comment's file is bound to the `internal_comment` event.
- A replayed comment stores no second copy; a wrong type, a seventh file or an empty comment is refused with nothing written.
- A reader without `ticket.photo.read` gets 403 on the download.

## Handoff

- Tests: `apps/api/src/tickets/__tests__/comment-attachments.integration.spec.ts`.
