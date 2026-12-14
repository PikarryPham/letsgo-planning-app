'use strict';
// Shopping module API (migration 006). Run alone: TP_MODULES=shopping node --test tests/api/shopping.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip, join } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ modules: ['shopping'] }); });
after(async () => { await srv.close(); });

async function setup() {
  const a = await user(srv.base, 'Owner');
  const { tripId, view } = await makeTrip(a, { people: ['Bao'] });
  const me = view.people.find((p) => p.name === 'Owner');
  const bao = view.people.find((p) => p.name === 'Bao');
  const T = (p = '') => `/api/trips/${tripId}${p}`;
  return { a, tripId, view, me, bao, T };
}

test('CRUD: defaults, list ordered by shop, update bumps version, delete needs version', async () => {
  const { a, bao, T } = await setup();
  const r = await a.post(T('/shopping'), { label: 'Matcha', shop: 'Uji Market', qty: 2, price: 1200, currency: 'jpy', for_person_id: bao.id });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const it = r.body.item;
  assert.equal(it.currency, 'JPY', 'currency upper-cased');
  assert.equal(it.qty, 2);
  assert.equal(it.for_person_id, bao.id);
  assert.equal(it.bought_by, null);
  assert.equal(it.version, 1);
  const d = (await a.post(T('/shopping'), { label: 'Socks' })).body.item;
  assert.equal(d.qty, 1, 'qty defaults to 1');
  assert.equal(d.shop, null);
  await a.post(T('/shopping'), { label: 'Knife', shop: 'Aritsugu' });

  const list = (await a.get(T('/shopping'))).body;
  assert.deepEqual(Object.keys(list), ['items']);
  assert.deepEqual(list.items.map((x) => x.label), ['Socks', 'Knife', 'Matcha'], 'no shop first, then by shop name');

  const up = await a.patch(T(`/shopping/${it.id}`), { version: 1, qty: 3, shop: 'Nishiki' });
  assert.equal(up.status, 200);
  assert.equal(up.body.item.qty, 3);
  assert.equal(up.body.item.version, 2);

  assert.equal((await a.del(T(`/shopping/${it.id}`), {})).status, 400, 'delete needs version');
  assert.equal((await a.del(T(`/shopping/${it.id}`), { version: 2 })).status, 200);
  assert.equal((await a.get(T('/shopping'))).body.items.length, 2);
});

test('stale version → 409 with the current row', async () => {
  const { a, T } = await setup();
  const it = (await a.post(T('/shopping'), { label: 'Tea' })).body.item;
  assert.equal((await a.patch(T(`/shopping/${it.id}`), { version: 1, note: 'first' })).status, 200);
  const stale = await a.patch(T(`/shopping/${it.id}`), { version: 1, note: 'second' });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.error.current.note, 'first');
  assert.equal((await a.del(T(`/shopping/${it.id}`), { version: 1 })).status, 409);
  assert.equal((await a.patch(T(`/shopping/${it.id}`), { note: 'x' })).status, 400, 'patch needs version');
});

test('validation → 400', async () => {
  const { a, T } = await setup();
  const cases = [
    [{}, 'label'],
    [{ label: 'x'.repeat(201) }, 'label'],
    [{ label: 'x', qty: 0 }, 'qty'],
    [{ label: 'x', qty: 1000 }, 'qty'],
    [{ label: 'x', price: -1 }, 'price'],
    [{ label: 'x', currency: '12' }, 'currency'],
    [{ label: 'x', link: 'javascript:alert(1)' }, 'link'],
    [{ label: 'x', for_person_id: 'nope' }, 'for_person_id'],
  ];
  for (const [body, name] of cases) {
    const r = await a.post(T('/shopping'), body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok(r.body.error.fields[name], `${name}: ${JSON.stringify(r.body)}`);
  }
});

test('bought tick: stamps the acting person, no version bump, untick clears, change-logged', async () => {
  const { a, me, T } = await setup();
  const it = (await a.post(T('/shopping'), { label: 'Kit Kat' })).body.item;
  const t = await a.post(T(`/shopping/${it.id}/bought`), { bought: true });
  assert.equal(t.status, 200);
  assert.equal(t.body.item.bought_by, me.id);
  assert.ok(t.body.item.bought_at);
  assert.equal(t.body.item.version, 1, 'ticks do not bump the version');
  assert.equal((await a.patch(T(`/shopping/${it.id}`), { version: 1, note: 'ok' })).status, 200, 'an open form still saves');
  const u = await a.post(T(`/shopping/${it.id}/bought`), { bought: false });
  assert.equal(u.body.item.bought_by, null);
  assert.equal(u.body.item.bought_at, null);
  assert.equal((await a.post(T(`/shopping/${it.id}/bought`), {})).status, 400);
  assert.equal((await a.post(T('/shopping/nope/bought'), { bought: true })).status, 404);
  const ch = (await a.get(T('/changes?limit=200'))).body.changes.filter((c) => c.entity === 'shopping' && c.entity_id === it.id);
  assert.ok(ch.some((c) => c.action === 'create'));
  assert.ok(ch.filter((c) => c.action === 'update').length >= 3, 'ticks and edits are change-logged');
});

test('roles: viewer reads only; editor writes; tick needs a claimed person', async () => {
  const { a, tripId, T } = await setup();
  const it = (await a.post(T('/shopping'), { label: 'Owner item' })).body.item;
  const v = await user(srv.base, 'Viewer');
  await join(a, v, tripId, 'viewer');
  assert.equal((await v.get(T('/shopping'))).status, 200);
  assert.equal((await v.post(T('/shopping'), { label: 'Nope' })).status, 403);
  assert.equal((await v.patch(T(`/shopping/${it.id}`), { version: 1, label: 'x' })).status, 403);
  assert.equal((await v.del(T(`/shopping/${it.id}`), { version: 1 })).status, 403);
  assert.equal((await v.post(T(`/shopping/${it.id}/bought`), { bought: true })).status, 403);

  const e = await user(srv.base, 'Editor');
  await join(a, e, tripId, 'editor');
  const c = await e.post(T('/shopping'), { label: 'Editor item' });
  assert.equal(c.status, 201);
  const t = await e.post(T(`/shopping/${c.body.item.id}/bought`), { bought: true });
  assert.equal(t.status, 409, 'no claimed person yet');
  assert.match(t.body.error.message, /Bạn là/);
});

test('isolation: other trips and strangers cannot reach rows', async () => {
  const one = await setup();
  const two = await setup();
  const stranger = await user(srv.base, 'Stranger');
  const it1 = (await one.a.post(one.T('/shopping'), { label: 'Trip 1 item' })).body.item;
  assert.equal((await stranger.get(one.T('/shopping'))).status, 404);
  assert.equal((await stranger.post(one.T('/shopping'), { label: 'x' })).status, 404);
  assert.equal((await two.a.patch(two.T(`/shopping/${it1.id}`), { version: 1, label: 'hack' })).status, 404);
  assert.equal((await two.a.del(two.T(`/shopping/${it1.id}`), { version: 1 })).status, 404);
  assert.equal((await two.a.post(two.T(`/shopping/${it1.id}/bought`), { bought: true })).status, 404);
  const r = await two.a.post(two.T('/shopping'), { label: 'x', for_person_id: one.me.id });
  assert.equal(r.status, 400);
  assert.ok(r.body.error.fields.for_person_id);
  assert.equal((await one.a.get(one.T('/shopping'))).body.items[0].label, 'Trip 1 item');
});
