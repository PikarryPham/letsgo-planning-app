-- 001 core: accounts, sessions, trips, people, membership, invites, change log, versions, feedback.
-- Conventions (docs/architecture/data-model.md):
--   * TEXT ids from newId() (random, non-enumerable); timestamps ISO-8601 UTC text.
--   * every trip-scoped table has trip_id → trips(id) ON DELETE CASCADE (data isolation + clean deletes).
--   * mutable rows carry `version` (optimistic concurrency; bumped on every update).

CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  display_name  TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,            -- sha256 of the cookie token; the raw token is never stored
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  last_seen   TEXT NOT NULL,
  user_agent  TEXT
);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE trips (
  id             TEXT PRIMARY KEY,
  title          TEXT NOT NULL,
  subtitle       TEXT,
  flag           TEXT,                      -- emoji shown before the title
  start_date     TEXT,
  end_date       TEXT,
  base_currency  TEXT NOT NULL DEFAULT 'VND',
  pax            INTEGER NOT NULL DEFAULT 1, -- travellers used for "per person" figures
  notes          TEXT,                      -- JSON array of page-level notes
  revision       INTEGER NOT NULL DEFAULT 1, -- bumped on ANY change inside the trip (client polling)
  version        INTEGER NOT NULL DEFAULT 1, -- optimistic concurrency for the trip row itself
  created_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  archived_at    TEXT
);

-- People travelling / sharing costs. May exist before anyone has an account; a member "claims" a person.
CREATE TABLE trip_people (
  id         TEXT PRIMARY KEY,
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  color      INTEGER NOT NULL DEFAULT 1,     -- palette slot 1..8
  user_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
  position   REAL NOT NULL DEFAULT 0,
  version    INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  UNIQUE (trip_id, name),
  UNIQUE (trip_id, user_id)
);

CREATE TABLE trip_members (
  trip_id    TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('owner','editor','viewer')),
  joined_at  TEXT NOT NULL,
  PRIMARY KEY (trip_id, user_id)
);
CREATE INDEX trip_members_user ON trip_members(user_id);

CREATE TABLE trip_invites (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  code_hash   TEXT NOT NULL UNIQUE,          -- sha256 of the invite code; raw code shown once to the creator
  code_hint   TEXT NOT NULL,                 -- last 4 chars, for the members list
  role        TEXT NOT NULL CHECK (role IN ('editor','viewer')),
  created_by  TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL,
  expires_at  TEXT,
  max_uses    INTEGER,
  uses        INTEGER NOT NULL DEFAULT 0,
  revoked_at  TEXT
);

-- Exchange rates: 1 unit of `currency` = rate_to_base units of trips.base_currency.
CREATE TABLE fx_rates (
  trip_id      TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  currency     TEXT NOT NULL,
  rate_to_base REAL NOT NULL CHECK (rate_to_base > 0),
  as_of        TEXT,
  source       TEXT,
  version      INTEGER NOT NULL DEFAULT 1,
  updated_at   TEXT NOT NULL,
  PRIMARY KEY (trip_id, currency)
);

-- Append-only audit/change log. Powers the Changes page, the Money activity log and conflict diagnostics.
CREATE TABLE changes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  at          TEXT NOT NULL,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  person_id   TEXT,                          -- acting person in the trip (if claimed)
  entity      TEXT NOT NULL,                 -- 'trip','day','item','stay_section','stay_option','expense',…
  entity_id   TEXT NOT NULL,
  action      TEXT NOT NULL CHECK (action IN ('create','update','delete','restore')),
  label       TEXT,                          -- human title of the entity at the time
  before_json TEXT,
  after_json  TEXT,
  cost_pp_before REAL,                       -- trip planned total per person before/after (base currency)
  cost_pp_after  REAL
);
CREATE INDEX changes_trip ON changes(trip_id, id);
CREATE INDEX changes_entity ON changes(trip_id, entity, entity_id);

-- A published version groups the changes since the previous one (v1, v2, … like a release).
CREATE TABLE trip_versions (
  id             TEXT PRIMARY KEY,
  trip_id        TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  label          TEXT NOT NULL,              -- e.g. "v3" or "v2.1"
  summary        TEXT,
  created_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at     TEXT NOT NULL,
  last_change_id INTEGER NOT NULL,           -- inclusive upper bound into changes.id
  cost_pp        REAL,                       -- planned total per person when published
  UNIQUE (trip_id, label)
);

-- Per-person feedback on any reviewable thing (timeline item, stay option, checklist item…).
CREATE TABLE feedback (
  id            TEXT PRIMARY KEY,
  trip_id       TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  target_type   TEXT NOT NULL,               -- 'item' | 'stay_option' | 'checklist' | 'purchase'
  target_id     TEXT NOT NULL,
  person_id     TEXT NOT NULL REFERENCES trip_people(id) ON DELETE CASCADE,
  status        TEXT CHECK (status IN ('confirmed','rejected')),
  note          TEXT,
  addressed_at  TEXT,                        -- set when an editor marks the note handled
  addressed_by  TEXT,
  version       INTEGER NOT NULL DEFAULT 1,
  updated_at    TEXT NOT NULL,
  UNIQUE (target_type, target_id, person_id)
);
CREATE INDEX feedback_trip ON feedback(trip_id, target_type, target_id);
