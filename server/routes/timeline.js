// Timeline: trip days + plan items (with alternatives). Consumed by Timeline, Board, Money link picker, Changes.
//   GET    /api/trips/:tripId/timeline                         → { days: [{ …day, items: [item…] }] }
//   POST   /api/trips/:tripId/days                             (editor) { date, city?, place?, flag?, tz_offset?, title?, note? }
//   POST   /api/trips/:tripId/days/generate                    (editor) create the missing days for trip start..end
//   PATCH  /api/trips/:tripId/days/:dayId                      (editor, version)
//   DELETE /api/trips/:tripId/days/:dayId                      (editor, version) — cascades its items
//   POST   /api/trips/:tripId/days/:dayId/reorder              (editor) { ids: [...] } — last-writer-wins
//   POST   /api/trips/:tripId/items                            (editor) { day_id, parent_id?, kind, title, … }
//   PATCH  /api/trips/:tripId/items/:itemId                    (editor, version)
//   DELETE /api/trips/:tripId/items/:itemId                    (editor, version) — cascades its alternatives
//   POST   /api/trips/:tripId/items/:itemId/done               (editor) { done } — no version (ADR-0003), logged
// Item `done` is the EFFECTIVE tick (AC-BO-13): an explicit tick/untick wins (done_set = true); otherwise a booked or
// paid row counts as done. `done_set` tells the two apart (migration 005_board.sql).
//   POST   /api/trips/:tripId/items/:itemId/move               (editor) { day_id, version } — alternatives follow
'use strict';
const { err, readJson, sendJson } = require('../lib/http');
const { clean, expectVersion, isImageUrl, ID_RE } = require('../lib/validate');
const { tripAccess } = require('../lib/access');
const { recordChange } = require('../lib/changes');
const repo = require('../lib/repo');

repo.defineTable('days', { entity: 'day', label: (r) => `${r.date}${r.city ? ` · ${r.city}` : ''}` });
repo.defineTable('items', { entity: 'item', json: ['extra'], label: (r) => r.title });

const KINDS = ['flight', 'transport', 'hotel', 'resto', 'sight', 'activity', 'shopping', 'tour', 'visa', 'rest', 'other'];
const BOOLS = ['time_fixed', 'is_action', 'to_decide', 'core', 'est_placeholder', 'booked', 'done', 'done_set'];
const URLS = ['map_url', 'link']; // image_url: isImageUrl() (https:// or a same-origin /assets/ path)
const MAX_DAYS = 400;

const DAY_FIELDS = {
  date: { type: 'date', required: true },
  city: { type: 'string', max: 80 },
  place: { type: 'string', max: 80 },
  flag: { type: 'string', max: 16 },
  tz_offset: { type: 'int', min: -720, max: 840 },
  title: { type: 'string', max: 200 },
  note: { type: 'string', max: 4000 },
};

const MONEY = { type: 'number', min: 0, max: 1e12 };
const ITEM_FIELDS = {
  kind: { type: 'enum', values: KINDS, default: 'activity' },
  title: { type: 'string', required: true, max: 300 },
  short_title: { type: 'string', max: 120 },
  sub: { type: 'string', max: 300 },
  time_start: { type: 'time' },
  duration: { type: 'string', max: 40 },
  time_fixed: { type: 'bool' },
  is_action: { type: 'bool' },
  to_decide: { type: 'bool' },
  core: { type: 'bool' },
  price_pp: MONEY,
  est_amount: MONEY,
  est_currency: { type: 'string', max: 3 },
  est_placeholder: { type: 'bool' },
  paid_amount: MONEY,
  booked: { type: 'bool' },
  location: { type: 'string', max: 300 },
  city: { type: 'string', max: 80 },
  map_url: { type: 'string', max: 2000 },
  link: { type: 'string', max: 2000 },
  image_url: { type: 'string', max: 2000 },
  image_credit: { type: 'string', max: 300 },
  lat: { type: 'number', min: -90, max: 90 },
  lng: { type: 'number', min: -180, max: 180 },
  detail: { type: 'string', max: 8000 },
  note: { type: 'string', max: 4000 },
  brief: { type: 'string', max: 500 },
  tradeoff: { type: 'string', max: 1000 },
  extra: { type: 'json', max: 4096 },
};

const isBooked = (r) => !!(r.booked || (r.paid_amount !== null && r.paid_amount !== undefined && Number(r.paid_amount) > 0));

/** Decode the boolean columns repo.decode does not know about; `done` becomes the effective tick. */
function item(row) {
  if (!row) return row;
  for (const c of BOOLS) if (c in row) row[c] = !!row[c];
  if ('done_set' in row && !row.done_set) row.done = isBooked(row);
  return row;
}

/** Extra rules on top of clean(): http(s) URLs, currency code, extra = object, booleans never NULL. */
function checkItem(b, { partial }) {
  const fields = {};
  for (const k of URLS) if (b[k] && !/^https?:\/\/[^\s]+$/i.test(b[k])) fields[k] = `${k} phải bắt đầu bằng http:// hoặc https://`;
  if (b.image_url && !isImageUrl(b.image_url)) fields.image_url = 'Ảnh phải là liên kết https:// hoặc đường dẫn /assets/… của ứng dụng';
  if (b.est_currency) {
    if (!/^[A-Za-z]{3}$/.test(b.est_currency)) fields.est_currency = 'Dùng mã tiền tệ 3 chữ cái, ví dụ JPY';
    else b.est_currency = b.est_currency.toUpperCase();
  }
  if (b.extra !== undefined && b.extra !== null && (typeof b.extra !== 'object' || Array.isArray(b.extra))) fields.extra = 'extra phải là một đối tượng';
  if (b.kind === null) { if (partial) delete b.kind; else b.kind = 'activity'; }
  if (Object.keys(fields).length) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields });
  for (const k of BOOLS) if (k in b && b[k] === null) b[k] = false;
  return b;
}

const nextDayPos = async (db, tripId, dayId) => await repo.nextPosition(db, 'items', tripId, 'day_id = ?', [dayId]);

module.exports = function register(router, { db }) {
  const getDay = async (ctx, id, status = 404) => {
    const d = typeof id === 'string' && ID_RE.test(id) ? await repo.getRow(db, 'days', ctx.trip.id, id) : null;
    if (!d) throw status === 400 ? err.badRequest('Dữ liệu chưa hợp lệ', { fields: { day_id: 'Không có ngày này trong chuyến đi' } }) : err.notFound('Không tìm thấy ngày');
    return d;
  };
  const getItem = async (ctx, id) => {
    const it = ID_RE.test(id) ? item(await repo.getRow(db, 'items', ctx.trip.id, id)) : null;
    if (!it) throw err.notFound('Không tìm thấy mục');
    return it;
  };
  const dateTaken = async (ctx, date, exceptId = '') => await db.get('SELECT id FROM days WHERE trip_id = ? AND date = ? AND id <> ?', ctx.trip.id, date, exceptId);

  // ---- read ----------------------------------------------------------------
  router.get('/api/trips/:tripId/timeline', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    const days = await repo.listRows(db, 'days', ctx.trip.id, { order: 'date' });
    const items = (await repo.listRows(db, 'items', ctx.trip.id, { order: 'position, created_at' })).map(item);
    const byDay = new Map(days.map((d) => [d.id, (d.items = [])]));
    for (const it of items) byDay.get(it.day_id)?.push(it);
    sendJson(res, 200, { days });
  });

  // ---- days ----------------------------------------------------------------
  router.post('/api/trips/:tripId/days', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const b = clean(await readJson(req), DAY_FIELDS);
    if (await dateTaken(ctx, b.date)) throw err.conflict('Đã có một ngày trùng ngày này', { fields: { date: 'Đã có trong lịch trình' } });
    sendJson(res, 201, { day: await repo.insertRow(ctx, 'days', b) });
  });

  router.post('/api/trips/:tripId/days/generate', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const { start_date: start, end_date: end } = ctx.trip;
    if (!start || !end) throw err.badRequest('Hãy đặt ngày bắt đầu và ngày kết thúc của chuyến đi trước', { fields: { start_date: 'Bắt buộc' } });
    const total = Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1;
    if (total < 1 || total > MAX_DAYS) throw err.badRequest(`Một chuyến đi có tối đa ${MAX_DAYS} ngày`);
    const have = new Set((await db.all('SELECT date FROM days WHERE trip_id = ?', ctx.trip.id)).map((r) => r.date));
    const created = await db.tx(async () => {
      const out = [];
      for (let i = 0; i < total; i += 1) {
        const date = new Date(Date.parse(start + 'T00:00:00Z') + i * 864e5).toISOString().slice(0, 10);
        if (!have.has(date)) out.push(await repo.insertRow(ctx, 'days', { date }));
      }
      return out;
    });
    sendJson(res, created.length ? 201 : 200, { created: created.length, days: created });
  });

  router.patch('/api/trips/:tripId/days/:dayId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = clean(body, DAY_FIELDS, { partial: true });
    await getDay(ctx, req.params.dayId);
    if (b.date && await dateTaken(ctx, b.date, req.params.dayId)) throw err.conflict('Đã có một ngày trùng ngày này', { fields: { date: 'Đã có trong lịch trình' } });
    sendJson(res, 200, { day: await repo.updateRow(ctx, 'days', req.params.dayId, version, b) });
  });

  router.delete('/api/trips/:tripId/days/:dayId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const version = expectVersion(await readJson(req));
    await getDay(ctx, req.params.dayId);
    const removed = (await db.get('SELECT COUNT(*) AS n FROM items WHERE trip_id = ? AND day_id = ?', ctx.trip.id, req.params.dayId)).n;
    // items go with the day (FK ON DELETE CASCADE); the change log keeps the day snapshot
    sendJson(res, 200, { day: await repo.deleteRow(ctx, 'days', req.params.dayId, version), items_removed: removed });
  });

  router.post('/api/trips/:tripId/days/:dayId/reorder', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const day = await getDay(ctx, req.params.dayId);
    const { ids } = clean(await readJson(req), { ids: { type: 'json', array: true, required: true, maxItems: 500, max: 40000 } });
    const inDay = new Set((await db.all('SELECT id FROM items WHERE trip_id = ? AND day_id = ?', ctx.trip.id, day.id)).map((r) => r.id));
    if (ids.some((id) => typeof id !== 'string' || !inDay.has(id)) || new Set(ids).size !== ids.length) {
      throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { ids: 'Mỗi id phải là một mục riêng biệt của ngày này' } });
    }
    await repo.reorder(ctx, 'items', ids, 'day_id = ?', [day.id]);
    sendJson(res, 200, { items: (await repo.listRows(db, 'items', ctx.trip.id, { where: 'day_id = ?', params: [day.id] })).map(item) });
  });

  // ---- items ---------------------------------------------------------------
  router.post('/api/trips/:tripId/items', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const ref = clean(body, { day_id: { type: 'id' }, parent_id: { type: 'id', nullable: true } });
    const b = checkItem(clean(body, ITEM_FIELDS), { partial: false });
    let dayId = ref.day_id;
    if (ref.parent_id) {
      const parent = await repo.getRow(db, 'items', ctx.trip.id, ref.parent_id);
      if (!parent) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { parent_id: 'Không có mục này trong chuyến đi' } });
      if (parent.parent_id) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { parent_id: 'Phương án khác không thể có phương án khác' } });
      if (dayId && dayId !== parent.day_id) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { parent_id: 'Phương án khác phải cùng ngày với mục gốc' } });
      dayId = parent.day_id;
    }
    if (!dayId) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { day_id: 'Cần có day_id' } });
    await getDay(ctx, dayId, 400);
    const row = await repo.insertRow(ctx, 'items', { ...b, day_id: dayId, parent_id: ref.parent_id || null, position: await nextDayPos(db, ctx.trip.id, dayId) });
    sendJson(res, 201, { item: item(row) });
  });

  router.patch('/api/trips/:tripId/items/:itemId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = checkItem(clean(body, ITEM_FIELDS, { partial: true }), { partial: true });
    await getItem(ctx, req.params.itemId);
    sendJson(res, 200, { item: item(await repo.updateRow(ctx, 'items', req.params.itemId, version, b)) });
  });

  router.delete('/api/trips/:tripId/items/:itemId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const version = expectVersion(await readJson(req));
    await getItem(ctx, req.params.itemId);
    // alternatives go with their item (FK ON DELETE CASCADE)
    sendJson(res, 200, { item: item(await repo.deleteRow(ctx, 'items', req.params.itemId, version)) });
  });

  router.post('/api/trips/:tripId/items/:itemId/done', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const { done } = clean(await readJson(req), { done: { type: 'bool', required: true } });
    const row = await db.tx(async () => {
      const before = await getItem(ctx, req.params.itemId);
      if (before.done === done) return before; // already in that state (incl. a booked row that counts as done)
      // last-writer-wins tick (ADR-0003): no version check and no version bump, so open edit forms do not conflict.
      // done_set = 1 records that someone decided, so an unticked booked row stays unticked.
      await db.run('UPDATE items SET done = ?, done_set = 1, done_by = ?, done_at = ? WHERE id = ? AND trip_id = ?',
        done ? 1 : 0, done ? ctx.user.id : null, done ? repo.now() : null, before.id, ctx.trip.id);
      const after = await getItem(ctx, before.id);
      await recordChange(ctx, { entity: 'item', entityId: before.id, action: 'update', label: `${done ? 'Xong' : 'Chưa xong'}: ${before.title}`.slice(0, 200), before, after });
      return after;
    });
    sendJson(res, 200, { item: row });
  });

  router.post('/api/trips/:tripId/items/:itemId/move', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const version = expectVersion(body);
    const { day_id: dayId } = clean(body, { day_id: { type: 'id', required: true } });
    const it = await getItem(ctx, req.params.itemId);
    if (it.parent_id) throw err.badRequest('Hãy chuyển mục chính; các phương án khác sẽ đi theo', { fields: { day_id: 'Phương án khác luôn đi cùng mục gốc' } });
    const day = await getDay(ctx, dayId, 400);
    const moved = await db.tx(async () => {
      const after = await repo.updateRow(ctx, 'items', it.id, version, { day_id: day.id, position: await nextDayPos(db, ctx.trip.id, day.id) });
      await db.run('UPDATE items SET day_id = ? WHERE trip_id = ? AND parent_id = ?', day.id, ctx.trip.id, it.id);
      return after;
    });
    sendJson(res, 200, { item: item(moved) });
  });
};
