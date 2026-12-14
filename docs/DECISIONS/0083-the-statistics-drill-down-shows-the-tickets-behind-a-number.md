# ADR-0083: The statistics drill-down shows the tickets behind a number

- Status: accepted
- Date: 2026-12-09
- Stakeholders: office, administration, every user of the statistics
- Amends: ADR-0049 decision 3 (a gap without a value breaks the line), `specs/12-stats.md` §12.4

## Context

A column of „Auffällige Objekte“ counts the tickets of its object in the range. Its
button „Meldungen anzeigen“ opened the ticket list with `objectNo`, `from` and `to`,
but the ticket list read none of these parameters: the button showed every ticket of
the installation. The count and the list did not name the same tickets.

On the trend diagrams a day without a value broke the line, so two known values
stood as isolated dots with no connection between them.

## Decision

1. **The drill-down is the statistics filter.** `GET /api/v1/tickets` accepts the
   dimensions of the statistics filter: `from` and `to` (Berlin days, inclusive, on
   the report time), `objectNo`, `systemType`, `technician`, `includeTest` and
   `includeSpam`. The predicates are the ones of `buildStatsFilter` over `stats_tickets`
   (`tickets` joined with `objects`), so the list shows exactly the tickets behind a
   number. Without these parameters the list is unchanged.
2. **The column opens the closed tickets too.** The count of a column counts every
   ticket of the range, so the link sets `closed=true`.
3. **A gap is bridged dashed.** Two known values that have days without a value
   between them are joined by a dashed line; neighbouring values stay solid. A dashed
   line draws no value for the days that have none, so the distinction stays visible.
4. **The filter of the statistics is folded.** The filter menu is closed in the default
   view and opens with its button, which shows the number of active filters.
