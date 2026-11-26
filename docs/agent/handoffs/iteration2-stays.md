# Hand-off: Stays, iteration 2 (consensus pick, compare, booked, phone, deep link)

Builds on `docs/agent/handoffs/stays.md` (iteration 1). Not committed. Only stays-owned files were touched.

## What was built
- **"Pick this instead" / "Undo pick" (AC-ST-11).** A pick is a dedicated action, not an ordinary Confirm:
  - `POST /stays/options/:id/pick {note?}` writes the person's review of the option as `confirmed` with an explanatory note (default `Pick this instead of <chosen>`, editable in the UI) and saves their previous review of that option in the new `stay_picks` table.
  - When **every traveller linked to an account** (`trip_people.user_id NOT NULL`) has an active pick on the same option, the server makes it the chosen stay. The effect is the same as the editor's `/choose`: other chosen options are demoted, each change is logged (label `<name> · picked by everyone`), the revision is bumped and nights and totals follow.
  - Travellers without an account are ignored. If nobody is linked, consensus never triggers.
  - A booked chosen stay is never replaced.
  - `DELETE /stays/options/:id/pick` restores that person's previous review exactly (status and note). If there was no review before the pick, the review row is deleted.
  - Each person has at most one active pick per city. Picking another alternative first undoes the earlier pick, so that review is restored too.
  - Linked viewers may pick. Only the automatic choose happens on the server. Editors can still use "Choose" directly.
- **Consistency with the plain review route.** A feedback hook (`onFeedbackSaved`) handles reviews saved through `PUT /feedback/stay_option/:id`:
  - Anything other than Confirm (reject or clear) cancels the person's pick. The new review is kept as written.
  - A note-only edit while the review is still confirmed keeps the pick.
  - A plain Confirm never counts as a pick.
- **When consensus is re-checked:**
  - after every pick;
  - in the feedback hook, after any `stay_option` review;
  - lazily on `GET /stays` when the trip has picks. This covers travellers who were unlinked since the last pick (claim change, member leaves or is removed, person deleted). `settleTrip(ctx)` is exported so core can do this immediately (see requests below).
- **Picks are cleared from an option when it becomes chosen,** whether by consensus, `/choose` or `PATCH status=chosen`. They are also removed by FK cascade when the option, section or person is deleted.
- **Compare (AC-ST-10):** the picked stay and **one** alternative, side by side.
  - The modal head has the city, "Compare stays", a `‹ Alternative j of n ›` switcher and ×. ← → (outside text fields) and the buttons switch alternatives, with no wrap at the ends.
  - Column heads show a status pill and the name (opens the detail), then "Pick this instead" (which opens an editable note form) or "Your pick · Undo pick". They also show who picked the option (person chips) and an editor-only "Choose".
  - Rows: Photo; Area and street; Rating per site; Room and bed; Per person per night; For the stay; Difference ("+X /pax" / "Saves X /pax" / "Same price"); Payment; Cancellation; Breakfast; Check-in / out; Walk to each sight; Also nearby; amenities; Listing; Score and its 4 parts.
  - The better cell in each row is tinted green, with an extra marker and screen-reader text. Lower is better for price, stay total and walking minutes. Higher is better for the same-site rating, pay at the hotel, the cancellation score, breakfast, amenities and the score. A tie or missing data gets no tint.
  - Column heads stick under the modal head.
- **Booked (AC-ST-12):**
  - The card shows the price as **Paid**: the Paid chip, "· paid", and the amount from linked expenses (`paid_total`), falling back to the booked price. It also has a check disc, a "Booked" chip and "Booked and paid".
  - The detail has a check disc on the photo, a green "Booked and paid" done box (amount, per person, pay note, cancellation date) and a "Paid for the stay" price box (showing the planned price if it differs). It has **no review, no pick and no Compare**.
  - A booked city also closes its alternatives: there is no Compare button for the section, and alternatives say "Closed: the city is booked" with no pick or review.
- **Phone, below 760 px (AC-ST-13):**
  - A summary card with Nights N ("x in a bed, y in the air, z no stay picked") and Hotels per person ("n stays picked").
  - "Nights, in order" (with "· all booked" when that applies) has a sticky heading and one row per run. Each row shows a 56 px photo with a check disc, the name, "dates · N nights", the city swatch and city with a Booked / In the plan chip, and on the right the price per person for the run with "paid" or "/pax".
  - Air nights get a quiet row. A "No stay picked" gap gets a red row, with "N options · from X" when the city has options.
  - Under the first row of a city, a 44 px "N alternatives · from X ₫ /pax/night ›" line opens Compare, which is a full-screen sheet on a phone.
  - The chips, city notes and all option cards (with the editor buttons) fold into one closed "Cities, options and notes" panel at the foot. `#section-<id>` opens that panel before scrolling.
  - The layout switches live through `matchMedia`.
- **Deep link (AC-ST-14):** opening a detail sets `#card=stays|<url-encoded name>` with `replaceState`; closing it clears the hash.
  - On load, and on `hashchange`, `#card=stays|<name>` opens that option. It matches the exact name first, then ignores case and extra spaces, then falls back to the id.
  - `#option-<id>` and `#section-<id>` still work.
  - The detail has a **Share** button: `navigator.share` on touch, otherwise the link is copied, otherwise a selectable text field shows it.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| AC-ST-10 | **Met** | Compare shows the picked stay and one alternative, with the ← → switcher and the better value per row. UI check: ArrowRight changes "Alternative 1 of 2" → "2 of 2", and `td.st-best` cells are present at 1440, 768 and 390 px in light and dark. |
| AC-ST-11 | **Met** | `tests/api/stays-consensus.test.js` (8 tests): two linked travellers plus a linked viewer all pick, so the option becomes chosen and `/summary` nights and total follow; the change is logged and the revision bumped. One pick does not make an option chosen. Undo restores the earlier status and note, or deletes the review. A traveller without an account does not block. A viewer may pick but not choose. A non-member gets 404, and an id from another trip gets 404. A member with no person gets 409 `no_person`. A plain reject cancels the pick. A traveller leaving triggers a re-check. An editor's choose clears the picks. A booked city or an already-chosen option returns 409. UI check: Bao picks with an edited note, which leads to the toast "Everyone picked it: it replaces Hotel Namba Central", and the card and header update. Pick and undo in the detail modal also work. |
| AC-ST-12 | **Met** | The card has the Paid chip, the disc and "Booked and paid". The detail has the done box, "Paid for the stay", and no review, pick or Compare. UI check: `[data-review]` is absent and the label reads "Paid". `paid_total` comes from linked expenses (API test). |
| AC-ST-13 | **Met** | Phone summary, "Nights, in order" rows and the "N alternatives · from X" line that opens Compare. UI check at 390 px in light and dark: no horizontal overflow, and Compare opens from the line. |
| AC-ST-14 | **Met** | `#card=stays%7CKyoto%20Machiya%20Stay` opens the detail on load (390 px, light and dark). Name matching is unit-tested in `stays.test.js` ("pick helpers"). |
| AC-ST-1…9 | Unchanged (met) | Iteration 1. The nights bar and the header share one rule. |

## API changes (additive; existing shapes unchanged)
- `GET /api/trips/:id/stays`:
  - each section gains `picks: [{ option_id, person_id, instead_of, created_at }]`;
  - each option gains `paid_total` (Σ non-deleted expenses linked to `stay_option`, whole party, base currency, or `null`).
- `POST /api/trips/:id/stays/options/:optionId/pick` `{ note?: string ≤4000 }`. Role: viewer or above, and the caller must have a person (409 `code_hint:'no_person'` otherwise).
  - Errors: 409 if the option is already chosen; 409 if the option or the city's chosen stay is booked.
  - Returns `{ feedback, option, chosen: bool, replaced: {id,name}|null, demoted: [ids], undone: optionId|null, picked_by: [personIds], needed: [personIds] }`.
- `DELETE /api/trips/:id/stays/options/:optionId/pick`. Role: viewer or above, with a person. Returns 404 when you have no active pick on that option. Returns `{ feedback: restoredRow|null, option }`.
- Migration **`server/db/migrations/004_stays.sql`**: table `stay_picks` (unique per `section_id, person_id`; FK cascade on trip, section, option and person).
- `server/routes/stays.js` registers `onFeedbackSaved(onStayReview)` once per process and exports `module.exports.settleTrip`.

## Files changed
- `server/routes/stays.js`: picks, consensus, hook, pick and undo endpoints, `picks` and `paid_total` in the read, pick clearing on choose/patch.
- `server/db/migrations/004_stays.sql` (new).
- `web/js/views/stays.js`: phone layout, Compare rewrite, detail (booked/paid, pick block, Share, re-render after pick), card picker chips, Paid, hash handling.
- `web/js/shared/stays-picks.js` (new, pure): `chosenOf`, `isClosed`, `pickSummary`, `stillToPick`, `pickNote`, `paidTotal`, `payLater`, `bestValue`, `cardKey`, `findByCardKey`, `parseStaysHash`.
- `web/css/stays.css`: pick block, Paid, discs, Compare head and table, phone summary and rows, folded panel.
- `tests/api/stays.test.js`: 2 new tests (read shape with `picks`/`paid_total`; pure pick helpers).
- `tests/api/stays-consensus.test.js` (new, 8 tests).

## Test results
- `TP_MODULES=stays node --test tests/api/stays.test.js tests/api/stays-consensus.test.js`: **17/17 pass**.
- `npm test` (whole tree including the other agents' current edits): **150/150 pass**.
- `npm run lint`: ok (71 files).
- UI check: headless Edge over CDP on a scratchpad DB with `TP_MODULES=stays`, at 1440, 768 and 390 px in light and dark. There were no JS errors and no horizontal overflow. The only console errors were 404s for a demo photo URL that does not exist in `assets/photos` (`FUK-06.jpg`), which is a test-data issue.

## Requests for the orchestrator / core
1. **Re-check right away when travellers change (optional but recommended).** In `server/routes/trips.js`, inside the transactions for claim (`/people/:id/claim`), member removal or leaving (`DELETE /members/:userId`) and person deletion, call:
   ```js
   const stays = require('./stays'); if (stays.settleTrip) stays.settleTrip(ctx);
   ```
   (It is guarded, so it is harmless when stays is not loaded.) Without this, a pick that becomes unanimous because someone was unlinked is applied on the next `GET /stays` or the next stay review, so the header nights may lag until then.
2. **Seed data (`scripts/seed-demo.js`)** for E2E and the demo:
   - Two travellers linked to accounts (the owner, plus a second demo user who has joined as editor and claimed a person). Also one traveller without an account.
   - One city (e.g. Osaka, 2 nights) with a chosen, **not booked** stay and **2 alternatives**. Give them photos from `assets/photos/*.jpg` that exist, ratings from the same source, `walk` to the same sights, a `pay_note` such as "Pay at the hotel" on one of them, and `amenities`.
   - Optionally, one active pick by the second user on an alternative, with the note "Pick this instead of <chosen>", so the "picked this" chips show up.
   - One city with a **booked** chosen stay plus one alternative, and ideally a Money expense linked to it (`link_type:'stay_option'`) for a paid amount that differs from the planned price.
3. Feedback rows of deleted options remain as orphans (known from iteration 1). The `stay_picks` rows cascade correctly.

## Recommended E2E checks
- At 1440 px, as user A (linked): Stays → Osaka "Compare" → the switcher reads "Alternative 1 of 2" → press ArrowRight → "2 of 2" → at least one `td.st-best`.
- As A: click "Pick this instead" → the textarea is prefilled with "Pick this instead of …" → edit it → Save pick → the toast includes "waiting for <B>". The card shows A's chip.
- As B (second linked user, other context): the same alternative → Pick → the toast reads "Everyone picked it: it replaces …". The card is now "Picked" and first in the strip, and the header nights strip shows the new hotel.
- Undo: as B, pick another alternative, open its detail → "Undo pick" → the review block shows B's earlier review again.
- Booked city: open the booked card → it has "Booked and paid" and "Paid for the stay", and `[data-review]` and `[data-start-pick]` are absent. The section has no Compare button.
- At 390 px: `.st-ph-sum`, `.st-ph-list` rows and `.st-ph-alts` are visible; tap `.st-ph-alts` → Compare opens full screen; no horizontal overflow.
- Deep link: `/app/t/<id>/stays#card=stays%7C<encoded name>` → the detail modal opens; closing it clears the hash.
- Viewer (linked): sees "Pick this instead" and no "Choose".

## Known limitations
- The automatic choose is logged under the user whose request triggered it: the last picker, or whoever loaded the Stays page during a lazy re-check. That can be a viewer.
- The pick and undo endpoints do not fire the feedback hooks; stays is the only consumer for `stay_option`. Reviews queued offline replay through `PUT /feedback`, so the hook rules still apply to them. Picks themselves are online only and are not put in the outbox.
- Undo restores status and note, not the earlier "addressed" mark. A note edited after picking is replaced by the pre-pick review on undo.
- If an editor chooses a different option, other people's picks on the remaining alternatives stay active. Their stored note still says "instead of <old chosen>".
- A booked city closes its alternatives: no picks and no reviews (the reference: "its alternatives close too"). In iteration 1 these had a review block.
- The phone layout switches below 760 px, the same breakpoint as the frame shell (`max-width: 759px`). At exactly 760 px the desktop layout shows, matching the frame.
- Full-page screenshots at 390 px come out 375 px wide in headless Edge, because the document's scrollWidth is 375. This comes from the frame, not Stays; viewport screenshots are 390 px. It is worth knowing when comparing E2E shots.

## Iteration 2b fixes (parity check against the reference)
Not committed. File: `web/js/views/stays.js` only.
- **AC-ST-6**: the card's difference vs the picked stay is now **per person for the card's nights** ("+300k ₫ /pax",
  "−435k ₫ /pax", "±0 /pax" under 5,000), like Compare; the tooltip names the nights and the picked stay. The detail
  modal keeps "/night · /pax for the stay".
- **AC-ST-13**: phone rows, the summary "Hotels per person" and the "N alternatives · from X" line show full VND
  ("1,400,000 ₫", rounded up to 5,000), not "1.4M ₫". `shortMoney` stays for the desktop card.
- **Rounding (AC-FR-24)**: planned figures round up to 5,000 (`figure(v, c, paid)`); **paid** amounts (booked option with
  linked expenses) stay exact in the card, detail ("Booked and paid", "Paid for the stay", per-person/per-night), Compare
  and the phone rows ("2,050,000 ₫ paid"). "Hotels per person" = Σ per stay (planned rounded per stay, paid exact), the
  same per-row rule as the header.

Evidence: stays API tests green (part of the 52/52 run above); Edge at 1440: diff chips "+300k ₫ /pax", "−435k ₫ /pax",
"+390k ₫ /pax"; at 390: rows "1,400,000 ₫ /pax", "2,050,000 ₫ paid", "1,300,000 ₫ /pax", no overflow.
