-- The colours of the statuses (WP-M66-01, `specs/07-escalation.md` §7.13):
-- the status badge of every page takes its text and colour from
-- `ticket_statuses`. A status that still carries the colour of the first seed
-- gets the colour its badge has shown so far (the badges used fixed colours
-- until now), so nothing looks different after the update. A colour the
-- administration chose stays.

UPDATE "ticket_statuses" SET "color" = v.new_color
FROM (VALUES
  ('NEW', '#6b7280', '#cbd5e1'),
  ('IN_REVIEW', '#d97706', '#93c5fd'),
  ('WORK_ORDER_CREATED', '#2563eb', '#fcd34d'),
  ('OFFERED', '#7c3aed', '#d8b4fe'),
  ('ASSIGNED', '#4338ca', '#a5b4fc'),
  ('ACCEPTED', '#16a34a', '#6ee7b7'),
  ('ACKNOWLEDGED', '#0d9488', '#a7f3d0'),
  ('CLOSED', '#9ca3af', '#94a3b8'),
  ('CANCELLED', '#f43f5e', '#fda4af')
) AS v(key, old_color, new_color)
WHERE "ticket_statuses"."key" = v.key AND lower("ticket_statuses"."color") = v.old_color;
