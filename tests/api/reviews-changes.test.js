'use strict';
// Reviews (feedback), summary totals, change log + versions. Content rows are inserted straight into the DB
// so this suite does not depend on the feature modules.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip, join } = require('../helpers');

let srv;
before(async () => { srv = await startServer({ modules: [] }); });
after(async () => { await srv.close(); });

const now = () => new Date().toISOString();
async function addDay(tripId, date) {
  const id = 'd' + Math.random().toString(36).slice(2, 10);
  await srv.db.run('INSERT INTO days (id, trip_id, date, city, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', id, tripId, date, 'Kyoto', now(), now());
  return id;
}
async function addItem(tripId, dayId, extra = {}) {
  const id = 'i' + Math.random().toString(36).slice(2, 10);
  const row = { kind: 'activity', title: 'Temple', price_pp: 100000, ...extra };
  await srv.db.run('INSERT INTO items (id, trip_id, day_id, kind, title, price_pp, parent_id, booked, time_start, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, tripId, dayId, row.kind, row.title, row.price_pp, row.parent_id || null, row.booked ? 1 : 0, row.time_start || null, now(), now());
  return id;
}

async function twoPeopleTrip() {
  const a = await user(srv.base, 'An');
  const b = await user(srv.base, 'Binh');
  const { tripId, view } = await makeTrip(a, { people: ['Binh'], pax: 2, start_date: '2027-01-01', end_date: '2027-01-04' });
  await join(a, b, tripId, 'viewer');
  await b.post(`/api/trips/${tripId}/people/${view.people.find((p) => p.name === 'Binh').id}/claim`);
  return { a, b, tripId, view };
}

test('review requires a claimed person; viewer can review; identical save is a no-op', async () => {
  const { a, b, tripId } = await twoPeopleTrip();
  const item = await addItem(tripId, await addDay(tripId, '2027-01-01'));
  const c = await user(srv.base, 'Chi');
  await join(a, c, tripId, 'viewer');
  assert.equal((await c.put(`/api/trips/${tripId}/feedback/item/${item}`, { status: 'confirmed' })).status, 409, 'no person claimed');
  const r = await b.put(`/api/trips/${tripId}/feedback/item/${item}`, { status: 'rejected', note: 'Too pricey' });
  assert.equal(r.status, 200);
  assert.equal(r.body.feedback.status, 'rejected');
  const rev1 = (await a.get(`/api/trips/${tripId}/revision`)).body.revision;
  await b.put(`/api/trips/${tripId}/feedback/item/${item}`, { status: 'rejected', note: 'Too pricey' });
  assert.equal((await a.get(`/api/trips/${tripId}/revision`)).body.revision, rev1, 'no-op does not bump revision');
  assert.equal((await b.put(`/api/trips/${tripId}/feedback/item/nope`, { status: 'confirmed' })).status, 404);
  assert.equal((await b.put(`/api/trips/${tripId}/feedback/bogus/${item}`, { status: 'confirmed' })).status, 400);
  assert.equal((await b.put(`/api/trips/${tripId}/feedback/item/${item}`, { status: 'maybe' })).status, 400);
  const list = await a.get(`/api/trips/${tripId}/feedback?type=item`);
  assert.equal(list.body.feedback.length, 1);
  // viewers cannot mark addressed; editors can
  const fid = list.body.feedback[0].id;
  assert.equal((await b.post(`/api/trips/${tripId}/feedback/${fid}/addressed`, { addressed: true })).status, 403);
  assert.equal((await a.post(`/api/trips/${tripId}/feedback/${fid}/addressed`, { addressed: true })).body.feedback.addressed_at !== null, true);
});

test('summary: total per person follows the agreed state; nights; days; cost delta in change log', async () => {
  const { a, b, tripId } = await twoPeopleTrip();
  const d1 = await addDay(tripId, '2027-01-01');
  const temple = await addItem(tripId, d1, { price_pp: 100000 });
  await addItem(tripId, d1, { kind: 'flight', title: 'Flight', price_pp: 2000000, time_start: '23:00' });
  await a.put(`/api/trips/${tripId}/fx/JPY`, { rate_to_base: 170 }); // a logged change → cost snapshot (rows above bypassed the log)
  let s = (await a.get(`/api/trips/${tripId}/summary`)).body;
  assert.equal(s.total_pp, 2100000);
  assert.equal(s.days, 4);
  assert.equal(s.nights.total, 3);
  assert.deepEqual(s.nights.air, ['2027-01-01']);
  assert.equal(s.nights.none.length, 2);
  assert.equal(s.breakdown.type.find((c) => c.key === 'flight').planned, 2000000);
  // reject by one reviewer → on hold → out of the total; the change log records the cost delta
  await b.put(`/api/trips/${tripId}/feedback/item/${temple}`, { status: 'rejected' });
  s = (await a.get(`/api/trips/${tripId}/summary`)).body;
  assert.equal(s.total_pp, 2000000);
  const ch = (await a.get(`/api/trips/${tripId}/changes?limit=1`)).body.changes[0];
  assert.equal(ch.entity, 'feedback');
  assert.equal(ch.cost_delta_pp, -100000);
  // the other reviewer confirms → kept → back in
  await a.put(`/api/trips/${tripId}/feedback/item/${temple}`, { status: 'confirmed' });
  assert.equal((await a.get(`/api/trips/${tripId}/summary`)).body.total_pp, 2100000);
});

test('changes: diff fields, pagination, isolation', async () => {
  const { a, tripId, view } = await twoPeopleTrip();
  await a.patch(`/api/trips/${tripId}`, { title: 'Renamed', version: view.trip.version });
  const r = await a.get(`/api/trips/${tripId}/changes?limit=2`);
  assert.equal(r.status, 200);
  const upd = r.body.changes.find((c) => c.entity === 'trip' && c.action === 'update');
  assert.deepEqual(upd.fields.find((f) => f.field === 'title'), { field: 'title', before: 'Test trip', after: 'Renamed' });
  assert.ok(!upd.fields.some((f) => ['version', 'revision', 'updated_at'].includes(f.field)), 'bookkeeping fields hidden');
  assert.equal(upd.by, 'An');
  const stranger = await user(srv.base, 'X');
  assert.equal((await stranger.get(`/api/trips/${tripId}/changes`)).status, 404);
});

test('versions: publish groups changes, cost delta, label rules, roles', async () => {
  const { a, b, tripId } = await twoPeopleTrip();
  const d1 = await addDay(tripId, '2027-01-02');
  await addItem(tripId, d1, { price_pp: 500000 });
  await a.put(`/api/trips/${tripId}/fx/JPY`, { rate_to_base: 170 }); // logged change so cost snapshot is taken
  const v1 = await a.post(`/api/trips/${tripId}/versions`, { summary: 'First plan' });
  assert.equal(v1.status, 201);
  assert.equal(v1.body.versions[0].label, 'v1');
  assert.equal(v1.body.versions[0].cost_pp, 500000);
  assert.equal((await a.post(`/api/trips/${tripId}/versions`, { summary: 'Again' })).status, 409, 'nothing changed');
  assert.equal((await b.post(`/api/trips/${tripId}/versions`, { summary: 'Viewer' })).status, 403);
  await addItem(tripId, d1, { price_pp: 250000 });
  await a.put(`/api/trips/${tripId}/fx/JPY`, { rate_to_base: 171 });
  const v2 = await a.post(`/api/trips/${tripId}/versions`, { summary: 'Add dinner', label: 'v1.1' });
  assert.equal(v2.body.versions[0].label, 'v1.1');
  assert.equal(v2.body.versions[0].cost_delta_pp, 250000);
  assert.equal(v2.body.unreleased.count, 0);
  const trip = (await a.get(`/api/trips/${tripId}`)).body;
  assert.equal(trip.latest_version.label, 'v1.1');
});

test('versions: rows changed, the feedback that started it, Σ row deltas = version delta (AC-CH-2,4,8)', async () => {
  const { a, b, tripId, view } = await twoPeopleTrip();
  const d1 = await addDay(tripId, '2027-01-02');
  const temple = await addItem(tripId, d1, { title: 'Temple', price_pp: 100000 });
  await a.put(`/api/trips/${tripId}/fx/JPY`, { rate_to_base: 170 });
  await a.post(`/api/trips/${tripId}/versions`, { summary: 'First plan' });
  await b.put(`/api/trips/${tripId}/feedback/item/${temple}`, { status: 'rejected', note: 'Too pricey' });
  await a.patch(`/api/trips/${tripId}`, { title: 'Renamed', version: view.trip.version });
  await a.put(`/api/trips/${tripId}/fx/JPY`, { rate_to_base: 171 });
  await a.put(`/api/trips/${tripId}/fx/JPY`, { rate_to_base: 172 });
  const vers = (await a.post(`/api/trips/${tripId}/versions`, { summary: 'Drop the temple' })).body;
  const v2 = vers.versions[0];
  assert.equal(v2.rows_changed, 3, 'trip + fx (two edits, one row) + the temple whose cost moved through feedback');
  assert.equal(v2.feedback.length, 1);
  const q = v2.feedback[0];
  assert.equal(q.by, 'Binh');
  assert.equal(q.person_id, view.people.find((p) => p.name === 'Binh').id);
  assert.equal(q.target, 'Temple');
  assert.equal(q.status, 'rejected');
  assert.equal(q.note, 'Too pricey');
  assert.ok(q.at);
  const ch = (await a.get(`/api/trips/${tripId}/changes?after=${v2.first_change_id - 1}&before=${v2.last_change_id + 1}&limit=500`)).body.changes;
  assert.equal(v2.cost_delta_pp, -100000);
  assert.equal(ch.reduce((s, c) => s + c.cost_delta_pp, 0), v2.cost_delta_pp, 'Σ per-row price deltas = version delta');
  const trip = ch.find((c) => c.entity === 'trip');
  assert.equal(trip.before.title, 'Test trip');
  assert.equal(trip.after.title, 'Renamed');
  assert.ok(!('version' in trip.after) && !('updated_at' in trip.after), 'bookkeeping fields hidden from before/after');
  assert.equal(vers.versions[1].feedback.length, 0);
});

test('changes: item rows carry their day date', async () => {
  const { a, tripId } = await twoPeopleTrip();
  const d1 = await addDay(tripId, '2027-01-03');
  const it = await addItem(tripId, d1, { title: 'Temple' });
  // log an item update the way repo.js does (no timeline module in this suite)
  const row = await srv.db.get('SELECT * FROM items WHERE id = ?', it);
  await srv.db.run(`INSERT INTO changes (trip_id, at, entity, entity_id, action, label, before_json, after_json) VALUES (?, ?, 'item', ?, 'update', 'Temple', ?, ?)`,
    tripId, now(), it, JSON.stringify(row), JSON.stringify({ ...row, note: 'x' }));
  const c = (await a.get(`/api/trips/${tripId}/changes?limit=1`)).body.changes[0];
  assert.equal(c.entity, 'item');
  assert.equal(c.date, '2027-01-03');
});

test('summary: an expense linked to a plan row replaces that row\'s paid figure (AC-MO-17)', async () => {
  const { a, tripId, view } = await twoPeopleTrip();
  const d1 = await addDay(tripId, '2027-01-01');
  const it = await addItem(tripId, d1, { price_pp: 300000 });
  let s = (await a.get(`/api/trips/${tripId}/summary`)).body;
  assert.equal(s.paid_pp, 0);
  await srv.db.run(`INSERT INTO expenses (id, trip_id, title, amount, currency, base_amount, paid_by, split_method, spent_on, link_type, link_id, created_at, updated_at)
              VALUES ('e1', ?, 'Tickets', 500000, 'VND', 500000, ?, 'equal', '2027-01-01', 'item', ?, ?, ?)`, tripId, view.people[0].id, it, now(), now());
  s = (await a.get(`/api/trips/${tripId}/summary`)).body;
  assert.equal(s.paid_pp, 250000, 'expense 500k / 2 travellers');
  assert.equal(s.total_pp, 300000, 'planned unchanged');
  await srv.db.run("UPDATE expenses SET deleted_at = 'x' WHERE id = 'e1'");
  assert.equal((await a.get(`/api/trips/${tripId}/summary`)).body.paid_pp, 0, 'deleted expense no longer counts');
});

test('summary: header total = Σ per-row ceil 5,000 (AC-FR-5); cost deltas use the same rule', async () => {
  const { a, tripId } = await twoPeopleTrip();
  const d1 = await addDay(tripId, '2027-01-01');
  await addItem(tripId, d1, { price_pp: 101000 });
  await addItem(tripId, d1, { price_pp: 1000 });
  await a.put(`/api/trips/${tripId}/fx/JPY`, { rate_to_base: 170 }); // logged change → cost snapshot
  const s = (await a.get(`/api/trips/${tripId}/summary`)).body;
  assert.equal(s.total_pp, 110000, '105,000 + 5,000 (not ceil(102,000) = 105,000)');
  assert.equal(s.breakdown.type.reduce((x, c) => x + c.planned, 0), s.total_pp);
  await addItem(tripId, d1, { price_pp: 1 });
  await a.put(`/api/trips/${tripId}/fx/JPY`, { rate_to_base: 171 });
  assert.equal((await a.get(`/api/trips/${tripId}/summary`)).body.total_pp, 115000);
  const ch = (await a.get(`/api/trips/${tripId}/changes?limit=1`)).body.changes[0];
  assert.equal(ch.cost_delta_pp, 5000);
});
