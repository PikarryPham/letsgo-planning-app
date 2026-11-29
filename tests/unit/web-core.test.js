'use strict';
// Pure frontend helpers (ESM, loaded via require(esm)).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { html, esc, md, safeUrl } = require('../../web/js/core/html.js');
const { money, dateRange, dateLong, dateFull, dateShort, dayName, plural, ago, addDays, daysBetween } = require('../../web/js/core/format.js');

test('html`` escapes interpolations, keeps nested html``', () => {
  const evil = '<img src=x onerror=alert(1)>"\'`';
  const out = String(html`<p title="${evil}">${evil}${html`<b>ok</b>`}${['<i>', html`<u>x</u>`]}</p>`);
  assert.ok(!out.includes('<img'));
  assert.ok(out.includes('&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&#96;'));
  assert.ok(out.includes('<b>ok</b>'));
  assert.ok(out.includes('&lt;i&gt;<u>x</u>'));
  assert.equal(esc(null), '');
});

test('md() escapes first, then applies marks; only http(s) links', () => {
  const s = String(md('**Kyoto** ==key== [[to check]] <script>x</script> [site](https://e.x/a?b=1&c=2) [bad](javascript:alert(1))'));
  assert.ok(s.includes('<b>Kyoto</b>'));
  assert.ok(s.includes('<mark>key</mark>'));
  assert.ok(s.includes('class="tocheck"'));
  assert.ok(s.includes('&lt;script&gt;'));
  assert.ok(s.includes('href="https://e.x/a?b=1&amp;c=2"'));
  assert.ok(!s.includes('href="javascript'));
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl(' https://a.b/c '), 'https://a.b/c');
});

test('money formatting per currency (vi-VN)', () => {
  assert.equal(money(1234567, 'VND'), '1.234.567 ₫');
  assert.equal(money(22735000, 'VND'), '22.735.000 ₫');
  assert.equal(money(-5000, 'VND'), '−5.000 ₫');
  assert.equal(money(5000, 'VND', { sign: true }), '+5.000 ₫');
  assert.equal(money(1400000, 'VND', { compact: true }), '1,4 tr ₫');
  assert.equal(money(300000, 'VND', { compact: true }), '300.000 ₫');
  assert.equal(money(12.5, 'USD'), '12,50 $');
  assert.equal(money(12, 'USD'), '12 $');
  assert.equal(money(1500, 'JPY'), '1.500 ¥');
  assert.equal(money(90, 'TRY'), '90 TRY');
  assert.equal(money(null), '—');
});

test('dates (vi)', () => {
  assert.equal(dateRange('2027-11-01', '2027-11-07'), '1–7/11/2027');
  assert.equal(dateRange('2027-10-31', '2027-11-02'), '31/10–2/11/2027');
  assert.equal(dateRange('2026-12-31', '2027-01-02'), '31/12/2026–2/1/2027');
  assert.equal(dateRange('2027-11-01'), '1/11/2027');
  assert.equal(dayName('2026-12-31'), 'Thứ Năm');
  assert.equal(dayName('2027-01-03'), 'Chủ Nhật');
  assert.equal(dateLong('2026-12-31'), '31 tháng 12, 2026');
  assert.equal(dateFull('2026-12-31'), 'Thứ Năm, 31 tháng 12, 2026');
  assert.equal(dateShort('2026-12-31'), '31/12');
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(daysBetween('2027-01-01', '2027-01-04'), 3);
});

test('plural(): no plural in Vietnamese; English nouns fall back to Vietnamese', () => {
  assert.equal(plural(3, 'đêm'), '3 đêm');
  assert.equal(plural(1, 'night'), '1 đêm');
  assert.equal(plural(2, 'traveller'), '2 người đi');
  assert.equal(plural(2, 'thứ lạ'), '2 thứ lạ');
});

test('ago(): relative time in Vietnamese', () => {
  const at = (s) => new Date(Date.now() - s * 1000).toISOString();
  assert.equal(ago(at(5)), 'vừa xong');
  assert.equal(ago(at(5 * 60)), '5 phút trước');
  assert.equal(ago(at(3 * 3600)), '3 giờ trước');
  assert.equal(ago(at(30 * 3600)), 'hôm qua');
  assert.equal(ago(at(2 * 86400 + 60)), '2 ngày trước');
});

test('phone places (AC-FR-2): 5 places, page → place, Today day rule', () => {
  const { PLACES, PAGES, placeOf, todayDay, TODAY_HASH } = require('../../web/js/frame.js');
  assert.deepEqual(PLACES.map((p) => p.label), ['Hôm nay', 'Kế hoạch', 'Danh sách', 'Chi tiêu', 'Thêm']);
  for (const p of PAGES) assert.ok(PLACES.some((x) => x.pages.includes(p.id)), `${p.id} belongs to a place`);
  assert.equal(placeOf('timeline'), 'plan');
  assert.equal(placeOf('timeline', TODAY_HASH), 'today');
  assert.equal(placeOf('board'), 'plan');
  assert.equal(placeOf('stays'), 'plan');
  assert.equal(placeOf('purchases'), 'lists');
  assert.equal(placeOf('money'), 'money');
  assert.equal(placeOf('settings'), 'more');
  assert.equal(placeOf('changes'), 'more');
  const days = [{ id: 'c', date: '2027-01-04' }, { id: 'a', date: '2027-01-01' }, { id: 'b', date: '2027-01-02' }];
  assert.equal(todayDay(days, '2026-12-20').id, 'a', 'before the trip: first day');
  assert.equal(todayDay(days, '2027-01-02').id, 'b', 'during: today');
  assert.equal(todayDay(days, '2027-01-03').id, 'c', 'no row for today: next upcoming day');
  assert.equal(todayDay(days, '2027-02-01').id, 'a', 'after the trip: first day');
  assert.equal(todayDay([], '2027-01-01'), null);
});
