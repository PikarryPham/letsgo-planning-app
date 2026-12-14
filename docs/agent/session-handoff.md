# Session handoff — 2026-12-14 (Postgres/Neon + Vercel)

Latest: the app runs on Postgres (ADR-0007) and is ready for Vercel + Neon (README → "Deploy public"). Local data lives in
PGlite `var/pglite`; the old SQLite file `var/travel.db` is kept as a backup and can be re-imported with
`npm run db:import-sqlite`. Next: owner creates the Neon project + Vercel project, imports data, first deploy.

---

## Earlier state (end of iteration 2, 2026-11-26)

## State
Iteration 2 is implemented, verified against the reference (read-only, 2 passes) and green: lint ✓ (73 files),
`npm test` 159/159, `npm run test:e2e` 72/72. Parity ≈ 93.3 % (118.5/127) — see `docs/features/feature-inventory.md`
for the per-area table and the caveats (85 ACs rest on tests/hand-offs, 42 observed in the final pass).
Git: branch `feature/multi-user` on `origin` = github.com/PikarryPham/letsgo-planning-app (private); `main` = baseline
history. Never commit `*.local.md` (reference credentials) or `var/`.

## What changed in iteration 2 (pointers)
- Offline outbox + idempotency: ADR-0006, `web/js/core/outbox.js`, `server/lib/idempotency.js`, migration 003.
- Cross-module hooks: `server/lib/feedback-hooks.js` (`onFeedbackSaved`, `onPeopleChanged`).
- Stays consensus: migration 004 (`stay_picks`), `server/routes/stays.js`.
- Board/Timeline: migration 005 (`items.done_set`), `web/js/shared/{journeys,nights}.js`.
- Totals: per-row ceil-5000 (VND) in `server/domain/summary.js` = `glance()` in `web/js/core/format.js`.
- Past trips (end_date < today, UTC−12 safe): `server/domain/trip-state.js` → 409 `trip_ended` on money/checklist/purchases writes.
- E2E: `tests/e2e/iteration2.js` (called from `run.js`).
- Hand-offs: `docs/agent/handoffs/iteration2-*.md` (incl. "Iteration 2b fixes").

## Open decisions for the product owner
1. Past trips are fully read-only (as the reference), so settling up after the end date needs the owner to move the end
   date. Allow settlements (and maybe expenses) after the trip? One line per route in `server/domain/trip-state.js` callers.
2. PU-7 tile 2: reference shows "<person>'s half of the rooms"; ours shows "Optional extras".

## Recommended next actions (priority order)
1. Changes page parity (10 partial ACs, biggest remaining gap): group log rows per entity, Before/After lines + date
   column + "Also changed", cost badge / "No change" / ceil-5000, context-cut word diff, "feedback that started it"
   quotes, phone list + bottom sheet, error state. Details: final verification report summary in `feature-inventory.md`.
2. Small: BO-1 hide hotel-kind rows on the Board; MO-1 trip-local default time (`trips.home_tz`); FR-12 automated contrast check.
3. Deployment: done in code (ADR-0007); first real deploy on Vercel + Neon pending the owner's accounts.

## How to resume
`npm install` → `npm run verify` (must stay green) → read `docs/agent/context-index.md` for the area you touch.
Local demo: `node scripts/db.js seed` (prints logins once) → `npm start` → http://127.0.0.1:3000/app/.
