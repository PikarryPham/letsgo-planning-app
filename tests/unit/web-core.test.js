'use strict';
// Pure frontend helpers (ESM, loaded via require(esm)).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { html, esc, md, safeUrl } = require('../../web/js/core/html.js');
const { money, dateRange, addDays, daysBetween } = require('../../web/js/core/format.js');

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

test('money formatting per currency', () => {
  assert.equal(money(1234567, 'VND'), '1,234,567 ₫');
  assert.equal(money(-5000, 'VND'), '−5,000 ₫');
  assert.equal(money(5000, 'VND', { sign: true }), '+5,000 ₫');
  assert.equal(money(12.5, 'USD'), '$12.50');
  assert.equal(money(12, 'USD'), '$12');
  assert.equal(money(1500, 'JPY'), '¥1,500');
  assert.equal(money(90, 'TRY'), '90 TRY');
  assert.equal(money(null), '—');
});

test('dates', () => {
  assert.equal(dateRange('2027-01-01', '2027-01-04'), '1–4 January');
  assert.equal(dateRange('2026-12-31', '2027-01-02'), '31 December – 2 January');
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(daysBetween('2027-01-01', '2027-01-04'), 3);
});
