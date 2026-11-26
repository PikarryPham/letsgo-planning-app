'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { computePlan, priceTier, stateChip, tierThresholds } = require('../../web/js/shared/plan.js');

const A = 'pA'; const B = 'pB';
const fb = (target, person, status, extra = {}) => ({ target_type: 'item', target_id: target, person_id: person, status, note: null, addressed_at: null, ...extra });
const item = (id, extra = {}) => ({ id, parent_id: null, kind: 'activity', booked: false, paid_amount: null, to_decide: false, price_pp: 100, ...extra });

test('no reviews → in, counted, waiting for everyone', () => {
  const st = computePlan({ items: [item('i1')], feedback: [], reviewers: [A, B] }).get('i1');
  assert.equal(st.state, 'in');
  assert.equal(st.counted, true);
  assert.deepEqual(st.waiting, [A, B]);
  assert.equal(st.agreed, false);
});

test('everyone confirms → agreed', () => {
  const st = computePlan({ items: [item('i1')], feedback: [fb('i1', A, 'confirmed'), fb('i1', B, 'confirmed')], reviewers: [A, B] }).get('i1');
  assert.equal(st.agreed, true);
  assert.equal(stateChip(st, (x) => x).text, '✓ Agreed by everyone');
});

test('one reject → hold (not counted); reject + confirm → kept; all reject → removed', () => {
  const run = (f) => computePlan({ items: [item('i1')], feedback: f, reviewers: [A, B] }).get('i1');
  const hold = run([fb('i1', A, 'rejected')]);
  assert.equal(hold.state, 'hold'); assert.equal(hold.counted, false); assert.deepEqual(hold.waiting, [B]);
  assert.equal(run([fb('i1', A, 'rejected'), fb('i1', B, 'confirmed')]).state, 'kept');
  const removed = run([fb('i1', A, 'rejected'), fb('i1', B, 'rejected')]);
  assert.equal(removed.state, 'removed'); assert.equal(removed.counted, false);
});

test('fixed kinds and booked items ignore rejects (reviews are notes only)', () => {
  const items = [item('f', { kind: 'flight' }), item('b', { booked: true }), item('p', { paid_amount: 50 })];
  const plan = computePlan({ items, feedback: [fb('f', A, 'rejected'), fb('f', B, 'rejected'), fb('b', A, 'rejected'), fb('p', A, 'rejected')], reviewers: [A, B] });
  for (const id of ['f', 'b', 'p']) { assert.equal(plan.get(id).state, 'in', id); assert.equal(plan.get(id).counted, true, id); }
  assert.equal(plan.get('b').booked, true);
});

test('alternative confirmed by everyone swaps the original', () => {
  const items = [item('o', { price_pp: 300 }), item('alt', { parent_id: 'o', price_pp: 100 })];
  const plan = computePlan({ items, feedback: [fb('alt', A, 'confirmed'), fb('alt', B, 'confirmed')], reviewers: [A, B] });
  assert.equal(plan.get('o').state, 'swapped');
  assert.equal(plan.get('o').counted, false);
  assert.equal(plan.get('alt').state, 'picked');
  assert.equal(plan.get('alt').counted, true);
  assert.equal(plan.get('alt').saving, 200);
  const one = computePlan({ items, feedback: [fb('alt', A, 'confirmed')], reviewers: [A, B] });
  assert.equal(one.get('alt').state, 'picked-by-one');
  assert.equal(one.get('alt').counted, false);
  assert.equal(one.get('o').state, 'in');
});

test('addressed reviews drop, except confirms', () => {
  const plan = computePlan({ items: [item('i1')], feedback: [fb('i1', A, 'rejected', { addressed_at: '2026-01-01' })], reviewers: [A, B] });
  assert.equal(plan.get('i1').state, 'in');
  const plan2 = computePlan({ items: [item('i1')], feedback: [fb('i1', A, 'confirmed', { addressed_at: '2026-01-01' }), fb('i1', B, 'confirmed')], reviewers: [A, B] });
  assert.equal(plan2.get('i1').agreed, true);
});

test('to decide: flagged, not booked, nobody reviewed yet', () => {
  const items = [item('d', { to_decide: true })];
  assert.equal(computePlan({ items, feedback: [], reviewers: [A, B] }).get('d').toDecide, true);
  assert.equal(computePlan({ items, feedback: [fb('d', A, 'confirmed')], reviewers: [A, B] }).get('d').toDecide, false);
  assert.equal(computePlan({ items: [item('d', { to_decide: true, booked: true })], feedback: [], reviewers: [A] }).get('d').toDecide, false);
});

test('reviews from non-reviewers are ignored', () => {
  const st = computePlan({ items: [item('i1')], feedback: [fb('i1', 'stranger', 'rejected')], reviewers: [A] }).get('i1');
  assert.equal(st.state, 'in');
});

test('price tiers', () => {
  assert.equal(priceTier(0), 0);
  assert.equal(priceTier(null), 0);
  assert.equal(priceTier(299999), 1);
  assert.equal(priceTier(300000), 2);
  assert.equal(priceTier(2999999), 3);
  assert.equal(priceTier(3000000), 4);
  assert.deepEqual(tierThresholds('VND'), [300000, 1000000, 3000000]);
  assert.ok(tierThresholds('USD')[0] > 0 && tierThresholds('USD')[0] < 100);
});
