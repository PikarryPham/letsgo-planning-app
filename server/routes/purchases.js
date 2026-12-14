// Purchases module: bookings to buy, grouped by site/channel (purchase_groups → purchases).
//   GET    /api/trips/:tripId/purchases                       → { groups, items }  (items.who = [person ids])  (viewer+)
//   POST   /api/trips/:tripId/purchase-groups                 group create                    (editor)
//   PATCH  /api/trips/:tripId/purchase-groups/:groupId        {…, version}                    (editor)
//   DELETE /api/trips/:tripId/purchase-groups/:groupId        {version}  items keep, group_id → NULL (editor)
//   POST   /api/trips/:tripId/purchases                       item create                     (editor)
//   PATCH  /api/trips/:tripId/purchases/:id                   {…, version}                    (editor)
//   DELETE /api/trips/:tripId/purchases/:id                   {version}                       (editor)
//   POST   /api/trips/:tripId/purchases/:id/done              {done}  no version (last-writer-wins) (editor)
//   POST   /api/trips/:tripId/purchases/:id/charged           {charged: number|null, version} (editor; stamps who/when)
// Past trips are read-only (AC-PU-11): every write answers 409 trip_ended once the end date is over (domain/trip-state.js).
// Amounts are in the trip's base currency; `amount` is the planned price for the whole party, `pax` how many it covers.
'use strict';
const { err, readJson, sendJson } = require('../lib/http');
const { clean, expectVersion } = require('../lib/validate');
const { tripAccess } = require('../lib/access');
const { assertTripOpen } = require('../domain/trip-state');
const { recordChange } = require('../lib/changes');
const repo = require('../lib/repo');

repo.defineTable('purchase_groups', { entity: 'purchase_group', label: (r) => r.label });
repo.defineTable('purchases', { entity: 'purchase', json: ['who'], label: (r) => r.title });

const VIA = ['app', 'tours', 'official', 'online', 'shop', 'cash'];
const KINDS = ['hotel', 'flight', 'train', 'tour', 'ticket', 'insurance', 'esim', 'cash', 'gear', 'other'];

const GROUP = {
  label: { type: 'string', required: true, max: 200 },
  via: { type: 'enum', values: VIA, nullable: true },
  buyer_person_id: { type: 'id', nullable: true },
  note: { type: 'string', max: 2000, nullable: true },
  position: { type: 'number', min: -1e9, max: 1e9 },
};

const ITEM = {
  title: { type: 'string', required: true, max: 300 },
  sub: { type: 'string', max: 300, nullable: true },
  kind: { type: 'enum', values: KINDS, default: 'other' },
  country: { type: 'string', max: 60, nullable: true },
  link: { type: 'string', max: 1000, nullable: true },
  amount: { type: 'number', min: 0, max: 1e13, nullable: true },
  pax: { type: 'int', min: 1, max: 99, default: 1 },
  who: { type: 'json', array: true, maxItems: 30, max: 3000, nullable: true },
  buy_by: { type: 'date', nullable: true },
  cancel_by: { type: 'date', nullable: true },
  detail: { type: 'string', max: 4000, nullable: true },
  message: { type: 'string', max: 2000, nullable: true },
  optional: { type: 'bool' },
  in_total: { type: 'bool' },
  group_id: { type: 'id', nullable: true },
  position: { type: 'number', min: -1e9, max: 1e9 },
};

const bad = (field, msg) => err.badRequest('Dữ liệu chưa hợp lệ', { fields: { [field]: msg } });
const personInTrip = async (db, tripId, id) => !!await db.get('SELECT 1 AS ok FROM trip_people WHERE id = ? AND trip_id = ?', id, tripId);

/** Decode the 0/1 flags repo.decode leaves alone, and always return `who` as an array. */
function decodeItem(row) {
  if (!row) return row;
  for (const c of ['optional', 'in_total']) if (row[c] === 0 || row[c] === 1) row[c] = !!row[c];
  if (!Array.isArray(row.who)) row.who = [];
  return row;
}

async function checkGroup(db, tripId, b) {
  if (b.buyer_person_id && !await personInTrip(db, tripId, b.buyer_person_id)) throw bad('buyer_person_id', 'Người này không thuộc chuyến đi');
  return b;
}

async function checkItem(db, tripId, b) {
  if (b.link && !/^https?:\/\//i.test(b.link)) throw bad('link', 'Dùng liên kết http(s)');
  if (b.group_id && !await db.get('SELECT 1 AS ok FROM purchase_groups WHERE id = ? AND trip_id = ?', b.group_id, tripId)) throw bad('group_id', 'Not a group of this trip');
  if (b.who !== undefined) {
    const list = b.who || [];
    if (!list.every((id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id))) throw bad('who', 'Phải là danh sách id người đi');
    const uniq = [...new Set(list)];
    for (const id of uniq) if (!await personInTrip(db, tripId, id)) throw bad('who', 'Mọi người được chọn phải thuộc chuyến đi này');
    b.who = uniq;
  }
  return b;
}

module.exports = function register(router, { db }) {
  const getItem = async (ctx, id) => {
    const row = await repo.getRow(db, 'purchases', ctx.trip.id, id);
    if (!row) throw err.notFound('Không tìm thấy mục mua');
    return row;
  };

  router.get('/api/trips/:tripId/purchases', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    sendJson(res, 200, {
      groups: await repo.listRows(db, 'purchase_groups', ctx.trip.id),
      items: (await repo.listRows(db, 'purchases', ctx.trip.id)).map(decodeItem),
    });
  });

  // ---- groups -------------------------------------------------------------
  router.post('/api/trips/:tripId/purchase-groups', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Mua trước');
    const b = await checkGroup(db, ctx.trip.id, clean(await readJson(req), GROUP));
    if (b.position === undefined) b.position = await repo.nextPosition(db, 'purchase_groups', ctx.trip.id);
    sendJson(res, 201, { group: await repo.insertRow(ctx, 'purchase_groups', b) });
  });

  router.patch('/api/trips/:tripId/purchase-groups/:groupId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Mua trước');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = await checkGroup(db, ctx.trip.id, clean(body, GROUP, { partial: true }));
    sendJson(res, 200, { group: await repo.updateRow(ctx, 'purchase_groups', req.params.groupId, version, b) });
  });

  router.delete('/api/trips/:tripId/purchase-groups/:groupId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Mua trước');
    const version = expectVersion(await readJson(req));
    // FK ON DELETE SET NULL keeps the group's items (they move to "Other").
    sendJson(res, 200, { group: await repo.deleteRow(ctx, 'purchase_groups', req.params.groupId, version) });
  });

  // ---- items --------------------------------------------------------------
  router.post('/api/trips/:tripId/purchases', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Mua trước');
    const b = await checkItem(db, ctx.trip.id, clean(await readJson(req), ITEM));
    if (b.who === undefined || b.who === null) b.who = [];
    if (b.optional === undefined) b.optional = false;
    if (b.in_total === undefined) b.in_total = false;
    if (b.position === undefined) b.position = await repo.nextPosition(db, 'purchases', ctx.trip.id);
    sendJson(res, 201, { item: decodeItem(await repo.insertRow(ctx, 'purchases', b)) });
  });

  router.patch('/api/trips/:tripId/purchases/:id', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Mua trước');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = await checkItem(db, ctx.trip.id, clean(body, ITEM, { partial: true }));
    if (b.who === null) b.who = [];
    sendJson(res, 200, { item: decodeItem(await repo.updateRow(ctx, 'purchases', req.params.id, version, b)) });
  });

  router.delete('/api/trips/:tripId/purchases/:id', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Mua trước');
    const version = expectVersion(await readJson(req));
    sendJson(res, 200, { item: decodeItem(await repo.deleteRow(ctx, 'purchases', req.params.id, version)) });
  });

  router.post('/api/trips/:tripId/purchases/:id/done', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Mua trước');
    const b = clean(await readJson(req), { done: { type: 'bool', required: true } });
    const item = await db.tx(async () => {
      const before = await getItem(ctx, req.params.id);
      if (before.done === b.done) return before;
      const t = repo.now();
      // Paid tick = last-writer-wins, no version bump (an open edit form stays valid; it never sends `done`).
      await db.run('UPDATE purchases SET done = ?, done_by = ?, done_at = ?, updated_at = ?, updated_by = ? WHERE id = ? AND trip_id = ?',
        b.done ? 1 : 0, b.done ? ctx.person?.id ?? null : null, b.done ? t : null, t, ctx.user.id, before.id, ctx.trip.id);
      const after = await repo.getRow(db, 'purchases', ctx.trip.id, before.id);
      await recordChange(ctx, { entity: 'purchase', entityId: before.id, action: 'update', label: after.title, before, after });
      return after;
    });
    sendJson(res, 200, { item: decodeItem(item) });
  });

  router.post('/api/trips/:tripId/purchases/:id/charged', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Mua trước');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = clean(body, { charged: { type: 'number', min: 0, max: 1e13, nullable: true } });
    if (!Object.prototype.hasOwnProperty.call(body, 'charged')) throw bad('charged', 'Cần nhập số tiền đã bị trừ (một số, hoặc null để xóa)');
    const set = b.charged !== null && b.charged !== undefined;
    const item = await repo.updateRow(ctx, 'purchases', req.params.id, version, {
      charged: set ? b.charged : null,
      charged_by: set ? ctx.person?.id ?? null : null,
      charged_at: set ? repo.now() : null,
    });
    sendJson(res, 200, { item: decodeItem(item) });
  });
};
