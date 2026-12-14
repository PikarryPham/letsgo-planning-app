'use strict';
// Checklist module API: prep tasks + packing. Run alone: TP_MODULES=checklist node --test tests/api/checklist.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip, join } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ modules: ['checklist'] }); });
after(async () => { await srv.close(); });

async function setup() {
  const a = await user(srv.base, 'Owner');
  const { tripId, view } = await makeTrip(a, { people: ['Bao'] });
  const me = view.people.find((p) => p.name === 'Owner');
  const bao = view.people.find((p) => p.name === 'Bao');
  const T = (p = '') => `/api/trips/${tripId}${p}`;
  return { a, tripId, view, me, bao, T };
}

test('task CRUD: defaults, decoded booleans, owner modes, sorted by due date', async () => {
  const { a, me, T } = await setup();
  const r = await a.post(T('/checklist'), { title: 'Apply for visa', kind: 'visa', owner_person_id: me.id, due_date: '2026-12-10', price: 500000, detail: 'Photo · Passport copy' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const it = r.body.item;
  assert.equal(it.owner_mode, 'person', 'an owner id implies owner_mode=person');
  assert.equal(it.owner_person_id, me.id);
  assert.equal(it.status, 'todo');
  assert.equal(it.in_total, true);
  assert.equal(it.to_decide, false);
  assert.equal(it.done, false);
  assert.equal(it.version, 1);

  const both = await a.post(T('/checklist'), { title: 'Buy insurance', owner_mode: 'both', owner_person_id: me.id, status: 'waiting', to_decide: true });
  assert.equal(both.status, 201);
  assert.equal(both.body.item.owner_person_id, null, 'either/both carry no person id');
  assert.equal(both.body.item.due_date, null);
  assert.equal(both.body.item.to_decide, true);

  await a.post(T('/checklist'), { title: 'Early task', due_date: '2026-12-01' });
  const list = (await a.get(T('/checklist'))).body;
  assert.deepEqual(Object.keys(list).sort(), ['items', 'packing']);
  assert.deepEqual(list.items.map((x) => x.title), ['Early task', 'Apply for visa', 'Buy insurance'], 'by due date, no date last');

  const up = await a.patch(T(`/checklist/${it.id}`), { version: 1, title: 'Apply for e-visa', owner_mode: 'either' });
  assert.equal(up.status, 200);
  assert.equal(up.body.item.title, 'Apply for e-visa');
  assert.equal(up.body.item.owner_person_id, null);
  assert.equal(up.body.item.version, 2);

  const back = await a.patch(T(`/checklist/${it.id}`), { version: 2, owner_person_id: me.id });
  assert.equal(back.body.item.owner_mode, 'person');
  const cleared = await a.patch(T(`/checklist/${it.id}`), { version: 3, owner_person_id: null });
  assert.equal(cleared.body.item.owner_mode, 'none');

  assert.equal((await a.del(T(`/checklist/${it.id}`), {})).status, 400, 'delete needs version');
  assert.equal((await a.del(T(`/checklist/${it.id}`), { version: 4 })).status, 200);
  assert.equal((await a.get(T('/checklist'))).body.items.length, 2);
});

test('task validation → 400', async () => {
  const { a, T } = await setup();
  const cases = [
    [{}, 'title'],
    [{ title: 'x', due_date: '2026-13-45' }, 'due_date'],
    [{ title: 'x', due_date: '10/12/2026' }, 'due_date'],
    [{ title: 'x', kind: 'spaceship' }, 'kind'],
    [{ title: 'x', status: 'done' }, 'status'],
    [{ title: 'x', owner_mode: 'someone' }, 'owner_mode'],
    [{ title: 'x', owner_mode: 'person' }, 'owner_person_id'],
    [{ title: 'x', price: -5 }, 'price'],
    [{ title: 'x', map_url: 'javascript:alert(1)' }, 'map_url'],
    [{ title: 'x', est_currency: '12' }, 'est_currency'],
    [{ title: 'x'.repeat(301) }, 'title'],
    [{ title: 'x', to_decide: 'yes' }, 'to_decide'],
  ];
  for (const [body, fieldName] of cases) {
    const r = await a.post(T('/checklist'), body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok(r.body.error.fields[fieldName], `${fieldName}: ${JSON.stringify(r.body)}`);
  }
});

test('done tick: no version, stamps done_by, updates summary checklist_open and total', async () => {
  const { a, me, T } = await setup();
  const before = (await a.get(T('/summary'))).body;
  const it = (await a.post(T('/checklist'), { title: 'Visa', price: 400000 })).body.item;
  await a.post(T('/checklist'), { title: 'Free task', price: 0 });
  await a.post(T('/checklist'), { title: 'Not counted', price: 900000, in_total: false });
  const s1 = (await a.get(T('/summary'))).body;
  assert.equal(s1.checklist_open, before.checklist_open + 3);
  assert.equal(s1.total_pp, before.total_pp + 400000, 'only in_total priced tasks count, per person');

  const d = await a.post(T(`/checklist/${it.id}/done`), { done: true });
  assert.equal(d.status, 200);
  assert.equal(d.body.item.done, true);
  assert.equal(d.body.item.done_by, me.id);
  assert.ok(d.body.item.done_at);
  assert.equal(d.body.item.version, 1, 'ticks do not bump the version');
  const s2 = (await a.get(T('/summary'))).body;
  assert.equal(s2.checklist_open, s1.checklist_open - 1);
  assert.equal(s2.paid_pp, s1.paid_pp + 400000);

  // an edit form opened before the tick still saves
  assert.equal((await a.patch(T(`/checklist/${it.id}`), { version: 1, note: 'ok' })).status, 200);
  const u = await a.post(T(`/checklist/${it.id}/done`), { done: false });
  assert.equal(u.body.item.done, false);
  assert.equal(u.body.item.done_by, null);
  assert.equal((await a.post(T(`/checklist/${it.id}/done`), {})).status, 400);
  assert.equal((await a.post(T('/checklist/nope/done'), { done: true })).status, 404);

  const ch = (await a.get(T('/changes?limit=200'))).body.changes;
  const ticks = ch.filter((c) => c.entity === 'checklist' && c.entity_id === it.id && c.action === 'update');
  assert.ok(ticks.length >= 3, 'ticks and edits are change-logged');
});

test('roles: viewer cannot write tasks (403) but can read and write packing', async () => {
  const { a, tripId, T } = await setup();
  const v = await user(srv.base, 'Viewer');
  await join(a, v, tripId, 'viewer');
  const it = (await a.post(T('/checklist'), { title: 'Owner task' })).body.item;
  assert.equal((await v.get(T('/checklist'))).status, 200);
  assert.equal((await v.post(T('/checklist'), { title: 'Nope' })).status, 403);
  assert.equal((await v.patch(T(`/checklist/${it.id}`), { version: 1, title: 'x' })).status, 403);
  assert.equal((await v.del(T(`/checklist/${it.id}`), { version: 1 })).status, 403);
  assert.equal((await v.post(T(`/checklist/${it.id}/done`), { done: true })).status, 403);

  const p = await v.post(T('/packing'), { label: 'Sunscreen', category: 'Toiletries' });
  assert.equal(p.status, 201, 'any member may add packing items');
  assert.equal((await v.patch(T(`/packing/${p.body.item.id}`), { version: 1, qty: 2 })).status, 200);
  // viewer has no claimed person yet → tick needs one
  const t = await v.post(T(`/packing/${p.body.item.id}/tick`), { packed: true });
  assert.equal(t.status, 409);
  assert.match(t.body.error.message, /Bạn là/);
  assert.equal((await v.del(T(`/packing/${p.body.item.id}`), { version: 2 })).status, 200);
});

test('isolation: other trip ids → 400/404; non-members → 404', async () => {
  const one = await setup();
  const two = await setup();
  const stranger = await user(srv.base, 'Stranger');
  const it1 = (await one.a.post(one.T('/checklist'), { title: 'Trip 1 task' })).body.item;
  const pk1 = (await one.a.post(one.T('/packing'), { label: 'Trip 1 socks' })).body.item;

  assert.equal((await stranger.get(one.T('/checklist'))).status, 404);
  assert.equal((await stranger.post(one.T('/packing'), { label: 'x' })).status, 404);
  // trip 2 owner cannot reach trip 1 rows through trip 2
  assert.equal((await two.a.patch(two.T(`/checklist/${it1.id}`), { version: 1, title: 'hack' })).status, 404);
  assert.equal((await two.a.post(two.T(`/checklist/${it1.id}/done`), { done: true })).status, 404);
  assert.equal((await two.a.del(two.T(`/checklist/${it1.id}`), { version: 1 })).status, 404);
  assert.equal((await two.a.patch(two.T(`/packing/${pk1.id}`), { version: 1, label: 'hack' })).status, 404);
  assert.equal((await two.a.post(two.T(`/packing/${pk1.id}/tick`), { packed: true })).status, 404);
  // other trip's person ids are rejected
  const r = await two.a.post(two.T('/checklist'), { title: 'x', owner_person_id: one.me.id });
  assert.equal(r.status, 400);
  assert.ok(r.body.error.fields.owner_person_id);
  assert.equal((await two.a.post(two.T('/packing'), { label: 'x', owner_person_id: one.bao.id })).status, 400);
  assert.equal((await one.a.get(one.T('/checklist'))).body.items[0].title, 'Trip 1 task');
});

test('stale version → 409 with current row (tasks and packing)', async () => {
  const { a, tripId, T } = await setup();
  const b = await user(srv.base, 'Editor');
  await join(a, b, tripId, 'editor');
  const it = (await a.post(T('/checklist'), { title: 'Book train' })).body.item;
  assert.equal((await a.patch(T(`/checklist/${it.id}`), { version: 1, title: 'Book the train' })).status, 200);
  const c = await b.patch(T(`/checklist/${it.id}`), { version: 1, title: 'Book a bus' });
  assert.equal(c.status, 409);
  assert.equal(c.body.error.current.title, 'Book the train');
  assert.equal((await b.del(T(`/checklist/${it.id}`), { version: 1 })).status, 409);

  const p = (await a.post(T('/packing'), { label: 'Hat' })).body.item;
  assert.equal((await a.patch(T(`/packing/${p.id}`), { version: 1, label: 'Sun hat' })).status, 200);
  const pc = await b.patch(T(`/packing/${p.id}`), { version: 1, label: 'Cap' });
  assert.equal(pc.status, 409);
  assert.equal(pc.body.error.current.label, 'Sun hat');
  assert.equal((await b.del(T(`/packing/${p.id}`), { version: 1 })).status, 409);
});

test('packing: validation, owner, tick sets packed_by = my person and clears it', async () => {
  const { a, me, bao, T } = await setup();
  const bad = [
    [{}, 'label'], [{ label: '   ' }, 'label'], [{ label: 'x'.repeat(201) }, 'label'],
    [{ label: 'x', category: 'c'.repeat(61) }, 'category'], [{ label: 'x', qty: 0 }, 'qty'], [{ label: 'x', qty: 100 }, 'qty'],
    [{ label: 'x', qty: 1.5 }, 'qty'], [{ label: 'x', owner_person_id: 'nobody' }, 'owner_person_id'],
  ];
  for (const [body, f] of bad) {
    const r = await a.post(T('/packing'), body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok(r.body.error.fields[f], f);
  }
  const shared = (await a.post(T('/packing'), { label: 'Adapter', category: 'Tech' })).body.item;
  assert.equal(shared.qty, 1);
  assert.equal(shared.owner_person_id, null);
  const own = (await a.post(T('/packing'), { label: 'Socks', category: 'Clothes', qty: 4, owner_person_id: bao.id })).body.item;
  assert.equal(own.owner_person_id, bao.id);
  assert.ok(own.position > shared.position);

  const t = await a.post(T(`/packing/${shared.id}/tick`), { packed: true });
  assert.equal(t.status, 200);
  assert.equal(t.body.item.packed_by, me.id);
  assert.ok(t.body.item.packed_at);
  assert.equal(t.body.item.version, 1);
  const u = await a.post(T(`/packing/${shared.id}/tick`), { packed: false });
  assert.equal(u.body.item.packed_by, null);
  assert.equal((await a.post(T(`/packing/${shared.id}/tick`), { packed: 'yes' })).status, 400);

  const list = (await a.get(T('/checklist'))).body.packing;
  assert.deepEqual(list.map((x) => x.label), ['Adapter', 'Socks']);
});

// AC-CL-14: a past trip is read-only; the server refuses writes the page no longer offers.
test('past trip: every checklist and packing write answers 409 trip_ended; reads still work; moving the end date reopens it', async () => {
  const { a, T, tripId } = await setup();
  const task = (await a.post(T('/checklist'), { title: 'Visa' })).body.item;
  const pack = (await a.post(T('/packing'), { label: 'Socks' })).body.item;
  await srv.db.run("UPDATE trips SET start_date = '2020-01-01', end_date = '2020-01-05' WHERE id = ?", tripId);
  const writes = [
    a.post(T('/checklist'), { title: 'New' }),
    a.patch(T(`/checklist/${task.id}`), { version: task.version, title: 'X' }),
    a.del(T(`/checklist/${task.id}`), { version: task.version }),
    a.post(T(`/checklist/${task.id}/done`), { done: true }),
    a.post(T('/packing'), { label: 'Hat' }),
    a.patch(T(`/packing/${pack.id}`), { version: pack.version, label: 'Y' }),
    a.del(T(`/packing/${pack.id}`), { version: pack.version }),
    a.post(T(`/packing/${pack.id}/tick`), { packed: true }),
  ];
  for (const r of await Promise.all(writes)) {
    assert.equal(r.status, 409, JSON.stringify(r.body));
    assert.equal(r.body.error.code, 'trip_ended');
    assert.match(r.body.error.message, /Chuyến đi đã kết thúc/);
  }
  const list = await a.get(T('/checklist'));
  assert.equal(list.status, 200);
  assert.equal(list.body.items[0].done, false, 'nothing changed');
  await srv.db.run("UPDATE trips SET end_date = '2099-01-05' WHERE id = ?", tripId);
  assert.equal((await a.post(T(`/checklist/${task.id}/done`), { done: true })).status, 200);
});

test('trip-state: a trip ends only once its end date is over everywhere (UTC−12)', () => {
  const { tripEnded, latestToday } = require('../../server/domain/trip-state.js');
  const at = (iso) => Date.parse(iso);
  assert.equal(latestToday(at('2027-01-06T11:59:00Z')), '2027-01-05');
  assert.equal(tripEnded({ end_date: '2027-01-05' }, at('2027-01-06T11:59:00Z')), false, 'still 5 January in UTC−12');
  assert.equal(tripEnded({ end_date: '2027-01-05' }, at('2027-01-06T12:00:00Z')), true);
  assert.equal(tripEnded({ end_date: null }, at('2099-01-01T00:00:00Z')), false, 'no end date never ends');
});
