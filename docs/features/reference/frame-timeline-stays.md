# Reference survey: page frame + Timeline + Stays

Scope: the shared page frame (header, nav, version popover, total-per-person breakdown, nights by city, theme, "You are", share, item modal with Confirm/Reject/note, compare modal), the **Timeline** page and the **Stays** page.
Sources: captured innerText, controls and screenshots (`pw/out/pages`), source (`pw/out/src`: frame.js/css, timeline.html, stays.html, trip-data/feedback/viewer json), plus live read-only probing at 1440, 768 and 390 px (screenshots in `analysis/shots/`).
Labels: **[V]** seen (screenshot, text or live click) · **[I]** read from source, not exercised · **[U]** could not verify.
No proprietary code is reproduced here, and names, prices and bookings are left out. Hex values are only reference points; pick your own palette.

---

## 0. Architecture in one paragraph
- [I] Each page is static HTML with its own inline CSS and JS. They share `frame.css` and `frame.js` (a global `Frame` API). Data is read-only JSON: `trip-data.json` (the plan), `feedback.json` (everyone's reviews) and `viewer.json` (who this device is). Reviews are written with `POST feedback`. Online, every same-origin request carries the headers `x-trip-code` (access code) and `x-trip-device` (device secret).
- [I] The browser computes the **agreed state** (`Frame.plan(T, reviews)`) by laying the reviews over the plan, and never writes it back. Totals, nights, chips and filters are all derived from it.
- [I] Fonts: IBM Plex Sans (400/500/600/700) and IBM Plex Mono (500/600), loaded from Google Fonts as `media=print` and swapped in so the first paint is never blocked. No italics anywhere (a design rule).
- [I] There is also a service worker for offline use, and `?plan=<id>` plan variants. Both are out of scope; noted only.

---

## 1. Shared page frame

### 1.1 Layout & visual design
**Desktop (≥760 px), three stacked levels** [V]
1. **Page bar** (sticky, panel colour, full width). Left: tabs with a line icon and a label (Timeline · Stays · Money · Board · Checklist · Purchases · Changes); the active tab has an underline [V]. Right: a "● You: <name>" pill (dot in the person's colour) and a theme pill ("Auto" with an icon) [V]. Once the header has scrolled away, the trip flag+title and a "v8.5 · 8 days ago" pill slide in on the left, and the bar keeps its height [V screenshot `st-section.png`].
2. **Trip header**: scrolls away; dark animated scene behind it (Three.js scene/video/poster; the text turns into a live negative over it) [V/I].
   - Row 1: flag + title (display size 26/34/40 px at <760/≥760/≥1200), version pill `vX.Y` and a light "N days ago" [V].
   - Row 2: route line ("emoji Place · emoji Place …"). It loops sideways when too long, pauses on hover/focus, and wraps instead under reduced motion [V/I].
   - Row 3: a calendar icon + "start → end" dates, a people icon + "N travellers", and "Every price is per person" [V].
   - Top right, the "quiet numbers": **Total per person** (a button with a ▾ that opens the breakdown) | **Days** | optional **Checklist N open** (a link) [V].
   - Under a hairline, a **Nights-by-city strip**: a label block ("Nights by city / 18 nights / in 7 places"), then one block per stay (flag City N nights / hotel name / date runs), then "In the air N nights" and, if any, "No stay picked" [V].
3. **Tools strip** (sticky under the page bar, 48 px): the page's tools on the left, display options on the right (they wrap to a 2nd line), "?" shortcuts button at the far right, and an optional legend line under it [V].
- [I] Max content width 1640 px; gutter 16 px (<760) or 20 px. Content sits on the panel colour (white) and the header is the grey/dark band.

**Tablet 768 px** [V `tl-768.png`]: the same laptop layout. Tabs scroll sideways (the "You" pill is pushed off), the quiet numbers sit top right, the nights strip wraps to several rows, and the tools strip scrolls sideways. (`html.fr-shell` is added at every width, but the shell CSS only applies below 760.)

**Phone (<760 px) "shell"** [V `timeline-mobile.png`, `stays-mobile.png`]
- A **hero** about 192 px tall over the scene: version pill + "8 days ago" + a round **reviewer disc** (initial in the person's colour), title, route (one line with an ellipsis), a facts line ("dates · N days · N travellers · prices per person"), then the figures *Total per person* | *Days*. As you scroll it folds into a **52 px bar** (flag, name, the day in view or the dates, pill, disc); `--p` drives a 0→1 crossfade [V/I].
- **Place tabs** under the hero (44 px, equal width): Plan = Timeline · Board · Stays [V].
- **Bottom bar of places** (56 px plus the safe area): Today · Plan · Lists · Money · More, with the current one on a tinted pill [V].
- Tapping the hero title, figures, pill or folded bar opens the **trip sheet** (a bottom sheet): title, version and updated time, Route, Dates (· N days), Travellers, Prices (per person + FX rates), "Nights · N in M places" listed in order with check-in → check-out runs, the total, and the version [V live].
- **More sheet**: Changes (with version), The trip, "You are <name> – kept for this device", Theme Auto/Light/Dark as a 3-way switch [V live].
- The card modal becomes a full-screen sheet. Every touch target is ≥44 px, and note fields use 16 px text so iOS does not zoom [I].

**Design tokens** [I frame.css; colours in the screenshots V]
- Neutrals (light / dark): bg `#f3f4f6`/`#15171b`, panel `#fff`/`#1c1f25`, ink `#15181d`/`#e7e8ea`, dim `#5f6774`/`#a0a7b1`, faint (marks only, never text), line, rule.
- **Row-type colour pairs** (ink + tint): flight blue, hotel green, transport violet, tour amber-brown, activity olive, restaurant raspberry, visa indigo, other teal. Each has a separate dark-mode pair.
- **Strict marker colour** magenta (`--strict`), reserved for "Fixed time" and "Action" so it never clashes with another meaning.
- **People colours** person-1..4 (blue, orange, violet, green, each with a tint), assigned in `people[]` order.
- State colours: hotel-ok green, gap red, flag (to decide) amber, cancel beige. Highlight `==key==` uses yellow `#ffd95a` and `!!risk!!` uses `#f6b3ab`, drawn as a thick under-rule over the lower 38% of the line.
- **Heat** (orange) for the breakdown table. Sunset gradient for countdowns.
- Place colours (Timeline/Stays): home neutral + 4 accents, cycled by rank of days spent.
- **Type scale**: display = title size · title 15/1.3 w600 · body 13.5/1.45 · meta 12/1.4 w500 · micro 11/1.3. A card's title is always its largest text.
- **Icons**: inline SVG line icons, 14 px, stroke 1.5, round caps, `currentColor` [V].
- Buttons are pills (radius 999, 1 px line border, 12 px/600). Focus ring 2 px in the accent with a 2 px offset [I].
- **Dark mode** [V `tl-dark.png`]: `prefers-color-scheme` is honoured unless the theme is forced; `:root[data-theme=dark|light]` overrides it. Every token is redefined, and photo cards keep their images.

### 1.2 Features
| Feature | Status |
|---|---|
| Tabs to every trip page; Purchases/Shopping/Money/Map tabs only shown when the data has them (Money needs ≥2 people) | [V] tabs; [I] conditions |
| Sticky page bar + tools; header scrolls away; title and version slide into the bar | [V] |
| Version pill `v{n}`, with a dot when updated <24 h ago; light relative time ("just now / N minutes / hours / days ago"), refreshed every minute | [V] pill/time; [I] dot/timer |
| Version popover: "Updated <weekday day month, HH:MM> · N days ago", the version summary (rich text), and a link "R38 What changed" → `changes.html#R38` | [V] live |
| Total per person (VND) → breakdown panel with 4 tabs | [V] live |
| Days count; Checklist N open (only on pages that pass it) | [V]/[I] |
| Nights by city: strip on laptop, table on phone | [V] |
| Theme toggle: cycles Auto → Light → Dark → Auto and persists | [V] live |
| "You: <name>" viewer identity | [V] |
| Reviewer disc on phone | [V] |
| Keyboard shortcuts sheet ("?") | [V] live |
| Card/item modal with Share, ← → moves, Confirm/Reject/comment, the other person's review | [V] live |
| Hover card (desktop tooltip with facts, price, chips and each person's review line) | [I] (hover did not trigger in headless) |
| Access-code gate (online), device binding, owner sign-in | [I] |
| "Cancelled" / "Recap" calm chip next to the version; recap shows "Spent" instead of Total | [I] |
| Favicon generated from `header.mark` (motif + 3 colours) | [I] |
| Swipe between pages on touch (not within 24 px of the edges) | [I] |

### 1.3 Interactions & workflows
- **Version popover** [V]: click the pill → a native popover under the pill, clamped inside the gutters, that scrolls with the header. Escape or light-dismiss closes it [V Escape]. While it is open, the minute timer does not repaint it.
- **Breakdown** [V]: click Total (`aria-expanded`) → a panel under the header (not a popover). Escape does **not** close it [V]; it toggles on the same button [I].
  - Tabs: By type | By currency | By country | By city. The tab choice persists per page (`pl-<page>-totals-view-v1`).
  - The tables are stacked in one grid cell with `visibility` toggling, so switching tabs never resizes the panel [I].
  - Clicking a **column** (header button or any cell) picks it as a page filter; clicking it again, or clicking TOTAL, clears it. On Timeline a note "Showing Hotel only · clear" appears above the days [V live].
- **Nights**: the laptop strip is static [V]. On the phone, the "Nights: 18 in 7 places ▾" row in the trip sheet expands a table [I].
- **Theme** [V]: one button cycles three states. It stores `pl-board-theme-v1` (auto|light|dark) and sets or removes `html[data-theme]`.
- **You are** [V/I]: online, a click does nothing and the title reads "You are X" (a device keeps its name until the owner resets it) [V: no dialog opened]. Locally it is switchable and stored in `pl-viewer-v1`. First visit: a "You are" dialog lists `people[]` [I]. Choosing the owner's name requires a password sign-in; a one-person trip has no picker [I].
- **Share** (in the modal) [I]: builds `<page>#card=<key>`. Phones use `navigator.share`; elsewhere the link is copied to the clipboard and the button shows "Link copied" for a moment; if the copy fails, a selected text field shows the link.
- **Deep link** [V]: opening a card sets `location.hash = #card=<url-encoded key>` with `replaceState`, so no history entry is added. Closing clears it. Loading a page with `#card=` scrolls to that card and opens it [V on Timeline; I on Stays]. An unknown key does nothing.
- **Card modal moves** [V]: ← → (or J/K), Home/End (first/last of the day), PageUp/PageDown (day), N (focus the comment), Ctrl/⌘+Enter (save), Esc (close). Soft round side arrows sit outside the panel; a live region announces "Card 5 of 241: <title>, <date>"; swipe works on touch. There is no wrap at the ends. A foot hint reads "← → move · Esc close · ? shortcuts" [V].
- **Page keys** [V sheet]: `?` sheet · arrow keys move between cards (2-D) · Enter/Space opens · `[` `]` previous/next day · `1 2 3` view modes. Keys are ignored while typing or when another dialog is open [I].
- **localStorage keys** [V `localstorage-keys.txt` + live]:
  - `pl-board-theme-v1`, `pl-viewer-v1`
  - `pl-viewer-last-v1:<trip>` (offline fallback)
  - `pl-access-v1:<trip>`, `pl-device-v1:<trip>`
  - `pl-warm-v1:<trip>` (offline pre-cache day)
  - `pl-plan-v1:<trip>`
  - `pl-show-v2|<page>|<trip>`, `pl-tier-v2|<page>|<trip>`, `pl-act-v2|<page>|<trip>` (filters)
  - `pl-<page>-totals-view-v1`
  - `pl-timeline-mode-v1`, `pl-timeline-phone-show-v2`
  - `pl-timeline-feedback-v1|<trip>` (queue of reviews not yet sent, also used by Stays)

### 1.4 Item modal (shared look; Timeline variant) [V]
- A centred panel about 720 px wide on desktop, scrollable, with a scrim; full-screen on a phone.
- **Photo on top** with the credit "Photo: …", or a type icon on its tint. **Share** and round **×** sit top right.
- Eyebrow: type icon + type label, followed by chips (To decide, Booked, state chip, recap icon).
- Title (rich text), then a 3-column `dl` of facts:
  - Date, Time. When the timezone is not home: "HH:MM local (UTC+3) / HH:MM Vietnam".
  - Duration, City, Price **or** Planned + Paid (local currency over VND, plus an "estimate" tag).
  - Route (dep → arr), Airline, Flight number, Aircraft, Bags, Ticket, Check-in, Check-out, Room, Breakfast (boolean → Included/Not included), Cancellation.
  - Map ("Open in Google Maps"), Alternative to / Original of, Trade-off.
- `det` split on " · " becomes a bullet list. A boxed **Planner's note** shows `note` as bullets.
- **Review block** (only if the item is reviewable) [V `tl-review.png`]:
  - "Your review" + a name chip in the viewer's colour.
  - Toggle buttons **✓ Confirm** and **✕ Reject** (`aria-pressed`). Clicking the active one again clears it, and each click **saves immediately**.
  - Textarea "Your comment for replanning", **Save** button, hint "or Control + Enter".
  - Below it, a box per other person: "Review by <name chip> · Confirmed · 10 November at 16:49 · Addressed in R22".
- **Booked items** show a green "Booked and paid" done box (amount, how it was paid, free cancellation until <date>) instead of the review block [V flight card; I box content].
- Save semantics [I]:
  - The pick is optimistic and shows "Saved" until the server answers. Saves are serialised.
  - A save identical to the last one is skipped. Save with nothing new simply closes the modal.
  - Closing, or moving to another card, auto-saves a dirty note.
  - If the network fails, the review goes to the localStorage queue ("Saved in this browser only: it is sent on your next visit"). A server error rolls back with "Not saved: <reason>. The card is back to your last saved review".
  - A device that is not allowed to write gets a "reading only" status note.

### 1.5 Business logic (frame)
- **Money format** [I/V]:
  - VND is always **rounded up to 5,000** and shown as "12,105,000 ₫".
  - Local amounts use their symbol: "₽12,106", "CN¥250" (CNY is always CN¥), "$351", "€47.90". Decimals only when non-zero; never for JPY, KRW or LAK. Unknown currencies show their code ("TRY 90").
- **Total per person** [I] = Σ over plan rows of `r5k(p)` for every priced row (`p` = per-person VND) in `prep[]` and in each day, with these rules:
  - only the **first hotel row of each day** counts (one night = one charge);
  - rows **on hold or removed** in the agreed state are skipped;
  - Purchases items with `inTotal && !optional && vnd>0` are added at `vnd / pax`.
  - On a recap trip, Total = Σ paid.vnd (+ card fees) and the label reads "Spent".
- **Breakdown tables** [V structure, I maths]:
  - *By type*: columns Flight, Hotel, Transport, Tour, Activity, Restaurant, "Shopping and other", Visa, Preparation, TOTAL. Rows:
    - **Planned** = Σ r5k(p);
    - **Paid** = Σ paid.vnd, exact; shows "–" until any row carries a paid amount;
    - **Remaining** = Planned − Paid;
    - a last row with exchange rates ("CN¥1 = 3 650 ₫ · ₽1 = 320 ₫ · $1 = 26 300 ₫ · 2 travellers").
  - *By currency* columns (₫ Dong, CN¥ Yuan, ₽ Rouble …): one "Spend" row with VND on top and the local sum below. A row counts under its `est.cur`.
  - *By country* (flag + name): a row's country is `row.place ?? day.place`, and prep counts as the home country.
  - *By city*: `row.city ?? day.city`, in trip order, with prep counted at the home city.
  - The country/city local figure is the sum of real local quotes. A row quoted in VND is back-converted with fx and the cell is marked "~" (a ref tooltip).
  - The second hotel row of a day stays out of Planned but still counts in Paid. Zero cells show "–".
  - Column order: types as fixed; currency/country follow a known order, then any others as met; Preparation last.
  - **Heat band**: each money cell is shaded by its share of the row's maximum (4%→45% of the heat colour, mixed in oklab). The gradients blend with their neighbours so the row reads as one band.
  - On Timeline the "prep" column is not a filter.
- **Nights by city** [I, matches V numbers]: walk each trip date.
  - The day's first hotel row is that date's night, grouped by `hotelName|city` (so the same hotel split into runs is still one entry).
  - No hotel and (a flight that day, or the next day has a flight before 06:00 local) → **night in the air**.
  - No hotel otherwise, or a hotel on hold/removed, or a "NO BED" gap → **No stay picked** (with the note "On hold <runs> · Removed <runs>").
  - The last date is a night only if the last flight home lands after midnight (home timezone).
  - Total = stays + air + none. The label reads "N nights in M places", where M counts stay entries (hotel+city), not distinct cities.
  - Date runs are compressed ("28, 30–31 December"; "31 December, 16–17 January").
- **Trip dates** [I]: from the first day to the last; the end moves one day later when the final flight's local time + duration − timezone shift ≥ 24:00.
- **Vietnam time** [I/V]: every local time can also be shown as home time: `lo + (7 − tz)h` (fractional timezones allowed).
- **Price tier** [I/V]: per person VND: $ <300k · $$ <1M · $$$ <3M · $$$$ ≥3M; 0 = free/unpriced. A paid amount wins over the plan unless only part is paid.
- **Rich-text marks** [V render, I rules]: text is escaped first, then:
  - `**x**` → bold ink (a place);
  - people's names (whole word, possessive OK) → their colour;
  - `==x==` → yellow thick under-rule; `!!x!!` → red under-rule;
  - `~~x~~` → faded;
  - `[[Booked]]` (or any other) → a small solid label box;
  - an *open* mark (`[[to check]]`, to decide, price to come, estimate, provisional, to confirm) → a 14 px icon (lens / fork / price tag / i) with a native-popover tip on hover, focus or tap.
  - Marks don't nest except place-inside-others. Markers are stripped for keys and attributes. Long notes become bullets, split by line, by " · ", or by sentence.

### 1.6 Agreed state (reviews → plan) [I; chips V]
- Review key = `date|title-without-markers` (`prep|…` for prep rows, `stays|<option name>` for stay options). Entry = `{date,title,by:{Person:{status:confirmed|rejected|null, note, updated, addressed?{id,at}}}}`.
- Reviews that a replan **addressed** are dropped, except confirms on an item (so agreements survive replans).
- Item states:
  - `in` (no reject; *agreed* when everyone confirmed);
  - `hold` (≥1 reject, no confirm → out of totals and nights);
  - `kept` (reject + confirm → in);
  - `removed` (everyone rejected → out);
  - `swapped` (everyone confirmed an alternative → it replaces the item).
- Alternative states: `alt`, `picked-by-one`, `alt-rejected`.
- Fixed rows (flight, transport, visa, `held:true`) take reviews as notes only.
- **Booked** (`held:true` or `paid`) = done: no review, no To decide; its alternatives close too.
- Chips: "On hold · X rejected · Y's next", "Kept by X · Y rejected", "Removed by both", "Picked instead of …", "Agreed by both", "Y's next" (in the waiting person's colour).
- **To decide**: flagged (`flag2` or `[[to decide]]` in `a`), not booked, and nobody has reviewed it yet (fixed rows stay flagged).
- **Show filter** scenarios: All · To decide · On hold · To review (it waits for *me*). **To action: <person>** = they have no review yet but someone else does. **Price** $…$$$$ toggles can be combined; none on means no price filter.
  - A button whose count is 0 is dimmed and disabled [V: $$$$ disabled under To decide].
  - The filter persists per page and trip. On first load, a remembered filter with 0 matches resets to All.

### 1.7 Data fields (frame)
- `title` (may start with a flag emoji; " | " splits code and name), `subtitle` (route " · "-separated, notes after " — "), `pax`, `people[]`, `fx{CUR:vnd}`
- `version{n,by,id,summary,updated}`, `header{scene,video,poster,posterPhone,once,mark{motif,colours[3]},icon}`
- optional `recap{on,note,fees}`, `cancelled{on,note}`, `variants`, `package`
- `days[].{date,tz,city,flag,place(ISO2),rows[]}`, `prep[]`, `purchases{items[{id,a,vnd,pax,inTotal,optional,charged}],groups}`
- viewer.json `{owner,people,viewer}`; feedback.json as in §1.6.

---

## 2. Timeline page

### 2.1 Layout & visual design
**Desktop** [V `tl-top.png`]
- Tools strip: view modes **Compact | Explore | Bird's-eye** (segmented), "Show" All/To decide/On hold/To review with muted counts, "To action" person buttons with counts (in person colours), "Price" $…$$$$ with counts, and "?".
- Legend line: one coloured line per country ("VN Vietnam · 3 days"), "Night in the air", the "Fixed time" and "Action" chips, and "● Your reviews: N confirmed · N rejected · N notes".
- Each **day** is a row with a left **date column** (date, weekday, flag + city or "A → B", "N items · scroll sideways") and a **spine**: a vertical line with a numbered dot (day number). Each segment of the line takes the colour of that night's place; the line above the dot carries the previous night's colour.
- Part-of-day markers (Morning sunrise icon / Afternoon sun / Evening moon) are vertical labels between cards.
- **Explore/Compact**: one horizontally scrolling **strip of cards per day**, with an edge fade and a "scroll sideways" cue only when it overflows [V]. A card is about 175 px wide:
  - **Face** (fixed height): a photo, or the type icon on a 135° gradient of the type colour with the city's **skyline silhouette** at the bottom; a check-in tag ("Check in from 15:00") on the photo's bottom edge.
  - **Moves** (flight/transport with "A → B") get a **route face**: departure time — type icon — arrival time, places underneath, with VN time beside it.
  - Body: header (2 lines max, the largest text), place (1 line), sub (2 lines).
  - Footer: left = type icon + local time (a fixed time becomes a magenta clock chip; then "⚡Action", then VN time, which drops first when narrow) over the duration; right = local price over VND, or "Free", with "paid" in green under a fully paid price.
  - Top edge: price-tier tag `$$$`, review marks (✓ / ✕ / note) and the other person's note disc; "TO DECIDE" amber tag on the top right.
  - **Narrow markers** for transfers under 1 h (icon on a thin line) and hotel nights ("Night 1 of 2", bed in a circle, price). **Slim cards** for minor rows.
  - **Alternatives** (Explore only) follow their card: smaller, grey diagonal stripes, a thin line back to the plan card, and the difference vs the plan.
- **Booked look** [V]: soft green tint from the top-left, green hairline, a check disc after the tier tag.
- **Bird's-eye** [V `tl-birdseye.png`]:
  - Days are blocks (alternating panel/grey), each split into Morning/Afternoon/Evening rows with a label column.
  - Small hairline tiles: line 1 icon + time (and "To decide" in amber on the right), line 2 title, line 3 place + VND price.
  - Short transfers and hotel nights are drawn as **legs**: a thin line between tiles with the time and duration above and the mode below; "Night 1 of 2 / hotel / price".
  - Show filter: non-matching tiles are faded rather than removed.
- **Phone** [V `timeline-mobile.png`]:
  - Tools row: a **day strip** (weekday letter, date number, a 3 px bar in the night's place colour, a hairline box for a night in the air; the day in view is filled) and a **Show** button that opens a sheet [V].
  - Vertical **agenda**: day head ("Thu 31 Dec · Day 1 of 19 · flag City"), then per part of the day a label and one white panel of hairline rows: local time over VN time | 44 px photo/type tile (booked check disc on its corner) | title, a meta line (place · duration · price) and the sub, then tags (To decide, Booked, state, review glyph).
  - "Night in the air" quiet line. A **Departure block** folds its airport steps into one line that expands.
  - The day in view is written into the folded header's 2nd line.
- **Dark** [V]: same layout; tinted faces darken, skylines remain.

### 2.2 Features
| Feature | Status |
|---|---|
| 3 view modes, persisted (`pl-timeline-mode-v1`, default Explore); keys 1/2/3 | [V] |
| Compact = core rows only (`core:true`); a day without any falls back to flights, long transport and non-optional tours | [I]; [V] 66 vs 234 cards |
| Explore = all rows + alternatives + faded on-hold rows | [V]/[I] |
| Bird's-eye = all rows as tiles, filters fade instead of hide | [V] |
| Show / To action / Price filters with live counts; a "Showing To decide · 115 of 234 rows · Show all" note | [V] |
| Breakdown column filter ("Showing Hotel only · clear") | [V] |
| Country legend buttons jump to the first day of that country, smooth scroll, the day **lit** briefly (1.6 s) | [V] |
| Card click/Enter/Space → modal with ← → across all visible cards in page order | [V] |
| `#card=` deep link opens a card (even one hidden by the filter) | [V] |
| Check-in card: the hotel row is shown a 2nd time at its check-in time, or after the arrival in the city if later; nights shown as markers | [V]/[I] |
| Photo fallback: a broken image is removed and the icon shows | [I] |
| Phone day strip, Show sheet (All 202 · Key rows 139 · To decide 115 · To review 108, with the description "Key rows: flights, hotels, booked and fixed-time rows, and what is still to decide") | [V] |
| Hover card on desktop (below the card) | [I] |
| Map button / key 4 (only when rows have locations) | [U] (seen at 768 px, not at 1440) |
| Recap mode: Visited / Not in the plan / Planned-not-done icons | [I] |

### 2.3 Interactions & workflows
- Changing the mode re-renders and keeps each day strip's scroll position [I]. A re-render after a save puts focus back on the card with the same key [I].
- The filter combination is Show ∩ To-action ∩ Price ∩ breakdown column. With a filter on, Explore/Compact show only matching cards and alternatives, and a day with no cards is hidden [I].
- Review counts in the legend refresh after each save [I].
- Phone: crossing 760 px switches renderer live. A tap on the day strip scrolls to that day (instantly under reduced motion). The Show sheet choice is kept in `pl-timeline-phone-show-v2` [V/I].

### 2.4 Business logic
- **Row order within a day** [I]: by absolute minutes (local time − timezone), so a day crossing timezones sorts correctly. Untimed rows keep their place after the timed row they follow, and hotels come last. A time more than 12 h earlier than the previous one counts as after midnight (stays at the end).
- **Part of day** [I]: hour <12 Morning, <18 Afternoon, else Evening, and it never goes backwards within a day.
- **Card price** [I/V]: local `est.amt est.cur` over VND `p`. A VND-only quote shows once. 0 shows "Free". Unpriced shows nothing. An estimate gets a muted "~". A paid row shows the paid amount; part-paid shows the plan with "paid X" underneath. A stay's price sits on the check-in card (the sum of its nights); a night marker carries no price on check-in day.
- **Arrival time** is shown only when exact: a flight's published arrival time, or a ground move's start + an exact duration ("~", "–", "to", "about" → none) [I].
- **Flight header** is derived from the code and airports when `h` is missing ("CA910 SVO → PEK") [I].
- **Place colours** [I]: foreign countries ranked by days spent, mapped to accents 1–4; home stays neutral.

### 2.5 Data fields used
Row: `a` (title, rich), `h` (short header), `t` (flight|hotel|transport|tour|activity|resto|visa|other), `lo` (HH:MM local), `tz`, `dur` ("3h50", "~1h", "45 min"), `p` (VND per person), `est{amt,cur,placeholder}`, `paid{vnd,amt?,cur?}`, `held` (bool), `strict` ("time"|"action"), `flag2` (to decide), `core`, `img`, `imgCredit`, `sub`, `brief`, `det` (" · " list), `note`, `where` ("A → B" for moves), `city`/`flag`/`place` overrides, `alts[]` (+`tradeoff`), flight extras `code, airline, aircraft, dep, arr, bags, ticket`, hotel extras `room, checkin, checkout, breakfast, cancel, maps`, `was` (previous text, used by Changes), `did` (recap).

---

## 3. Stays page

### 3.1 Layout & visual design
**Desktop** [V `st-top.png`, `st-section.png`, stays-desktop.png]
1. **Chips row**: the stays "sub" split on " · " into pills (trip code, "who + room type", "Prices per room, whole stay" highlighted, source/date read).
2. **Page notes box**: tinted, an ⓘ icon, bullets with a bold lead.
3. **Nights panel**: "Nights  start → end · 18 nights · 15 with a bed, 3 in the air".
   - A **Gantt bar**: one cell per night, one coloured segment per run in the same bed (labelled with the hotel name, ellipsised), and "Night in the air" as a red-outlined hatched segment.
   - A date axis underneath (day number + weekday/month).
   - A **bookings list**: one aligned row per run (colour swatch · name · dates · N nights · city · status chip "Booked" green or "Flight" grey).
4. **Per city section** (`#sec-N`): a coloured square, **City** + "when · N nights · short note".
   - Notes go in a full-width box above the cards, or in a 240 px bulleted column left of the cards when the text is short enough (≈36 chars × 14 lines rule, ≥1180 px).
   - Then a horizontal **strip of option cards**, the picked stay first, with an edge fade.
5. **Option card** (wide, ≥420 px; two across ≥900 px, three ≥1360 px):
   - Photo on the left (32% width) with a "1/4" counter, prev/next arrows and a caption; a check disc if booked; a Picked/Alternative pill + state chip on the photo corner.
   - Right, in 12 aligned slots (CSS **subgrid**, so slots line up across the strip):
     - name; date chip "Fri 1 – Sat 2 Jan · 2 nights" + status ("Booked" / "In the plan" / "On hold" / "+345k /pax" difference);
     - price line "**1.49M ₫** /pax/night" (+ "Paid" label when booked, tier tag `$$$`), then "2.97M ₫ /pax · 2 nights" (or "3 of 4 nights priced");
     - rating "9.6/10 Trip.com";
     - three key facts with icons: location (pin), breakfast (cup), one note (! risk in orange, else cancellation, else room);
     - footer: channel · "Details ›" · "Score **89**/100".
   - Alternatives: grey diagonal stripes, back a step; full again on hover/focus.
   - Booked cards: green tint + disc; no Compare, no review.
- **Detail modal** [V `st-detail.png`]:
  - Large photo carousel on top (caption, "1/4", arrows), Share, ×.
  - Eyebrow: city swatch · ALTERNATIVE/PICKED tag · channel chip. Name.
  - NIGHTS (date chip + diff chip). LOCATION (address, near-list, a [[to check]] lens).
  - A boxed **TOTAL FOR THE STAY** ("X ₫ /room · 4 nights"), with Per room per night (average) · Per person per night · Per person for the stay underneath.
  - Facts: Room, Breakfast, Check-in, Check-out, Cancellation, Payment, Foreigner registration.
  - RATING (site, score/scale, reviews). **SCORE** N/100 with 4 weighted parts. AMENITIES, POINTS (each item: Yes / No / Not listed). WHY (pros), and presumably cons.
  - Review block as on Timeline when reviewable.
- **Compare modal** [I only; no Compare exists in this trip because every stay is booked]:
  - A fixed top (city, "Compare stays", "‹ Alternative j of n ›" switcher, ×) over a 2-column table (picked | alternative) with sticky column heads (pill + name + "Pick this instead"/"Your pick · Undo pick", "<people> picked this").
  - Rows: Photo, Area and street, Rating, Room and bed, Per person per night, For the stay, Difference ("+X /pax", "Saves X", "Same price"), Payment, Cancellation, Breakfast, Check-in/out, each shared nearby sight (one row per sight), Also nearby, Listing (Open listing ↗ / Map ↗), Score.
  - **The better cell in each row gets a light green tint.**
- **Phone** [V `stays-mobile.png`]:
  - Summary card: **Nights 18** ("15 in a bed, 3 in the air") | **Hotels per person** (sum).
  - "Nights, in order · all booked" (sticky head), then rows: 56 px photo (check disc), name, "Fri 1 → Sun 3 Jan · 2 nights", city swatch + city · Booked chip, price per person + "paid" on the right. A "Night in the air · <flight code>" quiet row.
  - Under the picked stay, a line "2 alternatives · from X ₫" opens Compare as a full-screen sheet [I].
  - Chips and notes collapse into one closed panel at the foot [I]. Modals become full-screen.

### 3.2 Features
| Feature | Status |
|---|---|
| Sub chips + page notes + per-city notes (rich text, bullets) | [V] |
| Nights Gantt + bookings list; clicking a segment/row scrolls to its city section, scrolls the strip to that stay's card and **rings** it | [V] |
| Option cards with photo carousel (swipe, trackpad, arrow keys when focused, buttons; counter follows the scroll) | [V] buttons; [I] keys |
| Per-night/pax price, stay/pax, diff vs picked, tier | [V] |
| Stay score /100 with a breakdown (hover on the card, listed in the modal) | [V] modal |
| Detail modal + Share + `#card=stays|<name>` hash | [V] |
| Review (Confirm/Reject/note) on a stay option: key `stays|<option>` | [I] (all booked here) |
| Compare picked vs alternative, "Pick this instead" = Confirm + note "Pick instead of <picked>"; "Undo pick" restores the previous review; ← → switch alternative | [I] |
| Who picked which alternative (person chips on the picked card); "best score" nudge when an alternative scores higher | [I] |
| Agreed-state effects: an option everyone confirmed becomes Picked (first, fills the nights); a picked stay on hold is faded and out of the total; everyone rejected → "Removed", nights become "No stay picked" | [I] |
| Fallback: with no `stays` data, one card per hotel row | [I] |

### 3.3 Interactions
- A click anywhere on a card except the photo arrows opens the detail modal; Enter/Space works on the focused body [V click]. A Nights segment is a real link (`#sec-N`), so a modified click keeps the link behaviour [V href].
- There is no cardNav ← → between stays in the detail modal [I: no cardNav on this page].
- Compare: ← → switch alternative; Esc or the backdrop closes it and focus returns to the opener. Pick/undo messages: "Saving" → "Saved as your pick; the plan updates after review" / "Everyone picked it: it replaces <picked>" / "Pick undone" [I].
- Reviews use the same store and POST as Timeline, and the same offline queue key [I].

### 3.4 Business logic
- **Option money** [V/I]: `vnd` = room total for `nights` (incl. taxes), or `amt` in `stays.cur` × fx.
  - per pax = total / pax; per pax per night = total / nights / pax; per room per night = total / nights.
  - All rounded **up** to 5,000. The short form uses "1.49M" (2 decimals) or "850k".
  - Booked: the price shown is the Paid sum of its nights' paid amounts.
- **Difference vs picked** [V/I]: (alternative per-pax-night − picked per-pax-night) × the nights the card shows → "+1.1M /pax", "−330k /pax", "±0 /pax" when under 5,000.
- **Stay score** [V parts, I formula]: a weighted mean of 4 parts (0–100). Default weights are Price 30 · Location 20 · Amenities 30 · Free cancellation 20 (overridable via `stayScore`). A part without data shows "–" and its weight is spread over the others.
  - Price: the cheapest per-night of the city = 100, twice the cheapest = 0, linear in between.
  - Location: the mean walking minutes in `walk[]`; ≤5 min = 100, ≥30 min = 0.
  - Amenities: points private bath 40, double/king bed 20 (twin half), breakfast 15 (extra half), lift 10, AC or quiet 10, kitchen 5. Unlisted items are skipped and the rest rescaled to 100. Structured `amen{}` wins over regex on the room/breakfast text.
  - Cancellation: free until the night before (or later) = 100, ≥7 days before = 80, linear between; non-refundable 0. Uses `cancelBy` (false = non-refundable), else parses "before DD Month".
- **Compare winner** [I]: lower is better for price per night and stay total, and for distance/minutes to each shared sight; higher is better for rating (same site), pay-at-hotel, cancellation score, breakfast score and total score. A tie or missing data means no highlight.
- **Notes column rule** [I]: the side column is used only if the estimated wrapped lines (≈36 chars per line, ≥1 per item) fit within about 14 lines.
- **Nights** use the frame's `nights` rule (§1.5), so the page and the header always agree [I/V: both say 18 = 15 + 3].

### 3.5 Data fields
`stays{cur, fx, sub, notes[], sections[{city, when, match[], unit, notes[], opts[{name, tag("chosen"|"alt"), vnd | amt, nights, room, breakfast(text|bool), checkin, checkout, cancel, cancelBy(date|false), pay, reg, channel, link, map, photosLink, address, photos[[label,url]], ratings[[site,score,count]], pros[], cons[], near[] ("Sight 590 m, 8 min on foot"), walk[{to,min}], amen{bath,bed,breakfast,lift,ac,quiet,kitchen}, own?}]}]}`, optional `stayScore{price,location,amenities,cancel}`. Hotel day rows link to a section via `match[]`, the option name in the row title, or the city.

---

## 4. Acceptance criteria

### Frame (AC-FR)
1. AC-FR-1: At ≥760 px the page bar and tools strip stay sticky while the header scrolls away. Once the header is gone, the trip title and version pill appear in the page bar and its height does not change.
2. AC-FR-2: Below 760 px the hero folds into a 52 px bar on scroll, place tabs stick under it, and a bottom bar with 5 places is always visible.
3. AC-FR-3: Clicking the version pill opens a popover with "Updated <weekday d month, HH:MM> · <relative>", the summary and a "What changed" link to `changes.html#<id>`. Escape and an outside click close it.
4. AC-FR-4: The relative time reads "just now", "N minutes ago", "N hours ago" or "N days ago", and updates at least every minute while the popover is closed.
5. AC-FR-5: Total per person = Σ ceil5000(p) over prep + day rows (first hotel per day only, rows on hold or removed excluded) + purchases with inTotal and not optional, at vnd/pax.
6. AC-FR-6: Clicking Total toggles a breakdown with tabs By type/currency/country/city. The selected tab persists across reloads, and switching tabs never changes the panel size.
7. AC-FR-7: In By type, Planned − Paid = Remaining for every column. TOTAL Planned equals the header total. Paid shows "–" until any row has a paid amount.
8. AC-FR-8: Clicking a breakdown column marks it pressed and filters the page; clicking it again or clicking TOTAL clears the filter.
9. AC-FR-9: Nights by city lists one entry per hotel+city with nights and compressed date runs, plus "In the air" and "No stay picked" when non-empty. The total equals the sum of all entries.
10. AC-FR-10: A day without a hotel counts as "in the air" if it has a flight, or if the next day has a flight before 06:00 local. The last day is a night only if the flight home lands after midnight.
11. AC-FR-11: The theme button cycles Auto → Light → Dark → Auto, sets `data-theme` (none for Auto) and persists. Auto follows the OS setting.
12. AC-FR-12: All colour tokens have dark-mode values. Text keeps ≥4.5:1 contrast on its background in both themes.
13. AC-FR-13: With ≥2 people and no stored identity, a "You are" dialog lists the people. The choice persists per device, and the page bar shows "● You: <name>" in that person's colour.
14. AC-FR-14: Opening an item sets the URL hash `#card=<key>` without adding a history entry; closing removes it. Loading a URL with that hash opens the item.
15. AC-FR-15: Share uses the native share sheet when available, otherwise copies the link and shows "Link copied". If the copy fails it shows a selectable link field.
16. AC-FR-16: In the modal, ← → / J K move to the previous/next visible item (no wrap), Home/End go to the first/last of the day, PgUp/PgDn change day, N focuses the comment, Ctrl/⌘+Enter saves and Esc closes. A live region announces "Card i of n: title, date".
17. AC-FR-17: "?" opens a shortcuts sheet listing the page and modal keys. The keys are ignored while typing in a field.
18. AC-FR-18: Confirm/Reject are toggles that save immediately; clicking the active one clears the status. Notes save on Save, on Ctrl+Enter, on close and on moving to another item.
19. AC-FR-19: A failed network save is queued locally with a warning and re-sent on the next load. A server rejection reverts the UI and shows the reason.
20. AC-FR-20: The modal shows every other person's review as name, status, date and "Addressed in <rev>".
21. AC-FR-21: A booked item (`held` or paid) shows a green "Booked and paid" box and no review controls. It never counts as To decide or To review.
22. AC-FR-22: State chips follow the rules: "On hold · X rejected", "Kept by X · Y rejected", "Removed by both", "Agreed by both", "X's next".
23. AC-FR-23: Rich text renders `**`, `==`, `!!`, `~~` and `[[…]]` as specified, escapes all HTML, and colours people's names only as whole words.
24. AC-FR-24: VND amounts always display rounded up to 5,000 with "₫"; CNY displays as "CN¥".

### Timeline (AC-TL)
1. AC-TL-1: Days render in date order, each with a day number, a date label, city or route, and an item count. Rows sort by absolute time across timezones, with hotels last.
2. AC-TL-2: The Compact, Explore and Bird's-eye modes switch via buttons and keys 1/2/3, and the mode persists. Compact shows only core rows (fallback rule); Explore adds alternatives.
3. AC-TL-3: In Explore/Compact each day is a horizontal strip that shows edge fades and a "scroll sideways" hint only when it overflows.
4. AC-TL-4: Every card shows its header, place, local time (+ VN time when the timezone differs), duration, local price over VND, "Free" for 0 and "~" for estimates.
5. AC-TL-5: The tier tag is $/$$/$$$/$$$$ at <300k/<1M/<3M/≥3M VND per person, and is absent for free rows.
6. AC-TL-6: Fixed-time rows show a magenta clock chip and action rows a magenta "Action" chip; flagged unreviewed rows show "TO DECIDE".
7. AC-TL-7: A hotel stay shows a check-in card carrying the stay total and per-night markers "Night k of n" without a price on check-in day.
8. AC-TL-8: Part-of-day markers split at 12:00 and 18:00 and never go backwards within a day.
9. AC-TL-9: Show filters (All / To decide / On hold / To review), To action per person and Price tiers combine. Counts update, a 0-count button is disabled, and a note "Showing … · x of y rows · Show all" appears.
10. AC-TL-10: In Bird's-eye, filtered-out tiles are faded, not removed; in other modes they are hidden and empty days disappear.
11. AC-TL-11: Clicking a country in the legend scrolls to its first day below the sticky bars and highlights that day for about 1.5 s.
12. AC-TL-12: The legend shows the viewer's review counts (confirmed / rejected / notes) and updates after a save.
13. AC-TL-13: Booked cards show the green tint and check disc, and "paid" under a fully paid price.
14. AC-TL-14: Phone: the day strip highlights the day in view and jumps on tap; the agenda groups rows by Morning/Afternoon/Evening/Night; the Show sheet choice persists.
15. AC-TL-15: Arrow keys move focus between cards in 2-D, `[`/`]` jump between days, and Enter/Space opens the focused card.

### Stays (AC-ST)
1. AC-ST-1: The Nights panel states the date range, total nights, nights in a bed and nights in the air, matching the header.
2. AC-ST-2: The Gantt bar has one segment per consecutive run in the same stay, coloured per stay, with air nights hatched, plus a date axis.
3. AC-ST-3: The bookings list shows one row per run (swatch, name, date range, nights, city, status). Clicking it scrolls to the city section and highlights the stay's card.
4. AC-ST-4: Each city section lists its options in a strip with the picked/agreed option first; alternatives are visually de-emphasised.
5. AC-ST-5: A card shows per-person-per-night ("1.49M ₫ /pax/night"), per-person stay total with nights, rating with scale, location/breakfast/note facts and a Score out of 100.
6. AC-ST-6: An alternative shows its per-person difference vs the picked stay for the same nights, rounded to 5,000 ("±0" under 5,000).
7. AC-ST-7: The score uses weights 30/20/30/20 by default, redistributes the weight of unrated parts, and the modal lists each part's value.
8. AC-ST-8: The detail modal shows a photo carousel with counter, the stay total per room, per room per night, per person per night, per person for the stay, the facts, ratings, the score breakdown, amenity points and pros/cons.
9. AC-ST-9: Card slots align across a strip, even when a slot is empty.
10. AC-ST-10: Compare shows the picked stay and one alternative row by row, highlights the better value per row, and switches alternatives with ← →.
11. AC-ST-11: "Pick this instead" records a confirm with an explanatory note. Once everyone has picked the same alternative it becomes the picked stay, its nights update everywhere, and "Undo pick" restores the previous review.
12. AC-ST-12: A booked stay shows Paid pricing, a check disc and a done box, with no Compare and no review.
13. AC-ST-13: Phone: a summary (nights, hotels per person) plus nights in order as rows, with an "N alternatives · from X" line that opens Compare.
14. AC-ST-14: `#card=stays|<name>` opens that option's detail modal on load.
