-- 003 idempotency: replay-safe writes for the client offline queue (outbox).
-- A write sent with an `Idempotency-Key` header is remembered per user; a replay of the same key returns the stored
-- answer instead of running the write again (no duplicate expense / packing item, no false 409 on a re-sent edit).
--   status 0 = in progress (row written before the handler runs); only 2xx answers are kept; rows expire after 7 days.
CREATE TABLE idempotency_keys (
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  idem_key   TEXT NOT NULL,
  method     TEXT NOT NULL,
  path       TEXT NOT NULL,
  status     INTEGER NOT NULL DEFAULT 0,
  body       TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, idem_key)
);
CREATE INDEX idempotency_keys_created ON idempotency_keys(created_at);
