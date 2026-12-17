# WP-M74-02: the version reads the repository of its own directory

format: ctx-256k
status: planned
depends-on: WP-M74-01
phase: 74
context-budget: 30k tokens
spec: PLAN.md §18.3
spec-lines: 10
changed-lines: 90

files-read:

- PLAN.md §18.3
- apps/web/app-version.mjs
- apps/web/src/lib/__tests__/app-version.test.ts

files-write:

- apps/web/app-version.mjs
- apps/web/src/lib/__tests__/app-version.test.ts
- docs/repo-map/web.md
- CHANGELOG.md
- PLAN.md
- work-packages/README.md

interfaces:

- `gitVersion(cwd)` — the nearest version tag of the repository **in `cwd`**, never
  the one of an inherited `GIT_DIR`
- the test of the app version builds a throwaway repository that is really its
  own

## Task

The pre-push hook of the repository runs the whole test suite, and a git hook
exports `GIT_DIR` to its child processes. Two places read a repository with
git and inherited that variable:

1. `gitVersion(cwd)` in `apps/web/app-version.mjs` ran `git describe` with
   the inherited `GIT_DIR`, so it described the repository of the hook instead
   of the one in `cwd`.
2. The test `app-version` built its throwaway repository with `git init` in a
   temp directory — with the inherited `GIT_DIR` the `git init` reinitialized
   the **shared** repository: it set `core.bare = true` in the configuration of
   the developer, so every linked worktree of the repository lost its working
   tree and the commit of the test failed.

The fix gives both the repository of their own directory: the git calls run
without `GIT_DIR` and `GIT_WORK_TREE`, so the environment of a hook can never
change which repository they answer.

## Non-goals

- No change of the version of the shell and of the order of the sources of the
  version.
- No change of the hooks and of the gate itself.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected: all green; the test of the app version also runs green with a
`GIT_DIR` in the environment — `GIT_DIR=<the repository> npm run test:run --
apps/web/src/lib/__tests__/app-version.test.ts` proves it.

## Handoff

- Files changed: see `files-write`.
- Interfaces added: none — the two git calls answer their own repository.
- Verified: `npm run check` (see the commit).
- Follow-up WP: none.
- Open question: none.
