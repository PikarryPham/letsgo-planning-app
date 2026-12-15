'use strict';
// Package C: item image_url accepts https:// and same-origin /assets/ paths (legacy deck photos), nothing else.
// Run alone:  TP_MODULES=timeline node --test tests/api/visual.test.js
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, user, makeTrip } = require('../helpers');

let srv;
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });

async function setup() {
  const owner = await user(srv.base, 'Photo');
  const { tripId } = await makeTrip(owner);
  const T = `/api/trips/${tripId}`;
  await owner.post(`${T}/days/generate`);
  const days = (await owner.get(`${T}/timeline`)).body.days;
  return { owner, T, day: days[0] };
}

test('image_url: /assets/ photo and https:// are stored (create and patch)', async () => {
  const { owner, T, day } = await setup();
  const c = await owner.post(`${T}/items`, { day_id: day.id, kind: 'sight', title: 'Kinkaku-ji', image_url: '/assets/photos/KYO-02.jpg', image_credit: 'A · CC BY 2.5 · Wikimedia Commons' });
  assert.equal(c.status, 201, JSON.stringify(c.body));
  assert.equal(c.body.item.image_url, '/assets/photos/KYO-02.jpg');
  const p = await owner.patch(`${T}/items/${c.body.item.id}`, { image_url: 'https://img.example/a.jpg', version: c.body.item.version });
  assert.equal(p.status, 200);
  assert.equal(p.body.item.image_url, 'https://img.example/a.jpg');
  const thumb = await owner.patch(`${T}/items/${c.body.item.id}`, { image_url: '/assets/photos/thumb/KYO-02.jpg', version: p.body.item.version });
  assert.equal(thumb.status, 200);
  const cleared = await owner.patch(`${T}/items/${c.body.item.id}`, { image_url: null, version: thumb.body.item.version });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.item.image_url, null);
});

test('image_url: rejects //host, /api/…, javascript:, .., http:, data:', async () => {
  const { owner, T, day } = await setup();
  const bad = ['//evil.example/x.jpg', '/api/trips/x/timeline', 'javascript:alert(1)', '/assets/../server/app.js', '/assets/photos/../../.env',
    '/assets//evil.example/x.jpg', 'assets/photos/KYO-02.jpg', 'http://img.example/a.jpg', 'data:image/png;base64,AAAA', '/assets/x.jpg?x=1'];
  for (const u of bad) {
    const r = await owner.post(`${T}/items`, { day_id: day.id, title: 'Bad photo', image_url: u });
    assert.equal(r.status, 400, u);
    assert.ok(r.body.error.fields.image_url, `field error for ${u}`);
  }
  const ok = await owner.post(`${T}/items`, { day_id: day.id, title: 'Good' });
  const r = await owner.patch(`${T}/items/${ok.body.item.id}`, { image_url: '//evil.example/x.jpg', version: ok.body.item.version });
  assert.equal(r.status, 400, 'patch is checked too');
  // links keep their own rule (http or https)
  assert.equal((await owner.post(`${T}/items`, { day_id: day.id, title: 'Map', map_url: '/assets/photos/KYO-02.jpg' })).status, 400);
});

test('the /assets/ photo path is served same-origin', async () => {
  const res = await fetch(`${srv.base}/assets/photos/KYO-02.jpg`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /image\/jpeg/);
});
