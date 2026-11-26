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
  // VND: the server sums ceil5000 per row, so does the Board (footer / day totals) when given the currency
  assert.equal(server.total_pp, itemsTotal(items, plan, null, 'VND'));
  assert.equal(itemsTotal(items, plan, null, 'VND'), 10000, '100 → 5,000 and 1,000 → 5,000');
  // everyone picks the alternative → it counts instead of its item
  const swapped = computePlan({ items, feedback: [...feedback, fb('alt', 'p1', 'confirmed'), fb('alt', 'p2', 'confirmed')], reviewers });
  assert.equal(itemsTotal(items, swapped), 1040);
  assert.equal(itemsTotal(items, swapped, null, 'VND'), 10000);
  assert.equal(itemsTotal(items, swapped, null, 'EUR'), 1040, 'other currencies are not rounded');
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

// ---- iteration 2 -------------------------------------------------------------------------
const { footerMoney } = require('../../web/js/views/board.js');
const { coreRows, durationMinutes } = require('../../web/js/components/item-modal.js');
const { stayRuns, stayMarkers, staysTotal } = require('../../web/js/shared/nights.js');

const SECTIONS = [
  { id: 's1', city: 'Osaka', flag: 'JP', check_in: '2027-01-01', check_out: '2027-01-04', options: [{ id: 'o1', name: 'Hotel A', status: 'chosen', price_total: 600, booked: 1, check_in_time: '14:00' }, { id: 'o2', name: 'Hotel B', status: 'option', price_total: 900 }] },
  { id: 's2', city: 'Kyoto', check_in: '2027-01-04', check_out: '2027-01-05', options: [{ id: 'o3', name: 'Ryokan', status: 'chosen', price_total: null }] },
  { id: 's3', city: 'Nara', check_in: null, check_out: null, options: [{ id: 'o4', name: 'Undated', status: 'chosen', price_total: 100 }] },
];

test('stay runs: nights, per-person totals, check-in card + "Night k of n" without price on check-in day', () => {
  const runs = stayRuns(SECTIONS, 2);
  assert.deepEqual(runs.map((r) => [r.name, r.nights, r.totalPP]), [['Hotel A', 3, 300], ['Ryokan', 1, null]]);
  assert.equal(runs[0].nightPP, 100);
  assert.equal(runs[0].checkInTime, '14:00');
  assert.equal(runs[0].booked, true);
  const d1 = stayMarkers(runs, '2027-01-01');
  assert.equal(d1.checkIn.name, 'Hotel A');
  assert.deepEqual([d1.night.k, d1.night.n, d1.night.price], [1, 3, null], 'no price on check-in day');
  const d3 = stayMarkers(runs, '2027-01-03');
  assert.equal(d3.checkIn, null);
  assert.deepEqual([d3.night.k, d3.night.n, d3.night.price], [3, 3, 100]);
  const d4 = stayMarkers(runs, '2027-01-04');
  assert.equal(d4.checkIn.name, 'Ryokan', 'check-out and check-in on the same day');
  assert.equal(d4.night.run.name, 'Ryokan');
  assert.deepEqual(stayMarkers(runs, '2027-01-05'), { checkIn: null, night: null });
  // summary rule: every chosen option / pax, dated or not
  assert.equal(staysTotal(SECTIONS, 2), 350);
  assert.equal(staysTotal(null, 2), 0);
});

test('footer money: header total unfiltered; Type = that type + stays; breakdown column = that column', () => {
  const items = [item('a', { price_pp: 100 }), item('b', { kind: 'resto', price_pp: 50 }), item('c', { kind: 'flight', price_pp: 1000 })];
  const plan = computePlan({ items, feedback: [], reviewers: [] });
  const summary = { total_pp: 5000, breakdown: { type: [{ key: 'resto', planned: 50 }], city: [{ key: 'Osaka', planned: 420 }] } };
  const all = footerMoney({ items, plan, summary, sections: SECTIONS, pax: 2 });
  assert.equal(all.total, 5000);
  assert.match(all.scope, /whole trip \(incl\. stays, preparation and purchases\)/);
  const resto = footerMoney({ items, plan, type: 'resto', summary, sections: SECTIONS, pax: 2, label: () => 'Restaurant' });
  assert.equal(resto.total, 50 + 350);
  assert.equal(resto.scope, 'planned, Restaurant rows of every day (incl. stays)');
  const noStays = footerMoney({ items, plan, type: 'resto', summary, sections: null, pax: 2 });
  assert.equal(noStays.total, 50);
  const city = footerMoney({ items, plan, bd: { view: 'city', key: 'Osaka', label: 'Osaka' }, summary });
  assert.deepEqual(city, { total: 420, scope: 'planned, Osaka column of the breakdown' });
  assert.equal(footerMoney({ items, plan, sections: SECTIONS, pax: 2 }).total, 1150 + 350, 'no summary → items + stays');
  // VND: every row and every stay rounds up to 5,000 before summing (= the figures shown on the rows)
  assert.equal(footerMoney({ items, plan, type: 'resto', summary, sections: SECTIONS, pax: 2, cur: 'VND' }).total, 5000 + 2 * 5000);
  assert.equal(staysTotal(SECTIONS, 2, 'VND'), 10000, '300 + unpriced + 50 → 5,000 + 0 + 5,000');
});

test('journey total = Σ legs rounded per leg; last night carries the check-out time', () => {
  const { journeyTotal } = require('../../web/js/views/board.js');
  const j = { total: 6501000, legs: [{ price: 6501000 }, { price: 0 }, { price: null }] };
  assert.equal(journeyTotal(j, 'VND'), 6505000);
  assert.equal(journeyTotal({ total: null, legs: [] }, 'VND'), null);
  const runs = stayRuns([{ id: 's', city: 'X', check_in: '2027-01-01', check_out: '2027-01-03', options: [{ id: 'o', name: 'H', status: 'chosen', price_total: 100, check_out_time: '11:00' }] }], 1);
  assert.equal(stayMarkers(runs, '2027-01-01').night.checkOut, null);
  assert.equal(stayMarkers(runs, '2027-01-02').night.checkOut, '11:00');
  const noTime = stayRuns([{ id: 's', city: 'X', check_in: '2027-01-01', check_out: '2027-01-02', options: [{ id: 'o', name: 'H', status: 'chosen' }] }], 1);
  assert.equal(stayMarkers(noTime, '2027-01-01').night.checkOut, '12:00', 'default 12:00');
});

test('compact rows: core rows (+ flights), else long transport and tours; durations', () => {
  const day = [item('s', { kind: 'sight' }), item('t', { kind: 'transport', duration: '45 min' }), item('t2', { kind: 'transport', duration: '1h30' }), item('tour', { kind: 'tour' })];
  assert.deepEqual(coreRows(day).map((i) => i.id), ['t2', 'tour'], 'fallback');
  assert.deepEqual(coreRows([...day, item('k', { core: true })]).map((i) => i.id), ['k']);
  assert.deepEqual(coreRows([item('f', { kind: 'flight' }), ...day, item('k', { core: true })]).map((i) => i.id), ['f', 'k'], 'flights are core');
  assert.deepEqual(coreRows([item('x')]), []);
  assert.equal(durationMinutes('5 h 30'), 330);
  assert.equal(durationMinutes('~2 h'), 120);
  assert.equal(durationMinutes('1.5 hours'), 90);
  assert.equal(durationMinutes('45 min'), 45);
  assert.equal(durationMinutes('a while'), null);
});
