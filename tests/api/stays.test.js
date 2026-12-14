'use strict';
// Stays module: sections + options CRUD, validation, roles, isolation, conflicts, choose, summary integration.
// Run alone: TP_MODULES=stays node --test tests/api/stays.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip, join } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ modules: ['stays'] }); });
after(async () => { await srv.close(); });

async function setup() {
  const a = await user(srv.base, 'Owner');
  // 2027-01-01 → 2027-01-05: four nights, two travellers (Owner + Bao)
  const { tripId } = await makeTrip(a);
  const T = `/api/trips/${tripId}`;
  return { a, tripId, T };
}
const mkSection = async (c, T, body = {}) => {
  const r = await c.post(`${T}/stays/sections`, { city: 'Osaka', flag: '🇯🇵', check_in: '2027-01-01', check_out: '2027-01-03', ...body });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.section;
};
const mkOption = async (c, T, sectionId, body = {}) => {
  const r = await c.post(`${T}/stays/sections/${sectionId}/options`, { name: 'Hotel A', price_total: 4000000, nights: 2, ...body });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.option;
};

test('sections + options CRUD, read API shape and ordering', async () => {
  const { a, T } = await setup();
  const s2 = await mkSection(a, T, { city: 'Kyoto', check_in: '2027-01-03', check_out: '2027-01-05', notes: ['Near station', '  Quiet area  '] });
  const s1 = await mkSection(a, T);
  assert.deepEqual(s2.notes, ['Near station', 'Quiet area']);
  assert.deepEqual(s1.notes, []);
  assert.equal(s1.version, 1);

  const o1 = await mkOption(a, T, s1.id, {
    status: 'chosen', booked: true, price_local: 30000, price_currency: 'jpy', room: 'Double room', cancel_by: '2026-12-30',
    link: 'https://example.test/hotel', map_url: 'https://maps.example.test/?q=1', check_in_time: '15:00', check_out_time: '10:00',
    photos: [{ url: 'https://img.example.test/1.jpg', credit: 'Booking' }], ratings: [{ source: 'Booking', score: 9.1, count: 1200 }],
    pros: ['Near station'], cons: ['Small'], near: ['Castle 600 m'], walk: [{ to: 'Station', min: 4 }],
    amenities: { kitchen: false, lift: true, bed: 'double', bath: true, ac: true, breakfast: 'extra' },
  });
  assert.equal(o1.booked, true);
  assert.equal(o1.price_currency, 'JPY');
  assert.deepEqual(o1.photos, [{ url: 'https://img.example.test/1.jpg', credit: 'Booking' }]);
  assert.deepEqual(o1.amenities, { kitchen: false, lift: true, bed: 'double', bath: true, ac: true, breakfast: 'extra' });
  const o2 = await mkOption(a, T, s1.id, { name: 'Hotel B' });
  assert.equal(o2.status, 'option');
  assert.equal(o2.booked, false);
  assert.deepEqual(o2.pros, []);
  assert.deepEqual(o2.amenities, {});

  const list = await a.get(`${T}/stays`);
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.sections.map((s) => s.city), ['Osaka', 'Kyoto'], 'ordered by check_in');
  const osaka = list.body.sections[0];
  assert.deepEqual(osaka.options.map((o) => o.name), ['Hotel A', 'Hotel B'], 'ordered by position');
  for (const k of ['id', 'city', 'flag', 'check_in', 'check_out', 'notes', 'position', 'version', 'options']) assert.ok(k in osaka, k);
  assert.equal(typeof osaka.options[0].booked, 'boolean');
  assert.ok(Array.isArray(osaka.options[0].ratings));

  // update section + option
  const up = await a.patch(`${T}/stays/sections/${s1.id}`, { version: 1, city: 'Osaka (Namba)', notes: ['One'] });
  assert.equal(up.status, 200);
  assert.equal(up.body.section.version, 2);
  assert.deepEqual(up.body.section.notes, ['One']);
  const uo = await a.patch(`${T}/stays/options/${o2.id}`, { version: o2.version, price_total: 3000000, pros: ['Cheap'], booked: true });
  assert.equal(uo.status, 200);
  assert.equal(uo.body.option.price_total, 3000000);
  assert.equal(uo.body.option.booked, true);
  assert.deepEqual(uo.body.option.pros, ['Cheap']);

  // reorder within the section
  const ro = await a.post(`${T}/stays/sections/${s1.id}/reorder`, { ids: [o2.id, o1.id] });
  assert.equal(ro.status, 200);
  assert.deepEqual(ro.body.options.map((o) => o.id), [o2.id, o1.id]);
  assert.equal((await a.post(`${T}/stays/sections/${s1.id}/reorder`, { ids: [o2.id] })).status, 200, 'partial reorder allowed');
  assert.equal((await a.post(`${T}/stays/sections/${s2.id}/reorder`, { ids: [o2.id] })).status, 400, 'option of another section');
  assert.equal((await a.post(`${T}/stays/sections/${s1.id}/reorder`, { ids: [o2.id, o2.id] })).status, 400, 'duplicates');

  // delete option, then section (cascades options)
  const cur = (await a.get(`${T}/stays`)).body.sections.find((s) => s.id === s1.id);
  const b = cur.options.find((o) => o.id === o2.id);
  assert.equal((await a.del(`${T}/stays/options/${o2.id}`, { version: b.version })).status, 200);
  assert.equal((await a.del(`${T}/stays/options/${o2.id}`, { version: b.version })).status, 404);
  assert.equal((await a.del(`${T}/stays/sections/${s1.id}`, {})).status, 400, 'version required');
  assert.equal((await a.del(`${T}/stays/sections/${s1.id}`, { version: 2 })).status, 200);
  const after2 = await a.get(`${T}/stays`);
  assert.deepEqual(after2.body.sections.map((s) => s.city), ['Kyoto']);
  assert.equal((await srv.db.get('SELECT COUNT(*) n FROM stay_options WHERE section_id = ?', s1.id)).n, 0);

  // change log entries
  const changes = await srv.db.all("SELECT entity, action FROM changes WHERE entity IN ('stay_section','stay_option')");
  assert.ok(changes.some((c) => c.entity === 'stay_option' && c.action === 'create'));
  assert.ok(changes.some((c) => c.entity === 'stay_section' && c.action === 'delete'));
});

test('validation: required fields, dates, URL schemes, JSON shapes and sizes', async () => {
  const { a, T } = await setup();
  const bad = async (path, body, field) => {
    const r = await a.post(path, body);
    assert.equal(r.status, 400, `${field}: ${JSON.stringify(r.body)}`);
    assert.ok(r.body.error.fields && r.body.error.fields[field], `${field} error expected: ${JSON.stringify(r.body)}`);
  };
  const S = `${T}/stays/sections`;
  await bad(S, { city: '' }, 'city');
  await bad(S, { city: 'X', check_in: '2027-1-1' }, 'check_in');
  await bad(S, { city: 'X', check_in: '2027-01-03', check_out: '2027-01-03' }, 'check_out');
  await bad(S, { city: 'X', check_in: '2027-01-03', check_out: '2027-01-02' }, 'check_out');
  await bad(S, { city: 'X', notes: 'not a list' }, 'notes');
  await bad(S, { city: 'X', notes: Array.from({ length: 21 }, (_, i) => `n${i}`) }, 'notes');
  await bad(S, { city: 'X', notes: [42] }, 'notes');

  const s = await mkSection(a, T);
  // patch can't put check_out before the stored check_in
  const p = await a.patch(`${S}/${s.id}`, { version: 1, check_out: '2026-12-31' });
  assert.equal(p.status, 400);
  assert.ok(p.body.error.fields.check_out);

  const O = `${S}/${s.id}/options`;
  await bad(O, { name: '' }, 'name');
  await bad(O, { name: 'H', status: 'maybe' }, 'status');
  await bad(O, { name: 'H', price_total: -1 }, 'price_total');
  await bad(O, { name: 'H', price_local: 'abc' }, 'price_local');
  await bad(O, { name: 'H', price_currency: 'J1Y' }, 'price_currency');
  await bad(O, { name: 'H', nights: 1.5 }, 'nights');
  await bad(O, { name: 'H', link: 'javascript:alert(1)' }, 'link');
  await bad(O, { name: 'H', map_url: 'ftp://x.test' }, 'map_url');
  await bad(O, { name: 'H', cancel_by: 'tomorrow' }, 'cancel_by');
  await bad(O, { name: 'H', check_in_time: '25:00' }, 'check_in_time');
  await bad(O, { name: 'H', booked: 'yes' }, 'booked');
  await bad(O, { name: 'H', photos: [{ url: 'data:image/png;base64,AAAA' }] }, 'photos');
  await bad(O, { name: 'H', photos: ['https://x.test/a.jpg'] }, 'photos');
  await bad(O, { name: 'H', photos: Array.from({ length: 13 }, (_, i) => ({ url: `https://x.test/${i}.jpg` })) }, 'photos');
  await bad(O, { name: 'H', ratings: [{ source: '', score: 9 }] }, 'ratings');
  await bad(O, { name: 'H', ratings: [{ source: 'B', score: 101 }] }, 'ratings');
  await bad(O, { name: 'H', ratings: Array.from({ length: 7 }, () => ({ source: 'B', score: 9 })) }, 'ratings');
  await bad(O, { name: 'H', pros: [{}] }, 'pros');
  await bad(O, { name: 'H', cons: Array.from({ length: 13 }, () => 'x') }, 'cons');
  await bad(O, { name: 'H', near: 'Castle' }, 'near');
  await bad(O, { name: 'H', walk: [{ to: 'Station', min: -2 }] }, 'walk');
  await bad(O, { name: 'H', walk: [{ min: 3 }] }, 'walk');
  await bad(O, { name: 'H', walk: Array.from({ length: 9 }, () => ({ to: 'x', min: 1 })) }, 'walk');
  await bad(O, { name: 'H', amenities: [] }, 'amenities');
  await bad(O, { name: 'H', amenities: { pool: true } }, 'amenities');
  await bad(O, { name: 'H', amenities: { bed: 'waterbed' } }, 'amenities');
  await bad(O, { name: 'H', amenities: { lift: 'yes' } }, 'amenities');

  const o = await mkOption(a, T, s.id);
  const r = await a.patch(`${T}/stays/options/${o.id}`, { version: o.version, link: 'javascript:alert(1)' });
  assert.equal(r.status, 400);
  assert.equal((await a.patch(`${T}/stays/options/${o.id}`, { link: 'https://ok.test' })).status, 400, 'version required');
  // unknown keys are dropped (section_id cannot be moved by PATCH)
  const s2 = await mkSection(a, T, { city: 'Kyoto' });
  const moved = await a.patch(`${T}/stays/options/${o.id}`, { version: o.version, section_id: s2.id, trip_id: 'x', note: 'ok' });
  assert.equal(moved.status, 200);
  assert.equal(moved.body.option.section_id, s.id);
});

test('roles: viewer can read but every write is 403', async () => {
  const { a, tripId, T } = await setup();
  const s = await mkSection(a, T);
  const o = await mkOption(a, T, s.id);
  const v = await user(srv.base, 'Viewer');
  await join(a, v, tripId, 'viewer');
  assert.equal((await v.get(`${T}/stays`)).status, 200);
  assert.equal((await v.post(`${T}/stays/sections`, { city: 'X' })).status, 403);
  assert.equal((await v.patch(`${T}/stays/sections/${s.id}`, { version: 1, city: 'X' })).status, 403);
  assert.equal((await v.del(`${T}/stays/sections/${s.id}`, { version: 1 })).status, 403);
  assert.equal((await v.post(`${T}/stays/sections/${s.id}/options`, { name: 'X' })).status, 403);
  assert.equal((await v.patch(`${T}/stays/options/${o.id}`, { version: 1, name: 'X' })).status, 403);
  assert.equal((await v.del(`${T}/stays/options/${o.id}`, { version: 1 })).status, 403);
  assert.equal((await v.post(`${T}/stays/options/${o.id}/choose`, { version: 1 })).status, 403);
  assert.equal((await v.post(`${T}/stays/sections/${s.id}/reorder`, { ids: [o.id] })).status, 403);
  // viewers may still review a stay option
  const vv = await v.get(`${T}`);
  assert.equal(vv.body.role, 'viewer');
  // an editor can write
  const e = await user(srv.base, 'Editor');
  await join(a, e, tripId, 'editor');
  assert.equal((await e.post(`${T}/stays/sections`, { city: 'Nara' })).status, 201);
});

test('isolation: non-members 404; other trip section/option ids → 404', async () => {
  const { a, T } = await setup();
  const s = await mkSection(a, T);
  const o = await mkOption(a, T, s.id);
  const stranger = await user(srv.base, 'Stranger');
  assert.equal((await stranger.get(`${T}/stays`)).status, 404);
  assert.equal((await stranger.post(`${T}/stays/sections`, { city: 'X' })).status, 404);

  // Same owner, a second trip: ids of trip 1 must not be reachable through trip 2.
  const { tripId: t2 } = await makeTrip(a, { title: 'Other' });
  const T2 = `/api/trips/${t2}`;
  assert.equal((await a.patch(`${T2}/stays/sections/${s.id}`, { version: 1, city: 'X' })).status, 404);
  assert.equal((await a.del(`${T2}/stays/sections/${s.id}`, { version: 1 })).status, 404);
  assert.equal((await a.post(`${T2}/stays/sections/${s.id}/options`, { name: 'X' })).status, 404);
  assert.equal((await a.post(`${T2}/stays/sections/${s.id}/reorder`, { ids: [o.id] })).status, 404);
  assert.equal((await a.patch(`${T2}/stays/options/${o.id}`, { version: 1, name: 'X' })).status, 404);
  assert.equal((await a.del(`${T2}/stays/options/${o.id}`, { version: 1 })).status, 404);
  assert.equal((await a.post(`${T2}/stays/options/${o.id}/choose`, { version: 1 })).status, 404);
  assert.equal((await a.get(`${T2}/stays`)).body.sections.length, 0);
  // and trip 1 is untouched
  const still = (await a.get(`${T}/stays`)).body.sections[0];
  assert.equal(still.city, 'Osaka');
  assert.equal(still.options[0].name, 'Hotel A');
  // reorder in trip 2 with a trip-1 option id but a trip-2 section → 400
  const s3 = await mkSection(a, T2);
  assert.equal((await a.post(`${T2}/stays/sections/${s3.id}/reorder`, { ids: [o.id] })).status, 400);
});

test('conflicts: stale version → 409 with the current row', async () => {
  const { a, T } = await setup();
  const s = await mkSection(a, T);
  assert.equal((await a.patch(`${T}/stays/sections/${s.id}`, { version: 1, city: 'Osaka 2' })).status, 200);
  const stale = await a.patch(`${T}/stays/sections/${s.id}`, { version: 1, city: 'Osaka 3' });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.error.current.city, 'Osaka 2');
  assert.equal((await a.del(`${T}/stays/sections/${s.id}`, { version: 1 })).status, 409);

  const o = await mkOption(a, T, s.id);
  assert.equal((await a.patch(`${T}/stays/options/${o.id}`, { version: 1, name: 'Renamed' })).status, 200);
  const st = await a.patch(`${T}/stays/options/${o.id}`, { version: 1, name: 'Again' });
  assert.equal(st.status, 409);
  assert.equal(st.body.error.current.name, 'Renamed');
  assert.equal((await a.del(`${T}/stays/options/${o.id}`, { version: 1 })).status, 409);
  const ch = await a.post(`${T}/stays/options/${o.id}/choose`, { version: 1 });
  assert.equal(ch.status, 409);
  assert.equal(ch.body.error.current.status, 'option');
  assert.equal((await a.post(`${T}/stays/options/${o.id}/choose`, {})).status, 400, 'version required');
});

test('choose demotes the previous chosen; summary total and nights follow the chosen option', async () => {
  const { a, T } = await setup(); // pax 2, nights 1–5 Jan (4 nights)
  const s = await mkSection(a, T, { city: 'Osaka', check_in: '2027-01-01', check_out: '2027-01-03' });
  const A = await mkOption(a, T, s.id, { name: 'Hotel A', price_total: 4000000, status: 'chosen' });
  const B = await mkOption(a, T, s.id, { name: 'Hotel B', price_total: 6000000 });

  let sum = (await a.get(`${T}/summary`)).body;
  assert.equal(sum.total_pp, 2000000);
  assert.deepEqual(sum.nights.entries.map((e) => [e.name, e.nights, e.section_id]), [['Hotel A', 2, s.id]]);
  assert.equal(sum.nights.none.length, 2);

  const r = await a.post(`${T}/stays/options/${B.id}/choose`, { version: B.version });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.option.status, 'chosen');
  assert.equal(r.body.option.version, B.version + 1);
  assert.deepEqual(r.body.demoted, [A.id]);

  const opts = (await a.get(`${T}/stays`)).body.sections[0].options;
  assert.equal(opts.find((o) => o.id === A.id).status, 'option');
  assert.equal(opts.find((o) => o.id === A.id).version, A.version + 1, 'demoted row version bumped');
  assert.equal(opts.filter((o) => o.status === 'chosen').length, 1);

  sum = (await a.get(`${T}/summary`)).body;
  assert.equal(sum.total_pp, 3000000);
  assert.deepEqual(sum.nights.entries.map((e) => e.name), ['Hotel B']);

  // choose is logged (both rows) in the change log, with the cost delta per person
  const log = await srv.db.all("SELECT entity_id, cost_pp_before, cost_pp_after FROM changes WHERE entity = 'stay_option' AND action = 'update' ORDER BY id");
  assert.ok(log.some((c) => c.entity_id === A.id));
  assert.ok(log.some((c) => c.entity_id === B.id && c.cost_pp_after === 3000000));

  // choosing the already-chosen option is a no-op
  const again = await a.post(`${T}/stays/options/${B.id}/choose`, { version: r.body.option.version });
  assert.equal(again.status, 200);
  assert.deepEqual(again.body.demoted, []);

  // PATCH status=chosen also demotes; creating a chosen option too
  const A2 = opts.find((o) => o.id === A.id);
  const p = await a.patch(`${T}/stays/options/${A.id}`, { version: A2.version, status: 'chosen' });
  assert.equal(p.status, 200);
  const C = await mkOption(a, T, s.id, { name: 'Hotel C', price_total: 2000000, status: 'chosen' });
  const final = (await a.get(`${T}/stays`)).body.sections[0].options;
  assert.deepEqual(final.filter((o) => o.status === 'chosen').map((o) => o.id), [C.id]);
  assert.equal((await a.get(`${T}/summary`)).body.total_pp, 1000000);

  // a rejected/no chosen section → no stay picked
  const Cv = final.find((o) => o.id === C.id);
  await a.patch(`${T}/stays/options/${C.id}`, { version: Cv.version, status: 'rejected' });
  sum = (await a.get(`${T}/summary`)).body;
  assert.equal(sum.total_pp, 0);
  assert.equal(sum.nights.none.length, 4);
});

test('client score + money helpers (pure, shared with the view)', async () => {
  const m = await import('../../web/js/views/stays.js');
  const section = { check_in: '2027-01-01', check_out: '2027-01-03' };
  const cheap = { id: 'a', status: 'option', price_total: 4000000, nights: 2, walk: [{ to: 'x', min: 5 }], amenities: { bath: true, bed: 'double', breakfast: true, lift: true, ac: true, kitchen: true }, cancel_by: '2026-12-31' };
  const dear = { id: 'b', status: 'option', price_total: 8000000, nights: 2, walk: [{ to: 'x', min: 30 }], amenities: { bath: false, bed: 'twin' }, cancel_policy: 'Non-refundable' };
  const s1 = m.stayScore(cheap, section, [cheap, dear]);
  assert.equal(s1.total, 100);
  assert.deepEqual(s1.parts.map((p) => p.value), [100, 100, 100, 100]);
  const s2 = m.stayScore(dear, section, [cheap, dear]);
  assert.equal(s2.parts[0].value, 0, 'twice the cheapest = 0');
  assert.equal(s2.parts[1].value, 0, '30 min walk = 0');
  assert.equal(s2.parts[2].value, Math.round((10 / 60) * 100), 'twin bed half, bath none, rest unlisted');
  assert.equal(s2.parts[3].value, 0, 'non-refundable');
  // missing parts redistribute their weight
  const bare = { id: 'c', price_total: null, nights: 2, walk: [], amenities: {}, cancel_by: '2026-12-25' };
  const s3 = m.stayScore(bare, section, [bare]);
  assert.deepEqual(s3.parts.map((p) => p.value), [null, null, null, 80]);
  assert.equal(s3.total, 80);
  assert.equal(m.stayScore({ amenities: {} }, {}, []).total, null);
  // money
  assert.equal(m.perNight({ price_total: 4000000, nights: 2 }, section, 2), 1000000);
  assert.equal(m.perNight({ price_total: 4000000 }, section, 2), 1000000, 'nights from the section');
  assert.equal(m.roundUp(1234567, 'VND'), 1235000);
  assert.equal(m.shortMoney(1490000, 'VND'), '1,49 tr ₫');
  assert.equal(m.shortMoney(850000, 'VND'), '850k ₫');
  assert.equal(m.diffLabel(3000, 'VND'), '±0');
  assert.equal(m.diffLabel(-330000, 'VND'), '−330k ₫');
  // nights bar runs
  const runs = m.nightRuns({ start_date: '2027-01-01', end_date: '2027-01-05' },
    [{ id: 's', city: 'Osaka', check_in: '2027-01-01', check_out: '2027-01-03', options: [{ id: 'o', name: 'A', status: 'chosen' }] }], ['2027-01-04']);
  assert.deepEqual(runs.map((r) => [r.kind, r.start, r.nights]), [['stay', '2027-01-01', 2], ['none', '2027-01-03', 1], ['air', '2027-01-04', 1]]);
});

test('read shape: picks[] per section and paid_total per option (linked expenses)', async () => {
  const { a, tripId, T } = await setup();
  const s = await mkSection(a, T);
  const o = await mkOption(a, T, s.id, { status: 'chosen', booked: true });
  let sec = (await a.get(`${T}/stays`)).body.sections[0];
  assert.deepEqual(sec.picks, []);
  assert.equal(sec.options[0].paid_total, null);
  // an expense linked to the option (written directly: the Money module is not loaded in this run)
  const view = (await a.get(T)).body;
  await srv.db.run(`INSERT INTO expenses (id, trip_id, title, amount, currency, base_amount, paid_by, split_method, spent_on, link_type, link_id, created_at, updated_at)
              VALUES ('exp1', ?, 'Hotel', 3900000, 'VND', 3900000, ?, 'equal', '2027-01-01', 'stay_option', ?, '2027-01-01', '2027-01-01')`, tripId, view.people[0].id, o.id);
  sec = (await a.get(`${T}/stays`)).body.sections[0];
  assert.equal(sec.options[0].paid_total, 3900000);
});

test('pick helpers (pure, shared with the view)', async () => {
  const h = await import('../../web/js/shared/stays-picks.js');
  const A = { id: 'A', name: 'Hotel A', status: 'chosen', booked: false, price_total: 4000000 };
  const B = { id: 'B', name: 'Hôtel  B', status: 'option', price_total: 5000000 };
  const s = { options: [A, B], picks: [{ option_id: 'B', person_id: 'p1' }] };
  const people = [{ id: 'p1', user_id: 'u1' }, { id: 'p2', user_id: 'u2' }, { id: 'p3', user_id: null }];
  const ps = h.pickSummary(s, people, 'p1');
  assert.equal(ps.mine, 'B');
  assert.deepEqual(ps.needed, ['p1', 'p2'], 'travellers without an account are not needed');
  assert.deepEqual(h.stillToPick(ps, 'B'), ['p2']);
  assert.equal(h.pickNote(A), 'Chọn phương án này thay cho Hotel A');
  assert.equal(h.isClosed(s), false);
  assert.equal(h.isClosed({ options: [{ ...A, booked: true }, B] }), true);
  assert.equal(h.paidTotal(A), null, 'not booked → no paid figure');
  assert.equal(h.paidTotal({ ...A, booked: true }), 4000000, 'booked → its price');
  assert.equal(h.paidTotal({ ...A, booked: true, paid_total: 3900000 }), 3900000, 'linked expenses win');
  assert.equal(h.payLater({ pay_note: 'Pay at the hotel' }), 1);
  assert.equal(h.payLater({ pay_note: 'Prepaid by card' }), 0);
  assert.equal(h.payLater({}), null);
  assert.equal(h.bestValue([1, 2], 'low'), 1);
  assert.equal(h.bestValue([1, 2], 'high'), 2);
  assert.equal(h.bestValue([2, 2], 'low'), null, 'tie → no highlight');
  assert.equal(h.bestValue([2, null], 'low'), null, 'missing → no highlight');
  // #card=stays|<name>
  const secs = [{ id: 's', options: [A, B] }];
  assert.equal(h.findByCardKey(secs, 'stays|Hotel A').option.id, 'A');
  assert.equal(h.findByCardKey(secs, 'stays|hôtel b').option.id, 'B', 'case/space-insensitive');
  assert.equal(h.findByCardKey(secs, 'B').option.id, 'B', 'id still works');
  assert.equal(h.findByCardKey(secs, 'stays|Nope'), null);
  assert.deepEqual(h.parseStaysHash(`#card=${encodeURIComponent(h.cardKey(B))}`), { kind: 'card', key: 'Hôtel  B' });
  assert.deepEqual(h.parseStaysHash('#option-abc'), { kind: 'card', key: 'abc' });
  assert.deepEqual(h.parseStaysHash('#section-s1'), { kind: 'section', key: 's1' });
  assert.equal(h.parseStaysHash('#other'), null);
});
