# ADR-0001 — Runtime & stack: Node built-ins + SQLite + vanilla ES modules

- Status: Accepted · 2026-11-25 · database part superseded by ADR-0007 (Postgres/Neon + PGlite, 2026-12-14)
- Context: baseline (`index.html`, `budget/`, `home.html`) is a static, no-build vanilla-JS deck with Python/Node tooling and no backend. Multi-user requires auth, persistence and authorization → a server is unavoidable.

## Decision
- **Server**: Node.js ≥ 22.13 using only built-ins — `node:http` (tiny router in `server/lib/http.js`), `node:sqlite` (`DatabaseSync`), `node:crypto` (scrypt, random ids), `node:test`. **Zero runtime npm dependencies.**
- **DB**: SQLite single file (`var/travel.db`, WAL). SQL migrations in `server/db/migrations/NNN_*.sql`, applied at boot and by `npm run db:migrate`.
- **Frontend**: vanilla ES modules under `web/`, served at `/app/`, no bundler (same philosophy as the baseline deck). History-API router, `html\`\`` tagged templates with auto-escaping.
- **Tests**: `node --test` (unit + API integration against the real server on an ephemeral port with in-memory DB) and Playwright-core E2E driving the locally installed Edge/Chrome.
- The baseline deck stays as-is and is served by the same server from an allowlist (`server/app.js` `LEGACY_*`).

## Rationale
- Keeps the existing "no build, open and read" stack; nothing to compile, tiny attack surface, no native modules to build on Windows.
- `node:sqlite` gives transactions + FK constraints with no dependency; adequate for trips with a handful of collaborators.

## Consequences
- `node:sqlite` prints an ExperimentalWarning on some Node versions — harmless.
- Vercel static hosting can no longer serve the app (needs a long-running Node process + disk). See ADR-0005.
- If load grows beyond one process, swap SQLite for Postgres behind `server/db/index.js` (`get/all/run/tx` is the only DB surface the routes use) and move the in-memory rate limiter to a shared store.
