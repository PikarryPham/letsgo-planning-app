-- 005 board: tri-state "done" tick for plan items (AC-BO-13).
-- A booked row counts as done unless someone explicitly unticked it, so the server needs to tell
-- "never ticked" from "unticked". done_set = 1 once anyone ticked or unticked the row; until then the
-- effective done value is derived from booked / paid (see server/routes/timeline.js → item()).
ALTER TABLE items ADD COLUMN done_set INTEGER NOT NULL DEFAULT 0;
