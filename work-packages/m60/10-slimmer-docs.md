# WP-M60-10: the plan and the map fit into the context of an agent

format: ctx-256k
status: done
depends-on: WP-M60-09
phase: 60
milestone: m60
context-budget: 40k tokens
spec: AGENTS.md
spec-lines: 60
changed-lines: 120

files-read:

- scripts/wp-check.mjs

files-write:

- PLAN.md
- docs/REPO-MAP.md
- docs/repo-map/
- docs/history/
- work-packages/README.md
- AGENTS.md
- docs/SYSTEMPROMPT.md

interfaces:

- `docs/repo-map/<area>.md` (the module table of one area)
- `docs/history/` (the record of finished phases)

## Task

`PLAN.md`, `docs/REPO-MAP.md` and `work-packages/README.md` had grown to about
1.3 MB together; an agent with a 256k context could not read the files that
`AGENTS.md` tells it to read before every package.

1. `PLAN.md` §16 keeps the phase table and the record of phase 45; the record of
   every other phase (and a stray paragraph at the start of §17) moves verbatim
   to `docs/history/plan-phase-history.md`.
2. The module table of `docs/REPO-MAP.md` is split by area into
   `docs/repo-map/<area>.md` (twelve files); `docs/REPO-MAP.md` keeps the tree,
   the index of the areas and the conventions. Its implementation status moves to
   `docs/history/repo-map-implementation-status.md`.
3. The status prose of `work-packages/README.md` moves to
   `docs/history/work-packages-status.md`, the `done` rows of the phases up to 59
   to `docs/history/work-packages-done.md`; open, superseded and phase-45 rows stay.
4. `AGENTS.md` and `docs/SYSTEMPROMPT.md` name the area files and the history.

The moved text is relocated verbatim; `changed-lines` counts the authored lines.

## Non-goals

- No rewrite of a moved paragraph, no change of the record of phase 45.
- `CHANGELOG.md` stays one file: it is only appended to, never read whole.

## Acceptance

```bash
npm run check
```

## Handoff

- A later phase moves its finished record to `docs/history/` the same way.
