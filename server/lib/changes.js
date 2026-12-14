// Change log + trip revision. Every mutation inside a trip goes through recordChange()
// (repo.js calls it for you). It also snapshots the planned cost per person so the
// Changes page can show "cost delta per person" for each change and each version.
'use strict';

const costProviders = new Set(); // Set: registering twice (several apps in one test process) is harmless
/** Feature modules register an async function (db, tripId) → planned cost per person (base currency) contribution. */
function registerCostProvider(fn) { costProviders.add(fn); }

async function costPerPerson(db, tripId) {
  let total = 0;
  for (const fn of costProviders) total += Number(await fn(db, tripId)) || 0;
  return Math.round(total);
}

const SKIP_DIFF = new Set(['updated_at', 'updated_by', 'version', 'created_at', 'created_by', 'trip_id']);

/** Compact diff for display: [{ field, before, after }] (ignores bookkeeping columns). */
function diff(before, after) {
  const out = [];
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  for (const k of keys) {
    if (SKIP_DIFF.has(k)) continue;
    const a = before ? before[k] : undefined;
    const b = after ? after[k] : undefined;
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ field: k, before: a ?? null, after: b ?? null });
  }
  return out;
}

// Called AFTER the row was written, inside the same transaction: "before" cost = the
// after-cost of the previous logged change; "after" cost = recomputed now.
async function recordChange(ctx, { entity, entityId, action, label, before, after }) {
  const { db, trip, user, person } = ctx;
  const at = new Date().toISOString();
  const costBefore = await lastCost(db, trip.id);
  const costAfter = await costPerPerson(db, trip.id);
  await db.run(
    `INSERT INTO changes (trip_id, at, user_id, person_id, entity, entity_id, action, label, before_json, after_json, cost_pp_before, cost_pp_after)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    trip.id, at, user?.id ?? null, person?.id ?? null, entity, String(entityId), action, label ?? null,
    before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null, costBefore, costAfter,
  );
  await db.run('UPDATE trips SET revision = revision + 1, updated_at = ? WHERE id = ?', at, trip.id);
}

async function lastCost(db, tripId) {
  const r = await db.get('SELECT cost_pp_after FROM changes WHERE trip_id = ? ORDER BY id DESC LIMIT 1', tripId);
  return r ? r.cost_pp_after : costPerPerson(db, tripId);
}

module.exports = { recordChange, registerCostProvider, costPerPerson, diff };
