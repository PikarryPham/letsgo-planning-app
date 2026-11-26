# Known issues, deferred features, tech debt, missing assets

Update in place; remove entries when fixed. Module details: `docs/agent/handoffs/*.md`.

## Deferred features (decided)
| Item | Why | Pointer |
|---|---|---|
| Offline: service worker, write queues (reviews, ticks, packing, expenses), retry on next load | Needs client-generated ids + idempotent outbox; online-only with clear "Not saved" toasts for now | ADR-0003; AC-FR-19, MO-15, CL-13, PU-11 |
| Daily market FX feed | No data source; plan/manual rates only | Money hand-off |
| Stay picked by review consensus | Product decision; "Choose" is an editor action | AC-ST-11 |
| Whole-board feedback | Needs a `trip` review target in `routes/feedback.js` + Board UI | AC-BO-17 |
| Flight-journey column, hover cards, hotel check-in card / "Night k of n" | Scope | AC-BO-9/12, AC-TL-7 |
| Reference pages today / map / shopping / world / roadmap / year, plan variants `?plan=` | Not in requested page list; not surveyed in depth | `reference-site-access.md` |
| Animated 3-D header scene | Asset/licence; static gradient used | gap-analysis |
| Budget simulator per trip (legacy `budget/model.js`) | Different model (scenario ranges vs concrete plan) | gap-analysis |
| Email verification / password reset by email | No mail service configured | ADR-0002 |

## Known issues / tech debt
- Board table at ≤1440 px needs horizontal scroll inside its container to see the Status column (by design `overflow-x:auto`, but could be tightened).
- Past-trip read-only is enforced in the Checklist/Purchases UI only, not on the server.
- Times: "home time" uses the viewer's browser time zone (trips have no home tz column); Money uses browser-local time for new expenses. Consider `trips.home_tz`.
- Reviews of fixed kinds (flight/transport/visa/booked) hide Confirm/Reject via CSS; `mountReview` could take a `notesOnly` option.
- In-memory login rate limiter and single SQLite file → single-process deployment (ADR-0001 consequences).
- Receipts are BLOBs in SQLite (≤ 450 KB each); move to object storage if volume grows.
- `node:sqlite` may print an ExperimentalWarning on Node 22/24 — harmless.
- Board "counts as done unless explicitly unticked" for booked rows not modelled (single boolean `done`).
- Real-time sync is polling (12 s); SSE on the same `revision` counter is the upgrade path.

## Missing assets (placeholders in use)
- Place / hotel photos: none bundled for new trips; cards show a type icon on a tinted tile. Users can paste image URLs (http/https) with credits. The legacy deck's Wikimedia photos (`assets/photos/`) are not linked into seeded items (relative paths are rejected by the http(s)-only URL rule) — could be enabled by allowing same-origin `/assets/` URLs.
- Header scene artwork / per-trip favicon motif (reference has animated scenes) — static gradient.
- App icon: simple generated SVG (`web/img/icon.svg`); a designed icon set (PWA manifest sizes) is missing.
