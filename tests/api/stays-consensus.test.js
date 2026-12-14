'use strict';
// Stays "Pick this instead" (AC-ST-11): pick / undo endpoints, consensus of linked travellers → chosen stay,
// interplay with the plain feedback route, roles and isolation.
// Run alone: TP_MODULES=stays node --test tests/api/stays.test.js tests/api/stays-consensus.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip, join } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ modules: ['stays'] }); });
after(async () => { await srv.close(); });

/**
 * Trip 1–5 Jan 2027 with people Owner (linked), Bao (claimed by editor `b`), Chi (claimed by viewer `v`
 * unless noViewer) and Dan (no account). Osaka 1–3 Jan: A chosen (4M), B and C alternatives.
 */
async function setup({ viewer = true } = {}) {
  const a = await user(srv.base, 'Owner');
  const { tripId, view } = await makeTrip(a, { people: ['Bao', 'Chi', 'Dan'], pax: 2 });
  const T = `/api/trips/${tripId}`;
  const pid = (name) => view.people.find((p) => p.name === name).id;
  const b = await user(srv.base, 'Bao');
  await join(a, b, tripId, 'editor');
  assert.equal((await b.post(`${T}/people/${pid('Bao')}/claim`, {})).status, 200);
  let v = null;
  if (viewer) {
    v = await user(srv.base, 'Chi');
    await join(a, v, tripId, 'viewer');
    assert.equal((await v.post(`${T}/people/${pid('Chi')}/claim`, {})).status, 200);
  }
  const s = (await a.post(`${T}/stays/sections`, { city: 'Osaka', check_in: '2027-01-01', check_out: '2027-01-03' })).body.section;
  const mk = async (body) => (await a.post(`${T}/stays/sections/${s.id}/options`, { nights: 2, ...body })).body.option;
  const A = await mk({ name: 'Hotel A', price_total: 4000000, status: 'chosen' });
  const B = await mk({ name: 'Hotel B', price_total: 6000000 });
  const C = await mk({ name: 'Hotel C', price_total: 3000000 });
  return { a, b, v, tripId, T, pid, s, A, B, C };
}
const stays = async (c, T) => (await c.get(`${T}/stays`)).body.sections[0];
const opt = (sec, id) => sec.options.find((o) => o.id === id);
const myReview = async (c, T, optionId, personId) => (await c.get(`${T}/feedback?type=stay_option`)).body.feedback.find((f) => f.target_id === optionId && f.person_id === personId);

test('every linked traveller picks the same alternative → it becomes chosen; nights follow; unlinked Dan does not block', async () => {
  const { a, b, v, T, pid, s, A, B } = await setup();
  const rev0 = (await a.get(`${T}`)).body.trip.revision;

  // Owner picks B with the default note
  const p1 = await a.post(`${T}/stays/options/${B.id}/pick`, {});
  assert.equal(p1.status, 200, JSON.stringify(p1.body));
  assert.equal(p1.body.chosen, false);
  assert.equal(p1.body.feedback.status, 'confirmed');
  assert.equal(p1.body.feedback.note, 'Chọn phương án này thay cho Hotel A');
  assert.deepEqual(p1.body.picked_by, [pid('Owner')]);
  assert.deepEqual(p1.body.needed.sort(), [pid('Owner'), pid('Bao'), pid('Chi')].sort(), 'Dan has no account → not needed');
  let sec = await stays(a, T);
  assert.equal(opt(sec, A.id).status, 'chosen', 'one pick is not enough');
  assert.deepEqual(sec.picks.map((p) => [p.option_id, p.person_id, p.instead_of]), [[B.id, pid('Owner'), A.id]]);

  // Bao (editor) picks with an edited note — still waiting for Chi
  const p2 = await b.post(`${T}/stays/options/${B.id}/pick`, { note: 'Closer to the station' });
  assert.equal(p2.body.chosen, false);
  assert.equal(p2.body.feedback.note, 'Closer to the station');
  assert.equal(opt(await stays(a, T), A.id).status, 'chosen');

  // Chi (viewer, linked) picks → consensus: B is chosen, A demoted
  const p3 = await v.post(`${T}/stays/options/${B.id}/pick`, {});
  assert.equal(p3.status, 200, JSON.stringify(p3.body));
  assert.equal(p3.body.chosen, true);
  assert.equal(p3.body.option.status, 'chosen');
  assert.deepEqual(p3.body.replaced, { id: A.id, name: 'Hotel A' });
  assert.deepEqual(p3.body.demoted, [A.id]);
  sec = await stays(a, T);
  assert.equal(opt(sec, B.id).status, 'chosen');
  assert.equal(opt(sec, A.id).status, 'option');
  assert.equal(opt(sec, B.id).version, B.version + 1);
  assert.deepEqual(sec.picks, [], 'picks on the new chosen stay are cleared');

  // the confirms stay as reviews of the chosen stay
  assert.equal((await myReview(a, T, B.id, pid('Bao'))).note, 'Closer to the station');

  // nights + total follow everywhere (summary = header)
  const sum = (await a.get(`${T}/summary`)).body;
  assert.deepEqual(sum.nights.entries.map((e) => [e.name, e.nights, e.section_id]), [['Hotel B', 2, s.id]]);
  assert.equal(sum.total_pp, 3000000);

  // logged + revision bumped
  const log = await srv.db.all("SELECT entity_id, label FROM changes WHERE entity = 'stay_option' AND action = 'update' ORDER BY id");
  assert.ok(log.some((c) => c.entity_id === B.id && /mọi người đã chọn/.test(c.label)));
  assert.ok(log.some((c) => c.entity_id === A.id));
  assert.ok((await a.get(`${T}`)).body.trip.revision > rev0);

  // B is chosen now: picking it again is a 409
  assert.equal((await a.post(`${T}/stays/options/${B.id}/pick`, {})).status, 409);
});

test('one pick is not chosen; undo restores the previous review exactly (or removes it)', async () => {
  const { a, b, T, pid, B, C } = await setup();
  // Bao had rejected B with a note
  await b.put(`${T}/feedback/stay_option/${B.id}`, { status: 'rejected', note: 'Too far' });
  const p = await b.post(`${T}/stays/options/${B.id}/pick`, { note: 'Changed my mind' });
  assert.equal(p.status, 200);
  assert.equal((await myReview(b, T, B.id, pid('Bao'))).status, 'confirmed');
  assert.equal(opt(await stays(a, T), B.id).status, 'option');

  const u = await b.del(`${T}/stays/options/${B.id}/pick`);
  assert.equal(u.status, 200, JSON.stringify(u.body));
  const r = await myReview(b, T, B.id, pid('Bao'));
  assert.equal(r.status, 'rejected');
  assert.equal(r.note, 'Too far');
  assert.deepEqual((await stays(a, T)).picks, []);
  assert.equal((await b.del(`${T}/stays/options/${B.id}/pick`)).status, 404, 'nothing to undo');

  // no review before the pick → undo removes the review row
  await a.post(`${T}/stays/options/${C.id}/pick`, {});
  assert.ok(await myReview(a, T, C.id, pid('Owner')));
  await a.del(`${T}/stays/options/${C.id}/pick`);
  assert.equal(await myReview(a, T, C.id, pid('Owner')), undefined);
});

test('one pick per person per section: picking another alternative undoes the first', async () => {
  const { a, T, pid, B, C } = await setup();
  await a.put(`${T}/feedback/stay_option/${B.id}`, { note: 'Nice lobby' });
  await a.post(`${T}/stays/options/${B.id}/pick`, {});
  const r = await a.post(`${T}/stays/options/${C.id}/pick`, {});
  assert.equal(r.body.undone, B.id);
  const sec = await stays(a, T);
  assert.deepEqual(sec.picks.map((p) => p.option_id), [C.id]);
  const rb = await myReview(a, T, B.id, pid('Owner'));
  assert.equal(rb.status, null);
  assert.equal(rb.note, 'Nice lobby', 'B review restored');
});

test('plain feedback route: a reject/clear on a picked option cancels the pick; a note edit keeps it', async () => {
  const { a, b, T, pid, B } = await setup();
  await b.post(`${T}/stays/options/${B.id}/pick`, {});
  await b.put(`${T}/feedback/stay_option/${B.id}`, { note: 'Pick it: closer to the station' });
  assert.equal((await stays(a, T)).picks.length, 1, 'still confirmed → still a pick');
  await b.put(`${T}/feedback/stay_option/${B.id}`, { status: 'rejected' });
  assert.deepEqual((await stays(a, T)).picks, [], 'reject cancels the pick');
  const r = await myReview(b, T, B.id, pid('Bao'));
  assert.equal(r.status, 'rejected', 'the new review stays as written');
  assert.equal((await b.del(`${T}/stays/options/${B.id}/pick`)).status, 404);

  // an ordinary Confirm is not a pick
  await a.put(`${T}/feedback/stay_option/${B.id}`, { status: 'confirmed' });
  assert.deepEqual((await stays(a, T)).picks, []);
});

test('consensus is re-checked when a linked traveller is unlinked; editor choose clears picks', async () => {
  const { a, b, T, B, C } = await setup({ viewer: false }); // linked: Owner + Bao
  await a.post(`${T}/stays/options/${C.id}/pick`, {});
  assert.equal(opt(await stays(a, T), C.id).status, 'option');
  // Bao leaves the trip → only Owner is linked → Owner's pick is now unanimous
  assert.equal((await b.del(`${T}/members/${b.user.id}`)).status, 200);
  // applied in the same transaction (onPeopleChanged), before anyone reads /stays
  assert.equal((await a.get(`${T}/summary`)).body.nights.entries[0].name, 'Hotel C');
  assert.equal(opt(await stays(a, T), C.id).status, 'chosen');

  // an editor choosing an option directly clears the picks on it
  await a.post(`${T}/stays/options/${B.id}/pick`, {});
  const Bv = opt(await stays(a, T), B.id);
  // (single linked traveller → the pick was already unanimous)
  assert.equal(Bv.status, 'chosen');
  assert.deepEqual((await stays(a, T)).picks, []);
});

test('editor choose on a picked option clears picks', async () => {
  const { a, b, T, B } = await setup();
  await b.post(`${T}/stays/options/${B.id}/pick`, {});
  const r = await a.post(`${T}/stays/options/${B.id}/choose`, { version: B.version });
  assert.equal(r.status, 200);
  assert.deepEqual((await stays(a, T)).picks, []);
});

test('booked city closes alternatives; chosen cannot be picked; validation', async () => {
  const { a, T, A, B } = await setup();
  assert.equal((await a.post(`${T}/stays/options/${A.id}/pick`, {})).status, 409, 'already chosen');
  assert.equal((await a.post(`${T}/stays/options/${B.id}/pick`, { note: 'x'.repeat(4001) })).status, 400);
  assert.equal((await a.patch(`${T}/stays/options/${A.id}`, { version: A.version, booked: true })).status, 200);
  const r = await a.post(`${T}/stays/options/${B.id}/pick`, {});
  assert.equal(r.status, 409);
  assert.match(r.body.error.message, /đã đặt chỗ/);
});

test('roles + isolation: viewer may pick but not choose; no person → 409; non-member and other-trip ids → 404', async () => {
  const { a, v, T, tripId, B } = await setup();
  assert.equal((await v.post(`${T}/stays/options/${B.id}/pick`, {})).status, 200, 'linked viewer may pick');
  assert.equal((await v.del(`${T}/stays/options/${B.id}/pick`)).status, 200, 'and undo');
  assert.equal((await v.post(`${T}/stays/options/${B.id}/choose`, { version: B.version })).status, 403);

  // member without a person
  const w = await user(srv.base, 'Wanderer');
  await join(a, w, tripId, 'viewer');
  const np = await w.post(`${T}/stays/options/${B.id}/pick`, {});
  assert.equal(np.status, 409);
  assert.equal(np.body.error.code_hint, 'no_person');

  // non-member
  const x = await user(srv.base, 'Stranger');
  assert.equal((await x.post(`${T}/stays/options/${B.id}/pick`, {})).status, 404);
  assert.equal((await x.del(`${T}/stays/options/${B.id}/pick`)).status, 404);

  // option id from another trip
  const { tripId: t2 } = await makeTrip(x);
  assert.equal((await x.post(`/api/trips/${t2}/stays/options/${B.id}/pick`, {})).status, 404);
  assert.equal((await x.del(`/api/trips/${t2}/stays/options/${B.id}/pick`)).status, 404);
  assert.equal((await a.post(`${T}/stays/options/nope/pick`, {})).status, 404);
});
