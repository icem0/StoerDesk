-- A stage has exactly one rule (WP-M52-04, `specs/07-escalation.md` §7.11): the
-- rule is the display condition of the button plus the actions of its click.
-- An installation with several rules on one stage is merged: the first rule
-- (an active one before an inactive one, then by position) stays, the actions
-- of the further ACTIVE rules move into it and the condition of such a rule
-- joins the condition of every moved action, so a press does what it did before.
-- An inactive further rule never fired and is dropped with its actions.
DO $$
DECLARE
  st record;
  extra record;
  act record;
  keeper text;
  n integer;
  merged jsonb;
BEGIN
  FOR st IN
    SELECT stage_key FROM escalation_rules
    WHERE stage_key IS NOT NULL
    GROUP BY stage_key HAVING count(*) > 1
  LOOP
    SELECT key INTO keeper FROM escalation_rules
    WHERE stage_key = st.stage_key
    ORDER BY active DESC, position, key
    LIMIT 1;

    SELECT coalesce(max(substring(key from '#([0-9]+)$')::integer), 0) INTO n
    FROM escalation_actions WHERE rule_key = keeper;

    FOR extra IN
      SELECT key, condition FROM escalation_rules
      WHERE stage_key = st.stage_key AND key <> keeper AND active
      ORDER BY position, key
    LOOP
      FOR act IN
        SELECT id, condition FROM escalation_actions
        WHERE rule_key = extra.key
        ORDER BY position, key
      LOOP
        n := n + 1;

        merged := CASE
          WHEN extra.condition IS NULL OR extra.condition IN ('{}'::jsonb, '{"all": []}'::jsonb)
            THEN act.condition
          WHEN act.condition IS NULL OR act.condition IN ('{}'::jsonb, '{"all": []}'::jsonb)
            THEN extra.condition
          WHEN extra.condition ? 'all' AND act.condition ? 'all'
            THEN jsonb_build_object('all', (extra.condition -> 'all') || (act.condition -> 'all'))
          ELSE jsonb_build_object('all', jsonb_build_array(extra.condition, act.condition))
        END;

        UPDATE escalation_actions
        SET rule_key = keeper,
            key = keeper || '#' || n,
            position = (SELECT coalesce(max(position), -1) + 1 FROM escalation_actions WHERE rule_key = keeper),
            condition = merged
        WHERE id = act.id;
      END LOOP;
    END LOOP;

    DELETE FROM escalation_rules WHERE stage_key = st.stage_key AND key <> keeper;
  END LOOP;
END $$;
--> statement-breakpoint
-- Every stage gets its one rule: empty and inactive, so it never fires before
-- the office has switched it on.
INSERT INTO "escalation_rules" ("key", "stage_key", "condition", "position", "active")
SELECT s."key" || '#1', s."key", '{"all": []}'::jsonb,
       (SELECT coalesce(max(r."position"), -1) FROM "escalation_rules" r) + row_number() OVER (ORDER BY s."position", s."key"),
       false
FROM "escalation_stages" s
WHERE NOT EXISTS (SELECT 1 FROM "escalation_rules" r WHERE r."stage_key" = s."key")
ON CONFLICT ("key") DO NOTHING;
--> statement-breakpoint
CREATE UNIQUE INDEX "escalation_rules_stage_key_unique" ON "escalation_rules" USING btree ("stage_key") WHERE "stage_key" IS NOT NULL;
