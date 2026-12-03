-- The duty plan of a pool is one shift per week (ADR-0080, `specs/04-oncall.md`
-- §4a.3.3): the weekly shift carries every block of the plan as its pattern.
-- The list is nullable: a shift of an older version keeps its single pattern
-- (`weekdays`, `daily_start`, `daily_end`) and a shift without a pattern covers
-- its whole span.
ALTER TABLE "oncall_shifts" ADD COLUMN "pattern_blocks" jsonb;
