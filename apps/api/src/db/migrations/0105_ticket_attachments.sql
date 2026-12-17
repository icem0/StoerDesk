-- The files of a comment (WP-M73-01): photos and documents a colleague adds to
-- a normal or an internal comment. The row is bound to the comment event, so
-- the event type decides who sees the file, just as it decides for the text.

CREATE TABLE IF NOT EXISTS "ticket_attachments" (
  "id" uuid PRIMARY KEY DEFAULT gen_uuid_v7() NOT NULL,
  "ticket_id" uuid NOT NULL REFERENCES "tickets"("id") ON DELETE CASCADE,
  "event_id" uuid NOT NULL REFERENCES "ticket_events"("id") ON DELETE CASCADE,
  "file_path" text NOT NULL,
  "file_name" text NOT NULL,
  "mime_type" text NOT NULL,
  "size_bytes" integer NOT NULL,
  "uploader_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "ticket_attachments_mime_type_check" CHECK ("mime_type" IN (
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf',
    'text/plain', 'text/csv', 'application/msword', 'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.oasis.opendocument.text',
    'application/vnd.oasis.opendocument.spreadsheet'
  ))
);

CREATE UNIQUE INDEX IF NOT EXISTS "ticket_attachments_file_path_key" ON "ticket_attachments" ("file_path");
CREATE INDEX IF NOT EXISTS "ticket_attachments_ticket_id_idx" ON "ticket_attachments" ("ticket_id");
CREATE INDEX IF NOT EXISTS "ticket_attachments_event_id_idx" ON "ticket_attachments" ("event_id");
CREATE TRIGGER "ticket_attachments_app_log" AFTER INSERT OR UPDATE OR DELETE ON "ticket_attachments" FOR EACH ROW EXECUTE FUNCTION app_log_row_change('debug');
