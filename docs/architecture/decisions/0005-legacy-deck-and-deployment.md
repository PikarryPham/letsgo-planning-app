# ADR-0005 — Keep the legacy Japan deck; deploy as one Node service

- Status: Accepted · 2026-11-25 · deployment part superseded by ADR-0007 (Vercel functions + Neon, 2026-12-14)

## Decision
- The baseline deck (`index.html`, `home.html`, `budget/`, `data/`, `assets/`, `app.js`, `styles.css`) is **unchanged** and served by the Node server from an explicit allowlist (`server/app.js`). `index-internal.html`, `data/project_state.js`, `tools/`, `docs/`, `server/`, `var/`, prompts are never served.
- `/` redirects to the new app `/app/`; the deck stays reachable at `/index.html`, `/home.html`, `/budget/` and is linked from the app's trip list.
- Deployment target: any host that runs a persistent Node ≥ 22.13 process with a writable disk (Render/Fly.io/Railway/VPS/Docker). `DB_FILE` must point at persistent storage. Put TLS in front and set `SECURE_COOKIES=1`, `TRUST_PROXY=1` (behind a proxy), `HOST=0.0.0.0`.
- Vercel: the existing static deploy of the deck keeps working (its `.vercelignore` is untouched and now also excludes `server/`, `web/`, `tests/`, `scripts/`, `var/`). The multi-user app is **not** deployable on Vercel serverless as-is (ephemeral FS) — would need Postgres (see ADR-0001 consequences).
