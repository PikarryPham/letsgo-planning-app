# Hand-off — iteration 2: Board + Timeline gaps

Builds on `docs/agent/handoffs/timeline-board.md` (iteration 1). Nothing committed. No core file edited
(`review.js`, `api.js`, `frame.js`, `feedback.js`, stays files untouched).

## What was built
- **Flight journeys** (`web/js/shared/journeys.js`, pure): legs → journeys → the rows each merged Flight cell spans.
  Board gets a **Flight column** (merged per journey) and a **Flight-journey modal** (legs table, "Price, whole journey").
- **Flight and Stay columns start collapsed** on every load (34 px strip, vertical text "Airline / AAA – BBB – CCC" or
  hotel name + icon). Expand/collapse from the header ⇤⇥ button or the "Columns: Flight · Stay" display option; not persisted.
  Stay cells merge over consecutive nights of the same chosen stay; nights without a stay show "No stay picked" (red) or
  "Night in the air" (hatched, from `summary.nights.air`). Clicking a stay cell opens a **Stay modal** (nights, room,
  breakfast, per-person stay/night price, link to Stays).
- **Hover card** (desktop, `(hover: hover) and (pointer: fine)`, 380 ms delay): type, tier, booked / to-decide tags,
  title, local + home time, duration, city, price + local amount + ESTIMATE tag, brief, **each reviewer's line**
  (Confirmed / Rejected / Note only / No review yet · "26 November at 10:07" · note · "Addressed in v2"), "Click for details".
  Same lines in the item modal ("Where everyone stands"; notes there only for booked rows because `review.js` already
  shows other people's notes). Lines appear only when the trip has ≥ 2 reviewers.
- **Whole-board feedback**: "Feedback" pill (with count) in the Date header on desktop, "Feedback on the whole board ›"
  row in the phone money card. Comment-only dialog: your comment (Save / Ctrl+Enter; empty + save removes it) and
  everyone's board comments (name, date, Addressed in). No claimed person → notice with a link to Settings → You are;
  a 409 from the server shows the same hint. Hidden for past/archived trips.
- **Booked counts as done** (migration `005_board.sql`: `items.done_set`). `GET /timeline` and every item response now
  return the **effective** `done` (explicit tick wins; otherwise booked or paid > 0) plus `done_set`. Booked rows show a
  green check disc instead of review marks, the modal shows "Booked or done" and the booked box says whether it is ticked
  or counts by default. `POST /items/:id/done {done}` contract unchanged.
- **Footer** is now a sticky `<tfoot>` row of the sheet: "X of Y rows shown (N free rows hidden) · N done · N not yet priced
  · <scope>" with the bold total under the Price column. One total rule (`footerMoney`, unit-tested).
- **Timeline check-in card + night markers**: from `GET /stays` (chosen options). Check-in card sits at the option's
  check-in time (default 15:00) or after the day's last flight/transport if later, carrying the **stay total per person**;
  a narrow "Night k of n" marker ends each night (no price on check-in day, per-night share on later nights). Rendered
  in Explore/Compact strips, Bird's-eye (tile + night leg) and the phone agenda. Links go to `stays#section-<id>`.
- **Compact = core rows only** (strip of smaller cards, no alternatives); Explore = all rows + alternatives.
  Empty compact day: "No key rows · N items in Explore".
- **Offline ticks**: the core outbox existed when I got there, so Board ticks and the modal Done/“Booked or done” tick use
  `api.post(…, { queue: { label, meta: { kind: 'item-done', itemId, done } } })`. Queued ticks show at once (dashed
  outline / "Waiting" tag on phone), are laid over the server data on reload (`outbox.pending(tripId, 'item-done')`)
  and the board reloads on the outbox `flushed` event.
- **Flight details in `extra.flight`** `{code, airline, dep, arr, ticket, bags, aircraft, seat}`: the item editor now
  writes them nested (flat legacy keys are migrated on save); the modal and journeys read both shapes.
- **Demo seed**: outbound journey SGN → HAN → KIX (2 booked legs, ticket 738-2201, price on leg 1), return KIX → SGN
  (other ticket), one booked + paid sight on 3 Nov (counts as done), `core` on the first item of each day, a Confirm + note
  by Bình on a Nara item, and a whole-board comment by Bình.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| AC-BO-9 Flight/Stay collapsed on load, toggle header/display option, merged stay cells | **met** | `board.js` `S.cols` (not persisted), `flightCellHtml`/`stayCellHtml`, `mergeRuns`; unit `journeys.test.js` (6 tests: chain, ticket rule, stay-night split, row assignment); smoke: 2 collapsed flight cells + 4 stay cells on load, expanded after toggle, journey modal lists 2 legs + "Price, whole journey 6,500,000 ₫" |
| AC-BO-12 hover card + same review info in modal | **met** | `showHover`, `reviewLines`/`reviewLinesHtml` (item-modal.js); smoke hover text: "… Bình · Confirmed · 26 November at 10:07 · “Yes — go early…” · Click for details" |
| AC-BO-17 whole-board feedback, comment only | **met** | `boardFeedback()`; API tests `tests/api/board.test.js` (4 tests: save/list/no-op/edit/clear, status → 400, unknown key 404, too long 400, 409 `code_hint: no_person`, viewer after claim, trip isolation); smoke saved a comment, pill count 1 → 2 |
| AC-BO-13 booked marker, no review controls, done unless unticked | **met** | migration 005 + `item()` in `server/routes/timeline.js`; API test "booked rows count as done until explicitly unticked"; smoke: booked flight checked on load → unticked → footer 3 → 2 done |
| AC-BO-2 footer text + total = header total unfiltered | **met** | `footerMoney`; unit test; smoke footer "21 of 21 rows shown · 3 done · 6 not yet priced · planned, whole trip (incl. stays, preparation and purchases) · 25,150,000 ₫" = header |
| AC-BO-3 Type select counts; total = type + stays | **met** | smoke Restaurant: "planned, Restaurant rows of every day (incl. stays) · 7,400,000 ₫" (150,000 + stays 7,250,000) |
| AC-BO-14 offline ticks queued + resent | **met (board side)** | uses the core outbox (see above); replay itself is the Offline agent's code/tests |
| AC-TL-7 check-in card with stay total, "Night k of n", no price on check-in day | **met** | `nights.js` `stayRuns`/`stayMarkers` (unit-tested); smoke: 3 check-in cards + 6 night markers at 1440/768/390 |
| AC-TL-2 Compact = core rows (fallback), Explore adds alternatives | **met** | `coreRows` (unit-tested); smoke: Compact 9 cards vs Explore 21 |

Also checked: 1440 / 768 / 390 px, light + dark, Board + Timeline: no horizontal page overflow, no console/page errors.

## Files changed
| File | Change |
|---|---|
| `web/js/shared/journeys.js` (new) | flight details, journeys, row → journey map |
| `web/js/shared/nights.js` (new) | `stayForNight` (moved from board.js, still re-exported there), `stayRuns`, `stayMarkers`, `staysTotal` |
| `web/js/views/board.js` | Flight column + journey modal, collapsible columns, stay modal, hover card, board feedback, tfoot footer + `footerMoney`, booked marker, queued ticks |
| `web/js/views/timeline.js` | stays load, check-in card / night markers in all modes, Compact = core strips |
| `web/js/components/item-modal.js` | `loadVersions`/`addressedIn`/`reviewWhen`/`reviewLines(Html)`, "Where everyone stands", `durationMinutes`, `coreRows`, `extra.flight` read/write, booked-or-done tick (queued) |
| `web/css/board.css`, `web/css/timeline.css` | styles for the above (tokens only, dark-mode safe) |
| `server/routes/timeline.js` | effective `done` + `done_set` (BOOLS), done endpoint sets `done_set = 1` |
| `server/db/migrations/005_board.sql` (new) | `ALTER TABLE items ADD COLUMN done_set INTEGER NOT NULL DEFAULT 0` |
| `scripts/seed-demo.js` | journey, booked row, core flags, demo reviews |
| `tests/api/board.test.js` (new) | 6 tests (board feedback ×4, done default, done roles/isolation) |
| `tests/unit/journeys.test.js` (new) | 6 tests |
| `tests/unit/board.test.js` | +3 tests (stay runs/markers, footer money, compact rows + durations) |

Tests: `TP_MODULES=timeline node --test tests/api/board.test.js tests/api/timeline.test.js tests/unit/board.test.js tests/unit/journeys.test.js` → 33/33.
Full `npm test` at hand-off time → 150/150. `npm run lint` / `typecheck` → ok (71 files).

## Recommended E2E checks (for `tests/e2e/run.js`)
1. Board at 1440: `td.c-flight.is-collapsed` and `td.c-stay.is-collapsed` exist on load; click `.bo-display [data-col="flight"]` → `td.c-flight:not(.is-collapsed)`; reload → collapsed again.
2. Click `[data-journey]` → `dialog.bo-jmodal` contains "Price, whole journey"; click a `[data-leg]` → item modal opens.
3. Hover a `tr.bo-row` (wait ~500 ms) → `.bo-hover:not([hidden])` contains "Click for details" and each reviewer name.
4. `[data-board-fb]` → type → Save → `.bo-fb-list` shows it; second user sees it after reload; a viewer without a claimed person sees the "pick who you are" notice.
5. A booked row's `input[data-done]` is checked on load; untick → stays unticked after reload; footer done count drops by one.
6. Timeline (needs Stays loaded): `.tl-stay` count = chosen stays with dates; `.tl-night` count = nights; press `1` → `.tl-days.is-compact`, fewer `[data-card]` than Explore.
7. Offline: set the context offline, tick a row → toast "Saved in this browser only", `.c-done.is-pending`; go online → ticked on the server.

## Inferences ([I] rules) and assumptions
- **Journey rule**: same ticket = equal `ticket` (case-insensitive). Legs without tickets join only when they connect (prev `arr` = next `dep`); one ticket + one missing → separate. Legs more than one night apart never join. A night counts as a "stay night" when a chosen stay covers it **or** a counted hotel row is on that day.
- **Rows of a journey**: every row (incl. alternatives, placeholder rows, hotel rows) from the first leg to the row before the next journey's first leg — the merged cell therefore spans days.
- **Booked** = `booked` or `paid_amount > 0` (same as `plan.js`). "Done unless unticked": the first explicit tick/untick sets `done_set`; after that the stored `done` wins even if the row is later un-booked. Un-booking a never-ticked row makes it not done.
- **Compact core rows**: `core` flag **plus flights** (the reference data flags flights as core; otherwise a day with one core row would hide its flights). Fallback when none: tours and transport ≥ 60 min (`durationMinutes` parses "5 h 30", "1h30", "45 min").
- **Check-in placement**: at `check_in_time` (default 15:00) or after the day's last flight/transport, whichever is later in the list; night markers always close the day (evening). Night markers after check-in day show the per-night share (`stay total / nights`).
- **Footer money**: unfiltered = header `total_pp`; Type = items of that kind + all chosen stays (`price_total / pax`); a breakdown-column filter = that breakdown column's Planned figure. Show / Core / Price never change it.
- **Review dates** in the hover card / modal use the viewer's local time zone ("26 November at 10:07"); "Addressed in" uses the same rule as `review.js` (first version published at/after `addressed_at`).
- **Past trip** = `end_date < today` or `archived_at`: board feedback hidden, ticks disabled.

## Known limitations / notes for integration
- **Migration numbering**: I used `005_board.sql` as instructed; `003_idempotency.sql` and `004_stays.sql` from the other agents now exist and all three apply cleanly in order (checked with a fresh seed).
- `server/domain/summary.js` (core) does not read `done`, so no change there. The Changes log will show `done_set` as a changed field on the first tick of a row (harmless; core could add it to its hidden-field list).
- The hover card has no keyboard equivalent (the modal carries the same info; Enter opens it).
- The Board sheet still lists hotel-kind items as rows (iteration-1 behaviour); the reference hides hotel rows because stays are merged cells.
- Old dense compact-row CSS (`.tl-compact`, `.tl-row*`) in `timeline.css` is now unused; safe to delete later.
- Core suggestion (unchanged from iteration 1): `mountReview({ notesOnly })` for fixed kinds, and a trip-level home time zone (home time is still the viewer's browser zone).

## Iteration 2b fixes (parity check against the reference)
Not committed. Files: `web/js/views/{board,timeline}.js`, `web/js/components/item-modal.js`, `web/js/shared/{journeys,nights}.js`,
`web/css/{board,timeline}.css`, `tests/unit/{board,journeys}.test.js`, `docs/features/reference/board-changes-routes.md` (journey rule).

- **VND glance rounding (AC-FR-24, AC-BO-2)**: every planned figure uses `money(v, cur, { glance: true })` (ceil 5,000):
  `priceHtml` (Board + Timeline rows, alternative savings), item modal "Price per person"/"Planned", hover card, phone money
  card + breakdown legend + day totals, stay cell + stay modal, journey cell + modal (per leg; whole journey = `journeyTotal`
  = Σ legs rounded per leg), Timeline check-in card / night prices / Bird's-eye tiles. Paid amounts stay exact.
  `itemsTotal(items, plan, kinds, cur)` and `staysTotal(sections, pax, cur)` now round **per row** before summing (same rule
  as the new `server/domain/summary.js`), so the Board footer (unfiltered = `summary.total_pp`; Type filter = type rows +
  stays) equals the header and the sum of the figures on the rows. Seed check: footer 22,735,000 ₫ = header 22,735,000 ₫.
- **Journey span (AC-BO-9) — supersedes the "Rows of a journey" inference above**: the merged Flight cell spans the first
  leg row → last leg row inclusive (can cross days; an alternative of the last leg stays inside). Rows outside every journey
  get a "–" cell merged per day and split around journeys (`flightKeys` in `journeys.js`). Clicking a journey keeps the
  journey modal and sets `#card=<first leg id>` (so the link opens the first leg's card); closing it clears the hash unless a
  leg card took over. Stay cells for air nights (`summary.nights.air`) read "in transit". Joining rule unchanged
  (same ticket, no stay night between, ≤ 1 night apart). Unit: `journeys.test.js` 7 tests (new: cross-day journey, "–" keys).
- **"incl." legs (AC-TL-4)**: `includedLegs(journeys)` → a later leg priced 0/unpriced after a priced leg of the same journey
  shows "incl." (Board, Timeline cards, Bird's-eye, phone rows, hover "Included in the first leg"), never "Free".
- **Last night marker** shows "Check out HH:MM" (option `check_out_time`, default 12:00; `stayMarkers().night.checkOut`).
- **Compact day label** reads "x of y items" (x = core rows shown in Compact, y = top-level items of the day).
- **Board "?" button** (desktop tools strip, next to Columns) + key `?` open "Keyboard shortcuts" (↑↓, [ ], Enter/Space,
  `/` = focus the Type filter, `?`, and the modal keys). Keys are ignored while typing or when a dialog is open.
- **Hover card, booked rows**: Booked tag + facts only; no per-person review lines.
- **Phone Timeline (AC-TL-14)**: the agenda has a separate **Night** group (night markers, and a check-in that comes after
  the evening's last row). Show / To action / Price moved behind a filter button next to the day strip (`[data-filters]`,
  badge = rows shown when a filter is on) that opens a sheet (`dialog.tl-fsheet`); the choice persists as before.
- `timeline.css` had its second half duplicated (lines 127–252 repeated, mixed CR line ends); de-duplicated, LF endings.

Evidence: `npm run lint` ok (73 files); `TP_MODULES=timeline,stays node --test tests/unit/board.test.js tests/unit/journeys.test.js
tests/api/board.test.js tests/api/timeline.test.js tests/api/stays.test.js tests/api/stays-consensus.test.js` 52/52; `npm test`
159/159. Seeded DB + headless Edge at 1440 and 390: journey cell rowspan 3 then "–" cells per day; journey modal sets
`#card=<leg 1>` and clears on close; "Night 2 of 2 … 700,000 ₫ /night Check out 12:00"; Compact "Day 1 of 7 · 3 of 5 items";
HAN → KIX shows "incl."; phone parts "Morning · Afternoon · Night"; filter sheet choice persists after reload; no horizontal
overflow at 390 px (Board, Timeline, Stays); no console/page errors.
