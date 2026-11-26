# Hand-off: Stays module

## Files
- `server/routes/stays.js`: routes, validation, choose/demote, reorder
- `web/js/views/stays.js`: the page, the detail, compare and form modals, plus pure helpers that are exported (`stayScore`, `perNight`, `roundUp`, `shortMoney`, `diffLabel`, `nightRuns`, `amenitiesOf`)
- `web/css/stays.css`
- `tests/api/stays.test.js`: 7 tests (API, plus the pure helpers imported from the view)

No migration and no core files touched.

## Endpoints
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/api/trips/:id/stays` | viewer | `{ sections:[{…, notes[], options:[…]}] }`. Sections are ordered by check_in, then position; options by position. JSON is parsed, `booked` is a boolean, and missing lists come back as `[]` (`amenities` as `{}`). |
| POST | `/api/trips/:id/stays/sections` | editor | `city` is required. Also takes `flag`, `check_in`, `check_out` (check_out must be after check_in) and `notes` (up to 20 strings, each up to 500 chars). |
| PATCH/DELETE | `/api/trips/:id/stays/sections/:sectionId` | editor | Needs `version`. Dates are checked against the stored values. Deleting a section also deletes its options (FK cascade). |
| POST | `/api/trips/:id/stays/sections/:sectionId/options` | editor | `name` is required. Creating an option with `status:'chosen'` demotes the previous chosen option. |
| POST | `/api/trips/:id/stays/sections/:sectionId/reorder` | editor | `{ids}`: every id must be an option of this section, with no duplicates. Last writer wins. |
| PATCH/DELETE | `/api/trips/:id/stays/options/:optionId` | editor | Needs `version`. Setting `status:'chosen'` demotes the others. |
| POST | `/api/trips/:id/stays/options/:optionId/choose` | editor | `{version}`. In one transaction it demotes the section's other chosen options to `option` (each one versioned and logged) and makes this one chosen. Returns `{option, demoted:[ids]}`. Choosing an option that is already chosen does nothing. |

### Validation
- Prices are ≥ 0. Currency is a 3-letter code, upper-cased. `nights` is a whole number from 1 to 366. `cancel_by` is a date. Check-in and check-out times are `HH:MM`.
- `link` and `map_url` must be http(s).
- `photos`: up to 12 `{url (http/s), credit}`.
- `ratings`: up to 6 `{source, score 0–100, count int}`.
- `pros`, `cons`, `near`: up to 12 strings each.
- `walk`: up to 8 `{to, min 0–600}`.
- `amenities` is an object with these keys only: kitchen, lift, bath, ac, quiet, wifi, washer, parking (bool); `bed` (double, king, queen, twin, single, bunk, sofa); `breakfast` (true, false or `"extra"`).
- An id from another trip returns 404.

## Acceptance criteria
- **Met: AC-ST-1, 2, 3, 5, 6, 7, 9.**
  - Nights panel: date range, total, nights with a bed, in the air and with no stay picked (same rule as the header), plus hotels per person.
  - Gantt bar: one segment per run, coloured by section. Air nights are hatched and gaps are dashed red. There is a date axis.
  - Bookings list: clicking a row scrolls to the section and rings the chosen card. `#section-<id>` from the header nights strip does the same.
  - Cards line up their 11 slots with CSS subgrid.
  - Score parts and weights follow the documented formula.
  - Difference vs the picked stay is shown per night, rounded to 5,000 (`±0` below that). The modal also shows it for the whole stay.
- **Met with one difference: AC-ST-4, 8.**
  - The picked option is shown first, and alternatives get faint stripes; rejected ones are faded.
  - The detail modal has a swipe/arrow/button gallery with a counter and photo credits, a price box (stay total, per room per night, per person per night, per person for the stay), facts, ratings, the score breakdown, amenities (Yes / No / Not listed), pros, cons, nearby, walking times and the note. The review block uses `stay_option`.
  - The difference is that "Choose" is an editor action, not a review consensus.
- **Partly met: AC-ST-10.** Compare lets you pick 2 to 4 options and shows them side by side, with the better cell in each row tinted green. There is no ← → switching, because you choose the columns instead.
- **Partly met: AC-ST-12.** A booked stay gets a check disc, a green "Booked" box and a green tint. The review block is still shown, because the brief asks for it on every option, and there is no separate Paid price.
- **Partly met: AC-ST-14.** `#option-<id>` (or `#card=stays|<id>`) opens the detail modal on load. It matches on the option id, not on its name.
- **Deferred: AC-ST-11** ("Pick this instead" decided by reviews). The data model has an explicit editor-only `choose`; reviews are recorded but do not change which option is picked. If you want consensus picking, it needs a product decision first.
- **Deferred: AC-ST-13** (phone summary). On a phone the strip becomes a vertical list of compact cards, and the bar scrolls inside its own container. The nights panel already shows hotels per person. There is no separate "N alternatives · from X" row.

## Known issues and requests for core
- **Core bug:** `frame.css` sets `.breakdown { display:grid }`, which overrides the `hidden` attribute, so the breakdown table is always open. Fix: add `.breakdown[hidden]{display:none}`.
- **Core:** the hero shows an empty white route pill when the subtitle is empty (seen in screenshots; not part of Stays).
- Deleting an option leaves its `feedback` rows behind as orphans. They are harmless, but core may want a cleanup.
- Importing the view from a Node test prints the `MODULE_TYPELESS_PACKAGE_JSON` warning. It is harmless and the same thing happens for `plan.js`.

## Test results
- `TP_MODULES=stays node --test tests/api/stays.test.js`: 7 of 7 pass.
  - Covered: CRUD and the read shape and order, validation (dates, URL schemes, JSON shapes and size limits), viewer 403 on every write, isolation (non-member 404; ids from another trip 404 or 400), 409 on a stale version for patch, delete and choose, and choose demoting the previous pick while summary `total_pp` and `nights.entries` follow it.
- `node scripts/lint.js`: passes.
- UI smoke ran on port 3102 in Edge headless over CDP on port 9335, at 1440, 768 and 390 px in light and dark. There was no horizontal page overflow and no JS errors. The only console error was the expected 400 from a deliberate `javascript:` photo URL.
  - Checked: detail, compare, the add-option form (field error, then a successful save), choose updating the header total, and the `#section-` anchor ringing the card.
