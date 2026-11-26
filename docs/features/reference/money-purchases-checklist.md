# Money · Purchases · Checklist: functional survey of the reference app

Legend: **[V]** seen in a screenshot, captured text or a live click (read-only tab, writes blocked) · **[I]** inferred from page source, not exercised · **[U]** could not verify.
Generic names below: "base currency" = the trip's home currency (VND in the reference app, hard-coded there; ours should make it a trip setting). "Home TZ" = the travellers' home time zone (UTC+7 in the reference app). "P1, P2" = trip members. Amounts in examples are made up.

Shared conventions across all three pages:
- Two money formats [V]: **at-a-glance** = rounded **up** to the next 5,000 of the base currency (`ceil(n/5000)*5000`), used in lists, tiles and totals; **exact** = rounded to 1 unit, used where figures must add up (expense detail, net table, settlements, amounts charged). For example, a list row shows 1,235,000 while its detail shows the exact 1,231,500 [V].
- Person colours: each member gets a colour class by their position in `people` (cycle of 4) and the colour is used on names, pills, dots and avatars [V].
- Read-only mode: if the trip is past (recap or cancelled), or the device has no viewer identity (offline and never bound), all write controls are hidden or disabled [I].
- Writes are relative `POST`s under the trip's URL (`/t/<token>/<op>`) with a JSON body that always carries `by: <viewer name>`. The answer is `{ok, entry}` [I]. Each page shows changes optimistically and keeps an offline queue in localStorage [I].

---

## 1. MONEY page (shared expense tracker)

### 1.1 Layout & visual design
- **Toolbar** under the trip header [V]: a segmented control with **Expenses | Balances | History**, then a rate note ("1 <local symbol> = N <base>, the plan's rate" / "… today" / "…, rate of 24 Nov"), then a dark pill button **+ Add expense** on the right. The tab is stored in the URL as `#balances`/`#history` on a laptop and `?tab=balances|history` on a phone [I].
- **Expenses tab, laptop (≥760px)** [V]: two columns. On the left is the list. On the right is a sticky **Balance card** with a light peach gradient: the label "BALANCE", then "Debtor → Creditor" in their colours, then the amount in large type (at-a-glance), then the amount in the main local currency below it in small type, then "After X settled", and a **Settle up** outline button. The whole card is clickable and opens Balances.
  - List structure: a **section** heading in small caps ("BEFORE THE TRIP" / "ON THE TRIP" / "AFTER THE TRIP", depending on `spent_on` against the trip's first and last day) with "N expenses · sum" on the right. Under it come **day** headings ("Tuesday 17 November", with the day's sum on the right), then a rounded card list of rows, newest first (by date, then by time).
  - Row columns [V]: a type tile icon (hotel, plane, bag, utensils, compass…), then **title** (ellipsis) over "Paid by <name> · HH:MM" plus a receipt glyph if there is a receipt, then a split chip (Equal/Personal/…), then a link column ("🔗 <plan row label>" or grey "Not linked") over "No fee" / "3 % fee" / "<amt> fee", plus " · 1 ₽ = 320 ₫" for foreign currency, then the **amount** (base, at-a-glance, with the local amount small below it), then per-person text ("625,000 ₫ each" when all non-zero shares round equal, else "<Name> 16,300,000 ₫" per person), then an open-details icon.
- **Phone (<760px)** [V]: Expenses/Balances/History are full-width tabs with icons (links). Only the rate line remains as the head. The Balance card is moved **above** the list. Rows become compact: icon, title, then "[Equal] 625,000 ₫ each", the amount, and the open icon (Paid-by is hidden). A floating dark **+ Add expense** pill sits above the bottom nav (Today/Plan/Lists/Money/More). At 768px it uses the laptop layout with a narrower list [V].
- **Balances tab** [V]: two columns. Left: a big card "TO SETTLE EVERYTHING · A → B · amount · local equivalent · 'Records a payment; moves no money'" with a filled **Settle up** button. Extra transfers are listed as further cards. Under it, "Each person's net" is a table with one column per person and rows **Net** (signed exact, with "is owed"/"owes"/"settled" under it), **Paid for all**, **Share of that** (negative), **Settled** (signed). A footnote reads "Exact to the <minor unit>. N expenses: n1 Equal, n2 Personal." Right: "Settlements N" as a list of rows (avatar, "A paid B", "date · note", amount, open icon).
- **History tab** [V]: a centred narrow column: "EVERY CHANGE · N entries, newest first", grouped by day ("Tuesday 17 November · 12 entries"). Each row shows HH:MM, "<who> <verb> <title>", a grey sub-line and the amount, with an open icon when the entity still exists.
- **Detail modal** (`<dialog>`, centred on a laptop) [V]: an eyebrow (payer avatar, "Paid by X", split chip), the title, the exact base amount (with the local amount small), then a facts grid: When (local time; also home-TZ time if different), Amount (original currency), Fee (amount, "(3 %)", "Split like the expense" / "The payer's alone"), Rate ("1 ₽ = 320 ₫ · <why>, kept on this expense"), Plan row (link). Then **SHARES**: a grid of name → exact base (local amount small) or "Nothing". Then a Note box, a **RECEIPT** image (loaded on demand), "Added by X, date · Edited by Y, date", and the buttons **Edit** and **Delete** (red).
- **Add/Edit sheet** (modal dialog, about 520px wide, scrollable body, sticky footer) [V]: a header with "Cancel | Add expense | ·". The body, top to bottom:
  1. A currency segmented control (₫ · ₽ · CN¥ · $; base first, then the trip's main local currency, then the other trip currencies, max 4) and a **huge amount input** (digits only, thousands separators while typing). Under it: "<base total> with the fee" for foreign currency, then the rate line "1 ₽ = [input] ₫, the plan's rate, kept on this expense".
  2. TITLE: five **category tiles** with gradient glyphs: Food, Transport, Activity, Shopping, Hotel, plus a "Type it instead" link. After a pick, the row shows the tile glyph, a title input and a "Change" link.
  3. PAID BY: a segmented control of members in their colours (a select if there are more than 4).
  4. SPLIT: segments **Equal | Personal | Treating | More ▾**. "More" opens a radio list: **Shares** ("For example A 2, B 1"), **Exact** ("Type each person's part"), **Percent** ("For example 60 and 40"). The chosen option shows one numeric input per person and a status line. A live preview line follows ("A 515,000 ₫ · B 515,000 ₫", or "Each X" for Equal).
  5. FEE: an "Add a fee" link expands to a segment `% | <currency symbol>`, a value input, a segment **Shared | Payer**, "Remove", and the hint "Split like the expense" / "The payer bears it alone".
  6. WHEN: a `datetime-local` input with the hint "Vietnam time" or "Local time (UTC+3) · 14:05 <home>".
  7. PLAN ROW: a select ("Not linked", a "Preparation" optgroup, one optgroup per trip day with priced rows, hotel stay options "Hotel · 2 nights, 1–3 Jan") and the hint "Only for a plan row this pays in full; it then counts instead of that row. A stay option covers every night of the stay".
  8. NOTE: optional, max 2000 characters.
  9. RECEIPT: "📷 Add a photo" / "Replace the photo", with a thumbnail and the hint "Cover any card number. Everyone on this trip can see receipts."
  Footer: an inline error line, a full-width **Save** / **Save changes** button, and "Saves offline too; a receipt needs a connection".
- **Settle up sheet** [V]: FROM (person segment), TO (a fixed pill if there are only 2 people, else a segment), the currency segment plus a big amount (prefilled with the exact debt), the rate line, "The whole balance, exact" / "The whole balance is X", Note ("Optional, for example: bank transfer"), the button **Record payment**, and the footer "Records that A paid B; moves no money".

### 1.2 Feature list
- [V] Multi-person shared expense list, grouped by trip phase and day, with per-day and per-phase sums.
- [V] Split methods: Equal, Personal (only ticked people), Treating (everyone except the payer), Shares (weights), Exact, Percent.
- [V] Fees as % or a fixed amount; shared proportionally or borne by the payer.
- [V] Multi-currency entry with a per-expense frozen FX rate to the base currency; the base equivalent is shown live.
- [I] Rate sources: a daily market rate from the server (`daily[CUR] = {date, rate}`), else the trip plan's rate, else a rate typed by hand; an imported rate is labelled "<importer>'s rate".
- [V] Receipts: a photo attached per expense, viewed in the detail. [I] Compressed client-side before upload.
- [V] Balances: per-person net, paid, share and settled figures, plus a minimal "who pays whom" transfer list with **Settle up** recording.
- [V] History/audit log of create, edit, delete, settle and receipt actions with field-level diffs.
- [V] Link an expense to a plan row or a multi-night stay (it then replaces that row's planned cost in "paid" maths).
- [V] Category quick-pick tiles that also prefill the title.
- [I] Offline-first: saves are queued in localStorage, shown with a "Waiting to send" chip, and flushed in order when back online. Server rejections are shown once ("Not saved: …" with an OK button).
- [I] Hidden "Plan per person" strip (Planned / Paid / Remaining per person, "X over" in red), shown only when the trip enables it or with `?paid=1`.
- [U] Category filter or search: none seen. Editing a settlement: not offered (delete only) [I].

### 1.3 Interactions, validation, permissions, endpoints
- Open the add sheet: **+ Add expense** (toolbar, phone floating button) [V]. Defaults [V/I]: currency = the main local currency if today is a trip day, else base; payer = the viewer; split = Equal; Personal ticks = the viewer only; When = now in the current trip day's TZ (else home TZ); focus on the amount (on the title when editing).
- Category tile pick: `category` is set; the title becomes the tile word if the title is empty or is still another tile's word (a typed title is never overwritten) [I]. Saved category values: `food, transport, activities, shopping, lodging` (older data also has `flights`) [I].
- Switching to **More** sets the method to Shares with every weight defaulting to 1. Switching to Exact or Percent clears the weights of 1 [I]. Switching to Personal with nobody ticked ticks the payer [I].
- Live status lines [V]: Exact: "All X assigned" / "X left to assign" / "X too much". Percent: "100 %" / "10 % left" / "n % too much". Shares: "Each pays in proportion to their shares".
- **Validation on Save, in order** [V for the first two, I for the rest]: amount > 0 → "Type the amount". Title not blank → "Give it a title". Foreign currency needs rate > 0 → "Type the rate". A % fee must be 0–100 → "A percentage fee must be 0 to 100 %". A valid date and time → "Pick the date and time". Then the split must resolve: "Pick at least one person" (all excluded), "Give at least one person a share" (Σweights ≤ 0), "The parts add up to X, not Y" (Exact, compared at 2 decimals), "The percentages add up to N, not 100" (Percent, at 4 decimals) [V for the last two].
- Amount input: digits only, max 15 digits, integer in the entered currency (no decimals for amounts; decimals are allowed in rate, fee, weight and percent) [I]. Title max 200, note max 2000 [I].
- Edit: the detail's **Edit** opens the same sheet prefilled. Personal ticks are reconstructed from the stored shares, using a replay heuristic when a payer-only fee exists [I]. While an expense is "waiting to send", it cannot be edited or deleted [I].
- Delete: a native confirm "Delete "<title>"? Everyone sees it gone; History keeps it." then POST delete [I]. A toast follows: "Deleted" / "Deleted on this phone: sent when you are back online" [I].
- **Who may edit**: any trip member with a viewer identity may add, edit or delete any expense or settlement. There is no ownership check client-side [I]. The server may enforce more [U].
- **Endpoints** (relative to the trip) [I]:
  - `GET money.json` → `{fx, daily, people, expenses[], settlements[], log[]}`. The `x-saved-at` header marks a service-worker copy, shown as a "Saved copy" banner.
  - `POST expense` with `{action:"create"|"edit", id(uuid, client-made), by, title, paid_by, amount, currency, fx_rate_to_base, fx_source, fx_rate_date, fx_rate_label, fee_type("percent"|"absolute"|null), fee_value, fee_shared, split_method, shares:[{name, weight_or_value|null, personal:bool}], category, note, row_key|null, spent_on("YYYY-MM-DD" local), spent_at(UTC ISO)}`. Delete: `{action:"delete", id, by}`. The server recomputes the shares (it is authoritative).
  - `POST settlement` with `{action:"create", id, by, from, to, amount, currency, fx_rate_to_base, fx_source, fx_rate_date, note, settled_on}`. Delete: `{action:"delete", id, by}`.
  - `POST receipt` with `{expense_id, by, b64, mime:"image/jpeg"}`, sent only after the expense save succeeded online. `GET receipt.json?id=<expense id>` → `{b64, mime}`. A 404 or 409 shows "The receipt is on the published trip only".
  - Statuses 400/403/404/409/429 mean rejected (not retried). A network error or 5xx means queued.
- Receipt processing [I]: decode the image → draw it on a white canvas with the long side ≤1600px (this strips EXIF and GPS) → JPEG at quality .85, .78, .70, … .30 until ≤400 KB. Otherwise the error is "This photo stays over 400 KB even compressed: crop it closer and try again". Receipts are never cached or prefetched. A queued (offline) expense drops the photo with a toast telling the user to add it later.
- Toasts (5 s) [I]: "Saved", "Payment recorded", "Saved on this phone: it is sent when you are back online", "Saved, but the receipt was not: …".

### 1.4 Business logic (exact formulas, mirrored client and server) [I; spot-checked V]
Inputs: `amount A` (in currency C), `rate r` (base per 1 C; 1 for base), `method`, `payer`, `shareInputs`, `fee{type,value,shared}`. `round` = half-up to an integer of C.
1. `fee F = type=percent ? round(A*value/100) : type=absolute ? round(value) : 0`, clamped ≥ 0. `total = A + F`. `base_amount = round(total * r)`.
2. **Excluded** participants: Personal → those not ticked. Treating → the payer. `n = count(included)`. Σw / ΣE / Σ% are summed over the included participants.
3. Per included person `i`, the pre-fee share `a_i`:
   - equal / personal / treating: `round(A / n)`
   - ratio (Shares): `round(A * w_i / Σw)`
   - exact: `a_i = E_i` (requires `round(ΣE*100) == round(A*100)`)
   - percentage: `round(A * p_i / 100)` (requires `round(Σp*1e4)/1e4 == 100`)
   - excluded: 0. `base_i = round(a_i * r)`.
4. Fee allocation when `F > 0`: if shared and `A ≠ 0`, each non-zero share gets `a_i += round(a_i * F / A)` (proportional). Otherwise the payer gets `+F` (a payer row is added if the payer was excluded). `base_i` is recomputed.
5. **Unit reconciliation**: `rem = total − Σa_i` goes to the payer's share if it is non-zero, else to the first non-zero share. Then `baseRem = base_amount − Σbase_i` goes to the same target. Invariants: `Σa_i = A + F` and `Σbase_i = base_amount` (fee-inclusive shares).
   - Verified live: A=1,000,001, 2 people, payer P2, Equal → P1 500,001 / P2 500,000. Treating → P1 pays all, P2 "nothing". Percent 60/40 → 600,001 / 400,000. Shares 1:1 + 3 % shared fee on 1,000,000 → 515,000 each. 1,000,000 in a foreign currency at plan rate 320 + 3 % → "329,600,000 with the fee" [V].
6. **Net balance** per person (base currency): `net_p = Σ(base_amount of expenses p paid) − Σ(base_i of p) + Σ(settlements p paid) − Σ(settlements p received)`. Positive means "is owed". `|net| ≤ 0.5` means "settled".
7. **Settle-up suggestions** (greedy, ≤ n−1 transfers): creditors (net > 0.5) and debtors (net < −0.5) are each sorted by amount descending (ties by id). Repeatedly match the largest debtor with the largest creditor, `pay = min`, emitting `{from: debtor, to: creditor, amount: round(pay)}`. The first transfer feeds the Balance card. The Settle up sheet prefills its exact amount.
8. Settlement in a foreign currency: `base = round(amount * r)`. Switching the currency in the sheet converts the prefill `amount = round(base_debt / r)` and flags whether it equals "the whole balance, exact" [I].
9. **FX rate choice for a new entry**: base → 1 ("plan"). Else `daily[C].rate` if > 0 (source "daily", with date). Else the trip plan's `fx[C]` (source "plan"). Else none: a manual rate is required. Typing a rate sets source "manual". The rate is **frozen on the record** (`fx_rate_to_base`, `fx_source`, `fx_rate_date`, `fx_rate_label`), and edits keep it. Its "why" label: "rate of <date>" (plus " (latest)" when the rate date is before the expense date) / "the plan's rate" / "typed in" / "<label>'s rate of <date>" / "<importer>'s rate".
10. **Local-currency equivalent** of a balance: `base / today's rate of the main local currency`, shown with 2 decimals (for example "₽1,234.56") [V].
11. Totals: the section and day sums are `Σ base_amount` at-a-glance [V]. The net table and footnote are exact [V]. The "Plan per person" strip: `Paid_p = Σ plan rows' paid amounts (excluding rows linked by an expense; a stay link covers every night with the same hotel name from its first night) + Σ base_i of p`. `Remaining = planned total − Paid_p`; a negative value shows as "X over" [I].
12. Time: `spent_at` = the local wall time converted with the trip day's UTC offset (`day.tz`, default home TZ). The display shows local time plus home time if they differ [I].

### 1.5 Data fields
- **Expense**: `id, title, note, amount, currency, fx_rate_to_base, fx_source(plan|daily|manual|import), fx_rate_date, fx_rate_label, base_amount, paid_by, split_method(equal|personal|treating|ratio|exact|percentage), shares[{name, weight_or_value, computed_amount, computed_base_amount}], fee_type(percent|absolute|null), fee_value, fee_amount, fee_shared, category, spent_on, spent_at, row_key (null | "<date>|<row title>" | "prep|<title>" | "stay|<first night>|<hotel>"), has_receipt, created, created_by, updated, updated_by, deleted, deleted_by` (soft-delete columns) [V keys].
- **Settlement**: `id, from_name, to_name, amount, currency, fx_rate_to_base, fx_source, fx_rate_date, fx_rate_label, base_amount, note, settled_on, created, created_by, deleted, deleted_by` [V keys].
- **Log**: `id(int), at(ISO+offset), by, action(create|edit|delete|settle|unsettle), entity(expense|settlement|receipt), entity_id, before, after` (full snapshots; a receipt log stores `{mime,size}`) [V keys].
- **Receipt**: `{expense_id, b64, mime, size}` [I]. Top level: `fx{CUR:rate}` (plan rates), `daily{CUR:{date,rate}}`, `people[]` [V].
- History line rules [V/I]: create shows "<amount> · <Split>" (with "+ 3 % fee" or "local amount" when relevant). Edit diffs, in order: Title, Amount, Paid by, Split, Fee, Date, Plan row, Note ("Old → New", "none"), else "Share: a → b", else "No visible change". Settlement shows "A paid B <amt> / Settlement · by X · note" ("no longer paid … removed" for unsettle). Receipt shows "X added a receipt to <title>" / "removed the receipt of".

### 1.6 Acceptance criteria (Money)
- AC-MO-1: With 2+ members, **Add expense** opens a sheet defaulting to payer = me, split = Equal, When = now (trip-local), currency = the trip's main local currency on a trip day, else base.
- AC-MO-2: Save is blocked with the messages, in order: amount → title → rate (foreign) → fee % in 0–100 → date/time → split validity (as in §1.3).
- AC-MO-3: For any method, Σcomputed_amount = amount + fee and Σcomputed_base_amount = round((amount+fee)·rate). The rounding remainder lands on the payer's share (else the first non-zero share).
- AC-MO-4: Equal on 1,000,001 across 2 people with payer P2 yields P1 500,001 / P2 500,000. Treating yields P2 = 0 and P1 = all. Personal with only P2 ticked yields P2 = all.
- AC-MO-5: Shares use `round(A·w/Σw)`. Exact requires Σ = amount (2-dp) and shows "X left to assign / too much". Percent requires Σ = 100 (4-dp) and shows "n % left / too much".
- AC-MO-6: A % fee adds `round(A·v/100)`. A shared fee is split proportionally to the non-zero shares. A payer-borne fee is added only to the payer's share. The detail shows "Split like the expense" / "The payer's alone".
- AC-MO-7: A foreign-currency entry shows the live base conversion "<base> with the fee". The rate defaults to the daily → plan → manual source, the source label is shown, and the rate is stored on the expense and never re-fetched on view or edit.
- AC-MO-8: The list groups by Before / On / After the trip, then by day, newest first, with the count and at-a-glance sums. Rows show the split chip, the link or "Not linked", the fee/rate line, the base amount (local amount small) and "X each" or per-person amounts.
- AC-MO-9: Balances shows per-person Net / Paid for all / Share / Settled exactly, with Σnet = 0. "is owed" / "owes" / "settled" uses a ±0.5 threshold.
- AC-MO-10: Suggested transfers come from the greedy largest-debtor/largest-creditor algorithm (≤ n−1 transfers). **Settle up** prefills from, to and the exact amount, and saving a settlement moves both nets toward 0 by its base amount.
- AC-MO-11: A settlement can be recorded in a foreign currency (base = round(amount·rate)) and deleted, but not edited. Its copy states "moves no money".
- AC-MO-12: Every create, edit, delete, settle and receipt change writes a log entry (who, when, before, after). History lists them newest first, grouped by day, with the edit diffs listed in §1.5.
- AC-MO-13: Delete asks for confirmation, the expense disappears for everyone, and History keeps it (soft delete).
- AC-MO-14: A receipt image is re-encoded to JPEG with the long side ≤1600px, ≤400 KB and EXIF stripped (else an error). It is uploaded after the expense saves, fetched on demand in the detail, and never cached. Receipts cannot be added offline.
- AC-MO-15: Offline, saves are queued locally, shown immediately with "Waiting to send", and sent in order when back online. A rejected save shows "Not saved: <reason>" once and is dropped.
- AC-MO-16: Past trips and viewers without an identity see no Add, Edit, Delete or Settle controls.
- AC-MO-17: Linking an expense to a plan row or stay makes it replace that row's (or every stay night's) planned paid figure in the per-person paid maths.
- AC-MO-18: Below 760px, the balance card sits above the list, the tabs are full-width links (`?tab=`), and Add expense is a floating button.

---

## 2. PURCHASES page (bookings to buy)

### 2.1 Layout & visual design
- **Toolbar** [V]: "Group by" with the segment **Country | Person | Site | Due day** (the choice is persisted per browser, Country by default), and "n of N paid" on the right.
- **Tiles row** (4 cards; 2×2 on a phone, 3+1 at 768px) [V]: (1) the first purchase group's name with "<buyer>'s card · by <date> · N items" and its total; (2) "<P2>'s half of the rooms" with "N room bookings by P1"; (3) **Paid so far** (green tint, exact) with "n of N paid"; (4) **Cash still to buy** "…/pax" with "n of m to buy, per person".
- **Group cards** [V]: the header shows the label (bold first part before " · ", then the rest grey) and "N items · total · n paid" on the right. Below it is a table with the columns **# · Item · Who · For two (or Price / Total) · Per person · Dates · Paid**.
  - Item cell: a kind glyph tile (hotel/flight/train/tour/ticket/insurance/eSIM/cash/gear/other), a bold title, an "Optional" grey chip, an "In the plan total" blue chip, a grey sub-line plus "Open ↗" (https only, new tab), and a disclosure "› Notes" / "Message" / "Notes and message" with bullet notes and a "Ready to send" message box with a **Copy** button (falling back to selecting the text: "Copied" / "Selected").
  - Who: a pill coloured by person (neutral for "A and B").
  - Dates: chips "Free cancel to **11 Jan**" and "Buy by **30 Nov**", amber when due within 7 days or already past and not paid.
  - Paid: a square checkbox button plus "To pay", or once booked the exact charged amount over "as planned" / "−n vs plan" (green) / "+n vs plan" (red), or "Paid".
  - Booked items collapse into a fold row at the end of each group: "✔ **N booked** · exact sum ›". It expands in place and the state is kept across re-renders [V].
- **Group-by headings** [V]: Person shows "Both", P2, P1 (fully booked groups sink). Site shows the trip-data groups, with the fully booked group last. Due day shows "Overdue", "This week · the next 7 days", "Sat 5 Dec · in 10 days"…, "No date", "Paid" (all booked items).
- Phone [V]: the Lists section tabs are **Checklist | Purchases | Packing**. Group-by is a large segmented control. Table rows become stacked cards (title, sub, dates, then Who/amounts). At 768px the Dates column moves inline under the title [V].

### 2.2 Feature list
- [V] Booking and purchase to-do list with planned price (party total), per-person price, buyer, channel/site group, country, deadlines (buy-by, free-cancel-by), optional flag, external link, notes and a copyable message.
- [V] Paid tick per item, shared across members (same store as the Checklist).
- [V] Actual charged amount with a variance against plan. [I] Written by the trip agent/admin from the receipt, never edited on this page. An item with a charged amount counts as booked even if unticked.
- [V] 4 grouping modes. [V] Summary tiles. [V] Booked fold per group. [V] Amber "soon" deadline chips.
- [I] Past trip: no fold, ticks disabled, charged shown only when ticked.
- Not present: adding or editing items in the UI [I] (items come from trip data). Our app should add CRUD.

### 2.3 Interactions & endpoints
- Tick Paid: toggles `done` for key `buy|<item id>` → optimistic re-render (the item moves into the fold), then `POST done {key, done, by}` [I]. A 400 response is rejected (logged). A network failure is kept in a pending map and re-sent on the next load. The local mirror syncs across tabs via the `storage` event [I]. Live clicks were blocked, so this is not verified.
- `GET done.json` → `{ "<key>": {done, by, updated} }`. Server values win over local ones except pending keys [I].
- Group-by and fold toggles are local UI state only [V].
- Who may tick: any member. There is no per-buyer restriction [I].

### 2.4 Business logic [I; V where noted]
- `pax = integer > 0 else 1`. `perPerson = ceil5000(vnd / pax)`, or null without a price ("Price to come") [V].
- `booked = ticked || charged > 0`. `spent(item, done) = done && charged>0 ? charged : (vnd>0 ? vnd : 0)`.
- Variance: `d = charged − vnd` → "as planned" (0), "−|d| vs plan", "+d vs plan" (shown only when booked and both values exist). Note that the planned column is at-a-glance while charged is exact, so the two can differ slightly and still read "as planned" [V].
- Group total = Σ spent(item, item.done) over **non-optional** items. `paid count` = ticked items. Fold sum = Σ spent(item, true) over booked non-optional items [V].
- Tiles: (1) the first group with items, using its buyer (`group.who`, else the first person): Σ spent over its non-optional items whose `who` is empty or includes the buyer, plus the earliest buy-by date. (2) For the second person: Σ spent/pax over non-optional hotel items whose `who` does not include them (labelled "half" if every pax = 2, else "share"). (3) Paid so far = Σ spent(item, true) over ticked items (exact) [V]. (4) Cash = Σ vnd/pax over unticked non-optional `kind=cash` items.
- "In the plan total" chip = `inTotal && !optional && vnd > 0`. The same rule feeds the trip header's total per person [I].
- `soon(date) = !done && daysUntil(date) ≤ 7` (overdue included) [V].
- Grouping: Country = the item's country in first-seen order, with empty or "Whole trip" last. Person = names parsed from `who`, split on `, & and or`. More than one name goes to "Both" (or "Everyone" with 3+). An unknown name gets its own group. An empty `who` uses the group's buyer, else "Anyone". Site = the trip-data groups (unknown → "Other"). Due day = Overdue / This week (≤7) / one group per date ("Wed 30 Dec · in 35 days") / No date / Paid (all booked). Within a group, open items come first and booked items fold at the end. Except for Due day, groups are ordered: groups with something left first, ascending by booked/items ratio, "Whole trip" after the countries, fully booked next, empty last [V order for Site and Person]. Rows are numbered continuously across groups [V].
- Column header: "Price" if all pax = 1, "For two" if all pax = 2, else "Total" [V].

### 2.5 Data fields
- **Group**: `id, label ("Name · detail"), via (app|tours|official|online|shop|cash), who (buyer), note`.
- **Item**: `id, group, a (title, rich text), sub, who, kind (hotel|flight|train|tour|ticket|insurance|esim|cash|gear|other), country, link, vnd (planned party total, base), pax, buyBy ("YYYY-MM-DD[ HH:MM]"), cancelBy, charged (actual, base), det (notes, "·"-separated bullets), msg (message text), optional, inTotal` [V keys in data].
- **Done record**: `done["buy|<id>"] = {done, by, updated}`.

### 2.6 Acceptance criteria (Purchases)
- AC-PU-1: The page lists all items in groups for the chosen Group-by (Country default). The choice persists per device.
- AC-PU-2: Each row shows #, kind icon, title, Optional / "In the plan total" chips, sub-line, https link, Who pill, party price (or "Price to come"), per-person `ceil5000(price/pax)`, and the date chips.
- AC-PU-3: Buy-by and free-cancel chips turn amber when unpaid and due within 7 days or overdue.
- AC-PU-4: Ticking Paid immediately moves the row into the group's "N booked · sum" fold, updates the "n of N paid" count and the Paid-so-far tile, and is visible to other members after reload.
- AC-PU-5: An item with a charged amount is shown as booked even if unticked. When booked, the Paid cell shows the exact charged amount and the variance label against plan.
- AC-PU-6: Group totals exclude optional items and use the charged amount for ticked items, else the plan.
- AC-PU-7: The tiles compute as in §2.4. The Cash tile is per person and only counts unticked cash items.
- AC-PU-8: Due-day grouping yields Overdue → This week → dated groups ("in N days") → No date → Paid.
- AC-PU-9: Fully booked groups sink below groups with open items (except in Due day). Numbering is continuous.
- AC-PU-10: "Notes" / "Message" disclosure expands. Copy puts the message on the clipboard and shows "Copied" for about 1.6 s.
- AC-PU-11: A failed tick is retried on the next load. A past trip disables ticks.
- AC-PU-12 (ours, beyond parity): members with edit rights can create, edit and delete items and groups. "charged" is editable by an admin and stamped with who/when.

---

## 3. CHECKLIST page (prep tasks + packing)

### 3.1 Layout & visual design
- Header addition [V]: the trip header gains a fact "**Checklist N open**".
- **Laptop toolbar** [V]: **Prep | Packing** segment, then OWNER (All, P1 with a colour dot, P2) and STATUS (All, Open, Done), then "n of N done".
- **Countdown row** [V]: a red→pink gradient card ("**N** days to departure · 🕒 <first trip day, long date>"). Before day one it reads "Today departure day"; during the trip "Day k of N"; after the trip it is hidden. Then 3 stat cards: DUE THIS WEEK (amber number, "within 7 days"), OVERDUE (red, "past the deadline" / "nothing late"), OPEN ("of N tasks"). The stats respect the Owner filter [V].
- **List** [V]: month headings "NOVEMBER 2026 · 5 open", then a white card list. Each row has 4 small boxes followed by the text:
  - a calendar chip (month abbreviation over the day; red header when late, amber when soon, a distinct style for the default "before the flight" date);
  - an owner box (coloured name; split two-tone initials for "either"/"both"; empty for no owner);
  - a status box, which is the checkbox: "?" on amber = To decide, ✓ green = Done, a clock = Waiting, ✓-circle = Confirmed by a review, an empty square = To do;
  - a days box ("5d late" red, "6d", "Today", "–").
  Then the title, with review icons (✓/✗/note, plus a disc if the other person left a note), and a grey brief line, then a chevron. Done rows go into a final "Done · n" group.
- **Item modal** [V]: chips PREPARATION / TO DECIDE / OVERDUE / DONE, the title, and a two-column facts table: Date ("Preparation, before departure"), Who, Deadline ("<long date> · overdue"), Type, Price (local amount plus base, "no cost" / "not yet priced", an "estimate" tag), To decide, Done, Details (bullets), Note, Map link. Then **Your review** (tinted with the viewer's colour, name pill): **Confirm** and **Reject** toggles, the textarea "Your comment for replanning" (max 4000), **Save**, and "or Control/Command + Enter", plus an "Addressed in <round>" badge. Then the other person's review ("Review by P1 · Confirmed · date" plus their note). A booked row shows a green "Booked and paid" box (amount, how and where bought, "Free cancellation to …") instead of the review [I].
- **Phone** [V]: tabs Checklist | Purchases | Packing; a segment **Open n | Mine n | All n**; a summary card (gradient band "N days to departure · <first flight day> · <flight code> at <time>", then figures Open "n of N", Next due, Overdue in red). Groups: "Overdue · 4 open", weekly "Due by <Sunday>", "Before the flight", "No deadline". Rows: a round ring checkbox, the title, and "<Owner> · by Fri 20 Nov · **5 days late**" (red). A Done fold at the end, open by default on "All".
- **Packing** [V]: a progress head ("0 of 2 packed · 2 left", per-person dots "P1 0 · P2 0", and a thin stacked meter coloured per packer). A laptop add row: "Add an item" pill input, Category (datalist of existing categories), Qty (1–99), owner select (Shared / each person), **Add**. Then category sections ("CLOTHES 0 of 2") with rows: a square tick that, when packed, fills with the packer's initial in their colour, the label, "×qty", an owner pill (or "Shared"), and an edit icon. Laptop filters: **All n | Mine n | Shared n | Left n**. Phone filters: **Left | Mine | All**, round ticks, "×4 · Shared" meta, and the add row below the list.
- **Packing edit dialog** [V]: Item, Category, Quantity, a "Who packs it" segment (Shared / P1 / P2), **Save**, **Delete** → an inline confirm "Delete "<item>" from the list for everyone?" with **Delete** / **Keep it**.

### 3.2 Feature list
- [V] Prep tasks from the trip plan with an owner, deadline, type, price, details and brief; done ticks shared by everyone.
- [V] Owner and status filters. [V] Countdown and stats. [V] Month grouping (laptop) and week grouping (phone). [V] Overdue and soon highlighting.
- [V] Per-item review (Confirm / Reject plus comment) feeding the planner's replanning, with the other member's review visible.
- [V] Collaborative packing list: add, edit, delete, tick by person, categories, quantity, owner/shared, filters, progress per person.
- [I] Offline: ticks, reviews and packing changes are queued locally and synced. Packing re-fetches when the tab becomes visible (the other person's ticks).
- [I] Task text (title, note, deadline) is planner-authored trip data. Only ticks, reviews and packing are user-writable on this page.

### 3.3 Interactions & endpoints [I unless V]
- Done tick: `POST done {key:"prep|<plain title>", done, by}`. The row moves to the Done group immediately and focus moves to the neighbouring row. Same queue rules as Purchases. A legacy index key is migrated once.
- Review: clicking Confirm or Reject toggles the status (clicking the active one clears it) and saves at once. Save, Ctrl/Cmd+Enter, or closing with unsaved text saves the note. A save identical to the last one is skipped. `POST feedback {key, date, title, status:"confirmed"|"rejected"|null, note, by}` → `{ok, entry:{by:{<name>:{status,note,updated,addressed}}}}`. Offline: stored locally, with "Saved in this browser only: it is sent on your next visit". An error reverts the UI ("Not saved: …. The card is back to your last saved review"). `GET feedback.json`.
- Packing: `GET packing.json → {items[]}`. `POST packing {action:create|edit|delete, id(uuid), category, label, qty, owner|null, sort, by}`. `POST packing-tick {id, packed:bool, by}` → `{ok, entry}`. New items get `sort = max+1`. An edit is sent only if a field changed. All changes go through an ordered local queue, laid over the server list. 400/404/409 drop the change with a toast "Not saved: …" (a 404 on delete counts as success). Network/429/5xx keep it ("1 change waits on this device"). Read-only if the trip is past, there is no viewer, or the viewer is not a member.
- Validation (packing) [V]: the label is required (trimmed, max 200), category max 60, qty an integer 1–99, owner Shared or a member.
- Who may edit: any member can tick any task, tick or edit or delete any packing item (including others'), and review as themselves only.

### 3.4 Business logic [I; V where noted]
- Note parsing: the note is split on " · ". The first segment gives the **owner** if its first word is a member name (two names → "both") or the word "either" or "both". The segment matching `by D Mon YYYY` gives the **due date**. The rest is the brief. With no due date, the due date is **the day before the trip's first day**, flagged "Before the flight".
- `dd = due − today` (days, home TZ). `over = !done && dd < 0`. Desktop "soon" means `0 ≤ dd ≤ 6`. Labels: "Due today", "1 day remaining", "N days late"; short forms "Nd" / "Nd late" / "Today" [V].
- Sort by due date (no date last), then by data order. Laptop: open rows grouped by month of the due date, done rows in a final group. Phone: Overdue, then weekly groups Mon–Sun keyed by Sunday ("Due by <Sunday>"), with the departure week up to the eve as "Before the flight", then No deadline.
- Owner filter: an item matches a person if the owner is that person, "either" or "both" [V: the count changes when a member is picked]. "Mine" on the phone uses the same rule.
- Status precedence: done > waiting (row status) > confirmed (either person's review) > to decide (`flag2`) > to do.
- Countdown: `n = first day − today`. n > 1 → "n days to departure"; n = 1 → "1 day"; 0 → "Today"; during the trip → "Day (1−n) of N". The phone also shows the first flight's date, code and time.
- Phone "Next due" = the earliest due date ≥ today among open items in scope.
- Packing counts: all, mine (own + shared), shared, left (`!packed_by`), packed, by[packer]. Meter width per person = by[p]/all. Categories appear in the order of their first item (items sorted by `sort`, then label). An empty category shows as "Other".

### 3.5 Data fields
- **Prep row** (trip data): `a (title), t (type: visa|tour|flight|hotel|transport|activity|resto|other), p (base price; null = not priced, 0 = no cost), det ("·" bullets), note ("Owner · by D Mon YYYY · rest"), brief, flag2 (to decide), status ("waiting"), est{amt,cur,placeholder}, paid{vnd}, maps, was (previous version text)` [V keys].
- **Done**: `done["prep|<title>"] = {done, by, updated}`. **Review**: `feedback[key] = {date, title, by:{<member>:{status, note, updated, addressed}}}`.
- **Packing item**: `id, category, label, qty, owner(null=Shared), packed_by, packed_at, sort, created_by, updated`.

### 3.6 Acceptance criteria (Checklist)
- AC-CL-1: Prep tasks show sorted by deadline. A task without a deadline is due the day before departure and labelled "Before the flight".
- AC-CL-2: Each row shows the deadline chip, owner, status box, the days left or late (red when late, amber within 7 days), the title and the brief.
- AC-CL-3: Ticking a task marks it done for every member (persisted), moves it to the "Done · n" group, and updates the counts, the header "n open" and the stats.
- AC-CL-4: The Owner filter (All / each member) includes "either" / "both" tasks for every member. The Status filter offers All / Open / Done. The count reads "x of y done" for the filtered owner.
- AC-CL-5: The countdown shows days to departure (or "Today" / "Day k of N" during the trip). Due this week, Overdue and Open follow the Owner filter.
- AC-CL-6: The status icon follows the precedence done > waiting > confirmed > to decide > to do.
- AC-CL-7: The item modal shows all facts. A member can Confirm or Reject (toggle) and comment. The review saves per member. The other member's review is shown read-only. Booked items show a booked box instead.
- AC-CL-8: Phone: Open / Mine / All segment with counts, a summary card (countdown, Open, Next due, Overdue), weekly due groups, and a Done fold.
- AC-CL-9: Packing: add an item (label required, qty 1–99, category optional with suggestions, owner Shared or a member). It appears at once for me and for others on reload.
- AC-CL-10: Tapping a packing tick records `packed_by = me` (my initial and colour) and tapping again clears it. Progress "x of y packed · z left", per-person counts and the meter update.
- AC-CL-11: Packing filters: All / Mine (own + shared) / Shared / Left (laptop); Left / Mine / All (phone). Empty states: "Everything is packed." / "Nothing here with this filter."
- AC-CL-12: Edit an item (label, category, qty, owner). Delete requires the inline confirmation "from the list for everyone".
- AC-CL-13: Offline packing, tick and review changes are queued, shown as pending ("n changes wait on this device"), and sent in order later. Server rejections show a toast and are dropped.
- AC-CL-14: Past trips are read-only (no ticks, no reviews, no packing edits).

---

## 4. Cross-page notes, gaps & recommendations for our build
- One shared **done store** (`key → {done, by, updated}`) serves Purchases (`buy|<id>`), Checklist (`prep|<title>`) and the Board [I]. Keying by title means a renamed task loses its tick, so ours should key by stable ids.
- Base currency is hard-coded to one currency in the reference app [I]. Ours should keep a per-trip `base_currency` and keep the 5,000 "at-a-glance" rounding configurable per currency (or drop it).
- The server is authoritative for share maths. The client mirrors it exactly for the live preview [I]. Ours should put the algorithm in one shared module used by both, with fixture tests for rounding, fee and remainder cases (§1.4 examples).
- Identity is a per-device "You are <member>" binding, not a login [I] (the header agent covers this). Ours should use real accounts with roles (owner/editor/viewer) and enforce permissions server-side. The reference app has no ownership checks on edit or delete [I].
- Soft delete plus an append-only log with before/after snapshots is the audit model [V keys]. Ours should keep it and could add "restore from History" [U in reference].
- Purchases and prep content are authored outside the UI (trip data) [I]. Ours needs CRUD forms for items, groups and tasks (owner, due, type, price, details), with the same derived views.
- Offline queues use three separate localStorage keys (money, done, packing, plus a feedback cache) [I]. Ours should use one outbox with per-op idempotency (client UUIDs) and the same rejected-vs-retry rule (4xx drop, network/429/5xx retry).
- Receipts are stored inline as base64 [I]. Ours should use object storage with signed URLs, keeping the client-side downscale and EXIF strip.
- Accessibility seen [V/I]: segmented controls use `aria-pressed`, dialogs are `<dialog>` with labelled titles, checkboxes carry descriptive `aria-label`s ("Paid: <item>", "Done: <task> (<status>)"), live regions announce counts, and focus is restored after a tick or dialog close.
- Not verified live (writes blocked): actual POST responses, server-side validation messages, conflict (409) behaviour, receipt upload, settlement delete, packing create/tick persistence [U].
