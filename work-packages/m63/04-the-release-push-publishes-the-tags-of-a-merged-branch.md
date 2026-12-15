# WP-M63-04: the release push publishes the tags of a merged branch

format: ctx-128k
status: planned
depends-on: WP-M63-03
phase: 63
milestone: m63
context-budget: 15k tokens
spec: PLAN.md §18.3
spec-lines: 20
changed-lines: 40

files-read:

- PLAN.md §18.3
- scripts/push-release.mjs
- .github/workflows/tag-main.yml
- .github/workflows/check.yml

files-write:

- scripts/push-release.mjs
- work-packages/README.md
- PLAN.md

interfaces:

- `npm run release:push` (the branch and every missing version tag)

## Task

The ruleset of the repository protects `main`: a change reaches it only through
a pull request with a green check, and a direct push of the branch is declined
with `GH013`. `scripts/push-release.mjs` pushes the branch first and every
missing version tag after it — the branch push fails, the script aborts, and the
tags never reach the remote. The tag of the merge is created by the workflow
`tag main` (it tags a commit that GitHub itself made), so the tags of the
*local* commits stay local and no check run and no image is published for them.

1. `scripts/push-release.mjs`: the script pushes the missing version tags first
   — one tag per push, so every commit gets its own check run — and the branch
   afterwards. A branch that the ruleset protects is reported, not the end of
   the run: the tags of the commits are the point of the script.
2. The script names the version tags it pushed and the branch it could not
   push, so the log says what happened.

## Non-goals

- No change of the ruleset of the repository and no change of the workflows.
- No change of the version file and of the hooks.

## Acceptance

```bash
npm run wp:check
npm run lint
```

Expected result: green; the script pushes the tags of a protected branch and
reports the branch.

## Handoff

- Files changed: the script, the backlog of the work packages and the plan.
- Interfaces added: none.
- Verified: the script against a branch that the ruleset protects.
- Follow-up WP: none.
- Open question (if any): none.
