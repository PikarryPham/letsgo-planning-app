# ADR-0006 — Offline: client write queue (outbox) + server idempotency keys

- Status: Accepted · 2026-11-26 (supersedes the "online only" note in ADR-0003)
- Product-owner decisions (2026-11-26): (1) queue writes only, no offline page reading; (2) the queue is per user on the
  device and is cleared, after a warning, on sign-out; (3) a queued write the server rejects is dropped with
  "Not saved: <reason>" — it never overwrites someone else's newer change.

## Context
The reference keeps reviews, ticks, packing and expenses that fail to save and re-sends them later (AC-FR-19, AC-MO-15,
AC-CL-13, AC-PU-11). Our writes are versioned (ADR-0003), so a blind replay could clobber or duplicate data.

## Decision
1. **Client outbox** (`web/js/core/outbox.js`): FIFO in `localStorage` under `tp-outbox-v1:<userId>`, entries carry trip id,
   method, path, body, label. Opt-in per call: `api.post|put|patch|del(path, body, { queue: { label, meta } })` resolves
   `{ queued: true }` on a network failure / 5xx / 429 so the view renders optimistically ("Waiting to send").
   Flushed strictly in order on load, on `online`, and after any successful request; stops at the first network failure.
2. **Rejections**: any other 4xx (including 409 version conflict and 404 deleted target) drops the entry and shows
   "Not saved: <reason>" once. Ticks and reviews are absolute values, so replaying them is safe; versioned edits replay
   with the version they were made against and therefore fail closed on conflict.
3. **Idempotency**: queued writes send `Idempotency-Key`; `server/lib/idempotency.js` (table `idempotency_keys`,
   migration 003) stores the 2xx answer per user + key for 7 days, so a retry after a lost response returns the stored
   answer instead of creating a duplicate expense or a false 409.
4. **Sign-out / session end**: pending entries trigger a confirm dialog; on confirm the user's queue is deleted.

## Consequences
- Pages still need a connection to open; settlements, receipts, CRUD of tasks/purchases/stays are online only.
- Header totals ignore queued changes until they are sent.
- One stuck entry (repeated 5xx) holds back the entries behind it until it is sent or discarded from the outbox sheet.
- Picks on Stays are online only (they go through their own endpoint).
