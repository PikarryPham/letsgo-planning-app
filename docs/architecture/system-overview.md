# System overview

```
Browser (vanilla ES modules, /app/*)                     Node (server/index.js | Vercel api/index.js)
┌───────────────────────────────────────┐   fetch /api   ┌──────────────────────────────────────────────┐
│ main.js  router (history API)         │ ─────────────▶ │ app.js: security headers · CSRF header check │
│ frame.js header: total pp, nights,    │  JSON + cookie │   loadUser (session cookie → user)           │
│          version pill, tabs, theme    │ ◀───────────── │   Router → routes/<module>.js                │
│ views/<page>.js  (one per trip page)  │                │     tripAccess(minRole) → ctx                │
│ core/: html (escape) api store ui fmt │  poll 12 s     │     validate.clean() → repo.* (version check)│
│ shared/plan.js  shared/money.js  ◀────┼── same code ──▶│     changes.recordChange (log + revision)    │
└───────────────────────────────────────┘ /revision      │ domain/summary.js (ONE total-per-person rule)│
                                                          │ db/index.js → Postgres: Neon | PGlite (async)│
Legacy deck (/index.html, /home.html, /budget/) ◀ static │ static allowlist (legacy) · /app SPA fallback │
                                                          └──────────────────────────────────────────────┘
```

## Request lifecycle (write)
1. `PATCH /api/trips/:id/items/:itemId {…, version}` with cookie `tp_session` + header `X-Requested-With: travelplan`.
2. `app.js` rejects missing header (CSRF), resolves the session → `req.user`.
3. Route: `tripAccess(db, req, id, 'editor')` → 404 non-member / 403 role. `clean()` whitelists + validates the body.
4. `repo.updateRow()` in a transaction: compares `version` (409 + current row on mismatch), updates, `version+1`,
   `recordChange()` → `changes` row (before/after JSON, planned cost per person before/after) and `trips.revision+1`.
5. Client calls `syncNow()` → reloads header (trip view + summary) and the current page. Other members' tabs notice the new `revision` on their next poll and refresh.

## Modules
| Page | Server | Client | Notes |
|---|---|---|---|
| Auth, trips, people, members, invites, FX | `routes/auth.js`, `routes/trips.js` | `views/{auth,trips,join,account,settings}.js` | ADR-0002, ADR-0004 |
| Reviews | `routes/feedback.js` | `components/review.js` | used by Timeline, Board, Stays, Checklist |
| Header summary | `routes/summary.js` + `domain/summary.js` | `frame.js` | total pp, breakdown (type/currency/country/city), nights by city |
| Timeline + Board | `routes/timeline.js` | `views/{timeline,board}.js`, `components/item-modal.js` | agreed state from `shared/plan.js` |
| Stays | `routes/stays.js` | `views/stays.js` | chosen option feeds total + nights |
| Money | `routes/money.js` | `views/money.js`, `shared/money.js` | server-authoritative split engine |
| Checklist + Packing, Purchases | `routes/{checklist,purchases}.js` | `views/{checklist,purchases}.js` | |
| Changes + versions | `routes/changes.js` | `views/changes.js` | change log grouped by published versions |

## Cross-cutting
- **Agreed state** (`web/js/shared/plan.js`): reviews (confirm/reject per claimed person) → item state in/hold/kept/removed/swapped (+ alternatives). Pure; runs in browser and server.
- **Totals**: `server/domain/summary.js` is the only implementation of "planned total per person"; the change log calls it for cost deltas.
- **Escaping**: all markup via `html\`\`` (auto-escape) → `render()`; mini-markup via `md()` (escape first).
- **Config (env)**: `DATABASE_URL` (Neon) or `PGLITE_DIR`, `PORT`, `HOST`, `SESSION_DAYS`, `SECURE_COOKIES=1`, `TRUST_PROXY=1`, `AUTH_RATE_LIMIT`, `TP_MODULES` (tests only).

## Deployment (ADR-0007)
Vercel: `vercel.json` routes `/api/*`, `/app`, `/app/*`, `/healthz` to the function `api/index.js` (createApp + the same
router), `/` → `/app/`, legacy deck static from `public/` (built by `scripts/build-vercel.js`, which also migrates Neon).
Local / self-hosted: `server/index.js` (long-running, migrates on start). Same code below the entry point.
