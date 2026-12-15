# WP-M60-18: the Dependabot updates of 14 December land together

format: ctx-256k
status: done
depends-on: WP-M60-16
phase: 60
milestone: m60
context-budget: 20k tokens
spec: AGENTS.md
spec-lines: 20
changed-lines: 40

files-read:

- apps/api/src/oncall/year-report.ts

files-write:

- package.json
- package-lock.json
- apps/api/package.json
- apps/web/package.json
- work-packages/README.md

interfaces:

- none (dependency versions only)

## Task

Eight Dependabot pull requests (#87 … #94) stood open, each touching the lock
file. They land in one commit, tested together:

1. `@fastify/rate-limit` 11.3, `@tanstack/react-query` 5.108,
   `@tailwindcss/vite` 4.3.5, `@types/react` 19.3, `@playwright/test` 1.66,
   `eslint-config-prettier` 10.2, `typescript-eslint` 8.76.
2. `pdfkit` 0.21 (fontkit 3, png-js): the only user is the year report of the
   readiness (`oncall/year-report.ts`, standard fonts only). Its integration
   test passes and a rendered sample shows umlauts, dashes, header and page
   footer unchanged. The API bundle keeps `--packages=external`, so the
   changed standard-font resolution of 0.21 does not apply.

## Non-goals

- No code change.

## Acceptance

```bash
npm run check
```

## Handoff

- Dependabot PRs #87 … #94 are closed by this package.
