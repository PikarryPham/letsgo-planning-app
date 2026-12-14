-- 002 features: timeline (days, items + alternatives), stays, checklist + packing, purchases, money.
-- Field mapping to the reference survey: docs/features/feature-inventory.md.

-- ---------------------------------------------------------------- timeline
CREATE TABLE days (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  date        TEXT NOT NULL,                  -- YYYY-MM-DD
  city        TEXT,
  place       TEXT,                           -- country / region label
  flag        TEXT,                           -- emoji or 2-letter country code
  tz_offset   INTEGER,                        -- minutes from UTC (e.g. 180 for UTC+3); NULL = home
  title       TEXT,                           -- optional theme of the day
  note        TEXT,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT,
  UNIQUE (trip_id, date)
);

-- One plan row ("item") of a day. Alternatives are items with parent_id set (same day).
CREATE TABLE items (
  id            TEXT PRIMARY KEY,
  trip_id       TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_id        TEXT NOT NULL REFERENCES days(id) ON DELETE CASCADE,
  parent_id     TEXT REFERENCES items(id) ON DELETE CASCADE,   -- alternative of …
  kind          TEXT NOT NULL DEFAULT 'activity'
                CHECK (kind IN ('flight','transport','hotel','resto','sight','activity','shopping','tour','visa','rest','other')),
  title         TEXT NOT NULL,                 -- inline markup allowed (**bold**, ==key==, [[to check]])
  short_title   TEXT,                          -- card heading
  sub           TEXT,                          -- one-line subtitle
  time_start    TEXT,                          -- HH:MM local
  duration      TEXT,                          -- free text "~2 h"
  time_fixed    INTEGER NOT NULL DEFAULT 0,    -- fixed time (can't move)
  is_action     INTEGER NOT NULL DEFAULT 0,    -- needs an action (book, call…)
  to_decide     INTEGER NOT NULL DEFAULT 0,    -- flagged for a decision
  core          INTEGER NOT NULL DEFAULT 0,    -- core step even if free
  price_pp      DOUBLE PRECISION,                          -- base currency per person; NULL = not priced, 0 = free
  est_amount    DOUBLE PRECISION,                          -- price in local currency
  est_currency  TEXT,
  est_placeholder INTEGER NOT NULL DEFAULT 0,  -- budget guess, not a real price
  paid_amount   DOUBLE PRECISION,                          -- actually paid (base, per person) — "booked/held"
  booked        INTEGER NOT NULL DEFAULT 0,
  done          INTEGER NOT NULL DEFAULT 0,    -- board tick
  done_by       TEXT, done_at TEXT,
  location      TEXT,                          -- "where"
  city          TEXT,
  map_url       TEXT,
  link          TEXT,
  image_url     TEXT,
  image_credit  TEXT,
  lat           DOUBLE PRECISION, lng DOUBLE PRECISION,
  detail        TEXT,                          -- long text; " · " separated bullets
  note          TEXT,
  brief         TEXT,
  tradeoff      TEXT,                          -- for alternatives: why choose it
  extra         TEXT,                          -- JSON: flight {code, airline, dep, arr, ticket, bags} etc.
  position      DOUBLE PRECISION NOT NULL DEFAULT 0,
  version       INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT
);
CREATE INDEX items_day ON items(trip_id, day_id, position);

-- ---------------------------------------------------------------- stays
CREATE TABLE stay_sections (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  city        TEXT NOT NULL,
  flag        TEXT,
  check_in    TEXT,                            -- first night (YYYY-MM-DD)
  check_out   TEXT,                            -- morning of departure
  notes       TEXT,                            -- JSON array of strings
  position    DOUBLE PRECISION NOT NULL DEFAULT 0,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT
);

CREATE TABLE stay_options (
  id            TEXT PRIMARY KEY,
  trip_id       TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  section_id    TEXT NOT NULL REFERENCES stay_sections(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'option' CHECK (status IN ('chosen','option','rejected')),
  price_total   DOUBLE PRECISION,                          -- whole stay, whole party, base currency
  price_local   DOUBLE PRECISION, price_currency TEXT,
  nights        INTEGER,
  room          TEXT,
  booked        INTEGER NOT NULL DEFAULT 0,
  pay_note      TEXT,
  cancel_policy TEXT,
  cancel_by     TEXT,
  channel       TEXT,                          -- where to book (Booking, Agoda, direct…)
  link          TEXT,
  map_url       TEXT,
  address       TEXT,
  breakfast     TEXT,                          -- included | extra | none | free text
  check_in_time TEXT, check_out_time TEXT,
  registration  TEXT,
  photos        TEXT,                          -- JSON [{url, credit}]
  ratings       TEXT,                          -- JSON [{source, score, count}]
  pros          TEXT, cons TEXT, near TEXT,    -- JSON string arrays
  walk          TEXT,                          -- JSON [{to, min}]
  amenities     TEXT,                          -- JSON {kitchen, lift, bed, bath, ac, quiet, …}
  note          TEXT,
  position      DOUBLE PRECISION NOT NULL DEFAULT 0,
  version       INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT
);
CREATE INDEX stay_options_section ON stay_options(section_id, position);

-- ---------------------------------------------------------------- checklist (prep tasks) + packing
CREATE TABLE checklist_items (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'other' CHECK (kind IN ('visa','tour','flight','hotel','transport','activity','resto','document','money','health','other')),
  owner_mode  TEXT NOT NULL DEFAULT 'none' CHECK (owner_mode IN ('none','person','either','both')),
  owner_person_id TEXT REFERENCES trip_people(id) ON DELETE SET NULL,
  due_date    TEXT,                            -- NULL → the day before departure
  status      TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','waiting')),
  to_decide   INTEGER NOT NULL DEFAULT 0,
  price       DOUBLE PRECISION,                            -- base; NULL = not priced, 0 = no cost
  est_amount  DOUBLE PRECISION, est_currency TEXT, est_placeholder INTEGER NOT NULL DEFAULT 0,
  in_total    INTEGER NOT NULL DEFAULT 1,      -- counts in the trip total per person
  detail      TEXT, note TEXT, brief TEXT, map_url TEXT,
  done        INTEGER NOT NULL DEFAULT 0, done_by TEXT, done_at TEXT,
  position    DOUBLE PRECISION NOT NULL DEFAULT 0,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT
);

CREATE TABLE packing_items (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  label       TEXT NOT NULL,
  category    TEXT,
  qty         INTEGER NOT NULL DEFAULT 1 CHECK (qty BETWEEN 1 AND 99),
  owner_person_id TEXT REFERENCES trip_people(id) ON DELETE SET NULL,  -- NULL = shared
  packed_by   TEXT REFERENCES trip_people(id) ON DELETE SET NULL,
  packed_at   TEXT,
  position    DOUBLE PRECISION NOT NULL DEFAULT 0,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT
);

-- ---------------------------------------------------------------- purchases (bookings to buy)
CREATE TABLE purchase_groups (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  label       TEXT NOT NULL,                   -- "Site · detail"
  via         TEXT,                            -- app | tours | official | online | shop | cash
  buyer_person_id TEXT REFERENCES trip_people(id) ON DELETE SET NULL,
  note        TEXT,
  position    DOUBLE PRECISION NOT NULL DEFAULT 0,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT
);

CREATE TABLE purchases (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  group_id    TEXT REFERENCES purchase_groups(id) ON DELETE SET NULL,
  title       TEXT NOT NULL,
  sub         TEXT,
  kind        TEXT NOT NULL DEFAULT 'other' CHECK (kind IN ('hotel','flight','train','tour','ticket','insurance','esim','cash','gear','other')),
  country     TEXT,
  link        TEXT,
  amount      DOUBLE PRECISION,                            -- planned price for the whole party (base)
  pax         INTEGER NOT NULL DEFAULT 1 CHECK (pax >= 1),
  who         TEXT,                            -- JSON array of person ids it is for (empty = group buyer)
  buy_by      TEXT, cancel_by TEXT,
  charged     DOUBLE PRECISION, charged_by TEXT, charged_at TEXT,   -- actual amount charged (base)
  detail      TEXT, message TEXT,
  optional    INTEGER NOT NULL DEFAULT 0,
  in_total    INTEGER NOT NULL DEFAULT 0,      -- also counted in the trip plan total
  done        INTEGER NOT NULL DEFAULT 0, done_by TEXT, done_at TEXT,
  position    DOUBLE PRECISION NOT NULL DEFAULT 0,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT
);

-- ---------------------------------------------------------------- money
CREATE TABLE expenses (
  id              TEXT PRIMARY KEY,
  trip_id         TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  note            TEXT,
  category        TEXT CHECK (category IN ('food','transport','activities','shopping','lodging','flights','other')),
  amount          DOUBLE PRECISION NOT NULL,                -- in `currency`, before fee
  currency        TEXT NOT NULL,
  fx_rate_to_base DOUBLE PRECISION NOT NULL DEFAULT 1,      -- frozen on the record
  fx_source       TEXT NOT NULL DEFAULT 'base' CHECK (fx_source IN ('base','plan','manual')),
  fx_rate_date    TEXT,
  fee_type        TEXT CHECK (fee_type IN ('percent','absolute')),
  fee_value       DOUBLE PRECISION,
  fee_amount      DOUBLE PRECISION NOT NULL DEFAULT 0,
  fee_shared      INTEGER NOT NULL DEFAULT 1,
  base_amount     DOUBLE PRECISION NOT NULL,                -- round((amount + fee) * rate)
  paid_by         TEXT NOT NULL REFERENCES trip_people(id),
  split_method    TEXT NOT NULL CHECK (split_method IN ('equal','personal','treating','ratio','exact','percentage')),
  spent_on        TEXT NOT NULL,                -- local date
  spent_at        TEXT,                         -- local time HH:MM
  link_type       TEXT CHECK (link_type IN ('item','stay_option','checklist','purchase')),
  link_id         TEXT,
  has_receipt     INTEGER NOT NULL DEFAULT 0,
  version         INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT,
  deleted_at TEXT, deleted_by TEXT
);
CREATE INDEX expenses_trip ON expenses(trip_id, spent_on);

CREATE TABLE expense_shares (
  expense_id      TEXT NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  person_id       TEXT NOT NULL REFERENCES trip_people(id),
  included        INTEGER NOT NULL DEFAULT 1,   -- personal ticks
  weight_or_value DOUBLE PRECISION,                         -- ratio weight | exact amount | percent
  computed_amount DOUBLE PRECISION NOT NULL,                -- in expense currency, fee-inclusive
  computed_base_amount DOUBLE PRECISION NOT NULL,
  PRIMARY KEY (expense_id, person_id)
);

CREATE TABLE receipts (
  expense_id  TEXT PRIMARY KEY REFERENCES expenses(id) ON DELETE CASCADE,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  mime        TEXT NOT NULL CHECK (mime IN ('image/jpeg','image/png','image/webp')),
  size        INTEGER NOT NULL,
  data        BYTEA NOT NULL,
  uploaded_by TEXT, uploaded_at TEXT NOT NULL
);

CREATE TABLE settlements (
  id              TEXT PRIMARY KEY,
  trip_id         TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  from_person     TEXT NOT NULL REFERENCES trip_people(id),
  to_person       TEXT NOT NULL REFERENCES trip_people(id),
  amount          DOUBLE PRECISION NOT NULL CHECK (amount > 0),
  currency        TEXT NOT NULL,
  fx_rate_to_base DOUBLE PRECISION NOT NULL DEFAULT 1,
  fx_source       TEXT NOT NULL DEFAULT 'base',
  base_amount     DOUBLE PRECISION NOT NULL,
  note            TEXT,
  settled_on      TEXT NOT NULL,
  version         INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT NOT NULL, updated_by TEXT,
  deleted_at TEXT, deleted_by TEXT,
  CHECK (from_person <> to_person)
);
