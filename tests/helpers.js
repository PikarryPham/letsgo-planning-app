// Shared test harness: boots the real app on an ephemeral port with an in-memory PGlite (Postgres) DB,
// and gives you cookie-aware API clients (one per simulated user).
'use strict';
const http = require('node:http');
const { open, migrate } = require('../server/db');
const { createApp, defaultConfig } = require('../server/app');

async function startServer(overrides = {}) {
  // Default: in-memory PGlite — never the developer's DATABASE_URL. TEST_DATABASE_URL runs the suite against a real
  // Postgres through the production driver; its schema is wiped first, so use a throw-away database and
  // `node --test --test-concurrency=1` (files share it).
  const testUrl = process.env.TEST_DATABASE_URL;
  const db = await open(testUrl ? { url: testUrl, max: 2 } : { url: '', dir: ':memory:' });
  if (testUrl) await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate(db);
  const config = defaultConfig({ authRateLimit: 1000, ...overrides });
  const server = http.createServer(createApp({ db, config }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  // srv.db is the async wrapper: `await srv.db.run(…)` / `await srv.db.get(…)`.
  return { db, base, close: () => new Promise((r) => server.close(() => { db.close().finally(r); })) };
}

/** Minimal client: client.post('/api/…', body) → { status, body }. Keeps the session cookie. */
function client(base) {
  let cookie = '';
  const call = async (method, path, body, { headers = {} } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'X-Requested-With': 'travelplan', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = text; }
    return { status: res.status, body: json, headers: res.headers };
  };
  return {
    get: (p, o) => call('GET', p, undefined, o),
    post: (p, b = {}, o) => call('POST', p, b, o),
    patch: (p, b = {}, o) => call('PATCH', p, b, o),
    put: (p, b = {}, o) => call('PUT', p, b, o),
    del: (p, b = {}, o) => call('DELETE', p, b, o),
    get cookie() { return cookie; },
  };
}

let seq = 0;
/** Register a fresh user and return a logged-in client. */
async function user(base, name = 'User') {
  const c = client(base);
  seq += 1;
  const r = await c.post('/api/auth/register', { email: `${name.toLowerCase().replace(/\W/g, '')}${seq}@example.test`, password: 'correct horse battery', display_name: name });
  if (r.status !== 201) throw new Error(`register failed ${r.status} ${JSON.stringify(r.body)}`);
  c.user = r.body.user;
  return c;
}

/** Owner creates a trip; returns { tripId, trip view }. */
async function makeTrip(owner, extra = {}) {
  const r = await owner.post('/api/trips', { title: 'Test trip', start_date: '2027-01-01', end_date: '2027-01-05', base_currency: 'VND', people: ['Bao'], ...extra });
  if (r.status !== 201) throw new Error(`create trip failed ${r.status} ${JSON.stringify(r.body)}`);
  return { tripId: r.body.trip.id, view: r.body };
}

/** Invite `other` into the trip with a role. */
async function join(owner, other, tripId, role = 'editor') {
  const inv = await owner.post(`/api/trips/${tripId}/invites`, { role });
  const acc = await other.post('/api/invites/accept', { code: inv.body.invite.code });
  if (acc.status !== 200) throw new Error(`join failed ${acc.status}`);
}

module.exports = { startServer, client, user, makeTrip, join };
