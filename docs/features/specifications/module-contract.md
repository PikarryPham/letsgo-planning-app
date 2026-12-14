# Feature module contract (read before touching a feature module)

> DB access is async (ADR-0007): `await tripAccess(…)`, `await repo.*`, `await db.get/all/run`, `await db.tx(async () => …)`.
> Postgres SQL: INTEGER flags compared with `= 1`, `NULLS FIRST/LAST` where NULL order matters, qualify columns in upserts.

Every page of a trip is one **module** = server routes + client view + CSS + tests. Modules never edit
shared/core files; if you need a core change, describe it in your hand-off (`docs/agent/session-handoff.md`).

## File ownership

| Module | Server | Client | CSS | Tests |
|---|---|---|---|---|
| core (orchestrator) | `server/{app,index}.js`, `server/lib/*`, `server/db/**`, `server/routes/{auth,trips,feedback,summary,changes}.js`, `server/domain/summary.js` | `web/index.html`, `web/js/{main,frame}.js`, `web/js/core/*`, `web/js/shared/plan.js`, `web/js/components/review.js`, `web/js/views/{auth,trips,join,account,changes,settings}.js` | `base.css`, `frame.css`, `changes.css`, `settings.css` | `tests/helpers.js`, `tests/api/core.test.js`, `tests/e2e/*` |
| timeline | `server/routes/timeline.js` | `web/js/views/timeline.js`, `web/js/components/item-modal.js` | `timeline.css` | `tests/api/timeline.test.js` |
| board | — (reads the timeline API) | `web/js/views/board.js` | `board.css` | `tests/unit/board.test.js` (if pure helpers) |
| stays | `server/routes/stays.js` | `web/js/views/stays.js` | `stays.css` | `tests/api/stays.test.js` |
| money | `server/routes/money.js` | `web/js/shared/money.js`, `web/js/views/money.js` | `money.css` | `tests/unit/money.test.js`, `tests/api/money.test.js` |
| checklist + purchases | `server/routes/{checklist,purchases}.js` | `web/js/views/{checklist,purchases}.js` | `checklist.css`, `purchases.css` | `tests/api/{checklist,purchases}.test.js` |

The DB schema is **fixed** in `server/db/migrations/002_features.sql` (read it). Need a column? Add a new migration
`server/db/migrations/0NN_<module>_<what>.sql` (only ADD COLUMN / new table; never edit 001/002) and say so in the hand-off.

## Server pattern (`server/routes/<module>.js`)
```js
'use strict';
const { err, readJson, sendJson } = require('../lib/http');
const { clean, expectVersion } = require('../lib/validate');
const { tripAccess } = require('../lib/access');
const repo = require('../lib/repo');
repo.defineTable('items', { entity: 'item', json: ['extra'], label: (r) => r.title });   // once per table
module.exports = function register(router, { db }) {
  router.get('/api/trips/:tripId/<thing>', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId);            // viewer+ ; 404 for non-members
    sendJson(res, 200, { things: repo.listRows(db, 'things', ctx.trip.id) });
  });
  router.post('/api/trips/:tripId/<thing>', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId, 'editor');
    const b = clean(await readJson(req), SPEC);                     // whitelist + validate
    sendJson(res, 201, { thing: repo.insertRow(ctx, 'things', b) });   // logs change + bumps revision
  });
  router.patch('/api/trips/:tripId/<thing>/:id', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    sendJson(res, 200, { thing: repo.updateRow(ctx, 'things', req.params.id, expectVersion(body), clean(body, SPEC, { partial: true })) });
  });
  router.delete('/api/trips/:tripId/<thing>/:id', async (req, res) => { /* repo.deleteRow(ctx, table, id, expectVersion(body)) */ });
};
```
Rules: SQL uses `?` parameters only (lint enforces); every query filters `trip_id`; FKs to other rows (day_id, person ids, group_id…) must be checked to belong to the **same trip** before insert/update (400 otherwise); booleans are stored 0/1 and `repo.decode` returns them as booleans for columns named `done`, `booked`, `optional`, `in_total`, `core`, `time_fixed`, `is_action`, `to_decide`, `est_placeholder`, `fee_shared`, `has_receipt`, `included` (it decodes `is_/has_` prefixes, `done`, `placeholder`, `fee_shared` — for others decode yourself). JSON columns are declared in `defineTable(..., { json: [...] })`. Multi-row writes go in `db.tx(() => …)`. "Done"/tick toggles may skip the version check (last-writer-wins, ADR-0003) but must still `recordChange`.
Roles (ADR-0004): viewer = read + own review; editor/owner = all content writes.

## Client pattern (`web/js/views/<module>.js`)
```js
import { html, render, md, safeUrl } from '../core/html.js';   // html`` auto-escapes; NEVER assign innerHTML (lint)
import { api } from '../core/api.js';                          // api.get/post/patch/put/del('/trips/…') → JSON or throws ApiError{status, fields, current}
import { state, canEdit, isOwner, syncNow, tripPath, personName, personColor } from '../core/store.js';
import { openModal, confirmDialog, submitForm, formData, field, icon, toast, attempt, emptyState } from '../core/ui.js';
import { money, dateLong, dateShort, dateRange, dayName, plural, ago, todayISO, addDays, daysBetween } from '../core/format.js';
import { computePlan, stateChip, priceTier, tierThresholds } from '../shared/plan.js';
import { mountReview } from '../components/review.js';
export async function mount(el, ctx) {           // el = page container under the frame; ctx = { query, navigate, tripId }
  // fetch, render(el, html`<div class="page">…</div>`), wire events
  return { refresh: async () => {/* re-fetch + re-render, keep UI state (filters, open folds) */}, unmount() {} };
}
```
- `state.view` = `{ trip, role, me: {person_id, name}|null, people[{id,name,color,user_id}], members[], fx[{currency, rate_to_base}], latest_version }`; `state.summary` = header summary (`server/domain/summary.js`).
- After a successful write call `syncNow()` (reloads header totals and calls your `refresh`). Polling calls `refresh` when someone else changed the trip.
- Forms: `submitForm(form, data => api…)` handles 400 field errors + 409 conflicts (pass `onConflict(current)` to re-fill the form). Updates/deletes must send `version`.
- Page markup: wrap in `<div class="page">`; a sticky toolbar is `<div class="tools"><div class="toolbar">…</div></div>`; segmented controls `.seg > button[aria-pressed]`; modals via `openModal` (a `<dialog>`; full-screen sheet < 600 px).
- Hide write controls unless `canEdit()`. Show person names with `class="person pc-${personColor(id)}"`.
- Mobile < 760 px: bottom nav is fixed (64 px); layouts must not scroll horizontally except inside `overflow-x:auto` tables.
- Persist per-browser UI choices (filters, view mode) in localStorage key `tp-<module>-<what>` wrapped in try/catch.
- Use design tokens from `web/css/base.css` (`--panel`, `--line`, `--ink-2`, `--t-<kind>`/`--t-<kind>-bg`, `.type-tile.t-<kind>`, `.chip-*`, `.btn*`). Dark mode must work (never hard-code light colours).
- Inline markup in text fields (title, detail, note): render with `md()` (supports `**bold**`, `==key==`, `[[to check]]`, `[label](https://…)`). URLs from users go through `safeUrl()`.

## Shared APIs you can rely on (already implemented, tested)
- `GET /api/trips/:id` → trip view (above). `GET /api/trips/:id/summary` → `{ total_pp, paid_pp, breakdown{type,currency,country,city}, nights{entries,air,none}, days, checklist_open, fx }`.
- Reviews: `GET /api/trips/:id/feedback[?type=item|stay_option|checklist|purchase]` → `{ feedback:[{id,target_type,target_id,person_id,status,note,addressed_at,updated_at}] }`; `PUT /api/trips/:id/feedback/:type/:targetId {status?, note?}`; UI: `mountReview(el, { targetType, targetId, feedback, onSaved })`.
- `computePlan({ items, feedback, reviewers })` → `Map(id → { state, counted, booked, fixed, agreed, toDecide, onHold, confirmed[], rejected[], waiting[], pickedAlt, saving })`; reviewers = `state.view.people.filter(p => p.user_id).map(p => p.id)`.
- Breakdown column click in the header dispatches `window` event `tp:breakdown-filter` `{ view: 'type'|'currency'|'country'|'city', key|null }` (Timeline should filter by it).

## Timeline API (implemented by the timeline module; consumed by Board, Money link picker, Changes)
- `GET /api/trips/:id/timeline` → `{ days: [{ id, date, city, place, flag, tz_offset, title, note, version, items: [item…] }] }` — every trip day; items ordered by `position`, alternatives included (they have `parent_id`). Item = all columns of `items` with booleans decoded and `extra` parsed.
- `POST /api/trips/:id/days` `{date, city?, place?, flag?, tz_offset?, title?, note?}`; `PATCH/DELETE /api/trips/:id/days/:dayId` (version). `POST /api/trips/:id/days/generate` creates missing days for trip start..end.
- `POST /api/trips/:id/items` `{day_id, parent_id?, kind, title, …}`; `PATCH/DELETE /api/trips/:id/items/:itemId` (version); `POST /api/trips/:id/items/:itemId/done` `{done: bool}` (no version); `POST /api/trips/:id/days/:dayId/reorder` `{ids:[…]}`; `POST /api/trips/:id/items/:itemId/move` `{day_id, version}`.

## Definition of Done (per module)
1. API: every endpoint role-checked, validated, trip-scoped, versioned; tests for happy path, validation (400), roles (viewer 403), isolation (other trip's ids → 404/400) and conflict (409) — run `npm test`.
2. `npm run lint` passes (syntax, no innerHTML, no interpolated SQL, no secrets).
3. UI works at 1440 px, 768 px and 390 px, light + dark; empty states; viewer sees no write controls.
4. The relevant acceptance criteria in `docs/features/reference/*.md` are met or explicitly listed as deferred in your hand-off with a reason.
5. Hand-off: write `docs/agent/handoffs/<module>.md` (files, endpoints, ACs met/deferred with reason, known issues, test results). Do not edit other docs.

## Working in parallel with other module agents
- Other agents edit other modules in the same working tree at the same time. Touch only your files.
- A half-written file of another module can break the whole server, so run your tests with only your module loaded:
  `TP_MODULES=<module> node --test tests/api/<module>.test.js` (PowerShell: `$env:TP_MODULES='<module>'; node --test …`). Core modules always load.
- Lint your files: `node scripts/lint.js` (reports all files; fix only yours).
- Do not start long-running servers on port 3000; tests use ephemeral ports. For a manual UI check run `PORT=31xx PGLITE_DIR=var/<module>-dev TP_MODULES=<module> node server/index.js` on your own port.

## Read APIs other modules may consume (shapes are binding)
- Stays: `GET /api/trips/:id/stays` → `{ sections: [{ id, city, flag, check_in, check_out, notes[], position, version, options: [{ …all stay_options columns, JSON parsed, booleans decoded }] }] }` (sections ordered by check_in, options by position). At most one option per section has `status = 'chosen'` (choosing one demotes the previous chosen to `option`).
- Checklist: `GET /api/trips/:id/checklist` → `{ items: [checklist_items…], packing: [packing_items…] }`.
- Purchases: `GET /api/trips/:id/purchases` → `{ groups: [purchase_groups…], items: [purchases… with who parsed to an array] }`.
- Money: `GET /api/trips/:id/money` → `{ expenses: [{…, shares:[…]}], settlements: [...], balances: {...}, log: [...] }`.
Consumers must tolerate a module being absent (catch the 404 and degrade).
