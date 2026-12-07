-- Ansprechpartner tragen Vor- und Nachname wie BMAcloud (`ansprechpVN`/`ansprechpNN`,
-- ADR-0082 §3, WP-M57-02). `name` bleibt der zusammengesetzte Anzeigename.
ALTER TABLE object_contacts ADD COLUMN given_name text NOT NULL DEFAULT '';
ALTER TABLE object_contacts ADD COLUMN family_name text NOT NULL DEFAULT '';

-- Bestehende Namen werden am letzten Leerzeichen geteilt; ein einzelnes Wort
-- ist der Nachname. Der nächste BMAcloud-Abgleich überschreibt die BMA-Zeilen.
UPDATE object_contacts
SET
  given_name = CASE
    WHEN position(' ' IN btrim(name)) = 0 THEN ''
    ELSE btrim(regexp_replace(btrim(name), '\s+\S+$', ''))
  END,
  family_name = CASE
    WHEN position(' ' IN btrim(name)) = 0 THEN btrim(name)
    ELSE substring(btrim(name) FROM '(\S+)$')
  END;
