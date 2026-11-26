# Feature inventory & parity assessment (2026-11-26)

Scoring per acceptance criterion of the reference survey (`docs/features/reference/*.md`): **met = 1, partial = 0.5,
deferred = 0**. Evidence = automated tests (`npm test`, `npm run test:e2e`) + module hand-offs (`docs/agent/handoffs/*.md`,
which list every AC) + visual checks at 1440/768/390 px, light/dark.

| Area | ACs | Met | Partial | Deferred | Score | Main gaps |
|---|---|---|---|---|---|---|
| Frame (AC-FR) | 24 | 18 | 5 | 1 | 20.5 (85 %) | FR-19 offline review queue (deferred); FR-1 title slides into the bar only ≥1100 px; FR-2 phone hero does not fold into a 52 px bar; FR-12 contrast not measured; FR-23 people's names not auto-coloured in text |
| Timeline (AC-TL) | 15 | 12 | 2 | 1 | 13 (87 %) | TL-7 hotel check-in card / "Night k of n"; TL-2 Compact shows all rows; TL-14 phone filter sheet |
| Stays (AC-ST) | 14 | 9 | 3 | 2 | 10.5 (75 %) | ST-11 pick by review consensus (choose is an editor action — product decision); ST-13 phone summary row; ST-10/12/14 partial |
| Money (AC-MO) | 18 | 16 | 1 | 1 | 16.5 (92 %) | MO-15 offline queue; MO-7 no daily market FX feed |
| Purchases (AC-PU) | 12 | 11 | 1 | 0 | 11.5 (96 %) | PU-11 retry of failed ticks |
| Checklist (AC-CL) | 14 | 13 | 0 | 1 | 13 (93 %) | CL-13 offline queue |
| Board (AC-BO) | 17 | 10 | 6 | 1 | 13 (76 %) | BO-17 whole-board feedback; BO-9 flight-journey column; BO-12 hover card; BO-13 "done unless unticked"; BO-2/3 footer scope text |
| Changes (AC-CH) | 13 | 11 | 2 | 0 | 12 (92 %) | CH-8 "feedback that started it" shown as the version's reviews, not linked quotes |
| **Reference total** | **127** | | | | **110 / 127 ≈ 87 %** | |
| Multi-user (AC-MU, ours) | 7 | 7 | 0 | 0 | 7 (100 %) | tests: `tests/api/core.test.js`, `reviews-changes.test.js`, E2E |

**Verdict: ≈ 87 % of the verified reference criteria — the 90 % target is _not_ reached.** Without the three criteria that are
deferred by architecture decision (offline queues FR-19, MO-15, CL-13) it is 110/124 ≈ 89 %. Not surveyed at all (so not
in the denominator): reference pages today/map/shopping/world/roadmap/year and owner admin (see `reference-site-access.md`).

## What exists (by page)
| Page | Highlights | Owner files |
|---|---|---|
| Sign-in / trips / join / account | register, login, logout, password change, trip list with phases, create trip (people), join by invite code, link to the legacy Japan deck | `views/{auth,trips,join,account}.js` |
| Frame | sticky tabs, dark hero (title, version pill + popover, route, dates, travellers), total pp + 4-view breakdown (planned/paid/remaining, heat, column filter), days, checklist open, nights by city (air / no-stay), "You: …", theme, phone bottom nav + More sheet, "You are…" dialog | `frame.js` |
| Timeline | Compact / Explore / Bird's-eye, Show / To action / Price filters, breakdown filter, day parts, cards with price/estimate/state chips, alternatives, item modal (facts, reviews, keyboard nav, `#card=` deep link, share), item/day editors, generate days, reorder, move | `views/timeline.js`, `components/item-modal.js` |
| Board | sheet of all rows with merged day/where cells, Stay column, done ticks, filters, Core & costed, footer total (same rule as header), phone money card + day lists | `views/board.js` |
| Stays | nights bar + bookings list, per-city option strips (aligned slots, pp/night, diff vs chosen, score /100), detail modal + gallery, compare 2–4, choose, CRUD | `views/stays.js` |
| Money | 6 split methods, fees, frozen FX (base/plan/manual), receipts (client compression, server magic-byte check), balances + greedy settle-up, settlements, history with diffs, soft delete + restore, plan-row links (feed "paid") | `views/money.js`, `shared/money.js` |
| Checklist | prep tasks (owner/due/status/to-decide/price), countdown + stats, month/week grouping, reviews, packing list with per-person ticks | `views/checklist.js` |
| Purchases | 4 group-by modes, tiles, booked fold, deadlines, charged vs plan, notes/message copy, CRUD | `views/purchases.js` |
| Changes | summary, decided-by-reviews panel, unreleased changes, publish version, versions with cost delta pp, field + word diffs, reviews per version | `views/changes.js` |
| Settings | trip details, "You are", travellers, members & roles, invite codes (create/revoke), FX rates, delete trip | `views/settings.js` |
| Legacy | Japan itinerary deck, budget deck, hub — unchanged, served at `/index.html`, `/budget/`, `/home.html` | baseline files |
