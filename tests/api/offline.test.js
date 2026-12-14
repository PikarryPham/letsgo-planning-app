'use strict';
// Offline queue, server side: Idempotency-Key replays (server/lib/idempotency.js) + the writes the outbox replays are safe.
// Run alone: TP_MODULES=money,checklist,purchases node --test tests/api/offline.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip, join } = require('../helpers');
const idempotency = require('../../server/lib/idempotency');

let srv;
before(async () => { srv = await startServer({ modules: ['money', 'checklist', 'purchases'] }); });
after(async () => { await srv.close(); });

const key = () => `k${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
const K = (k) => ({ headers: { 'Idempotency-Key': k } });

async function setup() {
  const a = await user(srv.base, 'Owner');
  const { tripId, view } = await makeTrip(a, { people: ['Bao'] });
  const me = view.people.find((p) => p.name === 'Owner');
  const T = (p = '') => `/api/trips/${tripId}${p}`;
  return { a, tripId, view, me, T };
}

const expense = (me, extra = {}) => ({ title: 'Dinner', amount: 300000, currency: 'VND', fx_source: 'base', fx_rate_to_base: 1, paid_by: me.id, split_method: 'equal', spent_on: '2027-01-02', ...extra });

test('a replayed POST with the same Idempotency-Key creates one expense and returns the stored answer', async () => {
  const { a, me, T } = await setup();
  const k = key();
  const r1 = await a.post(T('/expenses'), expense(me), K(k));
  assert.equal(r1.status, 201, JSON.stringify(r1.body));
  assert.equal(r1.headers.get('idempotent-replayed'), null);
  const r2 = await a.post(T('/expenses'), expense(me), K(k));
  assert.equal(r2.status, 201);
  assert.equal(r2.headers.get('idempotent-replayed'), 'true');
  assert.deepEqual(r2.body, r1.body, 'same body as the first answer');
  const list = (await a.get(T('/money'))).body.expenses;
  assert.equal(list.length, 1, 'no duplicate');
  // Without a key (or with a new one) a POST creates again, as before.
  assert.equal((await a.post(T('/expenses'), expense(me), K(key()))).status, 201);
  assert.equal((await a.get(T('/money'))).body.expenses.length, 2);
});

test('a re-sent versioned edit whose answer was lost gets the stored 200, not a false 409', async () => {
  const { a, me, T } = await setup();
  const e = (await a.post(T('/expenses'), expense(me))).body.expense;
  const k = key();
  const r1 = await a.patch(T(`/expenses/${e.id}`), { version: e.version, title: 'Late dinner' }, K(k));
  assert.equal(r1.status, 200);
  const r2 = await a.patch(T(`/expenses/${e.id}`), { version: e.version, title: 'Late dinner' }, K(k));
  assert.equal(r2.status, 200, 'replay, not a version conflict');
  assert.equal(r2.body.expense.version, r1.body.expense.version);
  // A different key with the stale version is a real conflict (another write): 409, which the outbox drops.
  const r3 = await a.patch(T(`/expenses/${e.id}`), { version: e.version, title: 'Overwrite' }, K(key()));
  assert.equal(r3.status, 409);
  assert.equal((await a.get(T('/money'))).body.expenses[0].title, 'Late dinner', 'the newer change is never overwritten');
});

test('rejections are not stored: the same key runs again once the request is valid', async () => {
  const { a, me, T } = await setup();
  const k = key();
  const bad = await a.post(T('/expenses'), expense(me, { amount: -1 }), K(k));
  assert.equal(bad.status, 400);
  const ok = await a.post(T('/expenses'), expense(me), K(k));
  assert.equal(ok.status, 201);
  assert.equal(ok.headers.get('idempotent-replayed'), null);
});

test('keys are per user, bound to one method + path, and validated', async () => {
  const { a, tripId, me, T } = await setup();
  const b = await user(srv.base, 'Editor');
  await join(a, b, tripId, 'editor');
  const k = key();
  assert.equal((await a.post(T('/expenses'), expense(me), K(k))).status, 201);
  const other = await b.post(T('/expenses'), expense(me, { title: 'Taxi' }), K(k));
  assert.equal(other.status, 201, 'another user with the same key is independent');
  assert.equal(other.headers.get('idempotent-replayed'), null);
  assert.equal(other.body.expense.title, 'Taxi');

  const reuse = await a.post(T('/checklist'), { title: 'Visa' }, K(k));
  assert.equal(reuse.status, 400, 'same key on another path');
  assert.equal(reuse.body.error.code, 'idempotency_mismatch');
  for (const badKey of ['short', 'has space in it', 'x'.repeat(101), 'semi;colon1']) {
    assert.equal((await a.post(T('/checklist'), { title: 'Visa' }, K(badKey))).status, 400, badKey);
  }
  // Stranger: still 404 (access checks run as usual; nothing is stored for them).
  const c = await user(srv.base, 'Stranger');
  assert.equal((await c.post(T('/checklist'), { title: 'x' }, K(key()))).status, 404);
  // GET ignores the header.
  assert.equal((await a.get(T('/checklist'), K('bad key'))).status, 200);
});

test('a replay while the first request is still running → 503 (kept queued); an abandoned one runs again', async () => {
  const { a, T } = await setup();
  const k = key();
  await srv.db.run('INSERT INTO idempotency_keys (user_id, idem_key, method, path, status, body, created_at) VALUES (?, ?, ?, ?, 0, NULL, ?)',
    a.user.id, k, 'POST', T('/checklist'), new Date().toISOString());
  const busy = await a.post(T('/checklist'), { title: 'Visa' }, K(k));
  assert.equal(busy.status, 503);
  assert.equal(busy.body.error.code, 'in_progress');
  await srv.db.run('UPDATE idempotency_keys SET created_at = ? WHERE user_id = ? AND idem_key = ?', new Date(Date.now() - 5 * 60e3).toISOString(), a.user.id, k);
  const again = await a.post(T('/checklist'), { title: 'Visa' }, K(k));
  assert.equal(again.status, 201);
  const row = await srv.db.get('SELECT status FROM idempotency_keys WHERE user_id = ? AND idem_key = ?', a.user.id, k);
  assert.equal(row.status, 201);
});

test('stored keys expire after 7 days', async () => {
  const { a, T } = await setup();
  const old = key();
  const fresh = key();
  await srv.db.run('INSERT INTO idempotency_keys (user_id, idem_key, method, path, status, body, created_at) VALUES (?, ?, ?, ?, 201, ?, ?)',
    a.user.id, old, 'POST', T('/checklist'), '{}', new Date(Date.now() - 8 * 864e5).toISOString());
  assert.equal((await a.post(T('/checklist'), { title: 'Visa' }, K(fresh))).status, 201);
  const n = await idempotency.purge(srv.db);
  assert.ok(n >= 1);
  assert.equal(await srv.db.get('SELECT 1 AS x FROM idempotency_keys WHERE idem_key = ?', old), undefined);
  assert.ok(await srv.db.get('SELECT 1 AS x FROM idempotency_keys WHERE idem_key = ?', fresh));
});

test('replayed ticks and reviews are absolute (the outbox may re-send them safely)', async () => {
  const { a, me, T } = await setup();
  const task = (await a.post(T('/checklist'), { title: 'Insurance' })).body.item;
  for (let i = 0; i < 2; i++) assert.equal((await a.post(T(`/checklist/${task.id}/done`), { done: true }, K(key()))).status, 200);
  let items = (await a.get(T('/checklist'))).body.items;
  assert.equal(items[0].done, true);
  assert.equal(items[0].done_by, me.id);

  const pk = (await a.post(T('/packing'), { label: 'Charger' })).body.item;
  for (let i = 0; i < 2; i++) assert.equal((await a.post(T(`/packing/${pk.id}/tick`), { packed: true }, K(key()))).status, 200);
  const packing = (await a.get(T('/checklist'))).body.packing;
  assert.equal(packing[0].packed_by, me.id);

  const pu = (await a.post(T('/purchases'), { title: 'JR Pass', amount: 1000000 })).body.item;
  for (let i = 0; i < 2; i++) assert.equal((await a.post(T(`/purchases/${pu.id}/done`), { done: true }, K(key()))).status, 200);
  items = (await a.get(T('/purchases'))).body.items;
  assert.equal(items[0].done, true);

  for (let i = 0; i < 2; i++) assert.equal((await a.put(T(`/feedback/checklist/${task.id}`), { status: 'confirmed', note: 'ok' }, K(key()))).status, 200);
  const fb = (await a.get(T('/feedback?type=checklist'))).body.feedback;
  assert.equal(fb.length, 1, 'one review per person and target');
  assert.equal(fb[0].status, 'confirmed');

  // A queued packing add replayed with its key: one item.
  const k = key();
  await a.post(T('/packing'), { label: 'Adapter' }, K(k));
  await a.post(T('/packing'), { label: 'Adapter' }, K(k));
  assert.equal((await a.get(T('/checklist'))).body.packing.filter((p) => p.label === 'Adapter').length, 1);
});

test('a queued write for a role that lost access is rejected (4xx → dropped by the outbox), never stored', async () => {
  const { a, tripId, T } = await setup();
  const v = await user(srv.base, 'Viewer');
  await join(a, v, tripId, 'viewer');
  const task = (await a.post(T('/checklist'), { title: 'Visa' })).body.item;
  const k = key();
  const r = await v.post(T(`/checklist/${task.id}/done`), { done: true }, K(k));
  assert.equal(r.status, 403);
  assert.equal(await srv.db.get('SELECT 1 AS x FROM idempotency_keys WHERE idem_key = ?', k), undefined);
});
