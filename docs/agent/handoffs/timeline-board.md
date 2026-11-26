# Hand-off — Timeline + Board module

## Files
| File | What |
|---|---|
| `server/routes/timeline.js` | Timeline API (days, items, alternatives, done, reorder, move). Registers `days` + `items` with `repo.defineTable` (`json: ['extra']`) and decodes `time_fixed, is_action, to_decide, core, est_placeholder, booked, done` to booleans. |
| `web/js/components/item-modal.js` | Shared by Timeline + Board: `openItemModal`, `openItemEditor`, `openFromHash`, plus the plan helpers (`buildModel`, `orderDay`, `partsOf`, Show / To action / Price filters + counts, breakdown-column keys mirroring `server/domain/summary.js`, price / time / review-mark / chip renderers, type icons). |
| `web/js/views/timeline.js` | Timeline page (Compact / Explore / Bird's-eye, phone agenda + day strip, filters, legend, day editor, empty state, keyboard). |
| `web/js/views/board.js` | Board page (sheet, phone money card + day lists). Exports pure helpers `isCore`, `inCoreScope`, `itemsTotal`, `mergeRuns`, `stayForNight`. |
| `web/css/timeline.css` | Timeline + item modal + shared chips / prices / marks (`--tl-strict` magenta token with dark values). |
| `web/css/board.css` | Board sheet + phone board. |
| `tests/api/timeline.test.js` | 12 API tests. |
| `tests/unit/board.test.js` | 6 unit tests (board helpers, day order, parts, filters, total = server summary). |

No core file was touched; no migration added.

## Endpoints (all `tripAccess`; writes = editor+; ids from another trip → 404 for the path id, 400 for body FKs)
- `GET /api/trips/:id/timeline` → `{ days: [{ …day, items: [item…] }] }` (days by date; items by position, created_at; alternatives included with `parent_id`).
- `POST /days` `{date, city?, place?, flag?, tz_offset? (−720…840 min), title?, note?}` → 201 `{day}`; duplicate date → 409.
- `POST /days/generate` → 201 `{created, days}` (200 with `created: 0` when nothing missing; 400 without trip dates; max 400 days). Idempotent.
- `PATCH /days/:dayId` (version; date collision → 409) · `DELETE /days/:dayId` (version) → `{day, items_removed}` (items cascade).
- `POST /days/:dayId/reorder` `{ids}` → `{items}` (distinct ids of that day only, else 400; last-writer-wins, bumps revision).
- `POST /items` `{day_id | parent_id, kind, title, …}` → 201 `{item}`. Alternative: parent must be a top-level item of the same trip (and same day if `day_id` given; the day defaults to the parent's); alternatives of alternatives → 400.
- `PATCH /items/:itemId` (version; never moves day/parent) · `DELETE /items/:itemId` (version; alternatives cascade).
- `POST /items/:itemId/done` `{done}` — no version check and **no version bump** (open edit forms don't conflict), sets `done_by` (user id) / `done_at`, logged as `item` update “Done: …”.
- `POST /items/:itemId/move` `{day_id, version}` — top-level only (400 for an alternative); alternatives follow; goes to the end of the target day.
- Validation: kind enum, `HH:MM`, money ≥ 0, `lat/lng` ranges, URLs (`map_url`, `link`, `image_url`) must be http(s), `est_currency` 3 letters (stored upper-case), `extra` must be an object ≤ 4 KB, text length caps.

## Acceptance criteria
Met: AC-TL-1, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 15 · AC-FR-14, 15, 16, 21 (modal side) · AC-BO-1, 4, 5, 6, 7, 8, 10, 11, 15, 16.

Partly met / deviations:
- AC-TL-2: modes, keys 1/2/3 and persistence done. **Compact = dense one-line rows of all top-level items** (as the module brief asked), not the reference's “core rows only” fallback rule.
- AC-TL-4: “estimate” tag instead of a “~” prefix. Home time = the **viewer's browser time zone** (there is no trip-level home tz; days with `tz_offset` NULL are home).
- AC-TL-14: day strip (highlights day in view via IntersectionObserver, tap jumps) and Morning/Afternoon/Evening agenda done; the Show filter on phone is the same sideways-scrolling toolbar (no separate sheet), persisted with the desktop filters.
- AC-FR-17: “?” shortcuts sheet on Timeline; Board has the keys (↑↓, [ ], Enter/Space) but no “?” sheet.
- AC-BO-2/3: footer shows “X of Y rows shown (N rows hidden by Core & costed) · N done · N not yet priced”, the **items** total (summary rule: Σ counted `price_pp`) and, unfiltered, the whole-trip header total (incl. stays/checklist/purchases). Type filter limits the items total to that kind (stays are not added).
- AC-BO-9: Stay column (chosen stay per night from `GET /stays`, merged over consecutive nights, “No stay picked” in red; hidden when Stays answers 404) is always expanded; **Flight journey column deferred**.
- AC-BO-12: other people's reviews show in the modal (review.js); the desktop **hover card is deferred**.
- AC-BO-13: booked rows have the marker and no review controls; “counts as done unless explicitly unticked” deferred (a single boolean `done` column cannot tell “never ticked” from “unticked”).
- AC-BO-14: ticks persist and are visible to everyone after sync; **offline queue deferred**.

Deferred (out of module scope / need core):
- AC-TL-7 hotel check-in card + “Night k of n” markers (stays live in the Stays module; nights are in the header).
- AC-BO-17 whole-board feedback (needs a new feedback target type in core `feedback.js`).
- AC-FR-19 offline review queue (core `review.js`).

## Known issues / core change requests
1. **frame.css bug (visible on every trip page)**: `.ver-pop { display: grid }` overrides the `hidden` attribute, so an empty white popover box sits over the hero route line. Fix: `.ver-pop[hidden] { display: none; }` (or a global `[hidden] { display: none !important; }` in base.css — `.form { display: grid }` has the same problem; I guard my own forms in timeline.css).
2. `mountReview` has no “notes only” mode; for fixed kinds (flight/transport/visa) the modal hides Confirm/Reject via CSS (`.im-review.notes-only .review-btn`) and shows a notice. Suggest an option `{ notesOnly: true }`.
3. Deleting an item/day leaves its `feedback` rows orphaned (harmless: plan/tally ignore unknown ids). Core could delete feedback of deleted targets.
4. No trip-level home time zone (see AC-TL-4). Suggest `trips.home_tz_offset`.
5. The Stay column could not be exercised against the real Stays module (not loaded with `TP_MODULES=timeline`); `stayForNight` is unit-tested against the contract shape.
6. Item photos come from external URLs; a broken image falls back to the type icon.

## Tests
```
TP_MODULES=timeline node --test tests/api/timeline.test.js tests/unit/board.test.js tests/unit/plan.test.js
→ tests 27, pass 27, fail 0
TP_MODULES=timeline node --test tests/api/core.test.js   → 13/13 pass
node scripts/lint.js                                      → ✓ lint ok — 60 files
```
UI smoke (Edge headless via CDP on port 9334, dev server `PORT=3101 DB_FILE=var/timeline-dev.db TP_MODULES=timeline`): Explore / Compact / Bird's-eye at 1440, 768 and 390 px in light + dark, item modal (photo/type header, facts, alternatives, booked box, review), editor, Board sheet + phone card. Flows checked: add item (header total updates), server field error shown, review saved → legend tally, hash set/cleared, Enter opens focused card, End/PageDown in modal, Board tick persists + footer count, Show/Core don't change money while Type does, `#card=` deep link opens on Board, viewer sees no write controls, empty trip → “Create days from trip dates”. No page errors (only the expected 404 from the absent Stays route). Servers and the browser were stopped and the dev DB removed.
