'use strict';
// Purchases module API. Run alone: TP_MODULES=purchases node --test tests/api/purchases.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip, join } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ modules: ['purchases'] }); });
after(async () => { await srv.close(); });

async function setup() {
  const a = await user(srv.base, 'Owner');
  const { tripId, view } = await makeTrip(a, { people: ['Bao'] });
  const me = view.people.find((p) => p.name === 'Owner');
  const bao = view.people.find((p) => p.name === 'Bao');
  const T = (p = '') => `/api/trips/${tripId}${p}`;
  return { a, tripId, view, me, bao, T };
}

test('groups + items CRUD; who parsed; booleans decoded', async () => {
  const { a, me, bao, T } = await setup();
  const g = await a.post(T('/purchase-groups'), { label: 'Klook · tours', via: 'app', buyer_person_id: me.id, note: 'Use the shared card' });
  assert.equal(g.status, 201, JSON.stringify(g.body));
  const it = await a.post(T('/purchases'), {
    group_id: g.body.group.id, title: 'Nara day tour', kind: 'tour', country: 'Japan', link: 'https://example.com/tour',
    amount: 2400000, pax: 2, who: [me.id, bao.id, me.id], buy_by: '2026-12-01', cancel_by: '2026-12-20',
    detail: 'Meet at 8:00 · Bring cash', message: 'Hello, we booked…', in_total: true,
  });
  assert.equal(it.status, 201, JSON.stringify(it.body));
  const p = it.body.item;
  assert.deepEqual(p.who, [me.id, bao.id], 'who is an array, deduplicated');
  assert.equal(p.optional, false);
  assert.equal(p.in_total, true);
  assert.equal(p.done, false);
  assert.equal(p.charged, null);

  const bare = (await a.post(T('/purchases'), { title: 'eSIM', kind: 'esim' })).body.item;
  assert.deepEqual(bare.who, []);
  assert.equal(bare.pax, 1);
  assert.equal(bare.group_id, null);

  const list = (await a.get(T('/purchases'))).body;
  assert.deepEqual(Object.keys(list).sort(), ['groups', 'items']);
  assert.equal(list.groups.length, 1);
  assert.equal(list.items.length, 2);
  assert.ok(Array.isArray(list.items[0].who));

  const up = await a.patch(T(`/purchases/${p.id}`), { version: 1, title: 'Nara + Kyoto tour', who: [bao.id], optional: true });
  assert.equal(up.status, 200);
  assert.deepEqual(up.body.item.who, [bao.id]);
  assert.equal(up.body.item.optional, true);
  assert.equal(up.body.item.version, 2);

  const gu = await a.patch(T(`/purchase-groups/${g.body.group.id}`), { version: 1, label: 'Klook', via: null });
  assert.equal(gu.status, 200);
  assert.equal(gu.body.group.via, null);

  // deleting a group keeps its items (group_id → null)
  assert.equal((await a.del(T(`/purchase-groups/${g.body.group.id}`), { version: 2 })).status, 200);
  const after1 = (await a.get(T('/purchases'))).body;
  assert.equal(after1.groups.length, 0);
  assert.equal(after1.items.find((x) => x.id === p.id).group_id, null);

  assert.equal((await a.del(T(`/purchases/${p.id}`), {})).status, 400, 'version required');
  assert.equal((await a.del(T(`/purchases/${p.id}`), { version: 2 })).status, 200);
  assert.equal((await a.get(T('/purchases'))).body.items.length, 1);
});

test('validation → 400 (dates, enums, URLs, amounts, pax, who ids, group ids)', async () => {
  const { a, T } = await setup();
  const cases = [
    [{}, 'title'],
    [{ title: 'x', kind: 'boat' }, 'kind'],
    [{ title: 'x', buy_by: '2026-02-30x' }, 'buy_by'],
    [{ title: 'x', cancel_by: 'tomorrow' }, 'cancel_by'],
    [{ title: 'x', link: 'ftp://example.com' }, 'link'],
    [{ title: 'x', link: 'javascript:alert(1)' }, 'link'],
    [{ title: 'x', amount: -1 }, 'amount'],
    [{ title: 'x', amount: 'lots' }, 'amount'],
    [{ title: 'x', pax: 0 }, 'pax'],
    [{ title: 'x', pax: 1.5 }, 'pax'],
    [{ title: 'x', who: 'Bao' }, 'who'],
    [{ title: 'x', who: ['nobody'] }, 'who'],
    [{ title: 'x', who: [42] }, 'who'],
    [{ title: 'x', group_id: 'nogroup' }, 'group_id'],
    [{ title: 'x', message: 'm'.repeat(2001) }, 'message'],
    [{ title: 'x', optional: 1 }, 'optional'],
  ];
  for (const [body, f] of cases) {
    const r = await a.post(T('/purchases'), body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok(r.body.error.fields[f], `${f}: ${JSON.stringify(r.body)}`);
  }
  for (const [body, f] of [[{}, 'label'], [{ label: 'x', via: 'pigeon' }, 'via'], [{ label: 'x', buyer_person_id: 'nobody' }, 'buyer_person_id']]) {
    const r = await a.post(T('/purchase-groups'), body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok(r.body.error.fields[f], f);
  }
});

test('done tick + charged: stamps, no version bump on tick, summary total/paid follow', async () => {
  const { a, me, T } = await setup();
  const s0 = (await a.get(T('/summary'))).body;
  const it = (await a.post(T('/purchases'), { title: 'Hotel Kyoto', kind: 'hotel', amount: 6000000, pax: 2, in_total: true })).body.item;
  await a.post(T('/purchases'), { title: 'Optional show', amount: 1000000, pax: 2, in_total: true, optional: true });
  await a.post(T('/purchases'), { title: 'Not in plan', amount: 1000000, pax: 1 });
  const s1 = (await a.get(T('/summary'))).body;
  assert.equal(s1.total_pp, s0.total_pp + 3000000, 'only in_total && !optional, amount / pax');

  const d = await a.post(T(`/purchases/${it.id}/done`), { done: true });
  assert.equal(d.status, 200);
  assert.equal(d.body.item.done, true);
  assert.equal(d.body.item.done_by, me.id);
  assert.equal(d.body.item.version, 1, 'tick keeps the version');
  assert.equal((await a.get(T('/summary'))).body.paid_pp, s1.paid_pp + 3000000);

  const c = await a.post(T(`/purchases/${it.id}/charged`), { charged: 5800000, version: 1 });
  assert.equal(c.status, 200, JSON.stringify(c.body));
  assert.equal(c.body.item.charged, 5800000);
  assert.equal(c.body.item.charged_by, me.id);
  assert.ok(c.body.item.charged_at);
  assert.equal(c.body.item.version, 2);
  assert.equal((await a.get(T('/summary'))).body.paid_pp, s1.paid_pp + 2900000, 'paid uses the charged amount');

  assert.equal((await a.post(T(`/purchases/${it.id}/charged`), { charged: 1, version: 1 })).status, 409, 'stale version');
  assert.equal((await a.post(T(`/purchases/${it.id}/charged`), { charged: -1, version: 2 })).status, 400);
  assert.equal((await a.post(T(`/purchases/${it.id}/charged`), { version: 2 })).status, 400, 'charged must be given');
  assert.equal((await a.post(T(`/purchases/${it.id}/charged`), { charged: 5 })).status, 400, 'version required');
  const cl = await a.post(T(`/purchases/${it.id}/charged`), { charged: null, version: 2 });
  assert.equal(cl.body.item.charged, null);
  assert.equal(cl.body.item.charged_by, null);

  const u = await a.post(T(`/purchases/${it.id}/done`), { done: false });
  assert.equal(u.body.item.done, false);
  assert.equal(u.body.item.done_by, null);
  assert.equal((await a.get(T('/summary'))).body.paid_pp, s1.paid_pp);
  assert.equal((await a.post(T(`/purchases/${it.id}/done`), { done: 'yes' })).status, 400);

  const ch = (await a.get(T('/changes?limit=200'))).body.changes;
  assert.ok(ch.filter((x) => x.entity === 'purchase' && x.entity_id === it.id).length >= 5, 'tick/charged are change-logged');
});

test('roles: viewer reads but cannot write (403)', async () => {
  const { a, tripId, T } = await setup();
  const v = await user(srv.base, 'Viewer');
  await join(a, v, tripId, 'viewer');
  const g = (await a.post(T('/purchase-groups'), { label: 'Site' })).body.group;
  const it = (await a.post(T('/purchases'), { title: 'Ticket' })).body.item;
  assert.equal((await v.get(T('/purchases'))).status, 200);
  assert.equal((await v.post(T('/purchase-groups'), { label: 'x' })).status, 403);
  assert.equal((await v.patch(T(`/purchase-groups/${g.id}`), { version: 1, label: 'x' })).status, 403);
  assert.equal((await v.del(T(`/purchase-groups/${g.id}`), { version: 1 })).status, 403);
  assert.equal((await v.post(T('/purchases'), { title: 'x' })).status, 403);
  assert.equal((await v.patch(T(`/purchases/${it.id}`), { version: 1, title: 'x' })).status, 403);
  assert.equal((await v.del(T(`/purchases/${it.id}`), { version: 1 })).status, 403);
  assert.equal((await v.post(T(`/purchases/${it.id}/done`), { done: true })).status, 403);
  assert.equal((await v.post(T(`/purchases/${it.id}/charged`), { charged: 1, version: 1 })).status, 403);
});

test('isolation: other trip person/group/item ids → 400/404', async () => {
  const one = await setup();
  const two = await setup();
  const stranger = await user(srv.base, 'Stranger');
  const g1 = (await one.a.post(one.T('/purchase-groups'), { label: 'Trip 1 site' })).body.group;
  const it1 = (await one.a.post(one.T('/purchases'), { title: 'Trip 1 item', group_id: g1.id })).body.item;

  assert.equal((await stranger.get(one.T('/purchases'))).status, 404);
  assert.equal((await two.a.patch(two.T(`/purchases/${it1.id}`), { version: 1, title: 'hack' })).status, 404);
  assert.equal((await two.a.del(two.T(`/purchases/${it1.id}`), { version: 1 })).status, 404);
  assert.equal((await two.a.post(two.T(`/purchases/${it1.id}/done`), { done: true })).status, 404);
  assert.equal((await two.a.post(two.T(`/purchases/${it1.id}/charged`), { charged: 1, version: 1 })).status, 404);
  assert.equal((await two.a.patch(two.T(`/purchase-groups/${g1.id}`), { version: 1, label: 'hack' })).status, 404);
  assert.equal((await two.a.post(two.T('/purchases'), { title: 'x', group_id: g1.id })).status, 400);
  assert.equal((await two.a.post(two.T('/purchases'), { title: 'x', who: [one.me.id] })).status, 400);
  assert.equal((await two.a.post(two.T('/purchase-groups'), { label: 'x', buyer_person_id: one.bao.id })).status, 400);
  const own = (await two.a.post(two.T('/purchases'), { title: 'Mine' })).body.item;
  assert.equal((await two.a.patch(two.T(`/purchases/${own.id}`), { version: 1, group_id: g1.id })).status, 400);
  assert.equal((await one.a.get(one.T('/purchases'))).body.items[0].title, 'Trip 1 item');
});

test('stale version → 409 with current row (groups and items)', async () => {
  const { a, tripId, T } = await setup();
  const b = await user(srv.base, 'Editor');
  await join(a, b, tripId, 'editor');
  const g = (await a.post(T('/purchase-groups'), { label: 'Booking' })).body.group;
  const it = (await a.post(T('/purchases'), { title: 'Room' })).body.item;
  await a.patch(T(`/purchases/${it.id}`), { version: 1, title: 'Twin room' });
  const r = await b.patch(T(`/purchases/${it.id}`), { version: 1, title: 'Double room' });
  assert.equal(r.status, 409);
  assert.equal(r.body.error.current.title, 'Twin room');
  await a.patch(T(`/purchase-groups/${g.id}`), { version: 1, label: 'Booking.com' });
  const rg = await b.patch(T(`/purchase-groups/${g.id}`), { version: 1, label: 'Agoda' });
  assert.equal(rg.status, 409);
  assert.equal(rg.body.error.current.label, 'Booking.com');
  assert.equal((await b.del(T(`/purchase-groups/${g.id}`), { version: 1 })).status, 409);
});

// AC-PU-11: a past trip disables ticks (and every other purchases write) on the server too.
test('past trip: purchases and group writes answer 409 trip_ended; reads still work', async () => {
  const { a, T, tripId } = await setup();
  const g = (await a.post(T('/purchase-groups'), { label: 'Klook' })).body.group;
  const p = (await a.post(T('/purchases'), { group_id: g.id, title: 'Museum', amount: 300000, pax: 2 })).body.item;
  await srv.db.run("UPDATE trips SET start_date = '2020-01-01', end_date = '2020-01-05' WHERE id = ?", tripId);
  const writes = [
    a.post(T('/purchase-groups'), { label: 'New' }),
    a.patch(T(`/purchase-groups/${g.id}`), { version: g.version, label: 'X' }),
    a.del(T(`/purchase-groups/${g.id}`), { version: g.version }),
    a.post(T('/purchases'), { title: 'New' }),
    a.patch(T(`/purchases/${p.id}`), { version: p.version, title: 'X' }),
    a.del(T(`/purchases/${p.id}`), { version: p.version }),
    a.post(T(`/purchases/${p.id}/done`), { done: true }),
    a.post(T(`/purchases/${p.id}/charged`), { version: p.version, charged: 1 }),
  ];
  for (const r of await Promise.all(writes)) {
    assert.equal(r.status, 409, JSON.stringify(r.body));
    assert.equal(r.body.error.code, 'trip_ended');
  }
  const list = await a.get(T('/purchases'));
  assert.equal(list.status, 200);
  assert.equal(list.body.items.length, 1);
  assert.equal(list.body.items[0].done, false);
});
