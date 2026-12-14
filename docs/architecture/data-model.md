# Data model

DDL (Postgres, ADR-0007) is the source of truth: `server/db/migrations/001_core.sql` (accounts, trips, sharing, log), `002_features.sql` (content),
`003_idempotency.sql` (offline replay), `004_stays.sql` (stay picks), `005_board.sql` (`items.done_set`).
This page explains relationships and invariants only.

```
users 1─* sessions
users *─* trips            via trip_members(role owner|editor|viewer)
trips 1─* trip_people      (travellers; user_id = member who claimed the person, unique per trip)
trips 1─* trip_invites     (sha256(code), role, expiry, max uses)
trips 1─* fx_rates         (1 CUR = rate_to_base × base_currency)
trips 1─* changes          (append-only log; cost_pp_before/after)   trips 1─* trip_versions (groups changes ≤ last_change_id)
trips 1─* feedback         (target_type item|stay_option|checklist|purchase|trip, target_id, person_id) — one row per person per target;
                           target_type 'trip' uses reserved keys (target_id 'board' = whole-board comment, never a status)
trips 1─* days 1─* items   (items.parent_id → alternative of another item of the same day)
trips 1─* stay_sections 1─* stay_options (status chosen|option|rejected; ≤1 chosen per section)
stay_sections 1─* stay_picks (≤1 active pick per person per section; prev_* = review before the pick, for Undo)
users 1─* idempotency_keys (user_id + Idempotency-Key → stored 2xx answer; 7-day expiry)
trips 1─* checklist_items, packing_items
trips 1─* purchase_groups 1─* purchases
trips 1─* expenses 1─* expense_shares (person_id) ; expenses 1─0..1 receipts ; trips 1─* settlements
```

## Invariants
- Every content row has `trip_id` (FK, `ON DELETE CASCADE`). Cross-row references (day_id, section_id, group_id, person ids, link_id) must point into the **same trip** — enforced in routes (a plain FK can't express it).
- `version` starts at 1, +1 on every update (optimistic concurrency, ADR-0003). `trips.revision` +1 on any change inside the trip.
- Money: Σ`expense_shares.computed_amount` = `amount + fee_amount`; Σ`computed_base_amount` = `base_amount` = round((amount+fee) × fx_rate_to_base). Rate frozen on the expense. Expenses/settlements soft-delete (`deleted_at`).
- Prices: `items.price_pp` is per person in base currency (NULL = unpriced, 0 = free). `stay_options.price_total` and `purchases.amount` are whole-party totals (÷ pax for per-person).
- Planned total per person (single rule, `server/domain/summary.js`): counted items + chosen stays ÷ trip pax + checklist `in_total` prices + purchases `in_total && !optional` ÷ item pax.
- People referenced by expenses can't be deleted (409); deleting a person deletes their reviews.
- Stay consensus: when every traveller with `user_id` has an active pick on the same option, it becomes the chosen stay
  (same effect as an editor "Choose"). Re-checked after picks, stay reviews and traveller link/unlink/delete (`onPeopleChanged`).
- `items.done`: once `done_set = 1` the stored tick wins; before that a booked/paid row counts as done (AC-BO-13).
- Secrets: only hashes of session tokens and invite codes are stored; passwords are scrypt hashes.

## Ownership by module
| Tables | Written by |
|---|---|
| users, sessions | `routes/auth.js` |
| trips, trip_people, trip_members, trip_invites, fx_rates | `routes/trips.js` |
| feedback | `routes/feedback.js` |
| changes, trip_versions | `lib/changes.js` (all writers), `routes/changes.js` (versions) |
| days, items | `routes/timeline.js` |
| stay_sections, stay_options, stay_picks | `routes/stays.js` |
| idempotency_keys | `lib/idempotency.js` (hook in `app.js`) |
| expenses, expense_shares, receipts, settlements | `routes/money.js` |
| checklist_items, packing_items | `routes/checklist.js` |
| purchase_groups, purchases | `routes/purchases.js` |
