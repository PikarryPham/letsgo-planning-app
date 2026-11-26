# Board, Changes & discovered routes — survey of the reference trip app

Legend: **[V]** verified (screenshot / captured text / live click in read-only tab) · **[I]** inferred from source, not exercised · **[U]** could not verify.
Names of real people, hotels and venues are replaced by generic terms (Owner = person 1 in `people`, Member = person 2). Shots: `scratchpad/analysis/shots/board-*.png`, `changes-*.png`, `route-*.png`.

---

## A. BOARD (`board.html`, title "Trip board")

**The Board is NOT a kanban.** It is a spreadsheet of **every plan row of the whole trip** (one row per activity, grouped by day), plus merged Flight and Stay cells. It adds review status, done ticks, cost totals and filters. Its "decide / review / to-do" job comes from the **Show** filter (To decide, On hold, To review, To action per person) applied to that sheet. [V]

### A1. Layout & visual design
- Shared frame on top (tabs, hero header, nights-by-city strip, breakdown). Another agent covers it. Below it is a **sticky tools strip**. [V]
  - Line 1: Type `<select>` with counts · **Show** segmented group (All / To decide / On hold / To review, each with a count) · **To action** (one toggle per person, with count) · **Price** ($ $$ $$$ $$$$, with counts) · **Core and costed / All rows** switch. [V]
  - Line 2, right side ("display options"): Spacing (Comfortable/Compact) · Row detail (One line/Detailed rows) · Columns (Flight, Stay) · `?` keyboard-shortcuts button. [V]
  - Legend line: coloured dot + "Your reviews: N confirmed · N rejected · N notes" (adds "· N waiting in this browser" when there are offline saves). [V]/[I]
- **Sheet** (`table.sheet`, scrolls on both axes inside a card): columns **Date** (with a small "Feedback" pill button in the header), **Where** (2 cells: country code/flag + UTC offset "+3"), **City**, **Flight** ⇤⇥, **Stay** ⇤⇥, **✓** (done checkbox), **Activity**, **Time**, **Duration**, **Price**, **Note**. Column headers are tinted per group (activity beige, time lilac, price pink). [V]
  - Date, Where and City are **sticky-left** (pinned). Offsets are re-measured with a ResizeObserver. The header row is sticky. [V]/[I]
  - Merged cells: one Date cell per day ("Thursday / 31 December 2026 / day 1 of 19"). Where and City merge over consecutive rows with the same value. Stay merges over consecutive nights in the same hotel. Flight merges over one journey. [V]
  - Collapsed Flight/Stay columns are narrow strips with vertical text ("Airline / AAA – BBB – CCC", hotel name) and an icon. **Both start collapsed on every load**: toggling is not saved. [V]/[I]
  - Row backgrounds encode kind. Legend at the bottom: Flight (yellow), Immigration/transit, Hotel held (green), No bed (red gap), Eating, Rest/sleep, **Important/decide (orange + hourglass)**. Alternatives get a hatched background, are indented and lighter. A row on hold is faded and a removed row is struck through. [V]/[I]
  - Activity cell: review marks slot (✓ green disc = my confirm, ✗ = my reject, note icon, and a coloured initial disc when the other person left a note) · **type chip** (RESTAURANT, FLIGHT, …) · optional **⚡ Action** chip · title · ↗ map link · **state chip** ("✓ Agreed by both", "→ <Name>'s next") · a one-line subtitle. [V]
  - Time cell: local time in bold plus home-country time in grey with a "VN" suffix. A fixed-time row shows a clock chip. [V]/[I]
  - Price cell: local amount (₽1,750) above the home-currency amount rounded **up** to 5,000 (560,000 ₫). A grey price means a budget placeholder, `?` = not yet priced, `–` = no cost. A "paid X" line goes under the price. An alternative shows "saves X ₫" / "+X ₫". [V]
  - Note cell: one-line brief, truncated with an ellipsis. Hourglass prefix when the row is to be decided. [V]
- **Footer row**: "187 of 187 rows shown (56 free rows hidden) · 7 done · 6 not yet priced · planned, whole trip (incl. stays and preparation)" with the bold total in the Price column. [V]
- **768 px**: still the laptop sheet (the breakpoint is <760 px). Tools wrap to 2–3 lines and the To-action/Price groups scroll sideways with a fade. The sheet scrolls horizontally with the pinned columns staying. [V] (`board-768.png`)
- **Phone (<760 px)**: a different DOM (`#bph`), and the sheet is emptied. [V]
  - Hero folds into a bar. Sub-tabs Timeline | **Board** | Stays. Bottom nav: Today · Plan · Lists · Money · More. [V]
  - Tools row: All rows / Costed pill switch + type select. Whether the Show/Price groups are reachable on the phone (sideways scroll): [U].
  - **Money summary card**: "Planned per person" (big), Paid | Remaining (amber), a stacked bar by type with a 2-column legend (type + amount), a row "By currency, country and city ›" that opens a dialog with tabbed tables (By type/currency/country/city × Planned/Paid/Remaining + an exchange-rate line; tapping a column filters rows), and a row "Feedback on the whole board ›". [V]
  - Day sections: sticky head "Thu 31 Dec · flag City · N rows · day total ₫". Rows are list items: type tile (with a green check disc and green tint when booked) · optional ⚡Action · title · "time · duration · place" · right-aligned figure (VND bold, local amount small, or "Free" / "Included" / "Not priced", "paid X") · chevron. Tags: To decide / Booked / Done / No bed / state. [V]

### A2. Feature list
| Feature | Status |
|---|---|
| All-trip row sheet grouped by day, merged date/where/city/stay/flight cells | [V] |
| Type filter select with per-type counts (stays excluded; hotel and preparation not offered) | [V] |
| Show filter All/To decide/On hold/To review with live counts (counts include alternatives: 219 = 187 rows + 32 alts) | [V] counts, [I] composition |
| To action per person (exclusive toggle), Price tiers $..$$$$ (multi-select); all filters AND-combine | [V] (To review + person + $$$ → 2 rows) |
| Core and costed vs All rows (hides free non-core rows; a day whose rows are all hidden keeps a placeholder "N free rows hidden · All rows shows them") | [V] count / [I] placeholder |
| Empty filter result: "No rows for <label> · N rows under All · [Show all]" | [I] |
| Density, Row detail (one line vs bullets plus full note) and Core/All remembered per browser; the phone keeps its own Core/All choice | [I] |
| Expand Flight/Stay columns (header ⇤⇥ or display option) | [V] |
| Hover card on a row (desktop): type, title, local + home time, duration, city, price (+ESTIMATE tag), tier $, brief, **each person's review** ("Confirmed" / "No review yet"), "Click for details" | [V] |
| Row detail modal (click / Enter / Space), with ←/→ arrows, swipe, keyboard nav | [V] |
| Stay modal (click the stay cell) and Flight-journey modal (click the flight cell; lists legs, "Price, whole journey") | [V] |
| Review: Confirm / Reject toggle + comment, with my name chip; the other person's review shown below with an "Addressed in R22" link-tag | [V] UI (writes blocked) |
| Whole-board feedback (header "Feedback" pill / phone row): comment only, key `general|board` | [V] |
| Done checkbox per row (desktop ✓ column); phone: "Booked or done" toggle inside the modal | [V] UI / [I] save |
| Share a row: Share button → native share, or copy link with "Link copied"; deep link `#card=<key>` opens that row | [V] hash / [I] share |
| Keyboard sheet (`?`): ↑↓ rows, Enter/Space open, [ ] prev/next day; in a modal ←→ or K/J, Home/End first/last of day, PgUp/PgDn day, N focus comment, Ctrl+Enter save, Esc close, swipe | [V] |
| Breakdown table column click (in header) = same filter as the type select (two-way sync) | [I] |
| Past/recap trip: review UI, ticks and whole-board feedback hidden or disabled | [I] |
| Theme (auto/light/dark), remembered | [V] button / [I] |

### A3. Interactions & workflows
1. **Triage**: Show → "To review" + To action → *me* lists the rows still waiting on my verdict. Open a row, then Confirm or Reject (saved instantly). Optionally type a comment and Save / Ctrl+Enter / close (an unsaved comment is auto-saved on close). Then → for the next row. [V] UI / [I] save
2. Toggling the pressed Confirm again clears the status (sets it back to null). A save identical to the last one is skipped. Saves run one after another in order. The UI updates first, then shows "Saved". On a server error it reverts and says "Not saved: <reason>. The card is back to your last saved review". [I]
3. **Offline**: the review is stored in localStorage (`…feedback-v1|<trip>`). The message reads "Saved in this browser only: it is sent on your next visit". It is re-POSTed on the next load. [I]
4. **Done tick**: click the checkbox → local mirror + POST `done {key, done, by}` in order. If offline it is queued (`pl-board-done-pending-v1`) and resent on load. A `storage` event re-renders when the Checklist tab ticks. [I]
5. After any review save the plan is recomputed (states, totals, header total, nights). [I]

### A4. Business logic
- **Rows** = the plan's days[].rows (after `Frame.plan` overlays reviews) minus hotel rows (stays are drawn as merged cells). Preparation rows live on the Checklist but **count in totals**. Each row's `alts[]` become sub-rows (only in All rows), never counted in totals. [I]
- **Row key** = `<YYYY-MM-DD>|<title without markup>` (`prep|…` for preparation). A duplicate title on the same day gets " #2" in the change log. Stays are reviewed as `stays|<option name>` when longer than 1 night. Purchases use `buy|<id>`. Whole board: `general|board`. [I]
- **Agreed-state engine** (`Frame.plan`, client-side only, never written back). Per item it takes the open reviews of every person. A review marked `addressed` drops, except a confirm on an item. [I]
  - `in` (no reject; **agreed** when everyone confirmed) · `hold` (≥1 reject, no confirm → out of plan and totals) · `kept` (reject + confirm → stays in) · `removed` (everyone rejected → out) · `swapped` (everyone confirmed an alternative → it replaces the row, and the original becomes an "Original" alternative).
  - Alternative states: `alt`, `picked-by-one`, `alt-rejected`, with saving = row.p − alt.p.
  - **Fixed rows** (flight, transport, visa, or `held:true`) take reviews as notes only and are always `in`.
  - Stays: options come from a separate `stays.sections[].opts`. A swap is priced per person per night = option total × fx ÷ nights ÷ pax.
- **State chip text**: "On hold · X rejected · Y's next", "Kept by X · Y rejected", "Removed by both", "Picked instead of <orig>", "Original/Alternative · ±saving", "✓ Agreed by both", "→ <Name>'s next". The waiting person's chip is in their colour. [V] for Agreed/next, [I] for the others
- **To decide** = row flagged (`flag2` or `[[to decide]]` in the title) AND not booked AND (fixed OR nobody has confirmed/rejected yet). [I]
- **Scenario sets** for Show: booked → only "all". "decide" if flagged and not (agreed and not fixed). "hold" if state hold/removed. "review" if the viewer is in `waiting` (non-fixed). "act:<name>" for each waiting person when someone else has already reviewed. [I]
- **Price tier** by home-currency value: $ <300k · $$ <1M · $$$ <3M · $$$$ ≥3M ₫. Free or unpriced rows match no tier. [I]
- **Booked** (`held:true` or a paid amount) → done look (green disc and tint). No review allowed. The modal shows a green "Booked and paid" box instead of the review block. [I]/[V tint]
- **Done** = explicit tick from `done.json`/local storage, else defaults to `held` (so booked rows count as done until someone unticks them). [I]. The footer showed "7 done" while done.json held no date keys. [V]
- **Core** = `core:true` or flight or hotel or p>0 or paid>0. "Core and costed" hides the rest, plus hold/removed rows and all alternatives. [I]
- **Totals** (footer): Σ ceil5k(p) of shown-type day rows that are not on hold or removed, plus stays (first hotel row per day, excluding held-out nights), plus preparation when unfiltered. **Show / Core / Price filters never change money**; the Type filter does (Restaurant → "Restaurant rows of every day (incl. stays)" = restaurant + all stays). [V]
  - **Discrepancy [V]**: footer 77,650,000 ₫ vs header/breakdown 81,155,000 ₫. The difference equals the breakdown's "Preparation" column (3,505,000). Likely cause: purchases/prep counted in the header but not in the footer [I]. Our app should use one total rule.
- **Stay runs**: consecutive days with the same stay key. A gap night shows "NO BED · n nights" (red). Hold/removed nights show "ON HOLD" / "NO STAY PICKED". The expanded stay card has name, map link, "n nights · room", price, and 3 icon bullets (breakfast ✓/✗/?, cancellation refundable/non-refundable/check, check-in → check-out). [I]/[V partial]
- **Flight journeys** [V] (re-observed in the 2b parity check): consecutive flight legs on the same ticket with no stay-night in between form one journey. Its merged Flight cell spans from the **first leg row to the last leg row, inclusive**; this can cross days (e.g. a city day between two legs of one ticket). Rows outside every journey get a "–" Flight cell, merged per day and split around journeys. Clicking a journey opens the first leg's card (`#card=<first leg>`, "Leg i of n" rows, "Price, whole journey"). Stay cells of nights covered by a flight read "in transit". The cell shows an airport-code chain "AAA → BBB → CCC", airline, legs (code · date · time · duration), the total price and "booked" when all legs are held. [V]
- **Row colour** precedence: decide > flight > immigration/transit keywords > restaurant > rest keywords > zebra. [I]
- Home time = local time shifted by (7 − tz) hours, fractional offsets supported. Home currency VND, values rounded up to 5,000. [V]/[I]

### A5. Data fields
- Row (trip-data `days[].rows[]`): `t` (flight|hotel|transport|tour|activity|resto|other|visa), `a` title (inline markup: `**place**`, `==key==`, `!!risk!!`, `[[status]]`, `~~optional~~`), `h` short display title, `sub` subtitle, `lo` "HH:MM", `dur`, `p` VND per person (null = unpriced, 0 = free), `est{amt,cur,placeholder}`, `paid{vnd,amt,cur}`, `held` bool, `core`, `strict` (time|action), `flag2` (to decide), `brief`, `note`, `det` (" · "-separated bullets), `where`, `maps`, `img`, `imgCredit`, `alts[]` (+`tradeoff`), flight: `ticket, airline, code, aircraft, dep, arr, bags`; hotel: `room, breakfast, cancel, checkin, checkout`; optional `city, tz, flag, place` overrides; `ll` coordinates (enables Map); `did` (recap); `own` (package tours). Day: `date, tz, city, flag, place, rows`. [V data]
- feedback.json: `{ "<key>": {date, title, by: {<person>: {status: confirmed|rejected|null, note, updated, addressed?: {id:"R22", at}}}} }`. [V]
- done.json: `{ "<key>": {done, by, updated} }`. [V]
- viewer.json: `{owner, people[], viewer}`. [V]

### A6. Acceptance criteria — Board
- AC-BO-1 Board lists every non-hotel day row of the trip grouped by day, with the date cell showing weekday, date and "day i of N".
- AC-BO-2 The footer shows "X of Y rows shown", the done count, the not-yet-priced count, the scope text and the per-person total. The total equals the header total when no filter is on.
- AC-BO-3 The Type select lists each type with its row count. Choosing one limits rows to that type and the total to that type plus stays.
- AC-BO-4 Show = To decide shows only flagged rows that are not booked and not yet agreed. Counts on each Show button match the rows that would show.
- AC-BO-5 Show = To review shows rows awaiting the current viewer. To action:<person> shows rows awaiting that person after someone else reviewed. Only one person can be on at a time.
- AC-BO-6 Price tiers can be combined. A free or unpriced row matches no tier. Show + person + tier filters AND together.
- AC-BO-7 Show/Core/Price filters never change the money total.
- AC-BO-8 "Core and costed" hides free non-core rows and reports "(N free rows hidden)". A day with all rows hidden keeps a placeholder row.
- AC-BO-9 Flight and Stay columns start collapsed. Toggling from the header or the display options expands them. Merged stay cells span all rows of consecutive nights in the same stay.
- AC-BO-10 Clicking or pressing Enter on a row opens a modal with the field table, sets `#card=<key>`, and ←/→ moves to adjacent visible rows. Esc closes it and restores focus.
- AC-BO-11 Confirm/Reject saves immediately and pressing again clears it. A typed comment is saved on Save, Ctrl+Enter or close. The row's marks and the "Your reviews" tally update without a reload.
- AC-BO-12 The other person's review (status, date, note, "Addressed in <version>") shows in the modal and in the hover card.
- AC-BO-13 A booked row shows a booked marker, has no review controls, and counts as done unless explicitly unticked.
- AC-BO-14 Ticking ✓ persists to the shared store and is visible to the other person and on the Checklist. Offline ticks are queued and resent.
- AC-BO-15 Under 760 px the board renders as a money summary card plus day sections with day totals. Opening a row offers a "Booked or done" toggle.
- AC-BO-16 Opening a URL with `#card=<key>` scrolls to and opens that row, even if filters hide it.
- AC-BO-17 Whole-board feedback accepts a comment only (no Confirm/Reject) under a reserved key.

---

## B. CHANGES (`changes.html`)

### B1. Layout & visual design
- Frame header (no tools strip). Content is one column of about 980 px, left-aligned on desktop. [V]
- **Panel "Decided on the portal, not yet in a version"** (rounded card): one line per item with date · type tile (icon) · title + state chip ("✓ Agreed by both") · "<A> and <B>, <weekday date, time>". A swap item has "Saves/Costs X ₫" on the right. 7 items seen. [V]
- **Version cards** (`<details>`, newest first). Only the newest is open by default (or the one named in `#hash`). [V]
  - Summary: black **ID chip** ("R38") · summary sentence as the title (rich markup: bold places, names in person colours) · "In progress" tag if pending · meta "v8.5 · Tuesday 17 November, 22:41 · 8 days ago · By <Owner> | Suggested by <Member> · 3 rows changed". "ago" is shown on the newest only and refreshes each minute. [V]/[I]
  - Right: "Cost per person" + a signed badge: "+50,000 ₫" amber/red when up, "−975,000 ₫" green when down, "No change" flat. [V]
  - Body: optional **"The feedback that started it"** section: quote cards (comment text, or the status word when there is no note) with "<Person>, on “<row title>” | the whole plan · <status> , <logged time>". Then **"N rows changed"** ordered list. [V]
  - Change row grid: **kind badge** (ADDED green / CHANGED blue / REMOVED red) · date ("6 January" / "Preparation" / "Stay") · Before/After labels · the row "line" (type chip + title + ", time, duration" + "· price") with `<del>` strike for before and normal for after · "Also changed: note, short note" · price delta on the far right ("+50,000 ₫" or "–"). [V]
  - Field-level diff (when the line reads the same): a field label (Note, Short note, Booked…) with a **word-level diff** where shared words are muted, deleted words struck and inserted words bold. Context is cut to 4 words around changes with "…", and a "Show all / Show less" button. [V]
- **768 px**: same as desktop, column narrower. [V shot]
- **Phone**: summary card **Now v8.5 | Versions 38 | Since Wed 14 Oct** → the same "Decided" panel → "Versions · newest first" list of buttons. Each has a version tile ("8.5"/"7"), lead title, the rest of the summary, a meta line "date · By X · N rows" and tags ("In progress", "Saves X ₫ each" / "X ₫ more each"). Tapping one opens a **bottom-sheet dialog**: tile + lead title + "full date · By X · N rows" + close. Below that: tags, the rest of the summary, feedback quotes, "N rows changed", then **collapsible day groups** ("Preparation · 60 changes"; only open when there is a single group). Each change is collapsible: "Removed · title time" expands to the Before/After + Price delta. [V]

### B2. Feature list
| Feature | Status |
|---|---|
| Version history newest-first, 38 entries R1…R38, versions 1.1 → 8.5 (major.minor; string or number) | [V] |
| Per-version summary, author ("By" = owner, "Suggested by" = anyone else; legacy "planner" hidden), timestamp in home time zone, rows-changed count | [V] |
| Per-version cost delta per person, colour-coded, rounded up to 5k on magnitude | [V] |
| Linked feedback that triggered the version (person, row title, status, note, logged time) | [V] |
| Per-row Added/Changed/Removed with before/after lines and price delta | [V] |
| Word-level text diff with context cut + Show all/Show less; "Spacing only" for whitespace edits; non-text fields formatted (Booked/Not booked, Core step, No price, paid amounts, Visited/Not done/Not planned) | [V] / [I] |
| "Decided on the portal, not yet in a version" (agreements from reviews that no replan has absorbed yet) | [V] |
| Deep link `changes.html#R22` opens and scrolls to that entry (phone: opens the sheet). Opening the phone sheet writes the hash and closing clears it | [V] |
| Header version pill → popover "Updated …" + "R38 What changed" link to `changes.html#R38` | [V] (controls) |
| Empty state "No changes yet: version 1 is the first full plan". Load error "Could not load changes.json (…)" | [I] |
| Read-only page: no writes from Changes | [I] |

### B3. Interactions
Expand/collapse a version (native details). Click "Show all" on cut texts. On phone, tap a version → sheet, tap a day group → its changes, tap a change → before/after. Close via ✕, a backdrop click or Esc, and focus returns to the row. The `hashchange` event opens the matching version. Resizing across 760 px re-renders. [V]/[I]

### B4. Business logic
- Entries are sorted by `at` descending and filtered to those with an `id`. [I]
- `changes[]` comes in two forms that both normalise to pieces. Whole-row: `{key, added:{line}}` / `{key, removed:{line}}`. Field-level: `{key, from?:oldKey, fields:{field:[before,after]}}` (also a legacy `{key, field, before, after}`). Pieces are grouped per key into one item. [V data]/[I]
- Kind = removed if the whole-row "before" exists, added if only "after", else changed. For "changed", the unchanged fields come from the **current** trip-data row with the same key, so a later edit can leak into an old diff (a known approximation). [I]
- Line fields = t, lo, dur, a, p. Other changed fields are listed as "Also changed". When the line is identical, per-field diffs are shown instead. [I]
- Row price delta d = after.p − before.p (missing = 0). **The entry's `cost_delta_vnd_per_person` equals Σd over its changes. Checked on all 38 entries [V data].** The site stores it precomputed and renders it signed.
- Word diff: tokenise on whitespace, keeping markup runs intact. LCS alignment (falls back to a common prefix/suffix when n·m > 250k). Shared islands of ≤2 words between changes are merged so a rewrite reads as one change. A text longer than 100 chars, or a change longer than 200 chars, gets the cut view. [I]
- Lead/rest split of the summary (phone): split at the first ": " if it is within 70 chars, else at the first top-level "," or ";" after 12 chars. [I] (seen: lead "New shape, 1 Jan – home 18 Jan") [V]
- "Decided" panel = `plan.agreed` (hold/kept/removed/swapped items with who and when) + rows in state `in` that are agreed and not fixed (a stay listed once), newest first. Hidden for past trips. [I]
- Times are formatted in the home time zone (Asia/Ho_Chi_Minh), e.g. "Tuesday 17 November, 22:41". [V]

### B5. Data fields (changes.json)
`{entries:[{id:"R38", version:"8.5"|8, at:ISO, by:person, summary:text(markup), cost_delta_vnd_per_person:int, pending?:bool, feedback:[{key, by, status, note, logged_at}], changes:[…as above], renames?:{oldKey:newKey}, preview?:{at, ok, failed[], *_sha256, calendar_skipped}, shipped?:ISO, promoted?:{from, to}}]}`. 38 entries, 2,146 change pieces (725 added / 703 removed / 718 field-level, 187 with `from` renames). Field keys seen: note, brief, a, p, lo, dur, paid, held, core. [V data]. `renames`, `preview`, `shipped` and `promoted` are **not rendered** (build-pipeline metadata) [I]. trip-data `version` = `{n, by, id, summary}` drives "Now vX" and the header pill. [V]

### B6. Acceptance criteria — Changes
- AC-CH-1 Versions are listed newest first. Only the newest is expanded by default.
- AC-CH-2 Each version shows its ID, version number, local date and time, author with "By" (owner) or "Suggested by" (others), and the count of distinct rows changed.
- AC-CH-3 The cost per person shows "+X ₫" (warning colour) for increases, "−X ₫" (success colour) for decreases and "No change" for 0, rounded up to 5,000 on magnitude.
- AC-CH-4 The version's cost delta equals the sum of the per-row price deltas of its changes.
- AC-CH-5 Each changed row shows a kind badge, its date (or "Preparation"/"Stay"), Before (struck) and/or After lines, and its own price delta or "–".
- AC-CH-6 Non-line fields that changed are listed as "Also changed: …". If the line is unchanged, a field-by-field diff appears instead.
- AC-CH-7 Text diffs highlight inserted and deleted words. Long texts are trimmed to context with a working Show all/Show less toggle.
- AC-CH-8 A version linked to feedback shows "The feedback that started it" with each quote, its author, the target row (or "the whole plan") and the time.
- AC-CH-9 The "Decided … not yet in a version" panel lists agreements reached in reviews since the last version, with state chip, people and time. It is hidden when there are none.
- AC-CH-10 `changes.html#<id>` opens and scrolls to that version. On phones it opens the version sheet, and closing the sheet clears the hash.
- AC-CH-11 Under 760 px the page shows the Now/Versions/Since summary and a tappable version list with "Saves X ₫ each" / "X ₫ more each" tags. The sheet groups changes by day in plan order (Preparation first).
- AC-CH-12 With no entries, the page shows "No changes yet…". On a load failure it shows an error but still shows the Decided panel.
- AC-CH-13 A review marked addressed by a version shows "Addressed in <id>" on the Board/Timeline modal.

---

## C. Discovered routes & access limitations

**Base**: published trips live at `https://<host>/t/<token>/` (token 16–64 chars `[A-Za-z0-9_-]`). All page links are relative. Locally the same pages are served from a trip folder by a dev server, with no gate. [V]/[I]

### C1. Trip pages (all GET 200 with our viewer access) [V]
| Route | What | Nav placement |
|---|---|---|
| `./` (root of the trip) | Timeline (title "Trip timeline") | — |
| `timeline.html`, `stays.html`, `money.html`, `board.html`, `checklist.html`, `purchases.html`, `changes.html` | the 7 surveyed pages | desktop tabs |
| `today.html` | "Today" (trip-mode day view) | phone bar: Today |
| `map.html` | "Map" (only when some row has `ll`) | phone Today › Map |
| `checklist.html?list=packing` | Packing list | phone Lists › Packing |
| `shopping.html` | "Trip shopping" (tab shown only if trip-data has `shopping`; not shown for this trip) | Lists |
| `money.html?tab=balances`, `?tab=history` | Money sub-tabs (Expenses/Balances/History) | phone Money |
| `world.html`, `roadmap.html`, `year.html?y=YYYY` (`?goal=`) | "World record" pages (a separate trip kind). They load under this token but render this trip's frame | World bar |
| `admin.html`, `index.html`, `sw.js` (relative) | 404 | — |

Page-level params and hashes: `?plan=<variantId>` (alternative whole-trip plans, read-only view), `?mode=trip|plan` (force trip mode: from 5 days before the trip to its end, the phone opens Today and Lists opens Packing), `?now=YYYY-MM-DDTHH:MM` (pin the clock), `#card=<rowKey>` (open a row modal), `changes.html#<entryId>`. [I]/[V for #card and #R22]

### C2. Data & API endpoints (relative to the trip base) [V] GET / [I] POST
- GET `trip-data.json`, `feedback.json`, `done.json`, `changes.json`, `viewer.json`, `money.json` (fx, expense log), `packing.json` (items), `receipt.json?id=<expenseId>` (400 "id must be an expense id" for bad ids).
- POST (blocked in our survey; never sent): `feedback` {key,date,title,status,note,by} → {ok, entry}; `done` {key,done,by} (400 = rejected); `claim` {name} (bind this device to a person); money ops `expense` / `settle` / `receipt`; checklist op `packing` {action create|edit|delete,…}; purchases op `shop`. Error strings that trigger device reset: "pick your name first", "this device reviews as…", "you are no longer on this trip" (→ read-only notice). [I]
- Site level: `/` "AB Trips — Each trip opens from its own link. Sign in" (link to `/admin`). `/admin` "Trips admin" (owner email/password sign-in; once signed in: list of trips with Status/Dates/Where it stands/Version/People/Reviews/Actions, default access code, Change code, New link, Copy link, Reset device, members join/remove). Its script uses backend RPCs `admin_trips`, `admin_trip`, `set_access_code`, `set_trip_code`, `rotate_link`, `set_members`, `reset_device`, `claim_owner_device`. `/sw.js` service worker. `/icons/*`. [V GET of page/script text; admin features I — not signed in]

### C3. Auth model [I from frame.js; V for headers]
- **Access code gate** (online only): the dialog "Access code" [Open] + "Trip owner? Sign in" appears before anything renders. The code is checked by GET `trip-data.json` with header **`x-trip-code`** (401 = "Wrong code"). It is stored per trip (`pl-access-v1:<token>`).
- A wrapper on `window.fetch` adds **`x-trip-code`** and **`x-trip-device`** (device secret, `pl-device-v1:<token>`) to every same-origin request. Both headers were seen on our requests [V]. A 401 `{error:"code"}` forgets the code and asks again. A device without a code is tried alone first (owner devices open every trip without a code).
- **"You are"** (multi-person trip, online): `viewer.json` says who this device reviews as. For an unbound device, picking a non-owner name → POST `claim`. Picking the **owner** name, or any one-person trip → **owner sign-in dialog** (email + password) → hosted auth password grant (Supabase-style `/auth/v1/token`) → RPC `claim_owner_devices` (a device for the owner on *every* published trip, falling back to `claim_owner_device(p_token)`; 403 "This account is not the trip's owner") → device secrets stored per token → reload. There is no name switch online; only the owner can reset a device in admin.
- **Our access**: we are a bound **member device** (viewer.json → viewer = Member, owner = Owner). Header shows "You: <Member>". We can read everything and the review/tick UI is live (writes were blocked by our harness). The owner sign-in is reachable only through the access-code dialog (not shown to us, since our code/device is accepted) or `/admin`. **Not attempted.** Admin features beyond the sign-in screen: [U].
- A removed member's device can still read but writes are refused with a notice. A past or recap trip, or a non-held plan variant, is read-only everywhere. [I]

### C4. Client storage keys (for parity) [I]
`pl-board-theme-v1`, `pl-viewer-v1`, `pl-access-v1:<token>`, `pl-device-v1:<token>`, `pl-plan-v1:<trip>`, `pl-show-v2|<page>|<trip>`, `pl-tier-v2|…`, `pl-act-v2|…`, `pl-board-done-v2`, `pl-board-done-pending-v1`, `pl-board-density-v1`, `pl-board-rows-v1`, `pl-board-core-v2`, `pl-board-core-phone-v2`, `pl-timeline-feedback-v1|<trip>` (offline reviews), `pl-warm-v1:<token>` (daily offline pre-cache of all pages and JSON via the service worker).

### C5. Implications for our multi-user build
- Model reviews per (row key, person), with `addressed{versionId, at}` set by the replan/versioning step. Derive the agreed state client- or server-side using the rules in A4.
- Use stable row IDs instead of `date|title` keys. The reference keeps a `renames` map and "#2" suffixes because titles are keys, and notes that two same-titled rows on one day share one tick.
- Store version entries with structured per-field diffs and compute the cost delta as Σ price deltas (A4/B4).
- Use one total rule shared by header, breakdown and board footer (see the discrepancy in A4).
