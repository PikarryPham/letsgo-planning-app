'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, client, user, makeTrip, join } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });

test('register → me → logout → login', async () => {
  const c = client(srv.base);
  const r = await c.post('/api/auth/register', { email: 'Ana@Example.test', password: 'longenough1', display_name: 'Ana' });
  assert.equal(r.status, 201);
  assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
  assert.equal((await c.get('/api/auth/me')).body.user.email, 'ana@example.test');
  await c.post('/api/auth/logout');
  assert.equal((await c.get('/api/auth/me')).body.user, null);
  assert.equal((await c.post('/api/auth/login', { email: 'ana@example.test', password: 'wrong-password' })).status, 401);
  assert.equal((await c.post('/api/auth/login', { email: 'ANA@example.test', password: 'longenough1' })).status, 200);
  assert.equal((await c.post('/api/auth/register', { email: 'ana@example.test', password: 'longenough1', display_name: 'X' })).status, 409);
});

test('register validates input', async () => {
  const c = client(srv.base);
  const r = await c.post('/api/auth/register', { email: 'bad', password: 'short', display_name: '' });
  assert.equal(r.status, 400);
  assert.ok(r.body.error.fields.display_name);
});

test('CSRF header is required on unsafe methods', async () => {
  const res = await fetch(srv.base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(res.status, 403);
});

test('API requires a session', async () => {
  const c = client(srv.base);
  assert.equal((await c.get('/api/trips')).status, 401);
});

test('create trip → owner, people, claimed person', async () => {
  const a = await user(srv.base, 'An');
  const { tripId, view } = await makeTrip(a, { people: ['Minh', 'Lan'] });
  assert.equal(view.role, 'owner');
  assert.deepEqual(view.people.map((p) => p.name), ['An', 'Minh', 'Lan']);
  assert.equal(view.me.name, 'An');
  const list = await a.get('/api/trips');
  assert.equal(list.body.trips.length, 1);
  assert.equal(list.body.trips[0].id, tripId);
});

test('data isolation: non-members get 404 on every trip route', async () => {
  const a = await user(srv.base, 'Owner');
  const b = await user(srv.base, 'Stranger');
  const { tripId } = await makeTrip(a);
  for (const p of ['', '/revision', '/invites']) assert.equal((await b.get(`/api/trips/${tripId}${p}`)).status, 404, p);
  assert.equal((await b.patch(`/api/trips/${tripId}`, { title: 'x', version: 1 })).status, 404);
  assert.equal((await b.get('/api/trips')).body.trips.length, 0);
});

test('invite → join as viewer → viewer cannot edit; owner promotes → can edit', async () => {
  const a = await user(srv.base, 'Owner');
  const b = await user(srv.base, 'Friend');
  const { tripId } = await makeTrip(a);
  await join(a, b, tripId, 'viewer');
  const v = await b.get(`/api/trips/${tripId}`);
  assert.equal(v.body.role, 'viewer');
  assert.equal(v.body.members[0].email, undefined, 'viewer must not see other emails');
  assert.equal((await b.patch(`/api/trips/${tripId}`, { title: 'Hijack', version: v.body.trip.version })).status, 403);
  assert.equal((await a.patch(`/api/trips/${tripId}/members/${b.user.id}`, { role: 'editor' })).status, 200);
  const ok = await b.patch(`/api/trips/${tripId}`, { title: 'Renamed', version: v.body.trip.version });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.trip.title, 'Renamed');
});

test('invites: revoked / max uses / bad code', async () => {
  const a = await user(srv.base, 'Owner');
  const { tripId } = await makeTrip(a);
  const inv = await a.post(`/api/trips/${tripId}/invites`, { role: 'editor', max_uses: 1 });
  const b = await user(srv.base, 'B');
  const c = await user(srv.base, 'C');
  assert.equal((await b.post('/api/invites/preview', { code: inv.body.invite.code })).body.trip.title, 'Test trip');
  assert.equal((await b.post('/api/invites/accept', { code: inv.body.invite.code })).status, 200);
  assert.equal((await c.post('/api/invites/accept', { code: inv.body.invite.code })).status, 404, 'max uses reached');
  const inv2 = await a.post(`/api/trips/${tripId}/invites`, { role: 'viewer' });
  await a.del(`/api/trips/${tripId}/invites/${inv2.body.invite.id}`);
  assert.equal((await c.post('/api/invites/accept', { code: inv2.body.invite.code })).status, 404, 'revoked');
  assert.equal((await c.post('/api/invites/accept', { code: 'NOPE' })).status, 404);
  const list = await a.get(`/api/trips/${tripId}/invites`);
  assert.ok(list.body.invites.every((i) => !('code' in i) && !('code_hash' in i)), 'codes are never listed');
});

test('optimistic concurrency: stale version → 409 with current row', async () => {
  const a = await user(srv.base, 'A');
  const b = await user(srv.base, 'B');
  const { tripId, view } = await makeTrip(a);
  await join(a, b, tripId, 'editor');
  const v = view.trip.version;
  assert.equal((await a.patch(`/api/trips/${tripId}`, { title: 'First', version: v })).status, 200);
  const r = await b.patch(`/api/trips/${tripId}`, { title: 'Second', version: v });
  assert.equal(r.status, 409);
  assert.equal(r.body.error.current.title, 'First');
  assert.equal((await b.patch(`/api/trips/${tripId}`, { title: 'x' })).status, 400, 'version is mandatory');
});

test('claim person; cannot steal a claimed person; owner can assign', async () => {
  const a = await user(srv.base, 'A');
  const b = await user(srv.base, 'B');
  const { tripId, view } = await makeTrip(a, { people: ['Bao', 'Chi'] });
  await join(a, b, tripId, 'editor');
  const bao = view.people.find((p) => p.name === 'Bao');
  const me = view.people.find((p) => p.name === 'A');
  assert.equal((await b.post(`/api/trips/${tripId}/people/${bao.id}/claim`)).body.me.name, 'Bao');
  assert.equal((await b.post(`/api/trips/${tripId}/people/${me.id}/claim`)).status, 409);
  const r = await a.post(`/api/trips/${tripId}/people/${view.people.find((p) => p.name === 'Chi').id}/claim`, { user_id: b.user.id });
  assert.equal(r.status, 200);
  assert.equal(r.body.people.find((p) => p.name === 'Chi').user_id, b.user.id);
  assert.equal(r.body.people.find((p) => p.name === 'Bao').user_id, null);
});

test('last owner cannot leave or be demoted; delete needs title confirmation', async () => {
  const a = await user(srv.base, 'A');
  const { tripId } = await makeTrip(a);
  assert.equal((await a.del(`/api/trips/${tripId}/members/${a.user.id}`)).status, 409);
  assert.equal((await a.patch(`/api/trips/${tripId}/members/${a.user.id}`, { role: 'editor' })).status, 409);
  assert.equal((await a.del(`/api/trips/${tripId}`, { confirm_title: 'nope' })).status, 400);
  assert.equal((await a.del(`/api/trips/${tripId}`, { confirm_title: 'Test trip' })).status, 200);
  assert.equal((await a.get(`/api/trips/${tripId}`)).status, 404);
});

test('FX rates upsert + revision bump + change log', async () => {
  const a = await user(srv.base, 'A');
  const { tripId, view } = await makeTrip(a);
  const r = await a.put(`/api/trips/${tripId}/fx/rub`, { rate_to_base: 330, as_of: '2026-11-20', source: 'manual' });
  assert.equal(r.status, 200);
  assert.equal(r.body.fx[0].currency, 'RUB');
  assert.ok(r.body.trip.revision > view.trip.revision);
  assert.equal((await a.put(`/api/trips/${tripId}/fx/VND`, { rate_to_base: 1 })).status, 400, 'base currency is not a rate');
});

test('static: legacy deck allowlist, internal files hidden, path traversal blocked', async () => {
  const get = (p) => fetch(srv.base + p, { redirect: 'manual' });
  assert.equal((await get('/')).status, 302);
  assert.equal((await get('/index.html')).status, 200);
  assert.equal((await get('/budget/')).status, 200);
  for (const p of ['/index-internal.html', '/data/project_state.js', '/server/app.js', '/package.json', '/var/travel.db', '/PROJECT_CONTEXT.md', '/app/..%2Fserver%2Fapp.js', '/tools/fix.js'])
    assert.equal((await get(p)).status, 404, p);
  const app = await get('/app/t/abc/timeline');
  assert.equal(app.status, 200);
  assert.match(app.headers.get('content-security-policy'), /default-src 'self'/);
});
