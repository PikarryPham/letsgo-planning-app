# ADR-0003 — Concurrent editing: optimistic versions + revision polling + change log

- Status: Accepted · 2026-11-25

## Decision
1. **Optimistic concurrency per row.** Every mutable row has `version INTEGER`. Clients send the `version` they edited; the server updates `WHERE id=? AND trip_id=? AND version=?` and bumps it. Mismatch → **409** `{ error: { code: 'conflict', current: <latest row> } }`. The UI re-fills the form with `current` and asks the user to re-apply (no silent last-write-wins). Implemented once in `server/lib/repo.js` (`updateRow/deleteRow`).
2. **Exceptions (last-writer-wins by design)**: list ordering (`reorder`), "done" toggles and one's own feedback — idempotent, single-field, attributed.
3. **Near-real-time sync**: every mutation bumps `trips.revision` (inside the same transaction). Clients poll `GET /api/trips/:id/revision` every 12 s while the tab is visible and on focus; on change they reload the header + current page (`web/js/core/store.js`). No websockets → works behind any proxy; upgrade path = SSE on the same revision counter.
4. **Audit/change log**: `recordChange()` appends to `changes` (who, entity, action, before/after JSON, planned cost per person before/after). Powers the Changes page, money activity log and conflict forensics. Members can **publish a version** (`trip_versions`) that groups changes since the previous one.

## Consequences
- Deletes are versioned too (stale delete → 409).
- Expenses are soft-deleted (`deleted_at`) and restorable; other content is hard-deleted but recoverable from `changes.before_json`.
