-- Stays: "Pick this instead" (AC-ST-11), owned by the stays module.
-- One row per person per city section while that person's pick is active. The pick itself is also a
-- 'confirmed' feedback row on the option; prev_* keep the person's review of the option from before the pick
-- so "Undo pick" can restore it exactly (had_review = 0 → there was no review, undo deletes the feedback row).
-- Rows go away on undo, when the person changes their review of the option to anything but Confirm, when the
-- option becomes the chosen stay (by consensus or by an editor), and by FK cascade (option/section/person deleted).
CREATE TABLE stay_picks (
  id          TEXT PRIMARY KEY,
  trip_id     TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  section_id  TEXT NOT NULL REFERENCES stay_sections(id) ON DELETE CASCADE,
  option_id   TEXT NOT NULL REFERENCES stay_options(id) ON DELETE CASCADE,
  person_id   TEXT NOT NULL REFERENCES trip_people(id) ON DELETE CASCADE,
  instead_of  TEXT,                            -- option id that was chosen when the pick was made (informational)
  had_review  INTEGER NOT NULL DEFAULT 0,
  prev_status TEXT,
  prev_note   TEXT,
  created_at  TEXT NOT NULL,
  UNIQUE (section_id, person_id)
);
CREATE INDEX stay_picks_option ON stay_picks(trip_id, option_id);
