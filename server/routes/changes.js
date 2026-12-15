// Change history + published versions.
//   GET  /api/trips/:tripId/changes?before=<changeId>&limit=100   → { changes: [...], has_more }
//   GET  /api/trips/:tripId/versions                               → { versions: [{ …, rows_changed, cost_delta_pp, feedback: [...] }], unreleased: { count, rows_changed, cost_delta_pp } }
//   POST /api/trips/:tripId/versions { label?, summary }            (editor) publish everything since the last version
'use strict';
const { err, readJson, sendJson } = require('../lib/http');
const { clean } = require('../lib/validate');
const { newId } = require('../lib/security');
const { tripAccess } = require('../lib/access');
const { diff, costPerPerson } = require('../lib/changes');

const HIDDEN = new Set(['id', 'trip_id', 'position', 'created_at', 'created_by', 'updated_at', 'updated_by', 'version', 'deleted_at', 'deleted_by', 'password_hash', 'code_hash', 'revision', 'done_set']);

const rowDelta = (row) => (row.cost_pp_after !== null && row.cost_pp_before !== null ? Math.round(row.cost_pp_after - row.cost_pp_before) : 0);
const parse = (s) => (s ? JSON.parse(s) : null);
function visible(o) { if (!o) return null; const r = {}; for (const [k, v] of Object.entries(o)) if (!HIDDEN.has(k)) r[k] = v; return r; }

function present(row, names) {
  const before = parse(row.before_json);
  const after = parse(row.after_json);
  const fields = diff(before, after).filter((d) => !HIDDEN.has(d.field)).slice(0, 40);
  const cur = after || before || {};
  return {
    id: row.id, at: row.at, entity: row.entity, entity_id: row.entity_id, action: row.action, label: row.label,
    by: names.user.get(row.user_id) || null, by_person_id: row.person_id,
    fields: row.action === 'update' ? fields : [],
    snapshot: row.action === 'create' ? pick(after) : row.action === 'delete' ? pick(before) : null,
    before: visible(before), after: visible(after),
    date: row.entity === 'day' ? cur.date || null : names.day.get(cur.day_id) || null, // the row's day in the plan (date column)
    cost_pp_before: row.cost_pp_before, cost_pp_after: row.cost_pp_after,
    cost_delta_pp: rowDelta(row),
  };
}

/** Rows changed (distinct entities; a review that moved the cost counts as its target row), Σ cost delta, and the feedback quotes. */
function versionDetail(rows, people) {
  const keys = new Set();
  const quotes = new Map();
  let delta = 0;
  for (const r of rows) {
    const d = rowDelta(r);
    delta += d;
    if (r.entity !== 'feedback') { keys.add(`${r.entity}:${r.entity_id}`); continue; }
    const f = parse(r.after_json);
    if (!f) continue;
    if (d) keys.add(`${f.target_type}:${f.target_id}`);
    if (!f.status && !f.note) continue;
    const before = parse(r.before_json);
    if (before && before.status === f.status && before.note === f.note) continue; // e.g. only marked addressed
    quotes.set(f.id || r.entity_id, { person_id: f.person_id, by: people.get(f.person_id) || null, target: f.target_label || null, target_type: f.target_type, target_id: f.target_id, status: f.status || null, note: f.note || null, at: r.at });
  }
  return { rows_changed: keys.size, cost_delta_pp: delta, feedback: [...quotes.values()] };
}
// Short summary of a created/deleted row: a few meaningful fields.
const SNAP = ['title', 'name', 'label', 'date', 'city', 'kind', 'time_start', 'price_pp', 'price_total', 'amount', 'currency', 'status', 'note', 'rate_to_base'];
function pick(o) { if (!o) return null; const r = {}; for (const k of SNAP) if (o[k] !== undefined && o[k] !== null && o[k] !== '') r[k] = o[k]; return r; }

module.exports = function register(router, { db }) {
  const names = async (tripId) => ({
    user: new Map((await db.all('SELECT u.id, u.display_name FROM users u JOIN changes c ON c.user_id = u.id WHERE c.trip_id = ? GROUP BY u.id', tripId)).map((u) => [u.id, u.display_name])),
    day: new Map((await db.all('SELECT id, date FROM days WHERE trip_id = ?', tripId)).map((d) => [d.id, d.date])),
  });

  router.get('/api/trips/:tripId/changes', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    const limit = Math.min(500, Math.max(1, Number(req.query.get('limit')) || 100));
    const before = Number(req.query.get('before')) || Number.MAX_SAFE_INTEGER;
    const after = Number(req.query.get('after')) || 0;
    const rows = await db.all('SELECT * FROM changes WHERE trip_id = ? AND id < ? AND id > ? ORDER BY id DESC LIMIT ?', ctx.trip.id, before, after, limit + 1);
    const n = await names(ctx.trip.id);
    sendJson(res, 200, { changes: rows.slice(0, limit).map((r) => present(r, n)), has_more: rows.length > limit });
  });

  router.get('/api/trips/:tripId/versions', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    sendJson(res, 200, await versions(db, ctx.trip.id));
  });

  router.post('/api/trips/:tripId/versions', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const b = clean(await readJson(req), { label: { type: 'string', max: 20 }, summary: { type: 'string', required: true, max: 2000 } });
    const v = await db.tx(async () => {
      const last = (await db.get('SELECT MAX(id) AS id FROM changes WHERE trip_id = ?', ctx.trip.id)).id || 0;
      const prev = await db.get('SELECT last_change_id FROM trip_versions WHERE trip_id = ? ORDER BY last_change_id DESC LIMIT 1', ctx.trip.id);
      if (prev && prev.last_change_id >= last) throw err.conflict('Không có thay đổi nào từ phiên bản trước');
      const count = (await db.get('SELECT COUNT(*) AS n FROM trip_versions WHERE trip_id = ?', ctx.trip.id)).n;
      const label = b.label || `v${count + 1}`;
      if (await db.get('SELECT 1 FROM trip_versions WHERE trip_id = ? AND label = ?', ctx.trip.id, label)) throw err.conflict('Nhãn phiên bản này đã được dùng', { fields: { label: 'Đã được dùng' } });
      const id = newId();
      await db.run('INSERT INTO trip_versions (id, trip_id, label, summary, created_by, created_at, last_change_id, cost_pp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        id, ctx.trip.id, label, b.summary, ctx.user.id, new Date().toISOString(), last, await costPerPerson(db, ctx.trip.id));
      await db.run('UPDATE trips SET revision = revision + 1 WHERE id = ?', ctx.trip.id);
      return id;
    });
    sendJson(res, 201, { version_id: v, ...await versions(db, ctx.trip.id) });
  });
};

async function versions(db, tripId) {
  const rows = await db.all(`SELECT v.*, u.display_name AS by_name, m.role AS by_role FROM trip_versions v LEFT JOIN users u ON u.id = v.created_by
                       LEFT JOIN trip_members m ON m.trip_id = v.trip_id AND m.user_id = v.created_by
                       WHERE v.trip_id = ? ORDER BY v.last_change_id`, tripId);
  const people = new Map((await db.all('SELECT id, name FROM trip_people WHERE trip_id = ?', tripId)).map((p) => [p.id, p.name]));
  // Snapshots are only needed for reviews (quotes, the reviewed row); every other row needs just its key and cost.
  const all = await db.all(`SELECT id, at, entity, entity_id, cost_pp_before, cost_pp_after,
                              CASE WHEN entity = 'feedback' THEN before_json END AS before_json,
                              CASE WHEN entity = 'feedback' THEN after_json END AS after_json
                            FROM changes WHERE trip_id = ? ORDER BY id`, tripId);
  let at = 0; // `all` is ordered by id and versions by last_change_id: walk it once
  const range = (from, to) => { const out = []; while (at < all.length && all[at].id <= from) at++; while (at < all.length && all[at].id <= to) out.push(all[at++]); return out; };
  let prevLast = 0;
  const out = [];
  for (const v of rows) {
    const inV = range(prevLast, v.last_change_id);
    const count = inV.filter((c) => c.entity !== 'feedback').length;
    // AC-CH-4: the version's cost delta is the sum of the per-row deltas of its changes
    const r = { id: v.id, label: v.label, summary: v.summary, by: v.by_name, by_owner: v.by_role === 'owner', created_at: v.created_at, first_change_id: prevLast + 1, last_change_id: v.last_change_id, changes: count, reviews: inV.length - count, cost_pp: v.cost_pp, ...versionDetail(inV, people) };
    prevLast = v.last_change_id;
    out.unshift(r); // newest first
  }
  const rest = range(prevLast, Infinity);
  const now = await costPerPerson(db, tripId);
  const { rows_changed, cost_delta_pp } = versionDetail(rest, people);
  return { versions: out, unreleased: { count: rest.filter((c) => c.entity !== 'feedback').length, rows_changed, since_change_id: prevLast, cost_pp: now, cost_delta_pp } };
}
