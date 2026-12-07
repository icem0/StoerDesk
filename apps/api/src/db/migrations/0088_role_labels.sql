-- Rollen tragen wie andere Datensätze einen Schlüssel und eine Bezeichnung in
-- beiden Sprachen (`specs/01-rbac.md` §3.8, Muster von `detected_errors`).
ALTER TABLE roles ADD COLUMN label_de text;
ALTER TABLE roles ADD COLUMN label_en text;

UPDATE roles SET label_de = 'Administration', label_en = 'Administration' WHERE key = 'admin';
UPDATE roles SET label_de = 'Kunde', label_en = 'Customer' WHERE key = 'customer';
UPDATE roles SET label_de = 'Leitung', label_en = 'Management' WHERE key = 'manager';
UPDATE roles SET label_de = 'Büro', label_en = 'Office' WHERE key = 'office';
UPDATE roles SET label_de = 'Bereitschaft', label_en = 'On-call' WHERE key = 'oncall';
UPDATE roles SET label_de = 'Meldender Mitarbeiter', label_en = 'Reporting staff member'
WHERE key = 'reporter_internal';

-- Eigene Rollen, die vor dieser Migration angelegt wurden, bekommen ihren
-- Schlüssel als Bezeichnung; die Administration setzt sie danach neu.
UPDATE roles SET label_de = key, label_en = key WHERE label_de IS NULL;

ALTER TABLE roles ALTER COLUMN label_de SET NOT NULL;
ALTER TABLE roles ALTER COLUMN label_en SET NOT NULL;
