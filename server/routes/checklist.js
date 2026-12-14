// Checklist module: preparation tasks (checklist_items) + the shared packing list (packing_items).
//   GET    /api/trips/:tripId/checklist                       → { items, packing }            (viewer+)
//   POST   /api/trips/:tripId/checklist                       task create                     (editor)
//   PATCH  /api/trips/:tripId/checklist/:itemId               task update {…, version}        (editor)
//   DELETE /api/trips/:tripId/checklist/:itemId               {version}                       (editor)
//   POST   /api/trips/:tripId/checklist/:itemId/done          {done}  no version, last-writer-wins (editor)
//   POST   /api/trips/:tripId/packing                         packing create                  (any member)
//   PATCH  /api/trips/:tripId/packing/:id                     {…, version}                    (any member)
//   DELETE /api/trips/:tripId/packing/:id                     {version}                       (any member)
//   POST   /api/trips/:tripId/packing/:id/tick                {packed}  needs a claimed person (any member)
// Past trips are read-only (AC-CL-14): every write answers 409 trip_ended once the end date is over (domain/trip-state.js).
// Packing is collaborative by design (reference §3.3: any member may add/edit/tick/delete), so its writes
// need only trip membership (viewer role) — still trip-scoped, validated and change-logged.
'use strict';
const { err, readJson, sendJson } = require('../lib/http');
const { clean, expectVersion } = require('../lib/validate');
const { tripAccess } = require('../lib/access');
const { assertTripOpen } = require('../domain/trip-state');
const { recordChange } = require('../lib/changes');
const repo = require('../lib/repo');

repo.defineTable('checklist_items', { entity: 'checklist', label: (r) => r.title });
repo.defineTable('packing_items', { entity: 'packing', label: (r) => r.label });

const KINDS = ['visa', 'tour', 'flight', 'hotel', 'transport', 'activity', 'resto', 'document', 'money', 'health', 'other'];
const OWNER_MODES = ['none', 'person', 'either', 'both'];
const MONEY = { type: 'number', min: 0, max: 1e13, nullable: true };

const TASK = {
  title: { type: 'string', required: true, max: 300 },
  kind: { type: 'enum', values: KINDS, default: 'other' },
  owner_mode: { type: 'enum', values: OWNER_MODES },
  owner_person_id: { type: 'id', nullable: true },
  due_date: { type: 'date', nullable: true },
  status: { type: 'enum', values: ['todo', 'waiting'], default: 'todo' },
  to_decide: { type: 'bool' },
  price: MONEY,
  est_amount: MONEY,
  est_currency: { type: 'string', max: 3, nullable: true },
  est_placeholder: { type: 'bool' },
  in_total: { type: 'bool' },
  detail: { type: 'string', max: 4000, nullable: true },
  note: { type: 'string', max: 2000, nullable: true },
  brief: { type: 'string', max: 500, nullable: true },
  map_url: { type: 'string', max: 1000, nullable: true },
  position: { type: 'number', min: -1e9, max: 1e9 },
};

const PACK = {
  label: { type: 'string', required: true, max: 200 },
  category: { type: 'string', max: 60, nullable: true },
  qty: { type: 'int', min: 1, max: 99, default: 1 },
  owner_person_id: { type: 'id', nullable: true },
  position: { type: 'number', min: -1e9, max: 1e9 },
};

const BOOL_COLS = ['to_decide', 'in_total', 'est_placeholder'];
const bad = (field, msg) => err.badRequest('Dữ liệu chưa hợp lệ', { fields: { [field]: msg } });

/** repo.decode handles `done`; decode the other 0/1 flags of checklist rows. */
function decodeTask(row) {
  if (!row) return row;
  for (const c of BOOL_COLS) if (row[c] === 0 || row[c] === 1) row[c] = !!row[c];
  return row;
}

async function personInTrip(db, tripId, personId) {
  return !!await db.get('SELECT 1 AS ok FROM trip_people WHERE id = ? AND trip_id = ?', personId, tripId);
}

/** Check URL + currency format and resolve owner_mode/owner_person_id against the merged (before+patch) row. */
async function checkTask(db, tripId, b, before = {}) {
  if (b.map_url && !/^https?:\/\//i.test(b.map_url)) throw bad('map_url', 'Dùng liên kết http(s)');
  if (b.est_currency !== undefined && b.est_currency !== null) {
    b.est_currency = b.est_currency.toUpperCase();
    if (!/^[A-Z]{3}$/.test(b.est_currency)) throw bad('est_currency', 'Dùng mã 3 chữ cái, ví dụ JPY');
  }
  const pid = b.owner_person_id !== undefined ? b.owner_person_id : before.owner_person_id ?? null;
  let mode = b.owner_mode !== undefined ? b.owner_mode : b.owner_person_id ? 'person' : before.owner_mode || 'none';
  if (b.owner_mode === undefined && b.owner_person_id === null && mode === 'person') mode = 'none';
  if (mode === 'person') {
    if (!pid) throw bad('owner_person_id', 'Chọn người phụ trách việc này');
    if (!await personInTrip(db, tripId, pid)) throw bad('owner_person_id', 'Người này không thuộc chuyến đi');
    b.owner_person_id = pid;
  } else {
    b.owner_person_id = null;
  }
  b.owner_mode = mode;
  return b;
}

async function checkPack(db, tripId, b) {
  if (b.owner_person_id && !await personInTrip(db, tripId, b.owner_person_id)) throw bad('owner_person_id', 'Người này không thuộc chuyến đi');
  return b;
}

module.exports = function register(router, { db }) {
  const listTasks = async (tripId) => (await repo.listRows(db, 'checklist_items', tripId, { order: "COALESCE(due_date, '9999-12-31'), position, created_at" })).map(decodeTask);

  router.get('/api/trips/:tripId/checklist', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    sendJson(res, 200, {
      items: await listTasks(ctx.trip.id),
      packing: await repo.listRows(db, 'packing_items', ctx.trip.id, { order: 'position, lower(label), created_at' }),
    });
  });

  // ---- prep tasks ---------------------------------------------------------
  router.post('/api/trips/:tripId/checklist', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chuẩn bị');
    const b = await checkTask(db, ctx.trip.id, clean(await readJson(req), TASK));
    if (b.position === undefined) b.position = await repo.nextPosition(db, 'checklist_items', ctx.trip.id);
    for (const c of ['to_decide', 'est_placeholder']) if (b[c] === undefined) b[c] = false;
    if (b.in_total === undefined) b.in_total = true;
    sendJson(res, 201, { item: decodeTask(await repo.insertRow(ctx, 'checklist_items', b)) });
  });

  router.patch('/api/trips/:tripId/checklist/:itemId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chuẩn bị');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = clean(body, TASK, { partial: true });
    const before = await repo.getRow(db, 'checklist_items', ctx.trip.id, req.params.itemId);
    if (!before) throw err.notFound('Không tìm thấy việc này');
    await checkTask(db, ctx.trip.id, b, before);
    sendJson(res, 200, { item: decodeTask(await repo.updateRow(ctx, 'checklist_items', before.id, version, b)) });
  });

  router.delete('/api/trips/:tripId/checklist/:itemId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chuẩn bị');
    const version = expectVersion(await readJson(req));
    sendJson(res, 200, { item: decodeTask(await repo.deleteRow(ctx, 'checklist_items', req.params.itemId, version)) });
  });

  router.post('/api/trips/:tripId/checklist/:itemId/done', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chuẩn bị');
    const b = clean(await readJson(req), { done: { type: 'bool', required: true } });
    const item = await db.tx(async () => {
      const before = await repo.getRow(db, 'checklist_items', ctx.trip.id, req.params.itemId);
      if (!before) throw err.notFound('Không tìm thấy việc này');
      if (before.done === b.done) return before;
      const t = repo.now();
      // Tick = last-writer-wins and does not bump `version` (an open edit form stays valid; it never sends `done`).
      await db.run('UPDATE checklist_items SET done = ?, done_by = ?, done_at = ?, updated_at = ?, updated_by = ? WHERE id = ? AND trip_id = ?',
        b.done ? 1 : 0, b.done ? ctx.person?.id ?? null : null, b.done ? t : null, t, ctx.user.id, before.id, ctx.trip.id);
      const after = await repo.getRow(db, 'checklist_items', ctx.trip.id, before.id);
      await recordChange(ctx, { entity: 'checklist', entityId: before.id, action: 'update', label: after.title, before, after });
      return after;
    });
    sendJson(res, 200, { item: decodeTask(item) });
  });

  // ---- packing ------------------------------------------------------------
  router.post('/api/trips/:tripId/packing', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'viewer');
    assertTripOpen(ctx, 'trang Chuẩn bị');
    const b = await checkPack(db, ctx.trip.id, clean(await readJson(req), PACK));
    if (b.position === undefined) b.position = await repo.nextPosition(db, 'packing_items', ctx.trip.id);
    sendJson(res, 201, { item: await repo.insertRow(ctx, 'packing_items', b) });
  });

  router.patch('/api/trips/:tripId/packing/:id', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'viewer');
    assertTripOpen(ctx, 'trang Chuẩn bị');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = await checkPack(db, ctx.trip.id, clean(body, PACK, { partial: true }));
    sendJson(res, 200, { item: await repo.updateRow(ctx, 'packing_items', req.params.id, version, b) });
  });

  router.delete('/api/trips/:tripId/packing/:id', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'viewer');
    assertTripOpen(ctx, 'trang Chuẩn bị');
    const version = expectVersion(await readJson(req));
    sendJson(res, 200, { item: await repo.deleteRow(ctx, 'packing_items', req.params.id, version) });
  });

  router.post('/api/trips/:tripId/packing/:id/tick', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'viewer');
    assertTripOpen(ctx, 'trang Chuẩn bị');
    const b = clean(await readJson(req), { packed: { type: 'bool', required: true } });
    if (!ctx.person) throw err.conflict('Hãy cho biết bạn là ai trong chuyến đi trước (Cài đặt → "Bạn là") để dấu tích hiện chữ cái đầu tên bạn.', { code_hint: 'no_person' });
    const item = await db.tx(async () => {
      const before = await repo.getRow(db, 'packing_items', ctx.trip.id, req.params.id);
      if (!before) throw err.notFound('Không tìm thấy món đồ này');
      if (!!before.packed_by === b.packed) return before;
      const t = repo.now();
      await db.run('UPDATE packing_items SET packed_by = ?, packed_at = ?, updated_at = ?, updated_by = ? WHERE id = ? AND trip_id = ?',
        b.packed ? ctx.person.id : null, b.packed ? t : null, t, ctx.user.id, before.id, ctx.trip.id);
      const after = await repo.getRow(db, 'packing_items', ctx.trip.id, before.id);
      await recordChange(ctx, { entity: 'packing', entityId: before.id, action: 'update', label: after.label, before, after });
      return after;
    });
    sendJson(res, 200, { item });
  });
};
