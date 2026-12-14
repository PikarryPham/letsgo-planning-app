'use strict';
// Today page logic (web/js/shared/today.js): phase + countdown, today/tomorrow day, spent today, local clock.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { tripPhase, pickDays, spentOn, clockIn, utcText, dayAgenda, payState, localDate } = require('../../web/js/shared/today.js');

const trip = { start_date: '2027-01-01', end_date: '2027-01-05' };

test('tripPhase: countdown before, day n of N during, after, none without dates', () => {
  assert.deepEqual(tripPhase(trip, '2026-12-25'), { phase: 'before', days: 7 });
  assert.deepEqual(tripPhase(trip, '2026-12-31'), { phase: 'before', days: 1 });
  assert.deepEqual(tripPhase(trip, '2027-01-01'), { phase: 'during', dayNo: 1, total: 5 });
  assert.deepEqual(tripPhase(trip, '2027-01-05'), { phase: 'during', dayNo: 5, total: 5 });
  assert.deepEqual(tripPhase(trip, '2027-01-07'), { phase: 'after', daysAgo: 2 });
  assert.deepEqual(tripPhase({ start_date: null }, '2027-01-01'), { phase: 'none' });
  assert.deepEqual(tripPhase({ start_date: '2027-01-01', end_date: null }, '2027-01-01'), { phase: 'during', dayNo: 1, total: null });
});

test('pickDays: today + tomorrow; before the trip the first day is the preview; last day has no next', () => {
  const days = [{ id: 'd3', date: '2027-01-03' }, { id: 'd1', date: '2027-01-01' }, { id: 'd2', date: '2027-01-02' }];
  let r = pickDays(days, '2027-01-02');
  assert.equal(r.current.id, 'd2');
  assert.equal(r.next.id, 'd3');
  assert.equal(r.index(r.current), 1);
  r = pickDays(days, '2026-12-20');
  assert.equal(r.current, null);
  assert.equal(r.next.id, 'd1');
  r = pickDays(days, '2027-01-03');
  assert.equal(r.current.id, 'd3');
  assert.equal(r.next, null);
  r = pickDays(days, '2027-02-01');
  assert.deepEqual([r.current, r.next], [null, null]);
  assert.deepEqual([pickDays([], '2027-01-01').current, pickDays(null, '2027-01-01').next], [null, null]);
});

test('spentOn sums base amounts of the date, skipping deleted rows', () => {
  const ex = [
    { spent_on: '2027-01-02', base_amount: 100000 },
    { spent_on: '2027-01-02', base_amount: 50000.5 },
    { spent_on: '2027-01-02', base_amount: 999, deleted_at: '2027-01-02T10:00:00Z' },
    { spent_on: '2027-01-03', base_amount: 7 },
  ];
  assert.deepEqual(spentOn(ex, '2027-01-02'), { total: 150000.5, count: 2 });
  assert.deepEqual(spentOn(ex, '2027-01-09'), { total: 0, count: 0 });
  assert.deepEqual(spentOn(undefined, '2027-01-02'), { total: 0, count: 0 });
});

test('clockIn shows the time in the day zone; utcText labels it', () => {
  const now = new Date('2027-01-02T03:04:00Z');
  assert.equal(clockIn(now, 540), '12:04');
  assert.equal(clockIn(now, -210), '23:34');
  assert.equal(clockIn(now, 0), '03:04');
  assert.match(clockIn(now, null), /^\d\d:\d\d$/);
  assert.deepEqual([utcText(540), utcText(-210), utcText(0), utcText(330)], ['UTC+9', 'UTC−3:30', 'UTC', 'UTC+5:30']);
  assert.equal(localDate(new Date(2027, 0, 2, 23, 59)), '2027-01-02');
});

test('dayAgenda sorts timed rows by time then untimed ones, hides alternatives; payState', () => {
  const day = { items: [
    { id: 'c', time_start: null, position: 1 }, { id: 'b', time_start: '14:00', position: 0 },
    { id: 'a', time_start: '08:30', position: 5 }, { id: 'alt', parent_id: 'a', time_start: '07:00', position: 0 },
  ] };
  assert.deepEqual(dayAgenda(day).map((x) => x.id), ['a', 'b', 'c']);
  assert.deepEqual(dayAgenda(null), []);
  assert.equal(payState({ paid_amount: 10, price_pp: 10 }), 'paid');
  assert.equal(payState({ booked: true, price_pp: 10 }), 'booked');
  assert.equal(payState({ price_pp: 0 }), 'free');
  assert.equal(payState({ price_pp: 5 }), 'unpaid');
  assert.equal(payState({ price_pp: null }), 'none');
});
