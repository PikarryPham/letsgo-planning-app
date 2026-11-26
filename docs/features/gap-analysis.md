# Feature gap analysis — baseline app vs reference site → target

Legend — **Reuse**: keep as is · **Enhance**: existing capability extended · **Implement**: new · **Defer**: not in this iteration (reason given).
Evidence for reference behaviour: `docs/features/reference/*.md` ([V] verified live, [I] from page source, [U] unverified).
Implementation status per feature: `docs/features/feature-inventory.md`.

## Baseline (D:\japan-travel-plan) capabilities
| Baseline capability | Decision | How |
|---|---|---|
| Itinerary deck (regions, 132 verified places, maps, routes A/B/C, autumn ranking) | **Reuse** | Served unchanged at `/index.html`; linked from the trip list. Its dataset seeds the demo trip (`scripts/seed-demo.js`). |
| Budget deck + `budget/model.js` (scenarios, simulator, recommendations) | **Reuse** | Served unchanged at `/budget/`. Per-trip budgeting in the new app = header breakdown + Money; merging the simulator is **Defer** (different domain model: scenario ranges vs. concrete plan). |
| Hub `home.html` | **Reuse** | Unchanged; the new entry point is `/app/`. |
| Data-driven, no-build, vanilla JS philosophy | **Enhance** | Same philosophy for `web/` (ES modules, no bundler) — ADR-0001. |
| Validation tooling (`tools/validate_deck.js`, Edge via CDP) | **Enhance** | Same CDP approach generalised in `tests/e2e/run.js`. |
| Persistent context (`PROJECT_CONTEXT.md`, `docs/budget/*`) | **Enhance** | Kept for the deck; new `AGENTS.md` + `docs/agent/*` for the app. |
| Single user, static data, no auth | **Implement** (replace) | Accounts, sessions, trips, roles, invites, SQLite. |

## Reference features → target
| Area | Reference feature | Decision | Notes |
|---|---|---|---|
| Access | Shared access code + "You are" device binding + owner sign-in | **Implement (redesigned)** | Accounts + invite codes + claimed person (ADR-0002). |
| Frame | Tabs, sticky bar, dark hero, version pill + popover, route line, dates, travellers | **Implement** | `web/js/frame.js`. Animated 3-D scene → **Defer** (static gradient; asset/licence). |
| Frame | Total per person + 4-tab breakdown (planned/paid/remaining, heat, column filter) | **Implement** | One rule (`domain/summary.js`). |
| Frame | Nights by city strip (air nights, no-stay gaps) | **Implement** | From stays + flights. |
| Frame | Theme Auto/Light/Dark | **Implement** | |
| Frame | Keyboard shortcuts sheet, swipe between pages, hover cards | **Defer** (partly) | Modal keyboard nav is implemented in the item modal; global sheet/swipe deferred. |
| Reviews | Confirm/Reject + note per person, addressed, agreed-state engine | **Implement** | `routes/feedback.js`, `shared/plan.js`, `components/review.js`. |
| Timeline | 3 view modes, Show/To action/Price filters, day parts, cards, item modal, deep link, alternatives | **Implement** | Timeline module. |
| Board | Spreadsheet of all rows, merged cells, filters, done ticks, footer totals, phone summary | **Implement** | Board view (timeline API). Collapsible flight-journey cells → partial (see inventory). |
| Stays | Nights bar, per-city option strips, score/100, compare, detail, choose | **Implement** | Stays module. |
| Money | Expenses (6 split methods, fees, FX frozen), balances, settle-up, history, receipts | **Implement** | Money module; offline queue **Defer**; daily market FX **Defer** (no feed; plan/manual rates). |
| Checklist | Prep tasks, owner/due/status, countdown/stats, reviews; packing list | **Implement** | Structured owner/due instead of parsing note text. |
| Purchases | Grouping modes, tiles, booked fold, deadlines, charged vs plan | **Implement** + CRUD | Reference has no in-UI editing; we add it. |
| Changes | Versions with summary, cost delta pp, diffs, "decided not yet in a version" | **Implement** | Versions are published from the UI (reference: by planner pipeline). |
| Other pages | today, map, shopping, world, roadmap, year | **Defer** | Discovered, not surveyed in depth; not in the requested page list. |
| Offline | Service worker pre-cache, localStorage write queues | **Defer** | Needs idempotent client ids + outbox; online-only with clear error toasts now. |
| Plan variants | `?plan=` alternative whole-trip plans | **Defer** | Alternatives per item cover most needs. |
| Admin | Owner admin (`/admin`), link rotation, device reset | **Implement (equivalent)** | Settings page: members/roles, invite revoke. |

## Acceptance criteria
Per page in the reference docs: AC-FR-1…24, AC-TL-1…15, AC-ST-1…14 (`frame-timeline-stays.md`), AC-MO-1…18, AC-PU-1…12,
AC-CL-1…14 (`money-purchases-checklist.md`), AC-BO-1…17, AC-CH-1…13 (`board-changes-routes.md`), plus the multi-user
criteria below (ours):
- AC-MU-1 Users register/sign in; sessions expire; passwords hashed; sign out.
- AC-MU-2 A user sees only trips they are a member of; non-members get 404 for every trip URL/API.
- AC-MU-3 Owner invites with a role; invitee joins with the code; owner changes roles / removes members; ≥1 owner.
- AC-MU-4 Viewers can read and review but cannot change content; editors can change content; owners manage sharing.
- AC-MU-5 Concurrent edits of the same row: the second save gets a conflict with the latest version (no silent overwrite).
- AC-MU-6 Changes by one member appear for others within ~12 s without a reload.
- AC-MU-7 Every change is logged (who, when, before/after, cost delta per person) and visible on the Changes page.
