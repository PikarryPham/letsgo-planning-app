# Feature inventory & parity assessment (updated 2026-11-26, iteration 2)

Scoring per acceptance criterion of the reference survey (`docs/features/reference/*.md`): **met = 1, partial = 0.5,
missing = 0**. Iteration 2 was checked by two read-only side-by-side passes against the reference (writes to the reference
blocked; only the sign-in request was sent). Evidence per AC is **O** = observed in the final pass, or **H** = covered by
automated tests (`npm test` 159, `npm run test:e2e` 72 checks) and module hand-offs (`docs/agent/handoffs/*.md`).

| Area | ACs | Met | Partial | Missing | Score | Remaining gaps |
|---|---|---|---|---|---|---|
| Frame (AC-FR) | 24 | 21 | 3 | 0 | 22.5 | FR-12 contrast never measured; FR-23 names not auto-coloured, raw `**` on Changes; FR-24 Changes shows raw (unrounded) values |
| Timeline (AC-TL) | 15 | 15 | 0 | 0 | 15 | cosmetic: ESTIMATE tag instead of "~"; home time = browser zone |
| Stays (AC-ST) | 14 | 14 | 0 | 0 | 14 | – |
| Money (AC-MO) | 18 | 16 | 2 | 0 | 17 | MO-1 "When" defaults to browser time, not trip-local; MO-7 no daily FX feed |
| Purchases (AC-PU) | 12 | 11 | 1 | 0 | 11.5 | PU-7 tile 2 is "Optional extras", reference shows a per-person share of rooms |
| Checklist (AC-CL) | 14 | 14 | 0 | 0 | 14 | – |
| Board (AC-BO) | 17 | 16 | 1 | 0 | 16.5 | BO-1 hotel-kind rows still listed (reference hides them) |
| Changes (AC-CH) | 13 | 3 | 10 | 0 | 8 | rows not grouped per entity; no Before/After lines, date column, "Also changed"; cost badge/"No change"; text diff not cut to context; no "feedback that started it" quotes; no phone list + sheet; no error state |
| **Reference total** | **127** | **110** | **17** | **0** | **118.5 / 127 ≈ 93.3 %** | |
| Multi-user (AC-MU, ours) | 7 | 7 | 0 | 0 | 7 (100 %) | `tests/api/core.test.js`, `reviews-changes.test.js`, E2E |

**Verdict: ≈ 93.3 % of the 127 verified reference criteria — the 90 % target is reached.** Caveats, stated plainly:
- 42 ACs were observed in the final pass (36/42 = 85.7 % of those — the observed set is weighted towards the Changes
  page, the weakest area). The other 85 rest on tests and hand-offs (most were also observed in the first pass).
- Offline behaviour of the reference itself (queue, retry) cannot be observed read-only; ours is tested (E2E + API).
- Not in the denominator (never surveyed): reference pages today/map/shopping/world/roadmap/year and owner admin.

History: iteration 1 ≈ 87 % (110/127, self-assessed); iteration 2 pass 1 93.5 % of 115 verified (12 Changes ACs
unverified); iteration 2 final pass 93.3 % of all 127.

## What exists (by page)
| Page | Highlights | Owner files |
|---|---|---|
| Sign-in / trips / join / account | register, login, logout, password change, trip list with phases, create trip (people), join by invite code, link to the legacy Japan deck | `views/{auth,trips,join,account}.js` |
| Frame | sticky tabs, dark hero (title, version pill + popover, route, dates, travellers), total pp + 4-view breakdown (planned/paid/remaining, heat, column filter), days, checklist open, nights by city (air / no-stay), "You: …", theme, phone: 52 px bar + place tabs (Timeline|Board|Stays, Checklist|Purchases) + 5-place bottom bar (Today·Plan·Lists·Money·More), "You are…" dialog, offline notice + "n changes wait on this device" outbox sheet | `frame.js`, `core/outbox.js` |
| Timeline | Compact / Explore / Bird's-eye, Show / To action / Price filters, breakdown filter, day parts, cards with price/estimate/state chips, alternatives, item modal (facts, reviews, keyboard nav, `#card=` deep link, share), item/day editors, generate days, reorder, move, hotel check-in cards + "Night k of n" markers, "incl." on later legs of a ticket, phone Night group + Show sheet | `views/timeline.js`, `components/item-modal.js` |
| Board | sheet of all rows with merged day/where cells, Flight journeys (first→last leg, journey modal) + Stay columns (start collapsed), hover card with everyone's review, whole-board comments, booked = done unless unticked, done ticks (offline-queued), filters, Core & costed, footer total = header, "?" shortcuts, phone money card + day lists | `views/board.js`, `shared/journeys.js` |
| Stays | nights bar + bookings list, per-city option strips (aligned slots, pp/night, diff pp vs chosen, score /100), detail modal + gallery, compare with ← → alternatives, pick by consensus of linked travellers + undo, editor choose, booked state, phone summary + nights rows, `#card=stays|<name>`, CRUD | `views/stays.js`, `routes/stays.js` |
| Money | 6 split methods, fees, frozen FX (base/plan/manual), receipts (client compression, server magic-byte check), balances + greedy settle-up, settlements, history with diffs, soft delete + restore, plan-row links (feed "paid"), offline queue ("Waiting to send"), past-trip read-only (UI + server 409) | `views/money.js`, `shared/money.js` |
| Checklist | prep tasks (owner/due/status/to-decide/price), countdown + stats, month/week grouping, reviews, packing list with per-person ticks, offline queue, past-trip read-only (server-enforced) | `views/checklist.js` |
| Purchases | 4 group-by modes, tiles, booked fold, deadlines, charged vs plan, notes/message copy, CRUD, offline-queued ticks, past-trip read-only (server-enforced) | `views/purchases.js` |
| Changes | summary, decided-by-reviews panel, unreleased changes, publish version, versions with cost delta pp, field + word diffs, reviews per version | `views/changes.js` |
| Settings | trip details, "You are", travellers, members & roles, invite codes (create/revoke), FX rates, delete trip | `views/settings.js` |
| Legacy | Japan itinerary deck, budget deck, hub — unchanged, served at `/index.html`, `/budget/`, `/home.html` | baseline files |
