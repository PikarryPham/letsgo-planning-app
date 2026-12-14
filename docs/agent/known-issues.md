# Known issues, deferred features, tech debt, missing assets

Update in place; remove entries when fixed. Module details: `docs/agent/handoffs/*.md`.

## Deferred features (decided)
| Item | Why | Pointer |
|---|---|---|
| Offline page reading (service worker cache) | Product decision 2026-11-26: write queue only | ADR-0006 |
| Daily market FX feed | No data source; plan/manual rates only | Money hand-off |
| Reference pages today / map / shopping / world / roadmap / year, plan variants `?plan=` | Not in requested page list; not surveyed in depth | `reference-site-access.md` |
| Animated 3-D header scene | Asset/licence; static gradient used | gap-analysis |
| Budget simulator per trip (legacy `budget/model.js`) | Different model (scenario ranges vs concrete plan) | gap-analysis |
| Email verification / password reset by email | No mail service configured | ADR-0002 |

## Known issues / tech debt
- Board table at ≤1440 px needs horizontal scroll inside its container to see the Status column (by design `overflow-x:auto`, but could be tightened).
- Past-trip read-only is enforced in the Checklist/Purchases UI only, not on the server.
- Times: "home time" uses the viewer's browser time zone (trips have no home tz column); Money uses browser-local time for new expenses. Consider `trips.home_tz`.
- Reviews of fixed kinds (flight/transport/visa/booked) hide Confirm/Reject via CSS; `mountReview` could take a `notesOnly` option.
- Login rate limiter is in memory: on Vercel it counts per function instance (ADR-0007).
- Receipts are BYTEA rows in Postgres (≤ 450 KB each); move to object storage (Vercel Blob) if volume grows.
- PGlite (local/tests) allows one process per data directory; first start takes ~2–3 s. Neon free tier wakes up slowly after idle.
- Packing list sorts by `lower(label)` with the database collation (was SQLite NOCASE, ASCII-only).
- Real-time sync is polling (12 s); SSE on the same `revision` counter is the upgrade path.

## Remaining parity gaps (final reference pass, 2026-11-26)
- Changes page: 10 of 13 ACs partial (no per-entity grouping, Before/After lines, date column, "Also changed", cost badge/"No change", context-cut diff, "feedback that started it" quotes, phone list + sheet, error state); values shown raw (unrounded, `**` not rendered).
- BO-1 hotel-kind rows still on the Board; MO-1 expense time defaults to the browser zone; PU-7 tile 2 differs; FR-12 contrast unmeasured; FR-23 names not auto-coloured.
- Past trips are read-only everywhere on the server for money/checklist/purchases (409 `trip_ended`), so settle-up after the end date needs an end-date change (product decision pending). Reviews are not server-enforced on past trips.

## Vietnamese UI (2026-11-29)
- Amount inputs parse vi-VN: "." is a thousands separator and "," the decimal mark ("1.234.567,5"); typing "12.5" means 125.
- No language switch: strings are inline Vietnamese (no i18n catalogue). Adding English back would need an i18n layer.
- Existing trip data entered in English stays English (it is user data).
- Phone hero facts line is single-line with ellipsis by design, so long captions are cut.

## Iteration 2 limitations (details in `docs/agent/handoffs/iteration2-*.md`)
- Offline (ADR-0006): writes only; settlements, receipts, task/purchase/stay CRUD, packing edit/delete need a connection. Header totals ignore queued changes until sent. One stuck entry (repeated 5xx) blocks those behind it until sent or discarded. Tiny window between DB commit and storing the idempotent answer.
- Stays picks: the automatic choose is logged under whoever triggered it; undo restores status + note but not an earlier "addressed" mark; if an editor chooses a different stay, other people's picks on remaining alternatives stay active with a note naming the old stay. Picks are online only.
- Board: journey grouping, Compact "core" rule and check-in card placement follow the [I] (inferred) rules listed in the Board/Timeline hand-off. Hotel-kind rows are still listed on the Board (reference hides them).

## Missing assets (placeholders in use)
- Place / hotel photos: none bundled for new trips; cards show a type icon on a tinted tile. Users can paste image URLs (http/https) with credits. The legacy deck's Wikimedia photos (`assets/photos/`) are not linked into seeded items (relative paths are rejected by the http(s)-only URL rule) — could be enabled by allowing same-origin `/assets/` URLs.
- Header scene artwork / per-trip favicon motif (reference has animated scenes) — static gradient.
- App icon: simple generated SVG (`web/img/icon.svg`); a designed icon set (PWA manifest sizes) is missing.
