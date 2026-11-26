'use strict';
// Pure helpers of the Board view and the shared timeline model (web/js/views/board.js, web/js/components/item-modal.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mergeRuns, isCore, inCoreScope, itemsTotal, stayForNight } = require('../../web/js/views/board.js');
const { orderDay, partsOf, buildModel, matches, filterCounts, emptyFilters } = require('../../web/js/components/item-modal.js');
const { state } = require('../../web/js/core/store.js');
const { computePlan } = require('../../web/js/shared/plan.js');
const { compute } = require('../../server/domain/summary.js');

const item = (id, over = {}) => ({ id, parent_id: null, day_id: 'd1', kind: 'activity', title: id, price_pp: null, paid_amount: null, booked: false, to_decide: false, core: false, time_start: null, est_currency: null, est_amount: null, city: null, ...over });
const fb = (target, person, status) => ({ target_type: 'item', target_id: target, person_id: person, status, note: null, addressed_at: null });

test('mergeRuns: equal consecutive keys merge', () => {
  assert.deepEqual(mergeRuns(['a', 'a', 'b', 'a', 'a', 'a']), [2, 0, 1, 3, 0, 0]);
  assert.deepEqual(mergeRuns([]), []);
  assert.deepEqual(mergeRuns(['x']), [1]);
});

test('core & costed scope', () => {
  assert.equal(isCore(item('a')), false);
  assert.equal(isCore(item('a', { core: true })), true);
  assert.equal(isCore(item('a', { kind: 'flight' })), true);
  assert.equal(isCore(item('a', { price_pp: 10 })), true);
  assert.equal(isCore(item('a', { price_pp: 0, paid_amount: 5 })), true);
  assert.equal(isCore(item('a', { price_pp: 0 })), false);
  assert.equal(inCoreScope(item('a', { price_pp: 10 }), { state: 'hold' }), false);
  assert.equal(inCoreScope(item('a', { price_pp: 10, parent_id: 'p' }), { state: 'alt' }), false);
  assert.equal(inCoreScope(item('a', { price_pp: 10 }), { state: 'kept' }), true);
});

test('board money total uses the summary rule (counted items) and matches the server', () => {
  const items = [
    item('a', { price_pp: 100 }),
    item('alt', { parent_id: 'a', price_pp: 40 }),
    item('b', { kind: 'resto', price_pp: 50 }),
    item('c', { kind: 'flight', price_pp: 1000 }),
    item('d', { price_pp: 0 }),
  ];
  const reviewers = ['p1', 'p2'];
  const feedback = [fb('b', 'p1', 'rejected')]; // b on hold → out
  const plan = computePlan({ items, feedback, reviewers });
  assert.equal(itemsTotal(items, plan), 1100);
  assert.equal(itemsTotal(items, plan, ['flight']), 1000);
  assert.equal(itemsTotal(items, plan, ['resto']), 0);
  const server = compute({
    trip: { pax: 2, base_currency: 'VND', start_date: null, end_date: null }, days: [{ id: 'd1', date: '2027-01-01' }], items,
    sections: [], options: [], checklist: [], purchases: [], feedback, reviewers, fx: [],
  });
  assert.equal(server.total_pp, itemsTotal(items, plan));
  // everyone picks the alternative → it counts instead of its item
  const swapped = computePlan({ items, feedback: [...feedback, fb('alt', 'p1', 'confirmed'), fb('alt', 'p2', 'confirmed')], reviewers });
  assert.equal(itemsTotal(items, swapped), 1040);
});

test('stay for a night: chosen option whose section covers the date', () => {
  const sections = [
    { id: 's1', city: 'Osaka', flag: '🇯🇵', check_in: '2027-01-01', check_out: '2027-01-03', options: [{ id: 'o1', name: 'Hotel A', status: 'option' }, { id: 'o2', name: 'Hotel B', status: 'chosen', booked: 1 }] },
    { id: 's2', city: 'Kyoto', check_in: '2027-01-03', check_out: '2027-01-05', options: [{ id: 'o3', name: 'Ryokan', status: 'option' }] },
  ];
  assert.equal(stayForNight(sections, '2027-01-01').name, 'Hotel B');
  assert.equal(stayForNight(sections, '2027-01-02').booked, true);
  assert.equal(stayForNight(sections, '2027-01-03'), null, 'no chosen option');
  assert.equal(stayForNight(null, '2027-01-01'), null);
});

test('day order: by time, untimed items follow their predecessor, after-midnight last, untimed hotels last', () => {
  const list = [
    item('hotel', { kind: 'hotel' }),
    item('lunch', { time_start: '12:30' }),
    item('note'),
    item('late', { time_start: '00:15' }),
    item('breakfast', { time_start: '08:00' }),
  ];
  // 00:15 placed after 12:30 is > 12 h earlier → after midnight; 08:00 is a normal morning time
  assert.deepEqual(orderDay(list).map((i) => i.id), ['breakfast', 'lunch', 'note', 'late', 'hotel']);
  const parts = partsOf(orderDay(list));
  assert.equal(parts.get('breakfast'), 0);
  assert.equal(parts.get('lunch'), 1);
  assert.equal(parts.get('note'), 1, 'untimed keeps the part');
  assert.equal(parts.get('late'), 2, 'after midnight is evening');
  assert.equal(parts.get('hotel'), 2, 'never goes backwards');
});

test('filters: show / to action / price tiers combine; counts', () => {
  state.view = {
    trip: { base_currency: 'VND' }, me: { person_id: 'p1', name: 'A' },
    people: [{ id: 'p1', name: 'A', user_id: 'u1', color: 1 }, { id: 'p2', name: 'B', user_id: 'u2', color: 2 }],
  };
  const days = [{ id: 'd1', date: '2027-01-01', items: [
    item('cheap', { price_pp: 100000, to_decide: true }),
    item('mid', { price_pp: 500000 }),
    item('pricey', { price_pp: 5000000 }),
    item('booked', { price_pp: 500000, booked: true, to_decide: true }),
  ] }];
  const feedback = [fb('mid', 'p2', 'confirmed'), fb('pricey', 'p2', 'rejected')];
  const m = buildModel(days, feedback);
  const ids = (f) => m.items.filter((it) => matches(m, it, f)).map((it) => it.id);
  assert.deepEqual(ids({ ...emptyFilters(), show: 'decide' }), ['cheap'], 'booked is never to decide');
  assert.deepEqual(ids({ ...emptyFilters(), show: 'hold' }), ['pricey']);
  assert.deepEqual(ids({ ...emptyFilters(), show: 'review' }), ['cheap', 'mid', 'pricey'], 'waits for me (p1)');
  assert.deepEqual(ids({ ...emptyFilters(), act: 'p1' }), ['mid', 'pricey'], 'p1 has not reviewed, p2 has');
  assert.deepEqual(ids({ ...emptyFilters(), tiers: [2] }), ['mid', 'booked']);
  assert.deepEqual(ids({ ...emptyFilters(), show: 'review', tiers: [1, 4] }), ['cheap', 'pricey']);
  const c = filterCounts(m, m.items, { ...emptyFilters(), tiers: [2] });
  assert.equal(c.show.all, 2);
  assert.equal(c.show.review, 1);
  assert.equal(c.tier[4], 1, 'tier counts ignore the tier filter itself');
  assert.equal(c.act.p1, 1);
});
