'use strict';
// Flight journeys (web/js/shared/journeys.js): legs → journeys → which rows each merged Flight cell spans.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { flightOf, routeFromTitle, buildJourneys, journeyOfRows, flightKeys, includedLegs, joins, nightsBetween } = require('../../web/js/shared/journeys.js');

const flight = (id, { ticket, dep, arr, code, airline = 'VN Air', price = null, booked = false, time = '08:00', duration = '2 h', flat = false, title } = {}) => {
  const f = { code: code || id.toUpperCase(), airline, dep, arr, ticket, bags: '23 kg' };
  return { id, parent_id: null, kind: 'flight', title: title || `${dep} → ${arr}`, time_start: time, duration, price_pp: price, booked, paid_amount: null, extra: flat ? f : { flight: f } };
};
const other = (id, kind = 'sight') => ({ id, parent_id: null, kind, title: id, price_pp: null, extra: null });

test('flightOf reads extra.flight, flat extra, and falls back to the title route', () => {
  assert.deepEqual(
    { ...flightOf(flight('a', { dep: 'sgn', arr: 'han', ticket: 'T1' })), bags: undefined },
    { code: 'A', airline: 'VN Air', dep: 'SGN', arr: 'HAN', ticket: 'T1', bags: undefined, aircraft: '' },
  );
  assert.equal(flightOf(flight('b', { dep: 'KIX', arr: 'SGN', flat: true })).dep, 'KIX');
  const bare = { id: 'c', kind: 'flight', title: '**HAN** → KIX evening', extra: null };
  assert.deepEqual([flightOf(bare).dep, flightOf(bare).arr], ['HAN', 'KIX']);
  assert.deepEqual(routeFromTitle('Fly SGN-KIX'), { dep: 'SGN', arr: 'KIX' });
  assert.deepEqual(routeFromTitle('Dinner'), { dep: '', arr: '' });
});

test('nightsBetween', () => {
  assert.deepEqual(nightsBetween('2027-01-01', '2027-01-01'), []);
  assert.deepEqual(nightsBetween('2027-01-01', '2027-01-03'), ['2027-01-01', '2027-01-02']);
});

test('same ticket + same day → one journey with an airport chain, total and booked', () => {
  const seq = [
    { item: other('breakfast', 'resto'), date: '2027-01-01' },
    { item: flight('l1', { ticket: 'T1', dep: 'SGN', arr: 'HAN', price: 6500000, booked: true, code: 'VN214' }), date: '2027-01-01' },
    { item: other('transit', 'other'), date: '2027-01-01' },
    { item: flight('l2', { ticket: 'T1', dep: 'HAN', arr: 'KIX', price: 0, booked: true, code: 'VN330' }), date: '2027-01-01' },
    { item: other('dinner', 'resto'), date: '2027-01-01' },
  ];
  const js = buildJourneys(seq);
  assert.equal(js.length, 1);
  const j = js[0];
  assert.equal(j.id, 'l1');
  assert.deepEqual(j.chain, ['SGN', 'HAN', 'KIX']);
  assert.deepEqual(j.legs.map((l) => l.code), ['VN214', 'VN330']);
  assert.equal(j.total, 6500000);
  assert.equal(j.priced, true);
  assert.equal(j.booked, true);
  assert.equal(j.label, 'VN Air / SGN – HAN – KIX');
  assert.deepEqual([...includedLegs(js)], ['l2'], 'leg 2 is included in the price on leg 1 (not "Free")');
  // the merged cell spans first leg → last leg inclusive; rows before and after it are outside
  const map = journeyOfRows(['day:d1', 'breakfast', 'l1', 'transit', 'l2', 'dinner'], js);
  assert.equal(map.get('breakfast'), null);
  assert.equal(map.get('day:d1'), null);
  assert.equal(map.get('l1'), 'l1');
  assert.equal(map.get('transit'), 'l1');
  assert.equal(map.get('l2'), 'l1');
  assert.equal(map.get('dinner'), null, 'after the last leg');
  // "–" cells: merged per day, split around the journey
  const rows = ['breakfast', 'l1', 'transit', 'l2', 'dinner'].map((id) => ({ id, dayId: 'd1' }));
  assert.deepEqual(flightKeys(rows, map), ['none:d1:0', 'l1', 'l1', 'l1', 'none:d1:1']);
});

test('a journey can cross days: a city day between two legs of one ticket (night in the air)', () => {
  const seq = [
    { item: flight('l1', { ticket: 'T1', dep: 'SGN', arr: 'DOH', time: '23:30' }), date: '2027-01-01' },
    { item: other('tour'), date: '2027-01-02' },
    { item: flight('l2', { ticket: 'T1', dep: 'DOH', arr: 'IST', time: '19:00' }), date: '2027-01-02' },
    { item: other('dinner', 'resto'), date: '2027-01-02' },
    { item: other('museum'), date: '2027-01-03' },
  ];
  const js = buildJourneys(seq);
  assert.equal(js.length, 1);
  const ids = ['day:d0', 'l1', 'day:d1x', 'tour', 'l2', 'dinner', 'museum'];
  const map = journeyOfRows(ids, js);
  assert.deepEqual(ids.map((id) => map.get(id)), [null, 'l1', 'l1', 'l1', 'l1', null, null]);
  const rows = [{ id: 'l1', dayId: 'a' }, { id: 'tour', dayId: 'b' }, { id: 'l2', dayId: 'b' }, { id: 'dinner', dayId: 'b' }, { id: 'museum', dayId: 'c' }];
  assert.deepEqual(flightKeys(rows, map), ['l1', 'l1', 'l1', 'none:b:1', 'none:c:0'], 'one merged journey cell over two days; "–" split per day');
  // an alternative of the last leg stays inside the journey
  const withAlt = journeyOfRows(['l1', 'tour', 'l2', 'l2alt', 'dinner'], js, (id) => (id === 'l2alt' ? 'l2' : null));
  assert.equal(withAlt.get('l2alt'), 'l1');
  assert.equal(withAlt.get('dinner'), null);
});

test('a stay-night between legs splits the journey; an overnight connection in the air does not', () => {
  const l1 = flight('l1', { ticket: 'T1', dep: 'SGN', arr: 'DOH', time: '23:00' });
  const l2 = flight('l2', { ticket: 'T1', dep: 'DOH', arr: 'IST', time: '07:00' });
  const seq = [{ item: l1, date: '2027-01-01' }, { item: l2, date: '2027-01-02' }];
  assert.equal(buildJourneys(seq).length, 1, 'night of 1 Jan in the air');
  assert.equal(buildJourneys(seq, { stayNight: (d) => d === '2027-01-01' }).length, 2, 'night of 1 Jan in a hotel');
  // two nights apart never join, even on one ticket (outbound + return)
  const back = flight('l3', { ticket: 'T1', dep: 'IST', arr: 'SGN' });
  const js = buildJourneys([...seq, { item: back, date: '2027-01-09' }]);
  assert.equal(js.length, 2);
  assert.equal(js[1].id, 'l3');
  assert.equal(js[0].booked, false);
  assert.equal(js[0].total, null, 'nothing priced');
  assert.equal(js[0].unpriced, 2);
});

test('different tickets split; legs without tickets join only when they connect', () => {
  const a = { ...flightOf(flight('a', { dep: 'SGN', arr: 'HAN' })), date: '2027-01-01' };
  const b = { ...flightOf(flight('b', { dep: 'HAN', arr: 'KIX' })), date: '2027-01-01' };
  const c = { ...flightOf(flight('c', { dep: 'NRT', arr: 'CTS' })), date: '2027-01-01' };
  assert.equal(joins(a, b), true, 'connecting, no tickets');
  assert.equal(joins(a, c), false, 'not connecting');
  assert.equal(joins({ ...a, ticket: 'T1' }, { ...b, ticket: 'T2' }), false, 'different tickets');
  assert.equal(joins({ ...a, ticket: 'T1' }, b), false, 'one ticket missing');
  assert.equal(joins({ ...a, ticket: 'x1' }, { ...c, ticket: 'X1' }), true, 'same ticket (case-insensitive) even if not connecting');
});

test('alternatives and non-flight rows are never legs; partial pricing and booking', () => {
  const alt = { ...flight('alt', { ticket: 'T1', dep: 'SGN', arr: 'HAN' }), parent_id: 'l1' };
  const seq = [
    { item: flight('l1', { ticket: 'T1', dep: 'SGN', arr: 'HAN', price: 100, booked: true }), date: '2027-01-01' },
    { item: alt, date: '2027-01-01' },
    { item: flight('l2', { ticket: 'T1', dep: 'HAN', arr: 'KIX', price: null, booked: false }), date: '2027-01-01' },
  ];
  const [j] = buildJourneys(seq);
  assert.equal(j.legs.length, 2);
  assert.equal(j.total, 100);
  assert.equal(j.priced, false);
  assert.equal(j.booked, false, 'booked only when all legs are held');
  // the next journey starts at its own first leg
  const seq2 = [...seq, { item: other('museum'), date: '2027-01-02' }, { item: flight('l9', { ticket: 'T9', dep: 'KIX', arr: 'SGN' }), date: '2027-01-05' }];
  const js = buildJourneys(seq2);
  const map = journeyOfRows(['l1', 'alt', 'l2', 'day:d2', 'museum', 'l9'], js);
  assert.deepEqual([...map.values()], ['l1', 'l1', 'l1', null, null, 'l9']);
});
