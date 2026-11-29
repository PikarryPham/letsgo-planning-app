'use strict';
// Timeline API: days + items (+ alternatives), done ticks, reorder, move, summary integration.
// Run alone while other modules are in progress:  TP_MODULES=timeline node --test tests/api/timeline.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip, join } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });

/** Owner + trip with generated days. */
async function setup(extra) {
  const owner = await user(srv.base, 'Owner');
  const { tripId, view } = await makeTrip(owner, extra);
  const T = `/api/trips/${tripId}`;
  const g = await owner.post(`${T}/days/generate`);
  assert.equal(g.status, 201);
  const tl = await owner.get(`${T}/timeline`);
  return { owner, tripId, view, T, days: tl.body.days };
}

test('generate days from trip dates is idempotent and ordered', async () => {
  const { owner, T, days } = await setup();
  assert.deepEqual(days.map((d) => d.date), ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05']);
  assert.ok(days.every((d) => Array.isArray(d.items) && d.items.length === 0 && d.version === 1));
  const again = await owner.post(`${T}/days/generate`);
  assert.equal(again.status, 200);
  assert.equal(again.body.created, 0);
  assert.equal((await owner.get(`${T}/timeline`)).body.days.length, 5);
});

test('generate needs trip dates', async () => {
  const owner = await user(srv.base, 'NoDates');
  const r = await owner.post('/api/trips', { title: 'Someday', base_currency: 'VND' });
  const g = await owner.post(`/api/trips/${r.body.trip.id}/days/generate`);
  assert.equal(g.status, 400);
});

test('days CRUD: create, duplicate date 409, patch with version, delete cascades items', async () => {
  const { owner, T, days } = await setup();
  const c = await owner.post(`${T}/days`, { date: '2027-01-06', city: 'Kyoto', place: 'Japan', flag: '🇯🇵', tz_offset: 540, title: 'Temples' });
  assert.equal(c.status, 201);
  assert.equal(c.body.day.city, 'Kyoto');
  assert.equal(c.body.day.tz_offset, 540);
  assert.equal((await owner.post(`${T}/days`, { date: '2027-01-06' })).status, 409);
  assert.equal((await owner.post(`${T}/days`, { date: '06/01/2027' })).status, 400);
  assert.equal((await owner.post(`${T}/days`, { date: '2027-01-07', tz_offset: 5000 })).status, 400);

  const p = await owner.patch(`${T}/days/${c.body.day.id}`, { city: 'Nara', version: 1 });
  assert.equal(p.status, 200);
  assert.equal(p.body.day.city, 'Nara');
  assert.equal(p.body.day.version, 2);
  const stale = await owner.patch(`${T}/days/${c.body.day.id}`, { city: 'Osaka', version: 1 });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.error.current.city, 'Nara');
  assert.equal((await owner.patch(`${T}/days/${c.body.day.id}`, { date: days[0].date, version: 2 })).status, 409, 'date collision');
  assert.equal((await owner.patch(`${T}/days/${c.body.day.id}`, { city: 'x' })).status, 400, 'version required');

  const it = await owner.post(`${T}/items`, { day_id: c.body.day.id, kind: 'sight', title: 'Todai-ji' });
  assert.equal(it.status, 201);
  assert.equal((await owner.del(`${T}/days/${c.body.day.id}`, { version: 1 })).status, 409);
  const del = await owner.del(`${T}/days/${c.body.day.id}`, { version: 2 });
  assert.equal(del.status, 200);
  assert.equal(del.body.items_removed, 1);
  assert.equal((await owner.patch(`${T}/items/${it.body.item.id}`, { title: 'x', version: 1 })).status, 404, 'item went with its day');
});

test('items CRUD: create with all fields, booleans decoded, extra parsed, patch, delete', async () => {
  const { owner, T, days } = await setup();
  const r = await owner.post(`${T}/items`, {
    day_id: days[0].id, kind: 'flight', title: '**HAN** → KIX', short_title: 'VN320', sub: 'Vietnam Airlines',
    time_start: '08:15', duration: '4h 30', time_fixed: true, is_action: false, to_decide: true, core: true,
    price_pp: 5200000, est_amount: 200, est_currency: 'usd', est_placeholder: true, paid_amount: null, booked: false,
    location: 'Noi Bai', city: 'Hanoi', map_url: 'https://maps.example/x', link: 'http://airline.example', image_url: 'https://img.example/a.jpg',
    image_credit: 'Wikimedia', detail: 'Bag 23 kg · Seat 12A', note: 'Check in online', brief: 'Morning flight', extra: { code: 'VN320', dep: 'HAN', arr: 'KIX' },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const it = r.body.item;
  assert.equal(it.time_fixed, true);
  assert.equal(it.is_action, false);
  assert.equal(it.to_decide, true);
  assert.equal(it.core, true);
  assert.equal(it.est_placeholder, true);
  assert.equal(it.booked, false);
  assert.equal(it.done, false);
  assert.equal(it.est_currency, 'USD');
  assert.deepEqual(it.extra, { code: 'VN320', dep: 'HAN', arr: 'KIX' });
  assert.equal(it.parent_id, null);

  const tl = await owner.get(`${T}/timeline`);
  const got = tl.body.days[0].items[0];
  assert.equal(got.id, it.id);
  assert.equal(got.time_fixed, true);
  assert.deepEqual(got.extra.code, 'VN320');

  const p = await owner.patch(`${T}/items/${it.id}`, { title: 'HAN → KIX', booked: true, paid_amount: 5100000, extra: null, version: it.version });
  assert.equal(p.status, 200);
  assert.equal(p.body.item.booked, true);
  assert.equal(p.body.item.extra, null);
  assert.equal(p.body.item.version, 2);
  assert.equal(p.body.item.day_id, days[0].id, 'patch never moves');

  // default kind
  const d = await owner.post(`${T}/items`, { day_id: days[1].id, title: 'Walk' });
  assert.equal(d.body.item.kind, 'activity');
  assert.equal(d.body.item.price_pp, null);

  assert.equal((await owner.del(`${T}/items/${it.id}`, { version: 1 })).status, 409);
  assert.equal((await owner.del(`${T}/items/${it.id}`)).status, 400, 'version required');
  assert.equal((await owner.del(`${T}/items/${it.id}`, { version: 2 })).status, 200);
  assert.equal((await owner.get(`${T}/timeline`)).body.days[0].items.length, 0);
});

test('items validation → 400 with field errors', async () => {
  const { owner, T, days } = await setup();
  const base = { day_id: days[0].id, title: 'Thing' };
  const bad = [
    [{ kind: 'spaceship' }, 'kind'],
    [{ title: '' }, 'title'],
    [{ time_start: '25:00' }, 'time_start'],
    [{ time_start: '8:00' }, 'time_start'],
    [{ price_pp: -1 }, 'price_pp'],
    [{ est_amount: 'abc' }, 'est_amount'],
    [{ paid_amount: -5 }, 'paid_amount'],
    [{ est_currency: 'US' }, 'est_currency'],
    [{ est_currency: '1$X' }, 'est_currency'],
    [{ map_url: 'javascript:alert(1)' }, 'map_url'],
    [{ link: 'ftp://x.example' }, 'link'],
    [{ image_url: 'data:image/png;base64,AAAA' }, 'image_url'],
    [{ extra: { blob: 'x'.repeat(5000) } }, 'extra'],
    [{ extra: [1, 2] }, 'extra'],
    [{ booked: 'yes' }, 'booked'],
    [{ title: 'x'.repeat(301) }, 'title'],
  ];
  for (const [patch, field] of bad) {
    const r = await owner.post(`${T}/items`, { ...base, ...patch });
    assert.equal(r.status, 400, `${field} ${JSON.stringify(patch).slice(0, 40)}`);
    assert.ok(r.body.error.fields[field], `field error for ${field}`);
  }
  assert.equal((await owner.post(`${T}/items`, { title: 'No day' })).status, 400);
  const ok = await owner.post(`${T}/items`, base);
  assert.equal((await owner.patch(`${T}/items/${ok.body.item.id}`, { title: '', version: 1 })).status, 400);
  assert.equal((await owner.patch(`${T}/items/${ok.body.item.id}`, { map_url: 'javascript:x', version: 1 })).status, 400);
});

test('alternatives: same day, top-level parent only, deleted with the parent', async () => {
  const { owner, T, days } = await setup();
  const main = (await owner.post(`${T}/items`, { day_id: days[0].id, kind: 'resto', title: 'Sushi bar', price_pp: 800000 })).body.item;
  const alt = await owner.post(`${T}/items`, { parent_id: main.id, kind: 'resto', title: 'Ramen', price_pp: 200000, tradeoff: 'Cheaper, faster' });
  assert.equal(alt.status, 201);
  assert.equal(alt.body.item.parent_id, main.id);
  assert.equal(alt.body.item.day_id, days[0].id, 'day taken from parent');
  assert.equal((await owner.post(`${T}/items`, { day_id: days[1].id, parent_id: main.id, title: 'Wrong day' })).status, 400);
  const nested = await owner.post(`${T}/items`, { parent_id: alt.body.item.id, title: 'Alt of alt' });
  assert.equal(nested.status, 400);
  assert.match(nested.body.error.fields.parent_id, /không thể có phương án khác/);
  assert.equal((await owner.post(`${T}/items`, { parent_id: 'nope', title: 'x' })).status, 400);
  // move an alternative alone → 400; move the parent → alternatives follow
  assert.equal((await owner.post(`${T}/items/${alt.body.item.id}/move`, { day_id: days[2].id, version: 1 })).status, 400);
  const mv = await owner.post(`${T}/items/${main.id}/move`, { day_id: days[2].id, version: main.version });
  assert.equal(mv.status, 200);
  assert.equal(mv.body.item.day_id, days[2].id);
  const tl = (await owner.get(`${T}/timeline`)).body.days;
  assert.equal(tl[0].items.length, 0);
  assert.deepEqual(tl[2].items.map((i) => i.title).sort(), ['Ramen', 'Sushi bar']);
  assert.equal((await owner.post(`${T}/items/${main.id}/move`, { day_id: days[1].id, version: 1 })).status, 409, 'stale move');
  assert.equal((await owner.del(`${T}/items/${main.id}`, { version: 2 })).status, 200);
  assert.equal((await owner.get(`${T}/timeline`)).body.days[2].items.length, 0, 'alternative cascaded');
});

test('done toggle: no version, logged in the change log, editor only', async () => {
  const { owner, tripId, T, days } = await setup();
  const it = (await owner.post(`${T}/items`, { day_id: days[0].id, title: 'Buy SIM' })).body.item;
  const d = await owner.post(`${T}/items/${it.id}/done`, { done: true });
  assert.equal(d.status, 200);
  assert.equal(d.body.item.done, true);
  assert.equal(d.body.item.done_by, owner.user.id);
  assert.ok(d.body.item.done_at);
  assert.equal(d.body.item.version, it.version, 'tick does not bump the version');
  assert.equal((await owner.post(`${T}/items/${it.id}/done`, {})).status, 400);
  const ch = await owner.get(`${T}/changes`);
  assert.ok(ch.body.changes.some((c) => c.entity === 'item' && c.entity_id === it.id && /^Xong/.test(c.label)));
  const u = await owner.post(`${T}/items/${it.id}/done`, { done: false });
  assert.equal(u.body.item.done, false);
  assert.equal(u.body.item.done_by, null);
  // an edit opened before the tick still saves
  assert.equal((await owner.patch(`${T}/items/${it.id}`, { note: 'ok', version: it.version })).status, 200);

  const viewer = await user(srv.base, 'Viewer');
  await join(owner, viewer, tripId, 'viewer');
  assert.equal((await viewer.post(`${T}/items/${it.id}/done`, { done: true })).status, 403);
});

test('reorder within a day', async () => {
  const { owner, T, days } = await setup();
  const ids = [];
  for (const title of ['A', 'B', 'C']) ids.push((await owner.post(`${T}/items`, { day_id: days[0].id, title })).body.item.id);
  const other = (await owner.post(`${T}/items`, { day_id: days[1].id, title: 'Other' })).body.item.id;
  const r = await owner.post(`${T}/days/${days[0].id}/reorder`, { ids: [ids[2], ids[0], ids[1]] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.items.map((i) => i.title), ['C', 'A', 'B']);
  assert.deepEqual((await owner.get(`${T}/timeline`)).body.days[0].items.map((i) => i.title), ['C', 'A', 'B']);
  assert.equal((await owner.post(`${T}/days/${days[0].id}/reorder`, { ids: [ids[0], other] })).status, 400, 'item of another day');
  assert.equal((await owner.post(`${T}/days/${days[0].id}/reorder`, { ids: [ids[0], ids[0]] })).status, 400, 'duplicates');
  assert.equal((await owner.post(`${T}/days/${days[0].id}/reorder`, { ids: 'x' })).status, 400);
});

test('roles: viewer reads but cannot write (403)', async () => {
  const { owner, tripId, T, days } = await setup();
  const it = (await owner.post(`${T}/items`, { day_id: days[0].id, title: 'Museum' })).body.item;
  const viewer = await user(srv.base, 'Viewer');
  await join(owner, viewer, tripId, 'viewer');
  assert.equal((await viewer.get(`${T}/timeline`)).status, 200);
  const calls = [
    viewer.post(`${T}/days`, { date: '2027-02-01' }),
    viewer.post(`${T}/days/generate`),
    viewer.patch(`${T}/days/${days[0].id}`, { city: 'x', version: 1 }),
    viewer.del(`${T}/days/${days[0].id}`, { version: 1 }),
    viewer.post(`${T}/days/${days[0].id}/reorder`, { ids: [it.id] }),
    viewer.post(`${T}/items`, { day_id: days[0].id, title: 'x' }),
    viewer.patch(`${T}/items/${it.id}`, { title: 'x', version: 1 }),
    viewer.del(`${T}/items/${it.id}`, { version: 1 }),
    viewer.post(`${T}/items/${it.id}/move`, { day_id: days[1].id, version: 1 }),
  ];
  for (const r of await Promise.all(calls)) assert.equal(r.status, 403);
  // a viewer may still review
  assert.equal((await viewer.put(`${T}/feedback/item/${it.id}`, { note: 'Looks fun' })).status, 409, 'needs a claimed person first');
});

test('isolation: other trips and non-members', async () => {
  const a = await setup();
  const b = await setup();
  const aItem = (await a.owner.post(`${a.T}/items`, { day_id: a.days[0].id, title: 'A item' })).body.item;
  const bItem = (await b.owner.post(`${b.T}/items`, { day_id: b.days[0].id, title: 'B item' })).body.item;
  // non-member → 404 on read and write
  assert.equal((await b.owner.get(`${a.T}/timeline`)).status, 404);
  assert.equal((await b.owner.post(`${a.T}/items`, { day_id: a.days[0].id, title: 'x' })).status, 404);
  // B's ids used inside A's trip (A's owner is a member of A only)
  assert.equal((await a.owner.post(`${a.T}/items`, { day_id: b.days[0].id, title: 'x' })).status, 400, 'day of another trip');
  assert.equal((await a.owner.post(`${a.T}/items`, { parent_id: bItem.id, title: 'x' })).status, 400, 'parent of another trip');
  assert.equal((await a.owner.patch(`${a.T}/items/${bItem.id}`, { title: 'x', version: 1 })).status, 404);
  assert.equal((await a.owner.del(`${a.T}/items/${bItem.id}`, { version: 1 })).status, 404);
  assert.equal((await a.owner.post(`${a.T}/items/${bItem.id}/done`, { done: true })).status, 404);
  assert.equal((await a.owner.post(`${a.T}/items/${aItem.id}/move`, { day_id: b.days[1].id, version: 1 })).status, 400);
  assert.equal((await a.owner.patch(`${a.T}/days/${b.days[0].id}`, { city: 'x', version: 1 })).status, 404);
  assert.equal((await a.owner.del(`${a.T}/days/${b.days[0].id}`, { version: 1 })).status, 404);
  assert.equal((await a.owner.post(`${a.T}/days/${b.days[0].id}/reorder`, { ids: [bItem.id] })).status, 404);
  assert.equal((await a.owner.post(`${a.T}/days/${a.days[0].id}/reorder`, { ids: [bItem.id] })).status, 400);
  // B's data untouched
  const bt = (await b.owner.get(`${b.T}/timeline`)).body.days;
  assert.equal(bt[0].items[0].title, 'B item');
  assert.equal(bt[0].items[0].done, false);
});

test('concurrent edit: stale version → 409 with the current row', async () => {
  const { owner, tripId, T, days } = await setup();
  const ed = await user(srv.base, 'Editor');
  await join(owner, ed, tripId, 'editor');
  const it = (await owner.post(`${T}/items`, { day_id: days[0].id, title: 'Castle', price_pp: 100 })).body.item;
  assert.equal((await owner.patch(`${T}/items/${it.id}`, { price_pp: 150, version: 1 })).status, 200);
  const r = await ed.patch(`${T}/items/${it.id}`, { price_pp: 90, version: 1 });
  assert.equal(r.status, 409);
  assert.equal(r.body.error.current.price_pp, 150);
});

test('summary total reflects item prices and drops a rejected item', async () => {
  const { owner, tripId, view, T, days } = await setup({ people: ['Bao'] });
  const S = `${T}/summary`;
  const sushi = (await owner.post(`${T}/items`, { day_id: days[0].id, kind: 'resto', title: 'Sushi', price_pp: 800000 })).body.item;
  const ramen = (await owner.post(`${T}/items`, { parent_id: sushi.id, kind: 'resto', title: 'Ramen', price_pp: 200000 })).body.item;
  await owner.post(`${T}/items`, { day_id: days[1].id, kind: 'flight', title: 'Fly home', price_pp: 3000000 });
  await owner.post(`${T}/items`, { day_id: days[1].id, kind: 'sight', title: 'Free park', price_pp: 0 });
  assert.equal((await owner.get(S)).body.total_pp, 3800000, 'alternatives are not counted');

  // a second member claims "Bao" → two reviewers
  const bao = await user(srv.base, 'BaoUser');
  await join(owner, bao, tripId, 'editor');
  const baoPerson = view.people.find((p) => p.name === 'Bao');
  assert.equal((await bao.post(`${T}/people/${baoPerson.id}/claim`)).status, 200);

  // Bao rejects the sushi → on hold → out of the total
  assert.equal((await bao.put(`${T}/feedback/item/${sushi.id}`, { status: 'rejected' })).status, 200);
  assert.equal((await owner.get(S)).body.total_pp, 3000000);
  // the owner keeps it → back in
  await owner.put(`${T}/feedback/item/${sushi.id}`, { status: 'confirmed' });
  assert.equal((await owner.get(S)).body.total_pp, 3800000);
  // everyone picks the alternative → swapped, the alternative counts instead
  await owner.put(`${T}/feedback/item/${ramen.id}`, { status: 'confirmed' });
  await bao.put(`${T}/feedback/item/${ramen.id}`, { status: 'confirmed' });
  assert.equal((await owner.get(S)).body.total_pp, 3200000);
  // price edit flows through
  await owner.patch(`${T}/items/${ramen.id}`, { price_pp: 250000, version: ramen.version });
  assert.equal((await owner.get(S)).body.total_pp, 3250000);
});
