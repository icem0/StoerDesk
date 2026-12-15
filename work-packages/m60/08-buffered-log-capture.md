# WP-M60-08: the log capture writes in batches

format: ctx-256k
status: done
depends-on: WP-M60-07
phase: 60
milestone: m60
context-budget: 30k tokens
spec: docs/DECISIONS/0075-the-audit-log-of-the-installation.md
spec-lines: 40
changed-lines: 300

files-read:

- apps/api/src/index.ts
- apps/api/src/logging/routes.ts

files-write:

- apps/api/src/logging/capture.ts
- apps/api/src/logging/service.ts
- apps/api/src/logging/plugin.ts
- apps/api/src/logging/__tests__/capture-buffer.test.ts

interfaces:

- `insertLogs(database, entries)`
- `LogCapture.flush()`, `LogCapture.stats()`, `LogCapture.pinoLevel()`, `LogCapture.close(): Promise<void>`

## Task

The capture behind the Pino logger wrote every recorded line with an insert of
its own and swallowed a failed write; the root logger stood on `trace`, so every
trace and debug line was built, serialized and parsed again only to be dropped.

1. The capture buffers the entries and writes them with one insert per 200
   entries or after one second; only one writer runs at a time.
2. The buffer holds at most 5000 entries while the database does not answer; the
   oldest are dropped and counted.
3. A failed write is counted and reported on stderr at most once per minute,
   never through the logger.
4. The level the logger produces follows the lower of the console and the table
   threshold, at the start and whenever the administrator changes the level.
5. Closing the server writes what is buffered before the pool closes.

## Non-goals

- The request recorder of `plugin.ts` keeps its own write per request.
- The counters are not shown on a page yet.

## Acceptance

```bash
npm run check
```

## Handoff

- `capture.stats()` can feed the health page later.
