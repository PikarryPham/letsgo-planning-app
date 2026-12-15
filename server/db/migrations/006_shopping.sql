-- 006 shopping: the trip shopping list (Lists → Mua sắm) — things to buy during the trip, grouped by shop.
-- price is per unit in `currency` (NULL currency = the trip base currency); subtotals are per shop and currency.
-- bought_by = the trip person who ticked it as bought (NULL = not bought yet).
CREATE TABLE shopping_items (
  id            TEXT PRIMARY KEY,
  trip_id       TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  label         TEXT NOT NULL,
  shop          TEXT,                            -- shop / market name; NULL = "Chưa có cửa hàng"
  city          TEXT,
  qty           INTEGER NOT NULL DEFAULT 1 CHECK (qty BETWEEN 1 AND 999),
  price         DOUBLE PRECISION CHECK (price IS NULL OR price >= 0),
  currency      TEXT,
  for_person_id TEXT REFERENCES trip_people(id) ON DELETE SET NULL,   -- who it is for; NULL = everyone
  link          TEXT,
  note          TEXT,
  bought_by     TEXT REFERENCES trip_people(id) ON DELETE SET NULL,
  bought_at     TEXT,
  position      DOUBLE PRECISION NOT NULL DEFAULT 0,
  version       INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT
);
CREATE INDEX shopping_items_trip ON shopping_items(trip_id, position);
