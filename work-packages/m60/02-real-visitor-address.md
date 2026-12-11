# WP-M60-02: the real visitor address behind a reverse proxy

format: ctx-256k
status: done
depends-on: WP-M0-02
phase: 60
milestone: m60
context-budget: 30k tokens
spec: docs/DEPLOYMENT.md
spec-lines: 40
changed-lines: 200

files-read:

- apps/web/nginx-pwa.conf.template
- apps/api/src/config/env.ts
- docs/DECISIONS/0024-ntfy-compose-profile-behind-cloudflare-tunnel.md

files-write:

- apps/web/docker/15-real-ip.sh
- apps/web/src/__tests__/real-ip-script.test.ts
- Dockerfile
- docker-compose.yml
- .env.example
- README.md
- docs/DEPLOYMENT.md

interfaces:

- `WEB_TRUSTED_PROXIES` (comma-separated networks, empty = no proxy)
- `WEB_REAL_IP_HEADER` (`X-Forwarded-For` default, `CF-Connecting-IP`)

## Task

The README puts Caddy, Traefik or nginx in front of `WEB_PORT`. nginx of the web
container then sees the proxy as the client and forwards that address, so every
visitor shared one rate-limit bucket — five sign-ins per minute for the whole
installation, five QR registrations as well.

1. An entrypoint script of the web image writes `set_real_ip_from` per trusted
   network plus `real_ip_header` and `real_ip_recursive on` into `conf.d/`;
   empty `WEB_TRUSTED_PROXIES` writes an empty file (the behaviour of before).
2. A value that is no address or network, or a header name with foreign
   characters, stops the container instead of entering the nginx config;
   `0.0.0.0/0` warns.
3. The template keeps `X-Forwarded-For $remote_addr`: after the realip module
   `$remote_addr` is the visitor, and a visitor still cannot choose it.
4. Compose passes both keys; README, DEPLOYMENT.md and `.env.example` explain them.

## Non-goals

- No change of the API (`TRUST_PROXY` stays as it is).
- The ntfy profile keeps its own `CF-Connecting-IP` setting (ADR-0024).

## Acceptance

```bash
npm run check
```

## Handoff

- The Docker smoke test of CI proves that the image starts with the script.
