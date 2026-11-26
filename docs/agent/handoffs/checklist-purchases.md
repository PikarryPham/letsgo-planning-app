# Hand-off: Checklist (prep tasks + packing) and Purchases

## Files
| Layer | Files |
|---|---|
| Server | `server/routes/checklist.js`, `server/routes/purchases.js` |
| Client | `web/js/views/checklist.js`, `web/js/views/purchases.js` |
| CSS | `web/css/checklist.css`, `web/css/purchases.css` |
| Tests | `tests/api/checklist.test.js`, `tests/api/purchases.test.js` |

No core or shared files were changed. No migration was needed: the `002_features.sql` schema is used as-is.

## Endpoints
All endpoints are trip-scoped through `tripAccess`, so non-members get 404. Request bodies are whitelisted with `clean()`. Every write is change-logged (`recordChange`, directly or through `repo.*`), and every write bumps the trip revision.

**Checklist** (`entity` = `checklist` / `packing`)
| Method + path | Role | Notes |
|---|---|---|
| `GET /api/trips/:id/checklist` | viewer | Returns `{ items, packing }`. Items are sorted by due date (no date last), then position. `done`, `to_decide`, `in_total` and `est_placeholder` are returned as booleans. |
| `POST /api/trips/:id/checklist` | editor | Takes `title`* ≤300, `kind` enum, `owner_mode` none\|person\|either\|both, `owner_person_id` (must be a person of the same trip; sending one implies `person`; either/both/none clear it), `due_date`, `status` todo\|waiting, `to_decide`, `price` ≥0, `est_amount`, `est_currency` (3 letters), `est_placeholder`, `in_total` (default true), `detail`, `note`, `brief`, `map_url` (http(s) only), `position`. |
| `PATCH /api/trips/:id/checklist/:itemId` | editor | Needs `version`. Owner fields are re-resolved against the stored row. |
| `DELETE /api/trips/:id/checklist/:itemId` | editor | Needs `version`. |
| `POST /api/trips/:id/checklist/:itemId/done` `{done}` | editor | No version check (last writer wins) and the version is **not** bumped, so an open edit form stays valid. Sets `done_by` to the acting person (or null) and `done_at`. |
| `POST /api/trips/:id/packing` | **viewer** (any member) | Takes `label`* ≤200, `category` ≤60, `qty` integer 1–99 (default 1), `owner_person_id` (null = Shared, else a person of the same trip), `position`. |
| `PATCH` / `DELETE /api/trips/:id/packing/:id` | viewer | Need `version`. |
| `POST /api/trips/:id/packing/:id/tick` `{packed}` | viewer | Returns 409 with "Pick who you are … (Settings → "You are")" if the member has not claimed a person. Sets `packed_by` to my person plus `packed_at`, or clears both. The version is not bumped. |

**Purchases** (`entity` = `purchase_group` / `purchase`)
| Method + path | Role | Notes |
|---|---|---|
| `GET /api/trips/:id/purchases` | viewer | Returns `{ groups, items }`. `items.who` is always an array. `optional`, `in_total` and `done` are booleans. |
| `POST/PATCH/DELETE /api/trips/:id/purchase-groups[/:groupId]` | editor | Takes `label`* ≤200, `via` app\|tours\|official\|online\|shop\|cash\|null, `buyer_person_id` (same trip), `note`, `position`. Deleting a group keeps its items: the FK sets `group_id` to NULL and they show under "Other". |
| `POST/PATCH/DELETE /api/trips/:id/purchases[/:id]` | editor | Takes `title`* ≤300, `sub`, `kind` enum, `country` ≤60, `link` http(s), `amount` ≥0 (party total, base currency), `pax` 1–99, `who` (array of same-trip person ids, de-duplicated), `buy_by`, `cancel_by`, `detail`, `message` ≤2000, `optional`, `in_total` (default false), `group_id` (same trip or null). |
| `POST /api/trips/:id/purchases/:id/done` `{done}` | editor | No version check and no version bump. Sets `done_by` and `done_at`. |
| `POST /api/trips/:id/purchases/:id/charged` `{charged: number\|null, version}` | editor | Versioned. Stamps `charged_by` (acting person) and `charged_at`; `null` clears all three. |

Totals are consistent with `server/domain/summary.js`:
- A checklist `price` counts per person when `in_total`; it counts as paid when `done`.
- A purchase counts `amount / pax` when `in_total && !optional`; it counts as paid when `done`, using `charged` if set.
- The tests assert the resulting `total_pp`, `paid_pp` and `checklist_open` deltas.

## Acceptance criteria
**Checklist**
- **CL-1 to CL-6: met.**
  - Sorting: by deadline. A task with no due date falls on the day before `start_date` and is labelled "Before the flight", with a dashed date chip.
  - Rows show:
    - a date chip (red when late, amber when due within 6 days);
    - an owner box (two-tone initials for either/both);
    - the status checkbox, with precedence done > waiting > confirmed by a review > to decide > to do;
    - a days box, the title, the brief and review icons.
  - Owner filter: All plus each person; either/both tasks match everyone. Status filter: All / Open / Done. Counter: "x of y done".
  - Countdown: "N days to departure" / Today / "Day k of N", hidden after the trip.
  - Stats: Due this week, Overdue and Open, all following the owner filter.
  - Desktop groups by month, with "Done · n" last.
- **CL-7: met (one difference).** The modal shows the facts, details bullets, note and map. It includes the review block (`mountReview`, target `checklist`) and the other members' reviews. Editors get Edit / Delete / Mark done. Checklist tasks have no "booked" concept, so a done task shows a green "Done by X on date" box *in addition to* the review block, not instead of it.
- **CL-8: met.** On phone (<760 px): Checklist | Purchases | Packing tabs, an Open / Mine / All segment with counts, a summary card (countdown band, Open, Next due, Overdue), Overdue → weekly "Due by <Sunday>" → "Before the flight" → "No deadline" groups, and a Done fold that is open by default on All.
- **CL-9 to CL-12: met.**
  - Progress shows "x of y packed · z left", per-person counts and a stacked meter in each packer's colour.
  - The add row has a category datalist and qty; on phone it sits below the list.
  - Category sections appear in first-item order; items with no category go under "Other".
  - A tick shows the packer's initial in their colour.
  - Filters: All / Mine / Shared / Left on desktop, Left / Mine / All on phone.
  - Empty states: "Everything is packed." / "Nothing here with this filter."
  - The edit dialog has a "Who packs it" segment and the inline confirm "Delete "x" from the list for everyone?" with Delete / Keep it.
  - `?list=packing` opens the Packing segment.
- **CL-13 (offline queue): deferred,** as decided. A failed tick or write reverts the optimistic change and shows a "Not saved: …" toast.
- **CL-14: met in the UI.** When `end_date < today` (local date), the page shows a read-only notice and hides ticks, edits, the packing add row and reviews. The server does not enforce this.

**Purchases**
- **PU-1 to PU-3: met.**
  - Group by Country (default) / Person / Site / Due day, saved in `tp-purchases-groupby`.
  - Rows show #, kind tile, title, Optional and "In the plan total" chips, sub-line, "Open ↗" (http(s) links only), Who pill, price or "Price to come", per person, and date chips.
  - Date chips turn amber when unpaid and due within 7 days or overdue. An overdue buy-by reads "Overdue · buy by …".
- **PU-4 to PU-6: met.**
  - Ticking Paid is optimistic: the row moves into the "✔ N booked · sum" fold, and the count and Paid-so-far tile update.
  - Fold state is kept in localStorage `tp-purchases-folds`, so it survives refreshes and reloads.
  - An item with a charged amount counts as booked even if unticked.
  - The Paid cell shows the exact charged amount with "as planned" / "−n vs plan" (green) / "+n vs plan" (red).
  - Group totals exclude optional items and use the charged amount only for ticked items.
- **PU-7: met, with one tile generalised.** The tiles are:
  - (1) the first site with items: its buyer's total, earliest buy-by and item count;
  - (3) Paid so far, exact;
  - (4) Cash still to buy, per person, counting only unticked cash items.
  - **Tile (2) choice:** the reference's "<P2>'s half of the rooms" does not generalise to N people, so it became **"Optional extras"**: the sum of optional items' party price, labelled "not in the totals".
- **PU-8 and PU-9: met.** Due day order: Overdue → This week (≤7 days) → one group per date ("Thu 10 Dec · in 14 days") → No date → Paid. Other modes order groups with something left first, by ascending booked ratio, then "Whole trip", "Other" and "Anyone"; fully booked groups follow and empty groups come last. Numbering runs continuously across groups.
- **PU-10: met.** The Notes / Message / "Notes and message" disclosure stays open across re-renders. Copy uses the clipboard and shows "Copied" for 1.6 s; if the clipboard fails it selects the text and shows "Selected".
- **PU-11: partly deferred.** The retry on next load is deferred, as decided; a failed tick reverts and shows a toast. For past trips, ticks are hidden, there is no fold, and the charged amount shows only when ticked.
- **PU-12: met.** Editors can create, edit and delete sites (groups) and purchases, and use "Set charged amount" from the Paid cell or the edit dialog; it is stamped with who and when.
- **Money:** base currency comes from the trip. The at-a-glance round-up to 5,000 applies only when the base currency is VND; other currencies show unrounded amounts.

## Known issues / notes
- **Person grouping** generalises the reference: one person → that person; all people → "Both" (2 people) or "Everyone"; a subset → "A & B"; empty `who` → the site's buyer, else "Anyone".
- **Kind glyphs** in the purchase tiles are emoji.
- **"n of N paid"** counts booked items (ticked or charged), the same rule as the fold.
- **"Today"** is the browser's local date, not UTC.
- **Phone access to Purchases:** the bottom nav has no Purchases entry. Phone users reach it through the Checklist | Purchases | Packing tabs on both pages (or "More").
- **Seen while smoke-testing, core-owned, not touched:** a white bar covers the hero subtitle (route) in the frame header.

## Tests and results
```
TP_MODULES=checklist,purchases node --test tests/api/checklist.test.js tests/api/purchases.test.js
→ tests 13 · pass 13 · fail 0
node scripts/lint.js → ✓ lint ok — 60 files
```
- **Checklist tests** cover CRUD, owner modes, sort order, and 12 validation cases (bad date, enums, owner without a person, negative price, javascript: URL, currency, length, bool type). They also cover the done tick (no version bump, `done_by`, summary `checklist_open` / `total_pp` / `paid_pp`, change log), roles (a viewer gets 403 on tasks but may write packing; a tick without a claimed person gets 409), isolation (another trip's task, packing and person ids → 404/400; a stranger gets 404), 409 conflicts for tasks and packing, and packing validation, tick and order.
- **Purchases tests** cover groups and items CRUD (`who` parsed and de-duplicated; deleting a group keeps its items) and 19 validation cases (dates, kind, via, ftp/javascript links, amount, pax, `who` shape and foreign ids, foreign group, message length, bool type). They also cover the done and charged endpoints (stamps, version rules, summary `total_pp` / `paid_pp`), viewer 403 on every write, isolation, and 409 conflicts.
- **UI smoke test** (Edge over CDP on port 3104; dev DB removed afterwards):
  - Screenshots at 1440, 768 and 390 px, light and dark, for checklist, packing and purchases: no console errors and no horizontal overflow.
  - Interaction script (passed): tick a task → it moves to Done and the header "open" count drops; owner filter; task modal with review; edit task; field-level 400 error; packing add, tick (initial shown), Left filter, inline delete confirm; purchases tick → fold and count update; fold kept across reload; Copy → "Copied"; Due-day order.
  - The last scripted check ("charged amount shown") failed only because the item moved into the collapsed Paid fold. The API confirmed the charged amount was saved and stamped.
