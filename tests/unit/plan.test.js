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
  assert.equal(stateChip(st, (x) => x).text, '✓ Mọi người đã đồng ý');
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

// AC-FR-5 / AC-FR-24: the planned total per person is Σ ceil5000(row), not ceil5000(Σ rows); Paid stays exact.
test('summary: VND rows round up to 5,000 one by one; header = breakdown TOTAL; paid exact; other currencies untouched', () => {
  const { compute, ceil5k } = require('../../server/domain/summary.js');
  const data = (base) => ({
    trip: { pax: 3, base_currency: base, start_date: null, end_date: null },
    days: [{ id: 'd1', date: '2027-01-01' }],
    items: [
      item('a', { day_id: 'd1', price_pp: 101000 }),                       // → 105,000
      item('b', { day_id: 'd1', kind: 'resto', price_pp: 2000 }),          // → 5,000
      item('c', { day_id: 'd1', kind: 'flight', price_pp: 1000001, booked: true }), // → 1,005,000; paid exact 1,000,001
    ],
    sections: [{ id: 's1', city: 'Kyoto', flag: '🇯🇵' }],
    options: [{ id: 'o1', section_id: 's1', name: 'Inn', price_total: 1000000, booked: 0 }], // 333,333.33 pp → 335,000
    checklist: [{ id: 'k1', in_total: 1, price: 12345, done: 1 }],          // → 15,000; paid exact 12,345
    purchases: [{ id: 'p1', in_total: 1, optional: 0, amount: 100000, pax: 3, kind: 'ticket', done: 0 }], // 33,333.33 → 35,000
    feedback: [], reviewers: [], fx: [],
  });
  const s = compute(data('VND'));
  assert.equal(s.total_pp, 105000 + 5000 + 1005000 + 335000 + 15000 + 35000);
  assert.notEqual(s.total_pp, ceil5k(101000 + 2000 + 1000001 + 1000000 / 3 + 12345 + 100000 / 3, 'VND'), 'not the ceil of the sum');
  const cols = s.breakdown.type;
  assert.equal(cols.reduce((x, c) => x + c.planned, 0), s.total_pp, 'breakdown columns add up to the header');
  assert.equal(cols.find((c) => c.key === 'activity').planned, 105000 + 35000);
  assert.equal(cols.find((c) => c.key === 'hotel').planned, 335000);
  assert.equal(s.paid_pp, 1000001 + 12345, 'paid is exact');
  assert.equal(s.remaining_pp, s.total_pp - s.paid_pp);
  for (const c of cols) assert.equal(c.remaining, c.planned - c.paid);
  for (const view of ['currency', 'country', 'city']) assert.equal(s.breakdown[view].reduce((x, c) => x + c.planned, 0), s.total_pp, view);
  const usd = compute(data('USD'));
  assert.equal(usd.total_pp, Math.round(101000 + 2000 + 1000001 + 1000000 / 3 + 12345 + 100000 / 3), 'no 5,000 rounding outside VND');
  assert.equal(ceil5k(5000, 'VND'), 5000);
  assert.equal(ceil5k(0, 'VND'), 0);
  assert.equal(ceil5k(5000.0000001, 'VND'), 5000, 'float noise does not jump a step');
});
