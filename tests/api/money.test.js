'use strict';
// Money API: expenses (server-authoritative split), settlements, receipts, balances, history.
// Run alone: TP_MODULES=money node --test tests/api/money.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip, join } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });

async function setup(extra = {}) {
  const owner = await user(srv.base, 'An');
  const { tripId, view } = await makeTrip(owner, { people: ['Bao'], ...extra });
  const [p1, p2] = view.people.map((p) => p.id);
  return { owner, tripId, view, p1, p2 };
}
const expenseBody = (p1, p2, over = {}) => ({ title: 'Dinner', amount: 1000001, currency: 'VND', paid_by: p2, split_method: 'equal', spent_on: '2027-01-02', spent_at: '19:30', category: 'food', ...over });

test('create expense: server recomputes shares and ignores client-sent amounts', async () => {
  const { owner, tripId, p1, p2 } = await setup();
  const r = await owner.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2, {
    base_amount: 5, fee_amount: 999,
    shares: [{ person_id: p1, computed_amount: 1, computed_base_amount: 1 }, { person_id: p2, computed_amount: 2, computed_base_amount: 2 }],
  }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const e = r.body.expense;
  assert.equal(e.base_amount, 1000001);
  assert.equal(e.fee_amount, 0);
  assert.equal(e.fx_source, 'base');
  assert.equal(e.has_receipt, false);
  const by = Object.fromEntries(e.shares.map((s) => [s.person_id, s.computed_amount]));
  assert.deepEqual(by, { [p1]: 500001, [p2]: 500000 });
  const m = await owner.get(`/api/trips/${tripId}/money`);
  assert.equal(m.status, 200);
  assert.equal(m.body.expenses.length, 1);
  assert.equal(m.body.base_currency, 'VND');
  const net = Object.fromEntries(m.body.balances.people.map((p) => [p.person_id, p.net]));
  assert.equal(net[p2], 500001);
  assert.equal(net[p1], -500001);
  assert.deepEqual(m.body.balances.transfers, [{ from: p1, to: p2, amount: 500001 }]);
});

test('foreign currency uses the plan rate (frozen), ratio + 3 % fee', async () => {
  const { owner, tripId, p1, p2 } = await setup();
  await owner.put(`/api/trips/${tripId}/fx/RUB`, { rate_to_base: 320, as_of: '2026-11-01' });
  const r = await owner.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2, {
    amount: 1000000, currency: 'RUB', fx_source: 'plan', fx_rate_to_base: 1, split_method: 'ratio',
    shares: [{ person_id: p1, value: 1 }, { person_id: p2, value: 1 }], fee_type: 'percent', fee_value: 3, fee_shared: true,
  }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const e = r.body.expense;
  assert.equal(e.fx_rate_to_base, 320, 'server takes the plan rate, not the client one');
  assert.equal(e.fx_source, 'plan');
  assert.equal(e.fx_rate_date, '2026-11-01');
  assert.equal(e.base_amount, 329600000);
  assert.deepEqual(e.shares.map((s) => s.computed_amount), [515000, 515000]);
  // plan rate changes later → the stored expense keeps its rate, also on edit
  await owner.put(`/api/trips/${tripId}/fx/RUB`, { rate_to_base: 400 });
  const ed = await owner.patch(`/api/trips/${tripId}/expenses/${e.id}`, { version: e.version, title: 'Hotel' });
  assert.equal(ed.status, 200, JSON.stringify(ed.body));
  assert.equal(ed.body.expense.fx_rate_to_base, 320);
  assert.equal(ed.body.expense.base_amount, 329600000);
  // manual rate
  const man = await owner.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2, { amount: 10, currency: 'USD', fx_source: 'manual', fx_rate_to_base: 25000 }));
  assert.equal(man.status, 201);
  assert.equal(man.body.expense.base_amount, 250000);
  assert.equal(man.body.expense.fx_source, 'manual');
});

test('validation 400s in the reference order', async () => {
  const { owner, tripId, p1, p2 } = await setup();
  const post = (over) => owner.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2, over));
  const cases = [
    [{ amount: 0, title: '' }, 'amount', 'Nhập số tiền'],
    [{ title: ' ' }, 'title', 'Đặt tên cho khoản chi'],
    [{ currency: 'USD', fx_source: 'manual' }, 'fx_rate_to_base', 'Nhập tỷ giá'],
    [{ currency: 'USD' }, 'fx_rate_to_base', 'Nhập tỷ giá'],
    [{ fee_type: 'percent', fee_value: 150 }, 'fee_value', 'Phí phần trăm phải từ 0 đến 100 %'],
    [{ spent_on: null }, 'spent_on', 'Chọn ngày và giờ'],
    [{ split_method: 'personal', shares: [] }, 'shares', 'Chọn ít nhất một người'],
    [{ split_method: 'exact', amount: 1000, shares: [{ person_id: p1, value: 600 }, { person_id: p2, value: 300 }] }, 'shares', 'Các phần cộng lại là 900, không phải 1.000'],
    [{ split_method: 'percentage', shares: [{ person_id: p1, value: 60 }, { person_id: p2, value: 30 }] }, 'shares', 'Các phần trăm cộng lại là 90, không phải 100'],
    [{ split_method: 'ratio', shares: [{ person_id: p1, value: 0 }] }, 'shares', 'Cho ít nhất một người một phần'],
    [{ split_method: 'magic' }, 'split_method', null],
    [{ spent_at: '7pm' }, 'spent_at', null],
    [{ note: 'x'.repeat(2001) }, 'note', null],
  ];
  for (const [over, field, msg] of cases) {
    const r = await post(over);
    assert.equal(r.status, 400, `${JSON.stringify(over)} → ${r.status}`);
    assert.ok(r.body.error.fields[field], `${field} in ${JSON.stringify(r.body.error.fields)}`);
    if (msg) assert.equal(r.body.error.fields[field], msg);
  }
});

test('isolation: other trip people / link ids → 400; other trip expense → 404; non-member → 404', async () => {
  const a = await setup();
  const b = await setup();
  const post = (over) => a.owner.post(`/api/trips/${a.tripId}/expenses`, expenseBody(a.p1, a.p2, over));
  assert.equal((await post({ paid_by: b.p1 })).status, 400);
  assert.equal((await post({ split_method: 'personal', shares: [{ person_id: b.p1, included: true }] })).status, 400);
  // a checklist row of trip B cannot be linked from trip A
  const tb = new Date().toISOString();
  await srv.db.run('INSERT INTO checklist_items (id, trip_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', 'chkB', b.tripId, 'Visa B', tb, tb);
  await srv.db.run('INSERT INTO checklist_items (id, trip_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', 'chkA', a.tripId, 'Visa A', tb, tb);
  const badLink = await post({ link_type: 'checklist', link_id: 'chkB' });
  assert.equal(badLink.status, 400);
  assert.ok(badLink.body.error.fields.link_id);
  const okLink = await post({ link_type: 'checklist', link_id: 'chkA' });
  assert.equal(okLink.status, 201);
  assert.equal(okLink.body.expense.link_label, 'Visa A');
  const eb = (await b.owner.post(`/api/trips/${b.tripId}/expenses`, expenseBody(b.p1, b.p2))).body.expense;
  assert.equal((await a.owner.patch(`/api/trips/${a.tripId}/expenses/${eb.id}`, { version: 1, title: 'x' })).status, 404);
  assert.equal((await a.owner.del(`/api/trips/${a.tripId}/expenses/${eb.id}`, { version: 1 })).status, 404);
  assert.equal((await a.owner.get(`/api/trips/${b.tripId}/money`)).status, 404);
  assert.equal((await a.owner.post(`/api/trips/${b.tripId}/expenses`, expenseBody(b.p1, b.p2))).status, 404);
  assert.equal((await a.owner.get(`/api/trips/${b.tripId}/expenses/${eb.id}/receipt`)).status, 404);
  // settlement with people of another trip
  assert.equal((await a.owner.post(`/api/trips/${a.tripId}/settlements`, { from_person: a.p1, to_person: b.p1, amount: 5 })).status, 400);
});

test('viewer reads but cannot write (403)', async () => {
  const { owner, tripId, p1, p2 } = await setup();
  const viewer = await user(srv.base, 'Vi');
  await join(owner, viewer, tripId, 'viewer');
  const e = (await owner.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2))).body.expense;
  assert.equal((await viewer.get(`/api/trips/${tripId}/money`)).status, 200);
  assert.equal((await viewer.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2))).status, 403);
  assert.equal((await viewer.patch(`/api/trips/${tripId}/expenses/${e.id}`, { version: e.version, title: 'x' })).status, 403);
  assert.equal((await viewer.del(`/api/trips/${tripId}/expenses/${e.id}`, { version: e.version })).status, 403);
  assert.equal((await viewer.post(`/api/trips/${tripId}/expenses/${e.id}/restore`)).status, 403);
  assert.equal((await viewer.post(`/api/trips/${tripId}/settlements`, { from_person: p1, to_person: p2, amount: 5 })).status, 403);
  assert.equal((await viewer.post(`/api/trips/${tripId}/expenses/${e.id}/receipt`, { mime: 'image/png', b64: PNG })).status, 403);
  // an editor can write
  const ed = await user(srv.base, 'Ed');
  await join(owner, ed, tripId, 'editor');
  assert.equal((await ed.patch(`/api/trips/${tripId}/expenses/${e.id}`, { version: e.version, title: 'By editor' })).status, 200);
});

test('edit: merge + recompute, personal ticks survive, 409 on stale version, version required', async () => {
  const { owner, tripId, p1, p2 } = await setup();
  const e = (await owner.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2, { split_method: 'personal', shares: [{ person_id: p2, included: true }, { person_id: p1, included: false }] }))).body.expense;
  assert.deepEqual(e.shares.map((s) => [s.included, s.computed_amount]), [[false, 0], [true, 1000001]]);
  const r = await owner.patch(`/api/trips/${tripId}/expenses/${e.id}`, { version: e.version, amount: 500 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.expense.version, e.version + 1);
  assert.deepEqual(r.body.expense.shares.map((s) => s.computed_amount), [0, 500], 'ticks kept from stored shares');
  const stale = await owner.patch(`/api/trips/${tripId}/expenses/${e.id}`, { version: e.version, amount: 700 });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.error.current.amount, 500);
  assert.ok(Array.isArray(stale.body.error.current.shares));
  assert.equal((await owner.patch(`/api/trips/${tripId}/expenses/${e.id}`, { amount: 700 })).status, 400);
  const sw = await owner.patch(`/api/trips/${tripId}/expenses/${e.id}`, { version: r.body.expense.version, split_method: 'treating', paid_by: p1 });
  assert.deepEqual(sw.body.expense.shares.map((s) => s.computed_amount), [0, 500]);
  const bad = await owner.patch(`/api/trips/${tripId}/expenses/${e.id}`, { version: sw.body.expense.version, amount: -1 });
  assert.equal(bad.status, 400);
});

test('delete (soft) + restore; stale delete → 409; history keeps it', async () => {
  const { owner, tripId, p1, p2 } = await setup();
  const e = (await owner.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2))).body.expense;
  assert.equal((await owner.del(`/api/trips/${tripId}/expenses/${e.id}`, { version: e.version + 5 })).status, 409);
  assert.equal((await owner.del(`/api/trips/${tripId}/expenses/${e.id}`, {})).status, 400);
  const d = await owner.del(`/api/trips/${tripId}/expenses/${e.id}`, { version: e.version });
  assert.equal(d.status, 200);
  let m = (await owner.get(`/api/trips/${tripId}/money`)).body;
  assert.equal(m.expenses.length, 0);
  assert.equal(m.deleted.length, 1);
  assert.ok(m.balances.people.every((p) => p.net === 0));
  assert.equal((await owner.patch(`/api/trips/${tripId}/expenses/${e.id}`, { version: e.version + 1, title: 'x' })).status, 404, 'deleted → 404');
  const rs = await owner.post(`/api/trips/${tripId}/expenses/${e.id}/restore`);
  assert.equal(rs.status, 200);
  assert.equal(rs.body.expense.shares.length, 2);
  assert.equal((await owner.post(`/api/trips/${tripId}/expenses/${e.id}/restore`)).status, 404, 'not deleted any more');
  m = (await owner.get(`/api/trips/${tripId}/money`)).body;
  assert.equal(m.expenses.length, 1);
  assert.deepEqual(m.log.filter((l) => l.entity === 'expense').map((l) => l.action), ['restore', 'delete', 'create']);
});

test('settlements: create in base and foreign currency, nets move, delete with version', async () => {
  const { owner, tripId, p1, p2 } = await setup();
  await owner.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2, { amount: 1000000 }));
  const s = await owner.post(`/api/trips/${tripId}/settlements`, { from_person: p1, to_person: p2, amount: 300000, note: 'bank transfer' });
  assert.equal(s.status, 201, JSON.stringify(s.body));
  assert.equal(s.body.settlement.base_amount, 300000);
  let bal = (await owner.get(`/api/trips/${tripId}/money`)).body.balances;
  assert.equal(bal.people.find((p) => p.person_id === p1).net, -200000);
  await owner.put(`/api/trips/${tripId}/fx/JPY`, { rate_to_base: 170 });
  const j = await owner.post(`/api/trips/${tripId}/settlements`, { from_person: p1, to_person: p2, amount: 1000, currency: 'JPY', fx_source: 'plan' });
  assert.equal(j.status, 201);
  assert.equal(j.body.settlement.base_amount, 170000);
  assert.equal(j.body.settlement.fx_rate_to_base, 170);
  bal = (await owner.get(`/api/trips/${tripId}/money`)).body.balances;
  assert.equal(bal.people.find((p) => p.person_id === p1).net, -30000);
  assert.equal(bal.people.reduce((x, p) => x + p.net, 0), 0);
  assert.equal((await owner.post(`/api/trips/${tripId}/settlements`, { from_person: p1, to_person: p1, amount: 5 })).status, 400);
  assert.equal((await owner.post(`/api/trips/${tripId}/settlements`, { from_person: p1, to_person: p2, amount: 0 })).status, 400);
  assert.equal((await owner.post(`/api/trips/${tripId}/settlements`, { from_person: p1, to_person: p2, amount: 5, currency: 'USD' })).status, 400, 'no rate');
  assert.equal((await owner.del(`/api/trips/${tripId}/settlements/${j.body.settlement.id}`, { version: 9 })).status, 409);
  assert.equal((await owner.del(`/api/trips/${tripId}/settlements/${j.body.settlement.id}`, { version: 1 })).status, 200);
  const m = (await owner.get(`/api/trips/${tripId}/money`)).body;
  assert.equal(m.settlements.length, 1);
  assert.deepEqual(m.log.filter((l) => l.entity === 'settlement').map((l) => l.action), ['delete', 'create', 'create']);
});

// 1×1 PNG and a tiny JPEG header
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]).toString('base64');

test('receipts: upload, fetch (no-store), replace, delete; bad mime/magic/size', async () => {
  const { owner, tripId, p1, p2 } = await setup();
  const e = (await owner.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2))).body.expense;
  const url = `/api/trips/${tripId}/expenses/${e.id}/receipt`;
  assert.equal((await owner.get(url)).status, 404);
  assert.equal((await owner.post(url, { mime: 'image/gif', b64: PNG })).status, 400, 'bad mime');
  assert.equal((await owner.post(url, { mime: 'image/jpeg', b64: PNG })).status, 400, 'magic mismatch');
  assert.equal((await owner.post(url, { mime: 'image/png', b64: Buffer.from('hello world').toString('base64') })).status, 400, 'not an image');
  const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(460 * 1024)]).toString('base64');
  assert.equal((await owner.post(url, { mime: 'image/jpeg', b64: big })).status, 413, 'decoded > 450 KB');
  const huge = Buffer.alloc(800 * 1024).toString('base64');
  assert.equal((await owner.post(url, { mime: 'image/jpeg', b64: huge })).status, 413, 'body > 700 KB');
  const up = await owner.post(url, { mime: 'image/png', b64: PNG });
  assert.equal(up.status, 200, JSON.stringify(up.body));
  const g = await fetch(srv.base + url, { headers: { Cookie: owner.cookie } });
  assert.equal(g.status, 200);
  assert.equal(g.headers.get('content-type'), 'image/png');
  assert.equal(g.headers.get('cache-control'), 'no-store');
  assert.deepEqual(Buffer.from(await g.arrayBuffer()), Buffer.from(PNG, 'base64'));
  let m = (await owner.get(`/api/trips/${tripId}/money`)).body;
  assert.equal(m.expenses[0].has_receipt, true);
  assert.equal(m.expenses[0].version, e.version, 'a receipt does not bump the expense version');
  assert.equal((await owner.post(url, { mime: 'image/jpeg', b64: JPEG })).status, 200, 'replace');
  const stranger = await user(srv.base, 'Stranger');
  assert.equal((await stranger.get(url)).status, 404, 'non-member');
  assert.equal((await stranger.post(url, { mime: 'image/png', b64: PNG })).status, 404);
  const viewer = await user(srv.base, 'Viewer');
  await join(owner, viewer, tripId, 'viewer');
  assert.equal((await fetch(srv.base + url, { headers: { Cookie: viewer.cookie } })).status, 200, 'members can view');
  assert.equal((await viewer.del(url)).status, 403);
  assert.equal((await owner.del(url)).status, 200);
  assert.equal((await owner.del(url)).status, 404);
  m = (await owner.get(`/api/trips/${tripId}/money`)).body;
  assert.equal(m.expenses[0].has_receipt, false);
  assert.deepEqual(m.log.filter((l) => l.entity === 'receipt').map((l) => l.action), ['delete', 'update', 'create']);
  assert.deepEqual(m.log.find((l) => l.entity === 'receipt' && l.action === 'create').after, { mime: 'image/png', size: Buffer.from(PNG, 'base64').length });
});

test('history: log rows carry who + before/after snapshots with shares', async () => {
  const { owner, tripId, p1, p2 } = await setup();
  const e = (await owner.post(`/api/trips/${tripId}/expenses`, expenseBody(p1, p2))).body.expense;
  await owner.patch(`/api/trips/${tripId}/expenses/${e.id}`, { version: e.version, title: 'Late dinner', split_method: 'treating' });
  const m = (await owner.get(`/api/trips/${tripId}/money`)).body;
  const [upd, cre] = m.log;
  assert.equal(upd.action, 'update');
  assert.equal(upd.by, 'An');
  assert.equal(upd.before.title, 'Dinner');
  assert.equal(upd.after.title, 'Late dinner');
  assert.deepEqual(upd.before.shares.map((s) => s.computed_amount), [500001, 500000]);
  assert.deepEqual(upd.after.shares.map((s) => s.computed_amount), [1000001, 0]);
  assert.equal(cre.action, 'create');
  assert.equal(cre.after.shares.length, 2);
  // the generic change log (Changes page) sees it too
  const ch = await owner.get(`/api/trips/${tripId}/changes`);
  assert.ok(ch.body.changes.some((c) => c.entity === 'expense' && c.action === 'update'));
});

test('USD-base trip rounds to cents', async () => {
  const owner = await user(srv.base, 'Us');
  const { tripId, view } = await makeTrip(owner, { base_currency: 'USD', people: ['B', 'C'] });
  const [a] = view.people.map((p) => p.id);
  const r = await owner.post(`/api/trips/${tripId}/expenses`, { title: 'Snacks', amount: 100, currency: 'USD', paid_by: a, split_method: 'equal', spent_on: '2027-01-02' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(r.body.expense.shares.map((s) => s.computed_amount), [33.34, 33.33, 33.33]);
});

// AC-MO-16: past trips are read-only (no Add, Edit, Delete or Settle), enforced by the server as well.
test('past trip: expense, receipt and settlement writes answer 409 trip_ended; the money view still loads', async () => {
  const { owner, tripId, p1, p2 } = await setup();
  const T = `/api/trips/${tripId}`;
  const e = (await owner.post(`${T}/expenses`, expenseBody(p1, p2))).body.expense;
  const s = await owner.post(`${T}/settlements`, { from_person: p1, to_person: p2, amount: 1000 });
  assert.equal(s.status, 201, JSON.stringify(s.body));
  await srv.db.run("UPDATE trips SET start_date = '2020-01-01', end_date = '2020-01-05' WHERE id = ?", tripId);
  const writes = [
    owner.post(`${T}/expenses`, expenseBody(p1, p2)),
    owner.patch(`${T}/expenses/${e.id}`, { version: e.version, title: 'X' }),
    owner.del(`${T}/expenses/${e.id}`, { version: e.version }),
    owner.post(`${T}/expenses/${e.id}/restore`, {}),
    owner.post(`${T}/expenses/${e.id}/receipt`, { mime: 'image/jpeg', b64: 'AAAA' }),
    owner.del(`${T}/expenses/${e.id}/receipt`, {}),
    owner.post(`${T}/settlements`, { from_person: p1, to_person: p2, amount: 1000 }),
    owner.del(`${T}/settlements/${s.body.settlement.id}`, { version: s.body.settlement.version }),
  ];
  for (const r of await Promise.all(writes)) {
    assert.equal(r.status, 409, JSON.stringify(r.body));
    assert.equal(r.body.error.code, 'trip_ended');
  }
  const m = await owner.get(`${T}/money`);
  assert.equal(m.status, 200);
  assert.equal(m.body.expenses.length, 1);
});
