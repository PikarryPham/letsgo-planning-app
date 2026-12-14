// Money: shared expenses, settlements, receipts, balances and the money history.
//   GET    /api/trips/:tripId/money                                → { base_currency, expenses[{…, shares, link_label}], settlements, balances, log }
//   POST   /api/trips/:tripId/expenses                             (editor) create — server recomputes fee, base and shares
//   PATCH  /api/trips/:tripId/expenses/:expenseId   {version, …}   (editor) edit (merged with the stored record, then recomputed)
//   DELETE /api/trips/:tripId/expenses/:expenseId   {version}      (editor) soft delete
//   POST   /api/trips/:tripId/expenses/:expenseId/restore          (editor) undo a delete
//   GET    /api/trips/:tripId/expenses/:expenseId/receipt          (member) image bytes, no-store
//   POST   /api/trips/:tripId/expenses/:expenseId/receipt {mime, b64}  (editor) ≤ 450 KB, jpeg/png/webp, magic bytes checked
//   DELETE /api/trips/:tripId/expenses/:expenseId/receipt          (editor)
//   POST   /api/trips/:tripId/settlements                          (editor) record a payment (moves no money)
//   DELETE /api/trips/:tripId/settlements/:settlementId {version}  (editor) soft delete
// Past trips are read-only (AC-MO-16): every write answers 409 trip_ended once the end date is over (domain/trip-state.js).
'use strict';
const { err, HttpError, readJson, sendJson } = require('../lib/http');
const { clean, expectVersion } = require('../lib/validate');
const { tripAccess } = require('../lib/access');
const { assertTripOpen } = require('../domain/trip-state');
const { recordChange } = require('../lib/changes');
const repo = require('../lib/repo');
const money = require('../../web/js/shared/money.js');

repo.defineTable('expenses', { entity: 'expense', soft: true, label: (r) => r.title });
repo.defineTable('settlements', { entity: 'settlement', soft: true, label: (r) => `${r.amount} ${r.currency}` });

const CUR = /^[A-Z]{3}$/;
const RECEIPT_MAX = 450 * 1024;
const RECEIPT_BODY_MAX = 700 * 1024; // base64 of 450 KB + JSON overhead
const MIMES = ['image/jpeg', 'image/png', 'image/webp'];

// Plan-row link targets: fixed SQL per type (no interpolation).
const LINK_SQL = {
  item: 'SELECT id, title AS label FROM items WHERE id = ? AND trip_id = ?',
  stay_option: 'SELECT id, name AS label FROM stay_options WHERE id = ? AND trip_id = ?',
  checklist: 'SELECT id, title AS label FROM checklist_items WHERE id = ? AND trip_id = ?',
  purchase: 'SELECT id, title AS label FROM purchases WHERE id = ? AND trip_id = ?',
};

const EXPENSE_SPEC = {
  title: { type: 'string', max: 200 },
  note: { type: 'string', max: 2000 },
  category: { type: 'enum', values: ['food', 'transport', 'activities', 'shopping', 'lodging', 'flights', 'other'] },
  amount: { type: 'number' },
  currency: { type: 'string', max: 3 },
  fx_rate_to_base: { type: 'number', min: 0, max: 1e9 },
  fx_source: { type: 'enum', values: ['base', 'plan', 'manual'] },
  fx_rate_date: { type: 'date' },
  fee_type: { type: 'enum', values: ['percent', 'absolute'], nullable: true },
  fee_value: { type: 'number' },
  fee_shared: { type: 'bool' },
  paid_by: { type: 'id' },
  split_method: { type: 'enum', values: money.METHODS },
  shares: { type: 'json', array: true, maxItems: 50, max: 10000 },
  spent_on: { type: 'date' },
  spent_at: { type: 'time' },
  link_type: { type: 'enum', values: Object.keys(LINK_SQL), nullable: true },
  link_id: { type: 'id' },
};

const SETTLEMENT_SPEC = {
  from_person: { type: 'id', required: true },
  to_person: { type: 'id', required: true },
  amount: { type: 'number', required: true },
  currency: { type: 'string', max: 3 },
  fx_rate_to_base: { type: 'number', min: 0, max: 1e9 },
  fx_source: { type: 'enum', values: ['base', 'plan', 'manual'] },
  note: { type: 'string', max: 500 },
  settled_on: { type: 'date' },
};

const bad = (field, message) => err.badRequest(message, { fields: { [field]: message } });
const today = () => new Date().toISOString().slice(0, 10);

async function peopleOf(db, tripId) {
  return await db.all('SELECT id, name FROM trip_people WHERE trip_id = ? ORDER BY position, created_at', tripId);
}

async function sharesOf(db, expenseId) {
  return (await db.all(`SELECT s.person_id, s.included, s.weight_or_value, s.computed_amount, s.computed_base_amount
                 FROM expense_shares s LEFT JOIN trip_people p ON p.id = s.person_id WHERE s.expense_id = ? ORDER BY p.position NULLS FIRST, p.created_at NULLS FIRST, s.person_id`, expenseId))
    .map((s) => ({ ...s, included: !!s.included }));
}

/** Resolve the frozen FX rate for a record. `prev` = stored record when editing (its rate is kept). */
async function resolveRate(db, trip, currency, body, prev) {
  const B = trip.base_currency;
  if (currency === B) return { fx_rate_to_base: 1, fx_source: 'base', fx_rate_date: null };
  const sameAsBefore = prev && prev.currency === currency;
  if (body.fx_source === 'manual' || (body.fx_source === undefined && body.fx_rate_to_base !== undefined && !sameAsBefore)) {
    if (!(body.fx_rate_to_base > 0)) throw bad('fx_rate_to_base', 'Nhập tỷ giá');
    return { fx_rate_to_base: body.fx_rate_to_base, fx_source: 'manual', fx_rate_date: body.fx_rate_date || null };
  }
  if (sameAsBefore && body.fx_source === undefined && body.fx_rate_to_base === undefined) {
    return { fx_rate_to_base: prev.fx_rate_to_base, fx_source: prev.fx_source, fx_rate_date: prev.fx_rate_date };
  }
  if (sameAsBefore && body.fx_source === 'plan' && prev.fx_source === 'plan') {
    return { fx_rate_to_base: prev.fx_rate_to_base, fx_source: 'plan', fx_rate_date: prev.fx_rate_date }; // frozen: edits keep it
  }
  const plan = await db.get('SELECT rate_to_base, as_of FROM fx_rates WHERE trip_id = ? AND currency = ?', trip.id, currency);
  if (!plan) {
    if (body.fx_rate_to_base > 0) return { fx_rate_to_base: body.fx_rate_to_base, fx_source: 'manual', fx_rate_date: body.fx_rate_date || null };
    throw bad('fx_rate_to_base', 'Nhập tỷ giá');
  }
  return { fx_rate_to_base: plan.rate_to_base, fx_source: 'plan', fx_rate_date: plan.as_of || null };
}

/** Merge (for PATCH), validate in the reference order, recompute every share. Returns { row, shares }. */
async function buildExpense(db, ctx, body, prev) {
  const { trip } = ctx;
  const b = clean(body, EXPENSE_SPEC, { partial: true });
  const pick = (k, d = null) => (b[k] !== undefined ? b[k] : prev ? prev[k] : d);
  const currency = String(pick('currency', trip.base_currency) || trip.base_currency).toUpperCase();
  if (!CUR.test(currency)) throw bad('currency', 'Dùng mã tiền tệ 3 chữ cái');
  const people = await peopleOf(db, trip.id);
  const ids = people.map((p) => p.id);

  // Split inputs: from the body, else the stored shares (personal ticks + weights survive edits).
  let shareInputs;
  if (b.shares) {
    shareInputs = b.shares.filter((s) => s && typeof s === 'object').map((s) => ({ person_id: String(s.person_id || ''), included: s.included !== false, value: s.value ?? s.weight_or_value ?? null }));
    const unknown = shareInputs.find((s) => !ids.includes(s.person_id));
    if (unknown) throw bad('shares', 'Mỗi phần chia phải thuộc về một người đi của chuyến đi này');
  } else {
    shareInputs = prev ? (await sharesOf(db, prev.id)).map((s) => ({ person_id: s.person_id, included: s.included, value: s.weight_or_value })) : [];
  }
  const paidBy = pick('paid_by', ctx.person ? ctx.person.id : ids[0]);
  if (paidBy && !ids.includes(paidBy)) throw bad('paid_by', 'Chọn người trả (một người đi của chuyến đi này)');

  const feeType = b.fee_type !== undefined ? b.fee_type : prev ? prev.fee_type : null;
  const input = {
    amount: pick('amount'),
    title: pick('title', ''),
    currency,
    base_currency: trip.base_currency,
    rate: null,
    method: pick('split_method', 'equal'),
    paid_by: paidBy,
    people: ids,
    shares: shareInputs,
    fee_type: feeType,
    fee_value: feeType ? pick('fee_value') : null,
    fee_shared: pick('fee_shared', true) !== false,
    spent_on: pick('spent_on'),
    spent_at: pick('spent_at'),
  };
  // Ordered validation: amount → title → rate → fee → date → split. The rate check needs the resolved rate,
  // so validate amount/title first, then resolve the rate, then run the full check.
  const pre = money.validateExpense({ ...input, currency: trip.base_currency });
  if (!pre.ok && (pre.field === 'amount' || pre.field === 'title')) throw bad(pre.field, pre.message);
  const fx = await resolveRate(db, trip, currency, b, prev);
  input.rate = fx.fx_rate_to_base;
  const r = money.validateExpense(input);
  if (!r.ok) throw bad(r.field, r.message);

  // Plan-row link: must exist in the same trip.
  const linkType = b.link_type !== undefined ? b.link_type : prev ? prev.link_type : null;
  let linkId = linkType ? (b.link_id !== undefined ? b.link_id : prev ? prev.link_id : null) : null;
  if (linkType) {
    if (!linkId) throw bad('link_id', 'Chọn mục kế hoạch');
    if (!await db.get(LINK_SQL[linkType], linkId, trip.id)) throw bad('link_id', 'Mục kế hoạch đó không thuộc chuyến đi này');
  } else linkId = null;

  const row = {
    title: input.title.trim(),
    note: pick('note'),
    category: pick('category'),
    amount: Number(input.amount),
    currency,
    ...fx,
    fee_type: feeType || null,
    fee_value: feeType ? Number(input.fee_value) : null,
    fee_amount: r.fee_amount,
    fee_shared: input.fee_shared,
    base_amount: r.base_amount,
    paid_by: paidBy,
    split_method: input.method,
    spent_on: input.spent_on,
    spent_at: input.spent_at || null,
    link_type: linkType || null,
    link_id: linkId,
  };
  return { row, shares: r.shares };
}

async function writeShares(db, expenseId, shares) {
  await db.run('DELETE FROM expense_shares WHERE expense_id = ?', expenseId);
  for (const s of shares) {
    await db.run('INSERT INTO expense_shares (expense_id, person_id, included, weight_or_value, computed_amount, computed_base_amount) VALUES (?, ?, ?, ?, ?, ?)',
      expenseId, s.person_id, s.included ? 1 : 0, s.weight_or_value, s.computed_amount, s.computed_base_amount);
  }
}

/** repo helpers log the bare row; add the shares to the latest log entry of this expense (same transaction). */
async function attachSharesToLog(db, tripId, expenseId, before, after) {
  const c = await db.get("SELECT id, before_json, after_json FROM changes WHERE trip_id = ? AND entity = 'expense' AND entity_id = ? ORDER BY id DESC LIMIT 1", tripId, expenseId);
  if (!c) return;
  const add = (json, shares) => { if (!json || !shares) return json; const o = JSON.parse(json); o.shares = shares; return JSON.stringify(o); };
  await db.run('UPDATE changes SET before_json = ?, after_json = ? WHERE id = ?', add(c.before_json, before), add(c.after_json, after), c.id);
}

async function expenseOut(db, tripId, row) {
  return { ...row, shares: await sharesOf(db, row.id), link_label: await linkLabel(db, tripId, row) };
}
async function linkLabel(db, tripId, row) {
  if (!row.link_type || !LINK_SQL[row.link_type]) return null;
  const r = await db.get(LINK_SQL[row.link_type], row.link_id, tripId);
  return r ? r.label : null;
}

async function loadMoney(db, ctx) {
  const { trip } = ctx;
  const people = await peopleOf(db, trip.id);
  const expenses = await repo.listRows(db, 'expenses', trip.id, { order: 'spent_on DESC, spent_at DESC NULLS LAST, created_at DESC' });
  const allShares = await db.all(`SELECT s.expense_id, s.person_id, s.included, s.weight_or_value, s.computed_amount, s.computed_base_amount
                            FROM expense_shares s JOIN expenses e ON e.id = s.expense_id WHERE e.trip_id = ? AND e.deleted_at IS NULL`, trip.id);
  const byExpense = new Map();
  for (const s of allShares) {
    if (!byExpense.has(s.expense_id)) byExpense.set(s.expense_id, []);
    byExpense.get(s.expense_id).push({ person_id: s.person_id, included: !!s.included, weight_or_value: s.weight_or_value, computed_amount: s.computed_amount, computed_base_amount: s.computed_base_amount });
  }
  const order = new Map(people.map((p, i) => [p.id, i]));
  const users = new Map((await db.all('SELECT u.id, u.display_name FROM users u JOIN trip_members m ON m.user_id = u.id WHERE m.trip_id = ?', trip.id)).map((u) => [u.id, u.display_name]));
  const userName = (id) => (id ? users.get(id) || 'Thành viên cũ' : null);
  const out = [];
  for (const e of expenses) {
    out.push({
      ...e,
      shares: (byExpense.get(e.id) || []).sort((x, y) => (order.get(x.person_id) ?? 99) - (order.get(y.person_id) ?? 99)),
      link_label: await linkLabel(db, trip.id, e),
      created_by_name: userName(e.created_by),
      updated_by_name: userName(e.updated_by),
    });
  }
  const settlements = (await repo.listRows(db, 'settlements', trip.id, { order: 'settled_on DESC, created_at DESC' }))
    .map((s) => ({ ...s, created_by_name: userName(s.created_by) }));
  const balances = money.computeBalances({ people, expenses: out, settlements, base_currency: trip.base_currency });
  const personNames = new Map(people.map((p) => [p.id, p.name]));
  const log = (await db.all(`SELECT id, at, user_id, person_id, entity, entity_id, action, label, before_json, after_json FROM changes
                      WHERE trip_id = ? AND entity IN ('expense', 'settlement', 'receipt') ORDER BY id DESC LIMIT 1000`, trip.id))
    .map((c) => ({
      id: c.id, at: c.at, entity: c.entity, entity_id: c.entity_id, action: c.action, label: c.label,
      by: (c.person_id && personNames.get(c.person_id)) || userName(c.user_id),
      before: c.before_json ? JSON.parse(c.before_json) : null,
      after: c.after_json ? JSON.parse(c.after_json) : null,
    }));
  const deleted = await db.all('SELECT id, title, version, deleted_at FROM expenses WHERE trip_id = ? AND deleted_at IS NOT NULL', trip.id);
  return { base_currency: trip.base_currency, expenses: out, settlements, balances, log, deleted };
}

async function getExpense(db, tripId, id) {
  const row = await repo.getRow(db, 'expenses', tripId, id);
  if (!row || row.deleted_at) throw err.notFound('Không tìm thấy khoản chi');
  return row;
}

function sniff(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

module.exports = function register(router, { db }) {
  router.get('/api/trips/:tripId/money', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    sendJson(res, 200, await loadMoney(db, ctx));
  });

  // ---- expenses -----------------------------------------------------------------------
  router.post('/api/trips/:tripId/expenses', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chi tiêu');
    const body = await readJson(req);
    const { row, shares } = await buildExpense(db, ctx, body, null);
    const saved = await db.tx(async () => {
      const r = await repo.insertRow(ctx, 'expenses', row);
      await writeShares(db, r.id, shares);
      await attachSharesToLog(db, ctx.trip.id, r.id, null, await sharesOf(db, r.id));
      return r;
    });
    sendJson(res, 201, { expense: await expenseOut(db, ctx.trip.id, saved) });
  });

  router.patch('/api/trips/:tripId/expenses/:expenseId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chi tiêu');
    const body = await readJson(req);
    const version = expectVersion(body);
    const saved = await db.tx(async () => {
      const prev = await getExpense(db, ctx.trip.id, req.params.expenseId);
      if (prev.version !== version) throw err.conflict('Người khác vừa sửa khoản chi này. Hãy xem bản mới nhất rồi thử lại.', { current: await expenseOut(db, ctx.trip.id, prev) });
      const beforeShares = await sharesOf(db, prev.id);
      const { row, shares } = await buildExpense(db, ctx, body, prev);
      const r = await repo.updateRow(ctx, 'expenses', prev.id, version, row);
      await writeShares(db, r.id, shares);
      await attachSharesToLog(db, ctx.trip.id, r.id, beforeShares, await sharesOf(db, r.id));
      return r;
    });
    sendJson(res, 200, { expense: await expenseOut(db, ctx.trip.id, saved) });
  });

  router.delete('/api/trips/:tripId/expenses/:expenseId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chi tiêu');
    const version = expectVersion(await readJson(req));
    const removed = await db.tx(async () => {
      const shares = await sharesOf(db, req.params.expenseId);
      const r = await repo.deleteRow(ctx, 'expenses', req.params.expenseId, version);
      await attachSharesToLog(db, ctx.trip.id, r.id, shares, null);
      return r;
    });
    sendJson(res, 200, { expense: removed });
  });

  router.post('/api/trips/:tripId/expenses/:expenseId/restore', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chi tiêu');
    const restored = await db.tx(async () => {
      const r = await repo.restoreRow(ctx, 'expenses', req.params.expenseId);
      const shares = await sharesOf(db, r.id);
      await attachSharesToLog(db, ctx.trip.id, r.id, shares, shares);
      return r;
    });
    sendJson(res, 200, { expense: await expenseOut(db, ctx.trip.id, restored) });
  });

  // ---- receipts -----------------------------------------------------------------------
  router.get('/api/trips/:tripId/expenses/:expenseId/receipt', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    const r = await db.get('SELECT mime, size, data FROM receipts WHERE expense_id = ? AND trip_id = ?', req.params.expenseId, ctx.trip.id);
    if (!r) throw err.notFound('Không có hóa đơn');
    const buf = Buffer.from(r.data);
    res.writeHead(200, { 'Content-Type': r.mime, 'Content-Length': buf.length, 'Cache-Control': 'no-store', 'Content-Disposition': 'inline' });
    res.end(buf);
  });

  router.post('/api/trips/:tripId/expenses/:expenseId/receipt', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chi tiêu');
    if (Number(req.headers['content-length']) > RECEIPT_BODY_MAX) throw new HttpError(413, 'payload_too_large', 'Ảnh quá lớn: phải nhỏ hơn 450 KB');
    const body = await readJson(req, RECEIPT_BODY_MAX);
    const e = await getExpense(db, ctx.trip.id, req.params.expenseId);
    if (!MIMES.includes(body.mime)) throw bad('mime', 'Hóa đơn phải là ảnh JPEG, PNG hoặc WebP');
    if (typeof body.b64 !== 'string' || !/^[A-Za-z0-9+/=\s]+$/.test(body.b64)) throw bad('b64', 'Dữ liệu ảnh không hợp lệ');
    const buf = Buffer.from(body.b64, 'base64');
    if (!buf.length) throw bad('b64', 'Ảnh trống');
    if (buf.length > RECEIPT_MAX) throw new HttpError(413, 'payload_too_large', 'Ảnh vẫn lớn hơn 450 KB dù đã nén: hãy cắt gọn hơn rồi thử lại');
    if (sniff(buf) !== body.mime) throw bad('b64', 'Tệp không đúng loại ảnh như đã khai báo');
    await db.tx(async () => {
      const before = await db.get('SELECT mime, size FROM receipts WHERE expense_id = ?', e.id) || null;
      await db.run(`INSERT INTO receipts (expense_id, trip_id, mime, size, data, uploaded_by, uploaded_at) VALUES (?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT (expense_id) DO UPDATE SET mime = excluded.mime, size = excluded.size, data = excluded.data, uploaded_by = excluded.uploaded_by, uploaded_at = excluded.uploaded_at`,
      e.id, ctx.trip.id, body.mime, buf.length, buf, ctx.user.id, repo.now());
      await db.run('UPDATE expenses SET has_receipt = 1 WHERE id = ? AND trip_id = ?', e.id, ctx.trip.id);
      await recordChange(ctx, { entity: 'receipt', entityId: e.id, action: before ? 'update' : 'create', label: e.title, before, after: { mime: body.mime, size: buf.length } });
    });
    sendJson(res, 200, { ok: true, has_receipt: true, size: buf.length });
  });

  router.delete('/api/trips/:tripId/expenses/:expenseId/receipt', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chi tiêu');
    const e = await getExpense(db, ctx.trip.id, req.params.expenseId);
    await db.tx(async () => {
      const before = await db.get('SELECT mime, size FROM receipts WHERE expense_id = ? AND trip_id = ?', e.id, ctx.trip.id);
      if (!before) throw err.notFound('Không có hóa đơn');
      await db.run('DELETE FROM receipts WHERE expense_id = ? AND trip_id = ?', e.id, ctx.trip.id);
      await db.run('UPDATE expenses SET has_receipt = 0 WHERE id = ? AND trip_id = ?', e.id, ctx.trip.id);
      await recordChange(ctx, { entity: 'receipt', entityId: e.id, action: 'delete', label: e.title, before, after: null });
    });
    sendJson(res, 200, { ok: true, has_receipt: false });
  });

  // ---- settlements --------------------------------------------------------------------
  router.post('/api/trips/:tripId/settlements', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chi tiêu');
    const body = await readJson(req);
    const b = clean(body, SETTLEMENT_SPEC);
    const ids = (await peopleOf(db, ctx.trip.id)).map((p) => p.id);
    if (!ids.includes(b.from_person)) throw bad('from_person', 'Chọn người trả (một người đi của chuyến đi này)');
    if (!ids.includes(b.to_person)) throw bad('to_person', 'Chọn người nhận (một người đi của chuyến đi này)');
    if (b.from_person === b.to_person) throw bad('to_person', 'Chọn hai người khác nhau');
    if (!(b.amount > 0) || b.amount >= 1e15) throw bad('amount', 'Nhập số tiền');
    const currency = String(b.currency || ctx.trip.base_currency).toUpperCase();
    if (!CUR.test(currency)) throw bad('currency', 'Dùng mã tiền tệ 3 chữ cái');
    const fx = await resolveRate(db, ctx.trip, currency, b, null);
    const amount = money.round(b.amount, currency);
    const row = await repo.insertRow(ctx, 'settlements', {
      from_person: b.from_person, to_person: b.to_person, amount, currency,
      fx_rate_to_base: fx.fx_rate_to_base, fx_source: fx.fx_source,
      base_amount: money.round(amount * fx.fx_rate_to_base, ctx.trip.base_currency),
      note: b.note || null, settled_on: b.settled_on || today(),
    });
    sendJson(res, 201, { settlement: row });
  });

  router.delete('/api/trips/:tripId/settlements/:settlementId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    assertTripOpen(ctx, 'trang Chi tiêu');
    const version = expectVersion(await readJson(req));
    sendJson(res, 200, { settlement: await repo.deleteRow(ctx, 'settlements', req.params.settlementId, version) });
  });
};

module.exports.loadMoney = loadMoney;
