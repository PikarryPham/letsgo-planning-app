'use strict';
// Changes page pure logic (AC-CH-3,5,6,7,11): row grouping, row line, cost badge, cut word diff, sheet day groups.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { groupChanges, rowLine, costBadge, rowDelta, wordDiff, mergeIslands, cutDiff, needsCut, sheetGroups, splitSummary, localDay, when } = require('../../web/js/views/changes.js');

const ch = (id, action, entity, entityId, before, after, extra = {}) => ({ id, at: `2027-01-01T00:00:0${id}Z`, action, entity, entity_id: entityId, label: (after || before || {}).title || '', before, after, cost_delta_pp: 0, date: null, ...extra });

test('cost badge: signed, rounded up to 5,000 on magnitude, "Không đổi" for 0 (AC-CH-3)', () => {
  assert.deepEqual(costBadge(0, 'VND'), { text: 'Không đổi', tone: 'flat' });
  assert.deepEqual(costBadge(48001, 'VND'), { text: '+50.000 ₫', tone: 'up' });
  assert.deepEqual(costBadge(-971000, 'VND'), { text: '−975.000 ₫', tone: 'down' });
  assert.deepEqual(costBadge(null, 'VND'), { text: 'Không đổi', tone: 'flat' });
  assert.equal(rowDelta(0, 'VND'), '–');
  assert.equal(rowDelta(5000, 'VND'), '+5.000 ₫');
});

test('row line: title, time, duration and price', () => {
  assert.equal(rowLine({ title: 'Temple', time_start: '09:00', price_pp: 100000 }, 'VND'), 'Temple, 09:00 · 100.000 ₫');
  assert.equal(rowLine({ name: 'Hotel A' }, 'VND'), 'Hotel A');
  assert.equal(rowLine(null, 'VND'), '');
});

test('grouping: one row per entity, kind from first/last action, Also changed, price delta sum (AC-CH-5,6)', () => {
  const t0 = { title: 'Temple', time_start: '09:00', price_pp: 100000, note: 'a', day_id: 'd1' };
  const t1 = { ...t0, price_pp: 150000 };
  const t2 = { ...t1, note: 'b' };
  const groups = groupChanges([
    // newest first, as the API returns them
    ch(6, 'update', 'feedback', 'f1', null, { target_type: 'item', target_id: 'i1', status: 'rejected' }, { cost_delta_pp: -150000 }),
    ch(5, 'delete', 'checklist', 'c1', { title: 'Visa' }, null),
    ch(4, 'update', 'item', 'i2', { title: 'Lunch', note: 'x' }, { title: 'Lunch', note: 'y' }, { date: '2027-01-02' }),
    ch(3, 'update', 'item', 'i1', t1, t2, { date: '2027-01-01' }),
    ch(2, 'update', 'item', 'i1', t0, t1, { date: '2027-01-01', cost_delta_pp: 50000 }),
    ch(1, 'create', 'stay_option', 's1', null, { name: 'Hotel A', price_total: 9000000 }, { cost_delta_pp: 10000 }),
  ]);
  assert.equal(groups.length, 4, 'feedback is not a row of its own; i1 appears once');
  const i1 = groups.find((g) => g.key === 'item:i1');
  assert.equal(i1.kind, 'changed');
  assert.equal(i1.before.price_pp, 100000, 'before = first change\'s before');
  assert.equal(i1.after.note, 'b', 'after = last change\'s after');
  assert.equal(i1.lineSame, false);
  assert.deepEqual(i1.also, ['Ghi chú']);
  assert.equal(i1.delta, 50000 - 150000, 'row delta includes cost moved by feedback on that row');
  assert.equal(i1.date, '2027-01-01');
  const i2 = groups.find((g) => g.key === 'item:i2');
  assert.equal(i2.lineSame, true, 'only the note changed → field diff instead of lines');
  assert.deepEqual(i2.fields.map((f) => f.field), ['note']);
  assert.equal(groups.find((g) => g.key === 'checklist:c1').kind, 'removed');
  assert.equal(groups.find((g) => g.key === 'checklist:c1').section, 'prep');
  const s1 = groups.find((g) => g.key === 'stay_option:s1');
  assert.equal(s1.kind, 'added');
  assert.equal(s1.section, 'stay');
  assert.equal(groups.reduce((s, g) => s + g.delta, 0), 50000 - 150000 + 10000, 'Σ row deltas = Σ change deltas (AC-CH-4)');
});

test('grouping: created then edited is "added" with the latest line', () => {
  const [g] = groupChanges([
    ch(2, 'update', 'item', 'i9', { title: 'A' }, { title: 'B' }),
    ch(1, 'create', 'item', 'i9', null, { title: 'A' }),
  ]);
  assert.equal(g.kind, 'added');
  assert.equal(g.before, null);
  assert.equal(g.after.title, 'B');
});

test('word diff: shared islands of ≤2 words between changes merge into one change', () => {
  const ops = mergeIslands(wordDiff('one two cat sat here', 'one two dog sat there'));
  assert.deepEqual(ops, [[0, 'one two '], [-1, 'cat sat here'], [1, 'dog sat there']]);
});

test('cut diff: context cut to 4 words around changes with "…" (AC-CH-7)', () => {
  const a = 'w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 OLD w12 w13 w14 w15 w16 w17 w18 w19 w20';
  const b = a.replace('OLD', 'NEW');
  const ops = cutDiff(mergeIslands(wordDiff(a, b)));
  const text = ops.map(([op, w]) => (op === 2 ? '…' : op < 0 ? `[-${w}]` : op > 0 ? `[+${w}]` : w)).join('');
  assert.equal(text, '…w7 w8 w9 w10 [-OLD][+NEW] w12 w13 w14 w15…');
  assert.equal(needsCut('short', 'short text'), false);
  assert.equal(needsCut('x'.repeat(101), 'y'), true, 'a text longer than 100 chars gets the cut view');
});

test('sheet: day groups in plan order, Preparation first (AC-CH-11)', () => {
  const groups = [{ key: 'a', date: '2027-01-02', section: 'day' }, { key: 'b', date: null, section: 'stay' }, { key: 'c', date: null, section: 'prep' }, { key: 'd', date: '2027-01-01', section: 'day' }];
  assert.deepEqual(sheetGroups(groups).map((g) => [g.id, g.rows.map((r) => r.key).join('')]), [['prep', 'c'], ['2027-01-01', 'd'], ['2027-01-02', 'a'], ['stay', 'b']]);
});

test('summary lead/rest split', () => {
  assert.deepEqual(splitSummary('New shape: 1 Jan – home 18 Jan'), { lead: 'New shape', rest: '1 Jan – home 18 Jan' });
  assert.deepEqual(splitSummary('Moved the temple visit, added dinner'), { lead: 'Moved the temple visit', rest: 'added dinner' });
  assert.deepEqual(splitSummary('Short'), { lead: 'Short', rest: '' });
});

test('version times: the date and the time come from the same (local) clock', () => {
  // 02:43 on 15 Dec local time is still 14 Dec in UTC for any zone east of Greenwich
  const iso = new Date(2026, 11, 15, 2, 43).toISOString();
  assert.equal(localDay(iso), '2026-12-15');
  assert.equal(when(iso), '15 tháng 12, 2026, 02:43');
});
