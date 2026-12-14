// Generic trip-scoped row helpers with optimistic concurrency + change logging. All helpers are async (ADR-0007).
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

async function getRow(db, table, tripId, id) {
  return decode(table, await db.get(`SELECT * FROM ${q(table)} WHERE id = ? AND trip_id = ?`, id, tripId));
}

async function listRows(db, table, tripId, { where = '', params = [], order = 'position, created_at' } = {}) {
  const soft = META[table]?.soft;
  const sql = `SELECT * FROM ${q(table)} WHERE trip_id = ?${soft ? ' AND deleted_at IS NULL' : ''}${where ? ' AND ' + where : ''} ORDER BY ${order}`;
  return (await db.all(sql, tripId, ...params)).map((r) => decode(table, r));
}

/** ctx = { db, trip, user, person } (from tripAccess). Returns the inserted row. */
async function insertRow(ctx, table, data) {
  const { db, trip, user } = ctx;
  const t = now();
  const row = encode(table, { id: data.id || newId(), trip_id: trip.id, ...data, created_at: t, updated_at: t, created_by: user.id, updated_by: user.id });
  const known = await columns(db, table);
  const cols = Object.keys(row).filter((c) => known.has(c));
  return db.tx(async () => {
    await db.run(`INSERT INTO ${q(table)} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map((c) => row[c]));
    const after = await getRow(db, table, trip.id, row.id);
    await recordChange(ctx, { entity: META[table]?.entity || table, entityId: after.id, action: 'create', label: label(table, after), before: null, after });
    return after;
  });
}

/** Optimistic update. patch = validated fields. Throws 404 / 409. */
async function updateRow(ctx, table, id, version, patch) {
  const { db, trip, user } = ctx;
  const known = await columns(db, table);
  return db.tx(async () => {
    const before = await getRow(db, table, trip.id, id);
    if (!before || (META[table]?.soft && before.deleted_at)) throw err.notFound();
    if (before.version !== version) throw err.conflict('Người khác vừa sửa mục này. Hãy xem bản mới nhất rồi thử lại.', { current: before });
    const data = encode(table, { ...patch, updated_at: now(), updated_by: user.id });
    const cols = Object.keys(data).filter((c) => known.has(c) && !['id', 'trip_id', 'version', 'created_at', 'created_by'].includes(c));
    const r = await db.run(`UPDATE ${q(table)} SET ${cols.map((c) => `${c} = ?`).join(', ')}, version = version + 1 WHERE id = ? AND trip_id = ? AND version = ?`, ...cols.map((c) => data[c]), id, trip.id, version);
    if (r.changes !== 1) throw err.conflict('Người khác vừa sửa mục này.', { current: await getRow(db, table, trip.id, id) });
    const after = await getRow(db, table, trip.id, id);
    await recordChange(ctx, { entity: META[table]?.entity || table, entityId: id, action: 'update', label: label(table, after), before, after });
    return after;
  });
}

/** Delete (soft when the table has deleted_at). Returns the removed row. */
async function deleteRow(ctx, table, id, version) {
  const { db, trip, user } = ctx;
  return db.tx(async () => {
    const before = await getRow(db, table, trip.id, id);
    if (!before || (META[table]?.soft && before.deleted_at)) throw err.notFound();
    if (before.version !== version) throw err.conflict('Người khác vừa sửa mục này.', { current: before });
    if (META[table]?.soft) {
      await db.run(`UPDATE ${q(table)} SET deleted_at = ?, deleted_by = ?, version = version + 1 WHERE id = ? AND trip_id = ?`, now(), user.id, id, trip.id);
    } else {
      await db.run(`DELETE FROM ${q(table)} WHERE id = ? AND trip_id = ?`, id, trip.id);
      // Reviews of a hard-deleted target are orphans (ids are random, so target_id alone is unambiguous).
      await db.run('DELETE FROM feedback WHERE trip_id = ? AND target_id = ?', trip.id, id);
    }
    await recordChange(ctx, { entity: META[table]?.entity || table, entityId: id, action: 'delete', label: label(table, before), before, after: null });
    return before;
  });
}

/** Undo a soft delete. */
async function restoreRow(ctx, table, id) {
  const { db, trip } = ctx;
  return db.tx(async () => {
    const before = await getRow(db, table, trip.id, id);
    if (!before || !before.deleted_at) throw err.notFound();
    await db.run(`UPDATE ${q(table)} SET deleted_at = NULL, deleted_by = NULL, version = version + 1 WHERE id = ? AND trip_id = ?`, id, trip.id);
    const after = await getRow(db, table, trip.id, id);
    await recordChange(ctx, { entity: META[table]?.entity || table, entityId: id, action: 'restore', label: label(table, after), before, after });
    return after;
  });
}

/** Reorder: ids in their new order → position 1..n (no version check; ordering is last-writer-wins). */
async function reorder(ctx, table, ids, extraWhere = '', extraParams = []) {
  const { db, trip } = ctx;
  await db.tx(async () => {
    for (const [i, id] of ids.entries()) await db.run(`UPDATE ${q(table)} SET position = ? WHERE id = ? AND trip_id = ?${extraWhere ? ' AND ' + extraWhere : ''}`, i + 1, id, trip.id, ...extraParams);
    await bumpRevision(ctx);
  });
}

async function bumpRevision({ db, trip }) {
  await db.run('UPDATE trips SET revision = revision + 1, updated_at = ? WHERE id = ?', now(), trip.id);
}

// Column names per table (information_schema), cached per process: the schema only changes with migrations.
const colCache = new Map();
async function columns(db, table) {
  let s = colCache.get(table);
  if (!s) {
    s = new Set((await db.all('SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ?', q(table))).map((c) => c.column_name));
    colCache.set(table, s);
  }
  return s;
}
const label = (table, row) => String((META[table]?.label || ((r) => r.title || r.name || r.id))(row) || '').slice(0, 200);

/** Next position at the end of a list. */
async function nextPosition(db, table, tripId, where = '', params = []) {
  const r = await db.get(`SELECT COALESCE(MAX(position), 0) + 1 AS p FROM ${q(table)} WHERE trip_id = ?${where ? ' AND ' + where : ''}`, tripId, ...params);
  return r.p;
}

module.exports = { defineTable, META, decode, encode, getRow, listRows, insertRow, updateRow, deleteRow, restoreRow, reorder, bumpRevision, nextPosition, now };
