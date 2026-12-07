-- Datenschutz am Ort der Erhebung (ADR-0081 §4–§6, WP-M56-04): welche Fassung der
-- Datenschutzerklärung ein Kunde bei der Registrierung zur Kenntnis genommen hat,
-- und wann ein Ansprechpartner zuletzt verwendet wurde (Löschfrist für Kontakte
-- aus Meldungen).
ALTER TABLE users ADD COLUMN privacy_accepted_version integer;
ALTER TABLE users ADD COLUMN privacy_accepted_at timestamp with time zone;
ALTER TABLE object_contacts ADD COLUMN last_used_at timestamp with time zone NOT NULL DEFAULT now();
