# ADR-0007 — Postgres (Neon) + Vercel functions; PGlite for local dev and tests

- Status: Accepted · 2026-12-14. Supersedes the database part of ADR-0001 (node:sqlite, zero runtime deps) and the
  deployment part of ADR-0005 (long-running Node + disk).
- Decided by the product owner: deploy the multi-user app on Vercel with a Neon Postgres database, the same way as the
  owner's other project (Next.js + Neon).

## Context
Vercel runs code as short-lived functions with an ephemeral filesystem, so a SQLite file cannot hold the data (it would
vanish between invocations and differ between instances). The data must live in a managed database.

## Decision
1. **One dialect: Postgres.** Production uses Neon through `DATABASE_URL` (pooled connection string) with the `postgres`
   package (`prepare: false` for PgBouncer). Without `DATABASE_URL`, `server/db/index.js` uses **PGlite** (Postgres
   compiled to WASM): `var/pglite` for `npm start`, in-memory for tests. Same SQL, same migrations everywhere.
   Runtime dependencies: `postgres`, `@electric-sql/pglite`.
2. **Async DB API** kept close to the old one: `await db.get/all/run/exec`, `await db.tx(async () => …)`. `?`
   placeholders are converted to `$n`. Transactions use AsyncLocalStorage so every `db.*` call inside `db.tx` runs on the
   transaction's connection (nested `db.tx` = savepoint). Booleans → 1/0, BIGINT → Number, BYTEA → Buffer.
3. **Migrations** are Postgres SQL (`DOUBLE PRECISION` for money/positions, `BYTEA` receipts, identity `changes.id`),
   applied by `scripts/db.js migrate`; on Vercel by the build (`scripts/build-vercel.js`), never at request time.
4. **Vercel layout** (`vercel.json`): one Node function `api/index.js` serves `/api/*`, `/app`, `/app/*`, `/healthz`
   (rewrites carry the original path in `?__path=`); `/` redirects to `/app/`; the legacy deck is static in `public/`
   (allowlist copied at build). The app's browser assets `web/{js,css,img}` are also static (`public/app/`): files
   bundled into the function are compiled ESM → CommonJS by Vercel, which broke the browser on the first deploy
   ("exports is not defined", stuck on "Đang tải…"). The function serves only `web/index.html` and `/api`. Function region `sin1` — keep it in the same region as the Neon project.
5. **Serverless rules**: nothing may run after the response is sent (idempotency answers are stored before `res.end`);
   the DB handle is created once per function instance; `SECURE_COOKIES` / `TRUST_PROXY` default on when `VERCEL` is set.
6. **Data move**: `scripts/import-sqlite.js` copies an old `var/travel.db` into the target database (one transaction).

## Consequences
- Tests: `npm test` uses in-memory PGlite (≈2–3 s start per test file). `TEST_DATABASE_URL` runs the same suite through
  the production driver against a scratch Postgres (`--test-concurrency=1`). `npm run test:e2e:vercel` runs the browser
  E2E through `tests/e2e/vercel-sim.js`, which applies `vercel.json` routing to `api/index.js`.
- PGlite allows one process per data directory: stop `npm start` before running `db:*` on the same directory.
- The login rate limiter is in memory, so on Vercel it counts per function instance (weaker than before).
- Each request runs several queries; latency depends on the Neon ↔ function distance (hence the region pin).
- Receipts stay in the database (BYTEA, ≤ 450 KB each); move to object storage (e.g. Vercel Blob) if volume grows.
- Neon free tier suspends idle compute: the first request after a pause can take a few seconds.
- Vercel matches rewrite sources strictly: `/app/:path*` does not match `/app/` (trailing slash, empty rest), so
  `/app/` has its own rule (first deploy returned 404 NOT_FOUND there). `tests/e2e/vercel-sim.js` matches the same way.
