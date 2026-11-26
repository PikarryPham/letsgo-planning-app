# Hand-off: iteration 2 — offline write queue (outbox) + phone frame

Scope as decided by the owner: a **write queue only** (no service worker, no offline page reading). Queued writes:
reviews, checklist done ticks, packing ticks and packing adds, expense create / edit / delete / restore, purchase done
ticks and charged amounts. Board/Timeline done ticks are left to the Board agent; the API opt-in below is ready for them.

## What was built
- **`web/js/core/outbox.js`** is a pure FIFO factory: `createOutbox({ storage, send, isOnline })`.
  - Storage and network are injected, so it runs in Node tests.
  - Entries look like `{ id, userId, tripId, method, path, body, label, meta, createdAt, attempts, lastError }`.
  - Each user has one localStorage key, `tp-outbox-v1:<userId>`. Every entry also carries the trip id taken from the path.
  - Every storage access is wrapped in try/catch. If storage fails, the queue falls back to memory (`outbox.degraded`), and the sheet then warns that changes are lost when the tab closes.
  - `flush()` runs one flush at a time and sends entries strictly in order. Each response is handled like this:

    | Response | What happens to the entry |
    |---|---|
    | 2xx, or a status in `meta.okStatuses` | Sent: removed from the queue. |
    | Network error, 408, 425, 429 or 5xx | Kept, and the flush stops. |
    | 401 | Kept, and the flush stops (the user must sign in again). |
    | Any other 4xx, including 409 | Dropped, and a `dropped` event is emitted once with the server's reason. |

  - Events: `change`, `sent`, `dropped`, `flushed`.
- **`web/js/core/api.js`** stays backward compatible. The queue is opt-in through a third argument (see API changes below).
  - Every queued write carries an `Idempotency-Key` header equal to the entry id. The same key is used on every retry.
  - A write never overtakes older queued writes. If the queue is not empty, or the browser reports that it is offline, the write is queued straight away.
  - Any successful request triggers a background `flush()`.
  - The singleton `outbox` is exported from `api.js`.
- **`main.js`** handles when and how the queue is sent:
  - It sets the outbox user on every route and flushes once the user is known (on load).
  - It also flushes on the `online` event.
  - It listens to the `storage` event so the pill stays in sync across tabs.
  - A `dropped` event shows the toast "Not saved: <reason> (<label>)" once.
  - A `flushed` event with anything sent or dropped calls `syncNow()`, so views re-fetch and the overlays are recomputed. It also shows "n changes made offline were sent".
  - On `tp:signed-out` (session expired) with changes still pending, a confirm dialog says they will be lost unless the same person signs in again.
    - "Discard them" clears that user's queue.
    - Cancel keeps the queue, so it is sent after the same user signs in again.
- **`store.js`**:
  - `loadUser()` sets the outbox user.
  - `syncNow()` is now a no-op on a network failure (status 0); polling retries. Before, it raised an unhandled rejection when offline.
- **`frame.js` / `frame.css`**:
  - A pill "n changes wait on this device" in the page bar. On phone only the clock and the count are shown.
  - Tapping it opens a "Waiting to send" sheet listing each change: label, when it was saved, attempts and last error. The sheet has **Send now** and a per-entry **Discard** (with a confirm).
  - AC-FR-2 adds the `--bar-h` token: 50 px, or 52 px below 760 px. The phone layout and the `.chip-wait` class are described under AC-FR-2 below.
- **`account.js`**: Sign out first tries to send what waits.
  - If changes are still pending, a confirm dialog says "…not been sent yet… If you sign out now, they are lost". Cancel keeps you signed in.
  - After a successful logout, that user's queue is cleared.
  - Signing out while offline shows an error and keeps the queue.
- **`components/review.js`** is used by Timeline, Board, Stays and Checklist modals.
  - Saves are queued when the network fails, and the block shows "Saved in this browser only: it is sent on your next visit".
  - On mount, it lays my queued review saves over the server row.
  - A rejection shows "Not saved: <reason>. The card is back to your last saved review."
  - New optional `label` option.
- **Views**: each one lays the queued writes over the server data on every load or refresh. It never writes them into the server copy.
  - **Money**:
    - Queued add, edit, delete and restore appear at once. Each row gets a "Waiting to send" chip; an edit or delete gets "Edit / Delete waiting to send".
    - Balances are recomputed locally with the shared `computeBalances`.
    - A pending expense cannot be edited or deleted. Its detail shows a notice instead of the Edit and Delete buttons.
    - Undo of a delete that never left the device just removes the queued delete.
    - A receipt photo on a queued save is not uploaded; a toast says to add it once the expense is sent.
    - The sheet footer now reads "Saves offline too; a receipt needs a connection".
  - **Checklist**:
    - Done ticks, packing ticks and packing adds are queued and shown with a chip.
    - A pending packing item has no tick and no edit until it is sent.
    - The page shows a notice "n changes wait on this device".
  - **Purchases**:
    - Paid ticks and the charged amount are queued, and the Paid cell shows a chip.
    - A second charged edit while the first one is pending is refused with a toast, because it would be a version conflict.
- **Server**:
  - `server/lib/idempotency.js`, with `begin()` called in `server/app.js` after the route match.
  - Migration `003_idempotency.sql` adds the table `idempotency_keys`, keyed by `(user_id, idem_key)`, with `method`, `path`, `status` (0 = in progress), `body` and `created_at`.
  - Only 2xx answers are stored. A replay returns the stored status and body with the header `Idempotent-Replayed: true`.
  - A replay while the first request is still running gets 503, so it stays queued.
  - An in-progress row older than 60 s counts as abandoned, and the request runs again.
  - Reusing a key on another method or path gives 400 (`idempotency_mismatch`). A badly formed key gives 400.
  - Rows are purged after 7 days, at most once every 10 minutes. GET requests ignore the header.
  - Keys are per user, so they are never shared between users.
  - Besides preventing duplicate creates, this means a re-sent versioned PATCH or DELETE whose first answer was lost gets the stored 200 instead of a false 409.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| AC-FR-19: a failed network save is queued with a warning and re-sent on the next load; a server rejection reverts and shows the reason. | **Met** | Unit: *network failure → { queued: true }; next success flushes in order with the same key* · *5xx queues, 4xx throws for the caller to revert* · *flush sends strictly in order and stops at the first network failure*. Smoke: "after reload, still 4 waiting (flush on load failed)", then a reload while online sends everything. |
| AC-MO-15: offline saves are queued, shown at once with "Waiting to send", and sent in order; a rejected save shows "Not saved: <reason>" once and is dropped. | **Met** | API: *a replayed POST … creates one expense* · *a re-sent versioned edit … gets the stored 200, not a false 409*. Unit: *server rejections (4xx) are dropped once and reported*. Smoke: queued expense row with chip, balance recomputed (200,000 ₫), pending expense not editable, server then has exactly one expense, and "dropped write shows Not saved: … once". |
| AC-CL-13: offline packing, tick and review changes are queued, shown as pending ("n changes wait on this device"), and sent in order; rejections show a toast and are dropped. | **Met** | Smoke: offline done tick, review, packing tick and add all pending; pill shows 4; page notice reads "1 change waits on this device"; the server state is correct after the flush. API: *replayed ticks and reviews are absolute*. |
| AC-PU-11: a failed purchase tick is retried on the next load. | **Met** | Smoke: "purchase tick queued on network error", and the server has the tick after the reload. A deleted purchase's queued tick is dropped with "Not saved: Purchase not found (Paid: Museum)". |
| AC-FR-2: below 760 px the hero folds into a 52 px bar on scroll, place tabs stick under it, and the bottom bar stays visible. | **Met** | Smoke at 390 px, light and dark: bar height 52, `.scrolled` shows the title, `.tools` top is 52, bottom nav visible at the viewport bottom, no horizontal overflow. |

## Files changed / added (all owned)
- **Added**:
  - `web/js/core/outbox.js`
  - `server/lib/idempotency.js`
  - `server/db/migrations/003_idempotency.sql`
  - `tests/unit/outbox.test.js` (13 tests)
  - `tests/api/offline.test.js` (8 tests)
- **Changed**:
  - Core: `web/js/core/api.js`, `web/js/core/store.js`, `web/js/main.js`, `web/js/frame.js`, `web/css/frame.css`, `web/js/components/review.js`, `web/js/views/account.js`, `server/app.js`
  - Money: `web/js/views/money.js`, `web/css/money.css`
  - Checklist: `web/js/views/checklist.js`, `web/css/checklist.css`
  - Purchases: `web/js/views/purchases.js`, `web/css/purchases.css`
- `base.css` was not touched.

## API changes (client)
```js
import { api, outbox, isQueued } from '../core/api.js';
const r = await api.post(path, body, { queue: { label: 'Done: Visit Fushimi', meta: { kind: 'item-done', id, done } } });
// also api.patch / api.put / api.del (3rd arg) and api.send(method, path, body, { queue })
if (isQueued(r)) { /* keep the optimistic UI, mark it "Waiting to send" (r.entry = the outbox entry) */ }
else { /* r = normal server answer */ }
// a server rejection still throws ApiError → revert + toast(`Not saved: ${e.message}`)
outbox.pending(tripId, 'item-done')   // queued entries of one kind (meta.kind), in order → lay over server data on refresh
```
- `meta` is free-form. `meta.kind` is used by `outbox.pending()`; `meta.okStatuses: [404]` treats those statuses as success (used for expense delete).
- Without `{ queue }`, every call behaves exactly as before.
- **For the Board/Timeline agent**:
  - Wrap `POST /items/:id/done` with `{ queue: { label, meta: { kind: 'item-done', id, done } } }`.
  - On refresh, apply `outbox.pending(tripId, 'item-done')`.
  - Reviews in item modals are already queued by `review.js`.
  - Note that `onSaved` is **not** called for a queued review. The caller refreshes after the flush through `syncNow`.

## Recommended E2E checks (for `tests/e2e/run.js`)
A working script is at `C:\Users\SOPHIE~1\AppData\Local\Temp\claude\7a38f2f0af89d07d\0b3e4a62-0f91-4b49-8f6c-7c990c6f8ec1\scratchpad\ob-smoke.js` (39/39 checks pass, port 3197).

1. **Offline tick**: `ctx.setOffline(true)`, tick a checklist task. Expect `.cl-wait` and `[data-outbox] b` = 1. Then `setOffline(false)` and expect the pill to disappear and the server to show the task done.
2. **Network error with `navigator.onLine` true**: route every `/api/**` request except GET to `abort('internetdisconnected')`, tick a purchase, reload. Expect the pill still there. Unroute and reload: everything is sent, with no duplicate expense.
3. **Rejection**: queue a tick, delete the target through the API, go back online. Expect exactly one `.toast` starting with "Not saved:".
4. **Sign out with pending changes**: the confirm dialog appears, and after confirming, `localStorage['tp-outbox-v1:<userId>']` is null.
5. **390 px**: after scrolling, `.frame-bar` height is 52, `.frame-bar.scrolled .bar-trip` is visible, `.tools` top is 52, and the bottom nav is visible.
6. **Waiting to send sheet**: open it from the pill, then use Send now and Discard.

Pitfalls when automating:
- In this app, `page.waitForFunction(fn, null, { timeout })` fails under the CSP (`unsafe-eval`). Poll with `page.evaluate` instead.
- Checklist remembers the Prep/Packing segment in localStorage.
- A ticked purchase moves into the collapsed "booked" fold, so its chip is hidden; check the pill count instead.

## Known limitations
- Scope is writes only. A page cannot be opened or reloaded without a connection (no service worker, as decided).
- Settlements, task/purchase/group CRUD, packing edit/delete and receipts still need a connection. They show an offline error.
- Pending marks appear where the data is shown:
  - Pending rows are marked on the page that owns the data.
  - The header totals (summary) do not include queued changes until they are sent.
  - The checklist review icons in the list rows show only server reviews (the modal shows the pending review).
- A purchase ticked offline moves into the collapsed "booked" fold, where its chip is hidden. The pill shows the count.
- In the session-expired path (`tp:signed-out`), "Cancel" keeps the queue for the same user. It stays in this browser's storage, unreadable by other users of the app, until that user signs in again or discards it.
- Strict FIFO is per user, across trips. An entry stuck on a persistent 5xx blocks the later ones until it succeeds or is discarded from the sheet.
- Idempotency stores the 2xx answer after the handler commits. If the process crashes between the commit and storing the answer, a replay of a create could duplicate it. This window is very small.
- Two tabs flushing at once may both send the same entry. The idempotency key makes this harmless, but both tabs may show the same "Not saved" toast.

## Test results (2026-11-26)
- `TP_MODULES=money,checklist,purchases node --test tests/api/offline.test.js tests/unit/outbox.test.js tests/api/{money,checklist,purchases,core,reviews-changes}.test.js tests/unit/{money,web-core}.test.js` → 91/91 pass.
- `npm test` (whole tree, including the other agents' in-progress work at that moment) → 150/150 pass.
- `node scripts/lint.js` → ✓ lint ok.
- UI smoke (Edge over CDP, `TP_MODULES=money,checklist,purchases`): 39/39. It covers 390 px light and dark, plus 768 and 1440 px, with no overflow and no page or console errors.


## Iteration 2b fixes (parity review, 2026-11-26)

| # | AC | Change | Evidence |
|---|---|---|---|
| 1 | AC-FR-5, AC-FR-24 | `server/domain/summary.js`: with base currency VND, each counted row's planned per-person amount is rounded **up to 5,000 before summing** (items `price_pp`, chosen stay `price_total / pax`, checklist `price`, purchases `amount / pax`). `total_pp`, every breakdown column (type, currency, country, city) and the change-log cost deltas all use it, so header = breakdown TOTAL = Board footer. **Paid stays exact**; Remaining = Planned − Paid (per column and in total). Other base currencies are not rounded. `ceil5k` is exported (same rule as `glance()` in `format.js`, with a guard against float noise). | Unit *summary: VND rows round up to 5,000 one by one…* (`tests/unit/plan.test.js`); API *summary: header total = Σ per-row ceil 5,000 (AC-FR-5); cost deltas use the same rule* (`tests/api/reviews-changes.test.js`). Seed demo: total 22,735,000 ₫ = Σ type columns. |
| 2 | AC-MO-15 | Frame offline notice: when `navigator.onLine` is false at mount, or on the `offline` event, a strip under the page bar reads "**Offline, showing the last copy.** Changes you make are saved on this device and sent when the connection is back." A bar pill `[data-offline]` ("Offline, showing the last copy"; "Offline" on phone) stays visible while scrolled. Both are hidden on `online`. | Browser check at 1440 and 390 px: shown on offline, hidden on online; shown at once for a frame mounted while offline. |
| 3 | AC-FR-1 | The trip title, version and total slide into the bar from **760 px** (was 1100). At 760–1099 px the title is capped at 200 px; the tabs keep scrolling sideways. The bar height is unchanged. | 1440 and 768 px: `.frame-bar.scrolled .bar-trip` is displayed and the bar height is the same before and after the scroll. |
| 4 | AC-FR-2 | Phone frame (< 760 px), described below the table. | 390 px light and dark, all 8 pages: bar 52, bar + hero 195 px, 5 places, the expected place tabs and active place, no horizontal overflow. Checklist scrolled: place tabs top 52 and 44 px high, `.tools` top **96**. Money (no tabs): `.tools` top 52. The More sheet and the Today scroll work. |
| 5 | AC-MO-16, AC-CL-14, AC-PU-11 | Past-trip read-only rule, described below the table. | API: *past trip: every checklist and packing write answers 409 trip_ended…*, *past trip: purchases and group writes…*, *past trip: expense, receipt and settlement writes…*, *trip-state: a trip ends only once its end date is over everywhere (UTC−12)*. Browser: past trip → Money shows no Add or Settle, shows the notice, and a POST answers 409. |

### Item 4: phone frame (< 760 px)
- **Hero and bar**
  - The hero is compact: the title row with version and age, then one-line route, then one-line facts, then Total | Days | Checklist.
  - With the 52 px bar it is about 192 px tall (measured 195).
  - `--p` is set on `.frame` on scroll (0 → 1 over the hero height). It crossfades the bar from the hero colours to the panel; `.scrolled` shows flag, title and total.
  - The "You" pill and the theme pill are hidden on phone. A round "you" disc `.bar-disc` (initial in the person colour) links to Settings → You are.
- **Place tabs** `nav.place-tabs`
  - 44 px, equal width, sticky at `top: 52px` under the bar.
  - Plan pages show "Timeline | Board | Stays"; Lists pages show "Checklist | Purchases". Money, Changes and Settings have none.
  - `--bar-h` now means the height of the sticky frame chrome: 52, or 96 with place tabs, via `.frame.has-places`. `--bar-own` is the bar itself. `.tools` (and Stays' `.st-ph-head`, which uses `--bar-h`) stick under both.
  - The Checklist and Purchases pages dropped their own phone "Checklist | Purchases | Packing" seg (`.cl-lists`). Checklist shows Prep | Packing like on desktop.
- **Bottom bar** `.bottom-nav`: Today · Plan · Lists · Money · More. The active place sits on a tinted pill.
  - **Today** links to `/app/t/:id/timeline#today`. `main.js` fetches the days and scrolls to the day picked by `todayDay()` in `frame.js`:
    - while the trip runs: today's day;
    - before the trip: its first day;
    - no row for today: the next upcoming day;
    - after the trip: the first day.
  - **Plan** links to Timeline, **Lists** to Checklist, **Money** to Money.
  - **More** (`[data-more]`) opens a sheet `dialog.more-sheet`: Changes (latest version), Trip settings, You are <name>, Account, All trips, and a 3-way Auto / Light / Dark theme switch.
- Desktop is unchanged: the place tabs and disc are hidden at ≥ 760 px.

### Item 5: past-trip read-only rule
- **Ended** means `end_date < today`, exactly as the Checklist and Purchases pages already decide it (device-local date).
- **Server** (`server/domain/trip-state.js`, new): every write of Money (expenses, restore, receipts, settlements), Checklist (tasks, done, packing) and Purchases (groups, items, done, charged) answers **409 `trip_ended`**.
  - The message is "This trip is over, so <page> is read-only. To change it, an owner moves the end date in Trip settings."
  - The server cannot know the device timezone, so it refuses only once the end date is over everywhere (today in UTC−12). A write the page still offered is never refused.
  - Queued offline writes to an ended trip are dropped with "Not saved: This trip is over…" (4xx rule).
- **UI**: Money now hides Add, the FAB, Edit, Delete, Settle up, Record a payment, Delete payment and Restore on a past trip. It shows "This trip is over — money is read-only."
- **Reference**: AC-MO-16 and AC-CL-14 make past trips fully read-only, so nothing stays editable. **To fix data after a trip**, an owner moves the end date forward in Trip settings.
- ⚠ The reference's "past" is an explicit recap state; ours is date-based. Settling up after coming home therefore needs that end-date move. The owner should decide whether Money settlements should stay open after the end date (a one-line change in `assertTripOpen` calls).
- Reviews (feedback route) are not enforced server-side; that route is outside this module.

### Selector / E2E notes
- Unchanged: `.frame-bar` (height 52 on phone), `.bar-trip`, `.frame-bar.scrolled`, `.bottom-nav`, `.bn`, `[data-more]`, `[data-outbox]`, `[data-theme-btn]` (desktop), `.pill b` "You: …" (desktop).
- **Changed expectation**: at 390 px on a page with place tabs (Timeline, Board, Stays, Checklist, Purchases), `.tools` sticks at **96** (52 + 44), not 52. In `tests/e2e/iteration2.js` the phone check should expect `ph.tools === 52 + placeTabsHeight` (96), or measure on Money, where it is still 52.
- New: `.place-tabs` / `.place-tab`, `.bar-disc`, `.offline-note`, `[data-offline]`, `dialog.more-sheet`, `[data-set-theme]`, `.mo-past`.
- Removed: `.cl-lists`, the phone seg on Checklist and Purchases.
- The bottom bar has 5 items, so there is no `.bottom-nav a[href$="/account"]`. Account is in the More sheet. `signOutWithPending` already falls back to `goto('/app/account')`.

### For the other modules
- Timeline `jump()` offsets by `.tools` height + 60. On phone the sticky chrome is now 96 + tools, so a jumped-to day can sit about 36 px under the place tabs. Use `parseFloat(getComputedStyle(frame).getPropertyValue('--bar-h'))` (as `main.js` does).
- The Board footer must keep using `summary.total_pp` or per-row ceil to stay equal to the header.

### Files (2b)
- **Changed**:
  - Server: `server/domain/summary.js`, `server/routes/{money,checklist,purchases}.js`
  - Frontend: `web/js/frame.js`, `web/css/frame.css`, `web/js/main.js`, `web/js/core/ui.js` (icons: today, map, checks, offline)
  - Views: `web/js/views/{money,checklist,purchases}.js`, `web/css/{money,checklist}.css`
  - Tests: `tests/unit/{plan,web-core}.test.js`, `tests/api/{reviews-changes,money,checklist,purchases}.test.js`
- **Added**: `server/domain/trip-state.js`.
