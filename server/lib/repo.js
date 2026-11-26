// Generic trip-scoped row helpers with optimistic concurrency + change logging.
// Every feature module uses these instead of hand-writing UPDATE/DELETE, so the
// concurrency contract (docs/architecture/decisions/0003-concurrency.md) holds everywhere:
//   update/delete require the client's `version`; mismatch → 409 { current } ; success → version+1.
'use strict';
const { err } = require('./http');
const { newId } = require('./security');
const { recordChange } = require('./changes');

const now = () => new Date().toISOString();
const IDENT = /^[a-z_][a-z0-9_]*$/;
const q = (name) => { if (!IDENT.test(name)) throw new Error(`bad identifier ${name}`); return name; };

/** Table metadata registry: { table: { entity, json: [...cols], label: row => string, soft: bool } } */
const META = {};
function defineTable(table, meta) { META[q(table)] = { json: [], label: (r) => r.title || r.name || r.id, soft: false, ...meta }; }

function decode(table, row) {
  if (!row) return row;
  const m = META[table];
  if (m) for (const c of m.json) if (typeof row[c] === 'string') { try { row[c] = JSON.parse(row[c]); } catch { /* keep text */ } }
  for (const k of Object.keys(row)) if (/^(is_|has_)|_flag$|^done$|^placeholder$|^fee_shared$/.test(k) && (row[k] === 0 || row[k] === 1)) row[k] = !!row[k];
  return row;
}
function encode(table, data) {
  const m = META[table] || { json: [] };
  const out = {};
  for (const [k, v] of Object.entries(data)) {
    q(k);
    if (m.json.includes(k)) out[k] = v === null || v === undefined ? null : JSON.stringify(v);
    else if (typeof v === 'boolean') out[k] = v ? 1 : 0;
    else out[k] = v === undefined ? null : v;
  }
  return out;
}

function getRow(db, table, tripId, id) {
  return decode(table, db.get(`SELECT * FROM ${q(table)} WHERE id = ? AND trip_id = ?`, id, tripId));
}

function listRows(db, table, tripId, { where = '', params = [], order = 'position, created_at' } = {}) {
  const soft = META[table]?.soft;
  const sql = `SELECT * FROM ${q(table)} WHERE trip_id = ?${soft ? ' AND deleted_at IS NULL' : ''}${where ? ' AND ' + where : ''} ORDER BY ${order}`;
  return db.all(sql, tripId, ...params).map((r) => decode(table, r));
}

/** ctx = { db, trip, user, person } (from tripAccess). Returns the inserted row. */
function insertRow(ctx, table, data) {
  const { db, trip, user } = ctx;
  const t = now();
  const row = encode(table, { id: data.id || newId(), trip_id: trip.id, ...data, created_at: t, updated_at: t, created_by: user.id, updated_by: user.id });
  const cols = Object.keys(row).filter((c) => hasCol(db, table, c));
  return db.tx(() => {
    db.run(`INSERT INTO ${q(table)} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map((c) => row[c]));
    const after = getRow(db, table, trip.id, row.id);
    recordChange(ctx, { entity: META[table]?.entity || table, entityId: after.id, action: 'create', label: label(table, after), before: null, after });
    return after;
  });
}

/** Optimistic update. patch = validated fields. Throws 404 / 409. */
function updateRow(ctx, table, id, version, patch) {
  const { db, trip, user } = ctx;
  return db.tx(() => {
    const before = getRow(db, table, trip.id, id);
    if (!before || (META[table]?.soft && before.deleted_at)) throw err.notFound();
    if (before.version !== version) throw err.conflict('This was changed by someone else. Review the latest version and try again.', { current: before });
    const data = encode(table, { ...patch, updated_at: now(), updated_by: user.id });
    const cols = Object.keys(data).filter((c) => hasCol(db, table, c) && !['id', 'trip_id', 'version', 'created_at', 'created_by'].includes(c));
    const r = db.run(`UPDATE ${q(table)} SET ${cols.map((c) => `${c} = ?`).join(', ')}, version = version + 1 WHERE id = ? AND trip_id = ? AND version = ?`, ...cols.map((c) => data[c]), id, trip.id, version);
    if (r.changes !== 1) throw err.conflict('This was changed by someone else.', { current: getRow(db, table, trip.id, id) });
    const after = getRow(db, table, trip.id, id);
    recordChange(ctx, { entity: META[table]?.entity || table, entityId: id, action: 'update', label: label(table, after), before, after });
    return after;
  });
}

/** Delete (soft when the table has deleted_at). Returns the removed row. */
function deleteRow(ctx, table, id, version) {
  const { db, trip, user } = ctx;
  return db.tx(() => {
    const before = getRow(db, table, trip.id, id);
    if (!before || (META[table]?.soft && before.deleted_at)) throw err.notFound();
    if (before.version !== version) throw err.conflict('This was changed by someone else.', { current: before });
    if (META[table]?.soft) {
      db.run(`UPDATE ${q(table)} SET deleted_at = ?, deleted_by = ?, version = version + 1 WHERE id = ? AND trip_id = ?`, now(), user.id, id, trip.id);
    } else {
      db.run(`DELETE FROM ${q(table)} WHERE id = ? AND trip_id = ?`, id, trip.id);
      // Reviews of a hard-deleted target are orphans (ids are random, so target_id alone is unambiguous).
      db.run('DELETE FROM feedback WHERE trip_id = ? AND target_id = ?', trip.id, id);
    }
    recordChange(ctx, { entity: META[table]?.entity || table, entityId: id, action: 'delete', label: label(table, before), before, after: null });
    return before;
  });
}

/** Undo a soft delete. */
function restoreRow(ctx, table, id) {
  const { db, trip } = ctx;
  return db.tx(() => {
    const before = getRow(db, table, trip.id, id);
    if (!before || !before.deleted_at) throw err.notFound();
    db.run(`UPDATE ${q(table)} SET deleted_at = NULL, deleted_by = NULL, version = version + 1 WHERE id = ? AND trip_id = ?`, id, trip.id);
    const after = getRow(db, table, trip.id, id);
    recordChange(ctx, { entity: META[table]?.entity || table, entityId: id, action: 'restore', label: label(table, after), before, after });
    return after;
  });
}

/** Reorder: ids in their new order → position 1..n (no version check; ordering is last-writer-wins). */
function reorder(ctx, table, ids, extraWhere = '', extraParams = []) {
  const { db, trip } = ctx;
  db.tx(() => {
    ids.forEach((id, i) => db.run(`UPDATE ${q(table)} SET position = ? WHERE id = ? AND trip_id = ?${extraWhere ? ' AND ' + extraWhere : ''}`, i + 1, id, trip.id, ...extraParams));
    bumpRevision(ctx);
  });
}

function bumpRevision({ db, trip }) {
  db.run('UPDATE trips SET revision = revision + 1, updated_at = ? WHERE id = ?', now(), trip.id);
}

const colCache = new Map();
function hasCol(db, table, col) {
  let s = colCache.get(table);
  if (!s) { s = new Set(db.all(`PRAGMA table_info(${q(table)})`).map((c) => c.name)); colCache.set(table, s); }
  return s.has(col);
}
const label = (table, row) => String((META[table]?.label || ((r) => r.title || r.name || r.id))(row) || '').slice(0, 200);

/** Next position at the end of a list. */
function nextPosition(db, table, tripId, where = '', params = []) {
  const r = db.get(`SELECT COALESCE(MAX(position), 0) + 1 AS p FROM ${q(table)} WHERE trip_id = ?${where ? ' AND ' + where : ''}`, tripId, ...params);
  return r.p;
}

module.exports = { defineTable, META, decode, encode, getRow, listRows, insertRow, updateRow, deleteRow, restoreRow, reorder, bumpRevision, nextPosition, now };
