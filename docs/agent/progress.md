# Progress

## 2026-12-15 — ab-trips parity: Changes, Today / Map / Shopping, visual parity (branch `integrate/ab-trips-parity`)
| Package | Status | Evidence |
|---|---|---|
| A — Changes page (AC-CH-1…13): per-entity rows, Before/After, date column, cost badge, word diff, feedback quotes, phone list + sheet | ✅ | `tests/unit/changes-view.test.js`, `tests/api/reviews-changes.test.js`, E2E |
| B — Today (`/today`: countdown, today/tomorrow, spent today, local clock), Map (`/map`: OSM tiles, numbered pins per day, lat/lng or Google Maps link in the item editor), Shopping (`/shopping`, migration 006: per-shop subtotals, who/status filters, bought tick per person) | ✅ | `tests/unit/{geo,today}.test.js`, `tests/api/shopping.test.js`, E2E |
| C — generated animated hero scene (season × hemisphere × motif, reduced-motion safe), card photos from `/assets/photos` (same-origin image rule), Board Spacing / Row detail / Duration column / BO-1 hotel rows hidden, Purchases PU-7 tile 2 (your half of rooms others book) | ✅ | `tests/unit/visual.test.js`, `tests/api/visual.test.js`, `tests/e2e/visual.js` |
| Fixes: Stays deep link when a detail is already open; Board hover card after a dialog closes (flaky); E2E removes its ~100 MB temp dir per run (filled the disk) | ✅ | E2E stable over 6+ runs |
| Demo seed: owner is Vinh; shopping list; a room Bình books | ✅ | `scripts/seed-demo.js` |

Validation: lint ✓ 90 files · `npm test` 200/200 · `npm run test:e2e` 107/107 (3 consecutive runs). Production (push / PR / deploy) pending the owner.

## 2026-12-14 — Postgres (Neon) + Vercel deployment (ADR-0007)
- DB layer async Postgres: Neon via `DATABASE_URL`, PGlite locally/in tests; migrations ported; all routes ported (orchestrator
  core + 3 parallel agents, codemod-assisted). Vercel: `vercel.json`, `api/index.js`, `scripts/build-vercel.js`, `.vercelignore`;
  `scripts/import-sqlite.js` moves old SQLite data.
- Validation: lint ✓ · `npm test` 161/161 (PGlite) · API suite 90/90 through the `postgres` driver over TCP with a 1-connection
  pool (no query escapes a transaction) · E2E 72/72 on `server/index.js`, 72/72 through the Vercel simulator (PGlite), 72/72
  through the simulator + `postgres` driver. Not yet run against a real Neon project (needs the owner's account).

## 2026-11-29 — Vietnamese UI + local data clean-up
- UI, server messages, dates (Thứ Năm, 31 tháng 12, 2026) and numbers (22.735.000 ₫) are Vietnamese; glossary + rules:
  `docs/features/specifications/vi-glossary.md` (AGENTS.md rule). Demo seed content translated (place/brand names kept).
- Stays scoring also recognises Vietnamese wording (giường đôi, phòng tắm riêng, phụ thu, thanh toán tại khách sạn, không hoàn tiền).
- Local DB (var/, not in git): invite code changed by owner request; demo accounts removed, the remaining account is
  owner of the trip; backup `var/travel.backup-2026-11-29.db`.
- Validation: lint ✓ · `npm test` 161/161 · E2E 72/72 (E2E now names the elements that overflow on failure).

## 2026-11-26 — iteration 2: parity gaps → ≈ 93.3 % (orchestrator + 7 sub-agents, 2 read-only reference passes)
| Step | Status | Evidence |
|---|---|---|
| Iteration 1 committed + pushed (branch `feature/multi-user`, private repo `letsgo-planning-app`) | ✅ | commit 7a15184 |
| Offline write queue + idempotency keys (FR-19, MO-15, CL-13, PU-11), phone hero fold (FR-2) | ✅ | ADR-0006, `tests/unit/outbox.test.js`, `tests/api/offline.test.js`, E2E |
| Board: flight journeys, hover card, whole-board comments, booked = done; Timeline check-in + nights, Compact core rows | ✅ | `tests/unit/journeys.test.js`, `tests/api/board.test.js`, E2E |
| Stays: pick by consensus of linked travellers + undo (ST-11), compare ← →, booked, phone, deep link | ✅ | `tests/api/stays-consensus.test.js`, E2E |
| Reference pass 1 (read-only) → fixes: journey span first→last leg, VND ceil-5000 per row, phone place tabs + 5-place bar, offline notice, Board "?", TL/ST polish, past-trip read-only server-side | ✅ | hand-offs "Iteration 2b fixes" |
| Reference pass 2 (final, read-only): 118.5 / 127 ≈ 93.3 % | ✅ | `docs/features/feature-inventory.md` |

Validation: `npm run lint` ✓ 73 files · `npm test` 159/159 · `npm run test:e2e` 72/72 (3 consecutive runs).

## 2026-11-25 → 26 — multi-user upgrade, iteration 1 (orchestrator + 7 sub-agents)
| Phase | Status | Evidence |
|---|---|---|
| Discovery — baseline review | ✅ | static deck, no backend → ADR-0001 |
| Discovery — reference survey (authenticated, read-only, 3 parallel agents, writes blocked) | ✅ | `docs/features/reference/*.md`, `docs/agent/reference-site-access.md` |
| Gap analysis + acceptance criteria | ✅ | `docs/features/gap-analysis.md` |
| Architecture + data model + ADRs 0001–0005 | ✅ | `docs/architecture/**` |
| Harness: AGENTS.md, context docs, lint/typecheck/test/e2e/db scripts | ✅ | `package.json` scripts |
| Core: auth, sessions, trips, people, roles, invites, FX, reviews, change log, versions, summary, frame, settings, changes | ✅ | `tests/api/core.test.js`, `reviews-changes.test.js`, `tests/unit/{plan,web-core}.test.js` |
| Modules (parallel agents): Timeline+Board, Stays, Money, Checklist+Purchases | ✅ | `docs/agent/handoffs/*.md`, module tests |
| Integration fixes: `[hidden]` vs `display` (popover/breakdown), review "Saved" state, orphan reviews on delete, linked expenses → paid (AC-MO-17), frame/changes parity items | ✅ | E2E 43/43 |
| Parity assessment | ✅ ≈ 87 % (target 90 % not reached) | `docs/features/feature-inventory.md` |

## Latest validation (2026-11-26)
- `npm run lint` → ✓ 60 files · `npm test` → 104/104 pass · `npm run test:e2e` → 43/43 checks (2 users, invite/join/claim, isolation, deep link + review, agreed-state total, 8 pages × 3 widths no overflow, dark mode persists, legacy deck, no console errors).
- `node scripts/db.js reset --yes` (with `DB_FILE` temp) seeds the demo trip through the API without errors.
- Screenshots: `docs/screenshots/app/` (E2E trip) — regenerate with `npm run test:e2e -- --shots`.

## Not done / next
See `docs/agent/session-handoff.md` → "Recommended next actions" and `known-issues.md`.
