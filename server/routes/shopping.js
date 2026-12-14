// Shopping module: the trip shopping list (shopping_items, migration 006), shown under Lists → Mua sắm.
//   GET    /api/trips/:tripId/shopping                 → { items }                          (viewer+)
//   POST   /api/trips/:tripId/shopping                 create                               (editor)
//   PATCH  /api/trips/:tripId/shopping/:id             {…, version}                         (editor)
//   DELETE /api/trips/:tripId/shopping/:id             {version}                            (editor)
//   POST   /api/trips/:tripId/shopping/:id/bought      {bought}  needs a claimed person; no version, last-writer-wins (editor)
'use strict';
const { err, readJson, sendJson } = require('../lib/http');
const { clean, expectVersion, ID_RE } = require('../lib/validate');
const { tripAccess } = require('../lib/access');
const { recordChange } = require('../lib/changes');
const repo = require('../lib/repo');

repo.defineTable('shopping_items', { entity: 'shopping', label: (r) => r.label });

const ITEM = {
  label: { type: 'string', required: true, max: 200 },
  shop: { type: 'string', max: 120, nullable: true },
  city: { type: 'string', max: 80, nullable: true },
  qty: { type: 'int', min: 1, max: 999, default: 1 },
  price: { type: 'number', min: 0, max: 1e13, nullable: true },
  currency: { type: 'string', max: 3, nullable: true },
  for_person_id: { type: 'id', nullable: true },
  link: { type: 'string', max: 2000, nullable: true },
  note: { type: 'string', max: 2000, nullable: true },
  position: { type: 'number', min: -1e9, max: 1e9 },
};

const bad = (field, msg) => err.badRequest('Dữ liệu chưa hợp lệ', { fields: { [field]: msg } });

async function checkItem(db, tripId, b) {
  if (b.link && !/^https?:\/\/[^\s]+$/i.test(b.link)) throw bad('link', 'Dùng liên kết http(s)');
  if (b.currency !== undefined && b.currency !== null) {
    b.currency = b.currency.toUpperCase();
    if (!/^[A-Z]{3}$/.test(b.currency)) throw bad('currency', 'Dùng mã 3 chữ cái, ví dụ JPY');
  }
  if (b.for_person_id && !await db.get('SELECT 1 AS ok FROM trip_people WHERE id = ? AND trip_id = ?', b.for_person_id, tripId)) {
    throw bad('for_person_id', 'Người này không thuộc chuyến đi');
  }
  return b;
}

module.exports = function register(router, { db }) {
  const find = async (ctx, id) => {
    const row = ID_RE.test(id) ? await repo.getRow(db, 'shopping_items', ctx.trip.id, id) : null;
    if (!row) throw err.notFound('Không tìm thấy món này');
    return row;
  };

  router.get('/api/trips/:tripId/shopping', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    sendJson(res, 200, { items: await repo.listRows(db, 'shopping_items', ctx.trip.id, { order: "lower(COALESCE(shop, '')), position, created_at" }) });
  });

  router.post('/api/trips/:tripId/shopping', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const b = await checkItem(db, ctx.trip.id, clean(await readJson(req), ITEM));
    if (b.position === undefined) b.position = await repo.nextPosition(db, 'shopping_items', ctx.trip.id);
    sendJson(res, 201, { item: await repo.insertRow(ctx, 'shopping_items', b) });
  });

  router.patch('/api/trips/:tripId/shopping/:id', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = await checkItem(db, ctx.trip.id, clean(body, ITEM, { partial: true }));
    await find(ctx, req.params.id);
    sendJson(res, 200, { item: await repo.updateRow(ctx, 'shopping_items', req.params.id, version, b) });
  });

  router.delete('/api/trips/:tripId/shopping/:id', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const version = expectVersion(await readJson(req));
    await find(ctx, req.params.id);
    sendJson(res, 200, { item: await repo.deleteRow(ctx, 'shopping_items', req.params.id, version) });
  });

  router.post('/api/trips/:tripId/shopping/:id/bought', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const b = clean(await readJson(req), { bought: { type: 'bool', required: true } });
    if (!ctx.person) throw err.conflict('Hãy cho biết bạn là ai trong chuyến đi trước (Cài đặt → "Bạn là") để dấu tích hiện tên bạn.', { code_hint: 'no_person' });
    const item = await db.tx(async () => {
      const before = await find(ctx, req.params.id);
      if (!!before.bought_by === b.bought) return before;
      const t = repo.now();
      // Tick = last-writer-wins and does not bump `version` (an open edit form stays valid).
      await db.run('UPDATE shopping_items SET bought_by = ?, bought_at = ?, updated_at = ?, updated_by = ? WHERE id = ? AND trip_id = ?',
        b.bought ? ctx.person.id : null, b.bought ? t : null, t, ctx.user.id, before.id, ctx.trip.id);
      const after = await repo.getRow(db, 'shopping_items', ctx.trip.id, before.id);
      await recordChange(ctx, { entity: 'shopping', entityId: before.id, action: 'update', label: after.label, before, after });
      return after;
    });
    sendJson(res, 200, { item });
  });
};
