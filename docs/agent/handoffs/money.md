# Hand-off: Money module (shared expense tracker)

## Files (all owned by the money module; nothing else touched)
| File | What |
|---|---|
| `web/js/shared/money.js` | PURE ES module: currency-aware `round`, `splitExpense` (§1.4 formulas), `validateExpense` (ordered §1.3 messages), `splitStatus`, `computeBalances`, `settleUp` (greedy), `groupExpenses`, `perPerson`, `glance`, `fxChoice`/`fxWhy`, `describeChange` (History lines). Server `require()`s it (Node ≥22 require(esm)); the view imports it for the live preview. |
| `server/routes/money.js` | All money endpoints (below). Server is authoritative: recomputes fee, base and every share. |
| `web/js/views/money.js` | Money page: Expenses / Balances / History tabs, detail modal, add/edit sheet, settle-up sheet, receipts. |
| `web/css/money.css` | Page styles (tokens only; dark mode via base tokens; container queries for the row). |
| `tests/unit/money.test.js` | 24 unit tests (all §1.4 worked examples, invariants, rounding, balances, settle-up, grouping, history lines). |
| `tests/api/money.test.js` | 11 API tests (CRUD, recompute, validation order, roles, isolation, 409, settlements, receipts, history). |

No migration was needed (schema in `002_features.sql` is used as is).

## Endpoints
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/api/trips/:id/money` | viewer+ | `{ base_currency, expenses:[{…, shares[], link_label, created_by_name, updated_by_name}], settlements[], balances:{currency, people:[{person_id, paid, share, settled, net, status}], transfers:[{from,to,amount}], counts, expense_count}, log:[{id, at, by, entity, entity_id, action, label, before, after}], deleted:[{id,title,version,deleted_at}] }` (contract shape + `deleted`, `base_currency`). Log = last 1000 `changes` rows for entity expense/settlement/receipt. |
| POST | `/api/trips/:id/expenses` | editor | Body: `title, note, category, amount, currency, fx_source(base|plan|manual), fx_rate_to_base, fee_type, fee_value, fee_shared, paid_by, split_method, shares:[{person_id, included, value}], spent_on, spent_at, link_type, link_id`. Client-sent computed amounts are ignored. |
| PATCH | `/api/trips/:id/expenses/:expenseId` | editor | `version` required → 409 `{current}` (with shares) when stale. Partial body merged with the stored record (stored ticks/weights reused when `shares` is absent), then recomputed. |
| DELETE | `/api/trips/:id/expenses/:expenseId` | editor | `{version}`; soft delete (deleted_at/by). |
| POST | `/api/trips/:id/expenses/:expenseId/restore` | editor | Undo a soft delete (404 if not deleted). |
| GET | `/api/trips/:id/expenses/:expenseId/receipt` | viewer+ | Bytes with stored Content-Type, `Cache-Control: no-store`; non-members 404. |
| POST | `/api/trips/:id/expenses/:expenseId/receipt` | editor | `{mime, b64}`; mime ∈ jpeg/png/webp, magic bytes must match, decoded ≤ 450 KB (413), body ≤ 700 KB (413 via Content-Length pre-check). Upsert; sets `has_receipt` (does not bump the expense version); logged as entity `receipt` `{mime,size}`. |
| DELETE | `/api/trips/:id/expenses/:expenseId/receipt` | editor | Removes it, clears `has_receipt`, logged. |
| POST | `/api/trips/:id/settlements` | editor | `{from_person, to_person, amount, currency, fx_source, fx_rate_to_base, note, settled_on}`; base = round(amount·rate). |
| DELETE | `/api/trips/:id/settlements/:settlementId` | editor | `{version}`; soft delete. No edit (per reference). |

Rules enforced server-side: people (payer, shares, settlement from/to) must be `trip_people` of the same trip (400); `link_type ∈ item|stay_option|checklist|purchase` + `link_id` must exist in the same trip (fixed per-type SQL with `?` params, 400 otherwise); FX: base → 1/`base`; `plan` → the trip's `fx_rates` row (server value, frozen; edits keep the stored rate while the currency is unchanged); `manual` → client rate > 0; no plan rate and no manual rate → 400 "Type the rate". Writes use `repo.insertRow/updateRow/deleteRow/restoreRow` (change log + revision bump) inside `db.tx`, shares are written in the same transaction and attached to the logged before/after snapshots.

## Rounding & engine decisions
- `round(n, cur)`: half-up (away from zero), integer for zero-decimal currencies (VND, JPY, KRW, IDR, CLP, ISK, HUF, TWD — same set as `core/format.js`), 2 decimals otherwise.
- Invariants hold for every method: Σcomputed_amount = amount + fee, Σcomputed_base_amount = round((amount+fee)·rate); remainder → payer's share if non-zero else first non-zero share (trip people order).
- "Settled" threshold = half the smallest unit of the base (0.5 for VND as specified; 0.005 for USD/EUR so cents are not swallowed).
- At-a-glance (ceil to 5,000) only when the base is VND; otherwise exact formatting. "X each" when all non-zero shares are equal at-a-glance.

## Acceptance criteria
| AC | Status |
|---|---|
| MO-1 add sheet defaults | Met: payer = me (else first person), Equal, date/time = now (browser local), currency = main local currency on a trip day else base. *Trip-day TZ offset not applied (browser local time used).* |
| MO-2 ordered validation | Met (client + server, same function, same messages). |
| MO-3 invariants | Met (unit + API tests). |
| MO-4 / MO-5 / MO-6 | Met (worked examples, status lines "X left to assign / too much", "n % left / too much"; fee detail "Split like the expense" / "The payer's alone"). |
| MO-7 FX | Met for base/plan/manual; rate frozen and shown with its source. **Deferred: daily market rate feed** (no external data source; the core has plan rates only). |
| MO-8 list grouping/rows | Met (After/On/Before sections newest first, day sums, chips, link/"Not linked", fee/rate line, base + local amount, "X each" or per-person). |
| MO-9 / MO-10 balances + greedy settle | Met (Σnet = 0 tested; ≤ n−1 transfers; Settle up prefills from/to/exact amount). |
| MO-11 settlements foreign currency, delete only, "moves no money" | Met. |
| MO-12 history | Met: create/edit/delete/restore/settle/receipt rows, newest first, grouped by day, field diffs (Title, Amount, Paid by, Split, Fee, Date, Plan row, Note, else Share changes, else "No visible change"); Restore button on deleted expenses. |
| MO-13 confirm + soft delete | Met (+ Undo toast). |
| MO-14 receipts | Met: client canvas re-encode (white bg, long side ≤ 1600 px, JPEG q .85→.30 until ≤ 400 KB, EXIF stripped), uploaded after save, loaded only in the detail, `no-store`. |
| MO-15 offline queue | **Deferred** (as decided): offline saves show a clear error toast / inline error ("You are offline: … not saved"). |
| MO-16 no write controls for viewers | Met (role-based; verified in UI smoke). Past-trip read-only is not applied (editors may still record late settlements). |
| MO-17 linked expense replaces planned "paid" figure | **Deferred**: needs `server/domain/summary.js` (core) to read `expenses.link_type/link_id`; the link is stored and validated, ready for core to consume. |
| MO-18 phone layout | Met: balance card above list, full-width tab links (`?tab=`), floating "Add expense" above the bottom nav. |

Also not built: the hidden "Plan per person" strip (§1.2, optional in the reference).

## Known issues / notes for core
- The plan-row picker calls `/timeline`, `/stays`, `/checklist`, `/purchases`; missing modules produce 404s in the console (tolerated, group skipped).
- `core/http.readBody` destroys the socket when the limit is exceeded; the receipt route pre-checks `Content-Length` so oversize uploads get a clean 413.
- Observed while smoke-testing (frame, not money): the header breakdown section renders open, and a white bar overlays the hero route line.
- History shows up to the last 1000 money log rows (no paging).

## Tests (run 2026-11-26)
- `node --test tests/unit/money.test.js` → 24/24 pass.
- `TP_MODULES=money node --test tests/api/money.test.js` → 11/11 pass.
- `TP_MODULES=money node --test tests/unit/money.test.js tests/api/money.test.js tests/api/core.test.js` → 48/48 pass.
- `node scripts/lint.js` → ✓ lint ok (60 files).
- UI smoke (Edge headless via CDP, port 3103, `TP_MODULES=money`): 1440/768/390 px, light + dark, no horizontal overflow, no page errors; add (Shares→Percent with fee, percent error then save), edit (title + Treating), delete + Undo, settle-up sheet, viewer sees no write controls.
