'use strict';
// Package C (visual parity): hero scene pick, image URL rule, PU-7 viewer's share of rooms, BO-1 hotel rows off the Board,
// Board display options, seed photo links. Expected values come from the spec (reference docs), not from the code.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pickScene, seasonOf, hemisphereOf, motifOf, sceneHtml } = require('../../web/js/components/hero-scene.js');
const { safeImageUrl, safeUrl } = require('../../web/js/core/html.js');
const { isImageUrl } = require('../../server/lib/validate.js');
const { onBoard, pickPref, DENSITIES, DETAILS } = require('../../web/js/views/board.js');
const { roomsShare } = require('../../web/js/views/purchases.js');
const { legacyPhoto, legacyData } = require('../../scripts/seed-demo.js');

test('hero: season by month, northern hemisphere (Mar–May spring … Dec–Feb winter)', () => {
  const want = { 1: 'winter', 2: 'winter', 3: 'spring', 5: 'spring', 6: 'summer', 8: 'summer', 9: 'autumn', 11: 'autumn', 12: 'winter' };
  for (const [m, s] of Object.entries(want)) assert.equal(seasonOf(Number(m), 'north'), s, `month ${m}`);
});

test('hero: southern hemisphere flips the season; tropics are always summer', () => {
  assert.equal(seasonOf(12, 'south'), 'summer');
  assert.equal(seasonOf(7, 'south'), 'winter');
  assert.equal(seasonOf(4, 'south'), 'autumn');
  assert.equal(seasonOf(10, 'south'), 'spring');
  assert.equal(seasonOf(1, 'tropic'), 'summer');
  assert.equal(seasonOf(13, 'north'), 'summer', 'bad month → neutral default');
});

test('hero: hemisphere and motif from the destination', () => {
  assert.equal(hemisphereOf('🇯🇵 Nhật Bản mùa thu'), 'north');
  assert.equal(hemisphereOf('🇦🇺 Sydney & Melbourne'), 'south');
  assert.equal(hemisphereOf('Đi Úc 2027'), 'south');
  assert.equal(hemisphereOf('🇹🇭 Bangkok'), 'tropic');
  assert.equal(motifOf('Phú Quốc biển xanh'), 'sea');
  assert.equal(motifOf('Tokyo 5 ngày'), 'city');
  assert.equal(motifOf('🇯🇵 Osaka · Nara · Kyoto'), 'hills');
  assert.equal(motifOf('🇹🇭 Chiang Mai', 'tropic'), 'sea');
});

test('hero: pickScene uses the start date month and the destination', () => {
  const jp = pickScene({ flag: '🇯🇵', title: 'Nhật Bản mùa thu', subtitle: 'Osaka · Nara · Kyoto', start_date: '2027-11-01', end_date: '2027-11-07' });
  assert.deepEqual(jp, { season: 'autumn', hemisphere: 'north', motif: 'hills', month: 11 });
  const nz = pickScene({ flag: '🇳🇿', title: 'New Zealand', start_date: '2027-07-10' });
  assert.equal(nz.season, 'winter');
  assert.equal(pickScene({ title: 'Someday' }, '2026-04-20').season, 'spring', 'no dates → today');
  const markup = String(sceneHtml(jp));
  assert.match(markup, /class="hero-scene hs-autumn hs-hills"/);
  assert.match(markup, /aria-hidden="true"/);
  assert.doesNotMatch(markup, /<img|url\(/, 'generated art: no image files');
});

test('image URL rule: https or same-origin /assets/ only (client = server)', () => {
  const ok = ['https://img.example/a.jpg', '/assets/photos/KYO-02.jpg', '/assets/photos/thumb/OSA-10.jpg'];
  const bad = ['http://img.example/a.jpg', '//evil.example/x.jpg', '/api/trips/x', 'javascript:alert(1)', '/assets/../server/app.js',
    '/assets/photos/../../.env', '/assets//evil.example/x.jpg', 'assets/photos/x.jpg', '/assets/x.jpg?a=1', 'data:image/png;base64,AA', 'https://', 'https:///x', '', null, 42];
  for (const u of ok) { assert.equal(safeImageUrl(u), u, u); assert.equal(isImageUrl(u), true, u); }
  for (const u of bad) { assert.equal(safeImageUrl(u), '', String(u)); assert.equal(isImageUrl(u), false, String(u)); }
  assert.equal(safeImageUrl('  /assets/photos/KYO-02.jpg '), '/assets/photos/KYO-02.jpg');
  assert.equal(safeUrl('/assets/photos/KYO-02.jpg'), '', 'links stay http(s) only');
});

test('PU-7 tile 2: the viewer pays their share of rooms other people booked', () => {
  const items = [
    { kind: 'hotel', amount: 4000000, pax: 2, who: ['bob'] }, // Bob booked → my half 2,000,000
    { kind: 'hotel', amount: 3000000, pax: 2, who: ['bob'], done: true, charged: 3200000 }, // ticked + charged → 1,600,000
    { kind: 'hotel', amount: 9000000, pax: 2, who: ['me'] }, // I booked it myself → not counted
    { kind: 'hotel', amount: 5000000, pax: 2, who: ['bob'], optional: true }, // optional → not counted
    { kind: 'flight', amount: 8000000, pax: 2, who: ['bob'] }, // not a room
  ];
  assert.deepEqual(roomsShare(items, 'me'), { sum: 3600000, count: 2, half: true });
  const three = roomsShare([{ kind: 'hotel', amount: 6000000, pax: 3, who: ['bob'] }], 'me');
  assert.deepEqual(three, { sum: 2000000, count: 1, half: false }, 'not all pax = 2 → "share"');
  assert.equal(roomsShare(items, null), null, 'no viewer → no tile figure');
  assert.deepEqual(roomsShare([], 'me'), { sum: 0, count: 0, half: false });
  // empty `who` falls back to the site's buyer (whoOf)
  const viaBuyer = roomsShare([{ kind: 'hotel', amount: 1000000, pax: 2, who: [] }], 'me', () => ['me']);
  assert.equal(viaBuyer.count, 0);
});

test('BO-1: hotel rows (and alternatives of a hotel row) are not on the Board', () => {
  const hotel = { id: 'h', kind: 'hotel', parent_id: null };
  const byId = new Map([['h', hotel], ['a', { id: 'a', kind: 'sight', parent_id: null }]]);
  assert.equal(onBoard(hotel, byId), false);
  assert.equal(onBoard({ id: 'x', kind: 'sight', parent_id: 'h' }, byId), false);
  assert.equal(onBoard({ id: 'y', kind: 'resto', parent_id: 'a' }, byId), true);
  assert.equal(onBoard({ id: 'f', kind: 'flight', parent_id: null }, byId), true);
  assert.equal(onBoard({ id: 'z', kind: 'hotel', parent_id: 'a' }, byId), false);
});

test('Board display options: Spacing and Row detail fall back to defaults on unknown stored values', () => {
  assert.deepEqual(DENSITIES.map(([k]) => k), ['comfortable', 'compact']);
  assert.deepEqual(DETAILS.map(([k]) => k), ['one', 'detailed']);
  assert.equal(pickPref('compact', DENSITIES, 'comfortable'), 'compact');
  assert.equal(pickPref('huge', DENSITIES, 'comfortable'), 'comfortable');
  assert.equal(pickPref(null, DETAILS, 'one'), 'one');
});

test('seed: legacy deck photos become same-origin /assets/ image URLs with a credit', () => {
  const images = legacyData('images', 'locationImagesData', {});
  const p = legacyPhoto(images, 'KYO-02');
  assert.equal(p.image_url, '/assets/photos/KYO-02.jpg');
  assert.equal(isImageUrl(p.image_url), true);
  assert.match(p.image_credit, /Wikimedia Commons/);
  assert.deepEqual(legacyPhoto(images, 'NOPE-99'), {});
  assert.deepEqual(legacyPhoto({ X: { file: '../../etc/passwd' } }, 'X'), {});
});
