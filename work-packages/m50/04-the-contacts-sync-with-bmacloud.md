# WP-M50-04: the contacts sync with BMAcloud (evaluation, then both ways)

format: ctx-256k
status: blocked
depends-on: WP-M50-02
phase: 50
milestone: m50
context-budget: 100k tokens
spec: specs/17-bmacloud-sync.md
spec-lines: 110
changed-lines: 600

files-read:

- docs/DECISIONS/0003-bmacloud-object-sync.md
- docs/DECISIONS/0073-the-contacts-of-an-object.md

files-write:

- specs/17-bmacloud-sync.md
- docs/DECISIONS/0003-bmacloud-object-sync.md
- apps/api/src/integrations/bmacloud/client.ts
- apps/api/src/integrations/bmacloud/sync.ts
- apps/api/src/integrations/bmacloud/contacts-sync.ts

interfaces:

- pull: Betreiber/Ansprechpartner → `object_contacts` (`source = bma`)
- push: local change → BMAcloud, if the API allows writes

## Task

Open question: write access and change marker of Betreiber/Ansprechpartner in
BMAcloud API v2 (`https://www.bmacloud.de/api-spec/docs/`, not reachable from
the dev container — needs `www.bmacloud.de` in the network allowlist or the
OpenAPI file in `docs/material/`). If writable: bidirectional sync with
last-writer-wins on `updated_at` and a conflict log in `bma_sync_runs`;
if read-only: pull only, and the gap is recorded in ADR-0003.

## Non-goals

- Nothing outside ADR-0073 for this step.

## Acceptance

```bash
npm run check
```

## Handoff

- Open.
