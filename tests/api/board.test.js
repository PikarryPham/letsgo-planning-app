'use strict';
// Board API surface: whole-board feedback (comment only, AC-BO-17) and the booked-counts-as-done tick (AC-BO-13).
// Run alone while other modules are in progress:  TP_MODULES=timeline node --test tests/api/board.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip, join } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });

/** Owner (claimed as themselves) + a trip with people ['Bao']. */
async function setup() {
  const owner = await user(srv.base, 'Owner');
  const { tripId, view } = await makeTrip(owner);
  return { owner, tripId, view, T: `/api/trips/${tripId}` };
}

test('whole-board feedback: comment only, listed with target trip/board, editable and clearable', async () => {
  const { owner, T, view } = await setup();
  const put = await owner.put(`${T}/feedback/trip/board`, { note: 'Too many temples on day 3' });
  assert.equal(put.status, 200, JSON.stringify(put.body));
  const row = put.body.feedback;
  assert.equal(row.target_type, 'trip');
  assert.equal(row.target_id, 'board');
  assert.equal(row.status, null);
  assert.equal(row.note, 'Too many temples on day 3');
  assert.equal(row.person_id, view.me.person_id);

  const all = await owner.get(`${T}/feedback`);
  assert.ok(all.body.feedback.some((f) => f.target_type === 'trip' && f.target_id === 'board' && f.note === 'Too many temples on day 3'));
  const onlyTrip = await owner.get(`${T}/feedback?type=trip`);
  assert.deepEqual(onlyTrip.body.feedback.map((f) => f.id), [row.id]);
  assert.equal((await owner.get(`${T}/feedback?type=item`)).body.feedback.length, 0);

  // identical save is a no-op (same version); an edit bumps the version; null clears the comment
  assert.equal((await owner.put(`${T}/feedback/trip/board`, { note: 'Too many temples on day 3' })).body.feedback.version, row.version);
  const edit = await owner.put(`${T}/feedback/trip/board`, { note: 'Day 3 is fine now' });
  assert.equal(edit.body.feedback.version, row.version + 1);
  assert.equal(edit.body.feedback.id, row.id, 'one comment per person');
  const cleared = await owner.put(`${T}/feedback/trip/board`, { note: null });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.feedback.note, null);
});

test('whole-board feedback: Confirm/Reject → 400, unknown key → 404, too long → 400', async () => {
  const { owner, T } = await setup();
  for (const status of ['confirmed', 'rejected']) {
    const r = await owner.put(`${T}/feedback/trip/board`, { status, note: 'x' });
    assert.equal(r.status, 400, status);
  }
  assert.equal((await owner.get(`${T}/feedback?type=trip`)).body.feedback.length, 0, 'nothing saved by a rejected request');
  assert.equal((await owner.put(`${T}/feedback/trip/everything`, { note: 'x' })).status, 404);
  assert.equal((await owner.put(`${T}/feedback/trip/board`, { note: 'x'.repeat(4001) })).status, 400);
  assert.equal((await owner.put(`${T}/feedback/trip/board`, { status: null, note: 'ok' })).status, 200, 'status null is fine');
});

test('whole-board feedback: needs a claimed person (409 no_person); viewers who claimed can comment', async () => {
  const { owner, tripId, T, view } = await setup();
  const viewer = await user(srv.base, 'Viewer');
  await join(owner, viewer, tripId, 'viewer');
  const r = await viewer.put(`${T}/feedback/trip/board`, { note: 'hello' });
  assert.equal(r.status, 409);
  assert.equal(r.body.error.code_hint, 'no_person');
  assert.match(r.body.error.message, /who you are/i);
  const bao = view.people.find((p) => p.name === 'Bao');
  assert.equal((await viewer.post(`${T}/people/${bao.id}/claim`)).status, 200);
  const ok = await viewer.put(`${T}/feedback/trip/board`, { note: 'Looks great' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.feedback.person_id, bao.id);
  const list = (await owner.get(`${T}/feedback?type=trip`)).body.feedback;
  assert.deepEqual(list.map((f) => f.note), ['Looks great'], 'the owner sees the viewer comment');
});

test('whole-board feedback: isolated per trip (non-members 404; other trip lists nothing)', async () => {
  const a = await setup();
  const b = await setup();
  await a.owner.put(`${a.T}/feedback/trip/board`, { note: 'A only' });
  assert.equal((await b.owner.put(`${a.T}/feedback/trip/board`, { note: 'intruder' })).status, 404);
  assert.equal((await b.owner.get(`${a.T}/feedback?type=trip`)).status, 404);
  assert.equal((await b.owner.get(`${b.T}/feedback?type=trip`)).body.feedback.length, 0);
  const mine = (await a.owner.get(`${a.T}/feedback?type=trip`)).body.feedback;
  assert.deepEqual(mine.map((f) => f.note), ['A only']);
});

test('booked rows count as done until explicitly unticked (done_set); the done contract still works', async () => {
  const { owner, T } = await setup();
  await owner.post(`${T}/days/generate`);
  const day = (await owner.get(`${T}/timeline`)).body.days[0];
  const mk = async (body) => (await owner.post(`${T}/items`, { day_id: day.id, title: 'x', ...body })).body.item;
  const booked = await mk({ kind: 'flight', title: 'SGN → KIX', booked: true, extra: { flight: { code: 'VN320', dep: 'SGN', arr: 'KIX', ticket: 'T1' } } });
  const paid = await mk({ kind: 'tour', paid_amount: 500000 });
  const plain = await mk({ kind: 'sight' });
  assert.equal(booked.done, true, 'booked → done by default');
  assert.equal(booked.done_set, false);
  assert.deepEqual(booked.extra.flight, { code: 'VN320', dep: 'SGN', arr: 'KIX', ticket: 'T1' }, 'extra.flight round-trips');
  assert.equal(paid.done, true, 'paid → done by default');
  assert.equal(plain.done, false);

  // ticking an already-done booked row changes nothing
  const same = await owner.post(`${T}/items/${booked.id}/done`, { done: true });
  assert.equal(same.status, 200);
  assert.equal(same.body.item.done_set, false);
  // explicit untick sticks
  const off = await owner.post(`${T}/items/${booked.id}/done`, { done: false });
  assert.equal(off.body.item.done, false);
  assert.equal(off.body.item.done_set, true);
  assert.equal(off.body.item.version, booked.version, 'ticks never bump the version');
  let tl = (await owner.get(`${T}/timeline`)).body.days[0].items;
  assert.equal(tl.find((i) => i.id === booked.id).done, false, 'stays unticked after reload');
  // editing the row (still booked) does not bring the default back
  const patched = await owner.patch(`${T}/items/${booked.id}`, { note: 'gate B', version: booked.version });
  assert.equal(patched.body.item.done, false);
  // tick again → done (explicit)
  assert.equal((await owner.post(`${T}/items/${booked.id}/done`, { done: true })).body.item.done, true);
  // a plain row: tick / untick as before
  assert.equal((await owner.post(`${T}/items/${plain.id}/done`, { done: true })).body.item.done, true);
  assert.equal((await owner.post(`${T}/items/${plain.id}/done`, { done: false })).body.item.done, false);
  // un-booking a never-ticked row drops the default
  const unbooked = await owner.patch(`${T}/items/${paid.id}`, { paid_amount: null, version: paid.version });
  assert.equal(unbooked.body.item.done, false);
  tl = (await owner.get(`${T}/timeline`)).body.days[0].items;
  assert.deepEqual(tl.map((i) => [i.id, i.done]).sort(), [[booked.id, true], [paid.id, false], [plain.id, false]].sort());
  // done_set cannot be written through PATCH
  const sneaky = await owner.patch(`${T}/items/${plain.id}`, { done_set: true, done: true, version: plain.version });
  assert.equal(sneaky.status, 200);
  assert.equal(sneaky.body.item.done, false);
  assert.equal(sneaky.body.item.done_set, true, 'already set by the earlier ticks');
  // validation + roles unchanged
  assert.equal((await owner.post(`${T}/items/${plain.id}/done`, {})).status, 400);
});

test('done tick: viewers cannot tick (403); other trips cannot (404)', async () => {
  const { owner, tripId, T } = await setup();
  await owner.post(`${T}/days/generate`);
  const day = (await owner.get(`${T}/timeline`)).body.days[0];
  const it = (await owner.post(`${T}/items`, { day_id: day.id, kind: 'tour', title: 'Boat', booked: true })).body.item;
  const viewer = await user(srv.base, 'V');
  await join(owner, viewer, tripId, 'viewer');
  assert.equal((await viewer.post(`${T}/items/${it.id}/done`, { done: false })).status, 403);
  const other = await setup();
  assert.equal((await other.owner.post(`${other.T}/items/${it.id}/done`, { done: false })).status, 404);
  assert.equal((await owner.get(`${T}/timeline`)).body.days[0].items[0].done, true, 'unchanged');
});
