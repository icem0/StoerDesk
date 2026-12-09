-- Anonymer Nachweis einer Einwilligungsauswahl (ADR-0084 §5, WP-M58-04): Version des
-- Dienste-Registers, Sprache und Auswahl je Dienst. Keine IP-Adresse, keine Nutzer-ID.
CREATE TABLE consent_events (
  id uuid PRIMARY KEY DEFAULT gen_uuid_v7(),
  register_version integer NOT NULL,
  lang text NOT NULL,
  choices jsonb NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE INDEX consent_events_created_at_idx ON consent_events (created_at);
