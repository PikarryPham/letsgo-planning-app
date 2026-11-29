'use strict';
// Offline write queue (web/js/core/outbox.js) + the api.js opt-in. Pure: storage and fetch are faked.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { createOutbox, isRetryable, tripOfPath, OUTBOX_KEY } = require('../../web/js/core/outbox.js');

function fakeStorage({ failAll = false, failWrites = false } = {}) {
  const m = new Map();
  return {
    m,
    getItem: (k) => { if (failAll) throw new Error('blocked'); return m.has(k) ? m.get(k) : null; },
    setItem: (k, v) => { if (failAll || failWrites) throw new Error('quota'); m.set(k, String(v)); },
    removeItem: (k) => { if (failAll) throw new Error('blocked'); m.delete(k); },
  };
}

/** send() fake: answers from a script of statuses (or 'net' = network failure); records what was sent. */
function scriptedSend(script) {
  const sent = [];
  const send = async (e) => {
    sent.push(e);
    const s = script.length ? script.shift() : 200;
    if (s === 'net') throw new TypeError('Failed to fetch');
    return { status: s, data: s >= 400 ? { error: { message: `nope ${s}` } } : { ok: true, id: e.id } };
  };
  return { send, sent };
}

const mk = (ob, n, trip = 't1') => ob.add(ob.make({ method: 'POST', path: `/trips/${trip}/checklist/i${n}/done`, body: { done: true }, label: `#${n}`, meta: { kind: 'checklist-done', id: `i${n}` } }));

test('helpers: retry rule and trip id from the path', () => {
  for (const s of [0, 408, 425, 429, 500, 502, 503]) assert.equal(isRetryable(s), true, String(s));
  for (const s of [400, 401, 403, 404, 409, 413, 422]) assert.equal(isRetryable(s), false, String(s));
  assert.equal(tripOfPath('/trips/abc_1-x/expenses'), 'abc_1-x');
  assert.equal(tripOfPath('/auth/me'), null);
});

test('entries persist in storage per user, FIFO, filterable by trip, cleared per user', () => {
  const storage = fakeStorage();
  const ob = createOutbox({ storage, send: async () => ({ status: 200 }) });
  assert.throws(() => mk(ob, 0), /no signed-in user/);
  ob.setUser('u1');
  mk(ob, 1); mk(ob, 2, 't2'); mk(ob, 3);
  assert.deepEqual(ob.list().map((e) => e.label), ['#1', '#2', '#3']);
  assert.deepEqual(ob.list({ tripId: 't1' }).map((e) => e.label), ['#1', '#3']);
  assert.equal(ob.pending('t1', 'checklist-done').length, 2);
  const e = ob.list()[0];
  assert.equal(e.userId, 'u1');
  assert.equal(e.tripId, 't1');
  assert.equal(e.attempts, 0);
  assert.ok(e.id && e.createdAt);
  assert.ok(storage.m.has(OUTBOX_KEY + 'u1'), 'stored under the user key');

  // A new instance (next page load) sees the same queue; another user sees nothing.
  const again = createOutbox({ storage });
  again.setUser('u1');
  assert.equal(again.count(), 3);
  again.setUser('u2');
  assert.equal(again.count(), 0);
  mk(again, 9);
  assert.equal(again.count({ userId: 'u1' }), 3);
  again.clear('u1');
  assert.equal(again.count({ userId: 'u1' }), 0);
  assert.equal(again.count(), 1, "clearing u1 keeps u2's queue");
  assert.ok(!storage.m.has(OUTBOX_KEY + 'u1'));
});

test('flush sends strictly in order and stops at the first network failure', async () => {
  const { send, sent } = scriptedSend([200, 'net']);
  const ob = createOutbox({ storage: fakeStorage(), send });
  ob.setUser('u1');
  mk(ob, 1); mk(ob, 2); mk(ob, 3);
  const events = [];
  ob.on((ev) => events.push(ev.type));
  const r = await ob.flush();
  assert.deepEqual(r, { sent: 1, dropped: 0, left: 2, stopped: 'offline' });
  assert.deepEqual(sent.map((e) => e.label), ['#1', '#2'], '#3 is not tried after #2 failed');
  const left = ob.list();
  assert.deepEqual(left.map((e) => e.label), ['#2', '#3']);
  assert.equal(left[0].attempts, 1);
  assert.equal(left[0].lastError, 'Không có kết nối');
  assert.ok(events.includes('sent') && events.includes('flushed'));

  const r2 = await ob.flush();
  assert.deepEqual(r2, { sent: 2, dropped: 0, left: 0, stopped: null });
  assert.deepEqual(sent.slice(2).map((e) => e.label), ['#2', '#3']);
});

test('server rejections (4xx) are dropped once and reported; 5xx/429/401 keep the entry and stop', async () => {
  const { send } = scriptedSend([409, 200, 503]);
  const ob = createOutbox({ storage: fakeStorage(), send });
  ob.setUser('u1');
  mk(ob, 1); mk(ob, 2); mk(ob, 3);
  const dropped = [];
  ob.on((ev) => { if (ev.type === 'dropped') dropped.push(ev); });
  const r = await ob.flush();
  assert.deepEqual(r, { sent: 1, dropped: 1, left: 1, stopped: 'server' });
  assert.equal(dropped.length, 1);
  assert.equal(dropped[0].entry.label, '#1');
  assert.equal(dropped[0].status, 409);
  assert.equal(dropped[0].message, 'nope 409', 'the server reason is passed on');
  assert.equal(ob.list()[0].label, '#3');

  const s2 = scriptedSend([429, 401]);
  const ob2 = createOutbox({ storage: fakeStorage(), send: s2.send });
  ob2.setUser('u1');
  mk(ob2, 1);
  assert.equal((await ob2.flush()).stopped, 'server');
  assert.equal((await ob2.flush()).stopped, 'auth');
  assert.equal(ob2.count(), 1);
  assert.equal(ob2.list()[0].attempts, 2);
});

test('meta.okStatuses count as sent (e.g. 404 on a delete)', async () => {
  const { send } = scriptedSend([404]);
  const ob = createOutbox({ storage: fakeStorage(), send });
  ob.setUser('u1');
  ob.add(ob.make({ method: 'DELETE', path: '/trips/t1/expenses/e1', body: { version: 1 }, meta: { kind: 'expense', okStatuses: [404] } }));
  const r = await ob.flush();
  assert.equal(r.sent, 1);
  assert.equal(r.dropped, 0);
});

test('flush is single-flight and only sends the current user\'s entries', async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const sent = [];
  const ob = createOutbox({ storage: fakeStorage(), send: async (e) => { sent.push(e.userId); await gate; return { status: 200 }; } });
  ob.setUser('u2'); mk(ob, 7);
  ob.setUser('u1'); mk(ob, 1);
  const a = ob.flush();
  const b = ob.flush();
  assert.equal(a, b, 'a second flush joins the running one');
  release();
  await a;
  assert.deepEqual(sent, ['u1']);
  assert.equal(ob.count({ userId: 'u2' }), 1);
});

test('storage that throws falls back to memory', async () => {
  const ob = createOutbox({ storage: fakeStorage({ failAll: true }), send: async () => ({ status: 200 }) });
  ob.setUser('u1');
  mk(ob, 1); mk(ob, 2);
  assert.equal(ob.count(), 2);
  assert.equal(ob.degraded, true);
  assert.equal((await ob.flush()).sent, 2);

  const full = fakeStorage({ failWrites: true });
  const ob2 = createOutbox({ storage: full, send: async () => ({ status: 200 }) });
  ob2.setUser('u1');
  mk(ob2, 1);
  assert.equal(ob2.count(), 1, 'quota error on write keeps the entry in memory');
  const none = createOutbox({ storage: null });
  none.setUser('u1');
  mk(none, 1);
  assert.equal(none.count(), 1);
});

// ---- api.js opt-in: { queue } -------------------------------------------------------------------
describeApi();
function describeApi() {
  const calls = [];
  let mode = 'ok';
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, method: opts.method, headers: opts.headers, body: opts.body });
    if (mode === 'net') throw new TypeError('Failed to fetch');
    const status = mode === 'ok' ? 200 : mode;
    const body = status >= 400 ? { error: { message: `rejected ${status}` } } : { item: { id: 'x' } };
    return { status, ok: status >= 200 && status < 300, text: async () => JSON.stringify(body) };
  };
  globalThis.window = globalThis.window || { dispatchEvent: () => true };
  globalThis.CustomEvent = globalThis.CustomEvent || class { constructor(t) { this.type = t; } };
  const { api, outbox, isQueued, ApiError } = require('../../web/js/core/api.js');

  beforeEach(() => { calls.length = 0; mode = 'ok'; outbox.setUser('api-user'); outbox.clear(); });

  test('api: without { queue } behaves as before (throws status 0 offline)', async () => {
    mode = 'net';
    await assert.rejects(api.post('/trips/t1/checklist/a/done', { done: true }), (e) => e instanceof ApiError && e.status === 0);
    assert.equal(outbox.count(), 0);
  });

  test('api: a queued write goes straight through when online, with an Idempotency-Key', async () => {
    const r = await api.post('/trips/t1/checklist/a/done', { done: true }, { queue: { label: 'Done: A', meta: { kind: 'checklist-done', id: 'a' } } });
    assert.equal(isQueued(r), false);
    assert.deepEqual(r, { item: { id: 'x' } });
    assert.ok(calls[0].headers['Idempotency-Key']);
    assert.equal(outbox.count(), 0);
  });

  test('api: network failure → { queued: true }; next success flushes in order with the same key', async () => {
    mode = 'net';
    const r1 = await api.post('/trips/t1/checklist/a/done', { done: true }, { queue: { label: 'A', meta: { kind: 'checklist-done', id: 'a' } } });
    assert.equal(isQueued(r1), true);
    assert.equal(r1.entry.tripId, 't1');
    const firstKey = calls[0].headers['Idempotency-Key'];
    assert.equal(firstKey, r1.entry.id);
    // A second write while something waits is queued behind it (never overtakes), even before the network is tried.
    mode = 'ok';
    const r2 = await api.put('/trips/t1/feedback/checklist/a', { status: 'confirmed' }, { queue: { label: 'B', meta: { kind: 'review' } } });
    assert.equal(isQueued(r2), true);
    await outbox.flush();
    assert.equal(outbox.count(), 0);
    const sent = calls.filter((c) => c.method !== 'GET').slice(1).map((c) => [c.method, c.headers['Idempotency-Key']]);
    assert.deepEqual(sent, [['POST', firstKey], ['PUT', r2.entry.id]]);
  });

  test('api: 5xx queues, 4xx throws for the caller to revert', async () => {
    mode = 503;
    const r = await api.del('/trips/t1/expenses/e1', { version: 2 }, { queue: { label: 'Delete' } });
    assert.equal(isQueued(r), true);
    outbox.clear();
    mode = 409;
    await assert.rejects(api.patch('/trips/t1/expenses/e1', { version: 1 }, { queue: { label: 'Edit' } }), (e) => e.status === 409 && e.message === 'rejected 409');
    assert.equal(outbox.count(), 0);
  });

  test('api: a successful plain request flushes what waits', async () => {
    mode = 'net';
    await api.post('/trips/t1/purchases/p/done', { done: true }, { queue: { label: 'Paid' } });
    assert.equal(outbox.count(), 1);
    mode = 'ok';
    await api.get('/trips/t1/revision');
    while (outbox.flushing) await new Promise((r) => setTimeout(r, 5));
    assert.equal(outbox.count(), 0);
  });

  test('api: without a signed-in user nothing is queued', async () => {
    outbox.setUser(null);
    mode = 'net';
    await assert.rejects(api.post('/trips/t1/x', {}, { queue: { label: 'x' } }), (e) => e.status === 0);
  });
}
