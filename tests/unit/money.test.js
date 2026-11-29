'use strict';
// Unit tests for the shared money engine (web/js/shared/money.js) — §1.4 worked examples + invariants.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const m = require('../../web/js/shared/money.js');

const P = ['p1', 'p2'];
const vnd = (over) => ({ currency: 'VND', base_currency: 'VND', people: P, paid_by: 'p2', amount: 1000001, title: 'Dinner', spent_on: '2027-01-02', spent_at: '19:30', ...over });
const amounts = (r) => r.shares.map((s) => s.computed_amount);
const bases = (r) => r.shares.map((s) => s.computed_base_amount);
const sum = (a) => a.reduce((x, y) => x + y, 0);
function invariants(r, amount, rateBase) {
  assert.equal(r.ok, true, r.message);
  assert.equal(Math.round(sum(amounts(r)) * 100) / 100, Math.round((amount + r.fee_amount) * 100) / 100, 'Σa = A + F');
  assert.equal(Math.round(sum(bases(r)) * 100) / 100, r.base_amount, 'Σbase = base_amount');
  if (rateBase !== undefined) assert.equal(r.base_amount, rateBase);
}

test('round is currency-aware, half-up', () => {
  assert.equal(m.round(500000.5, 'VND'), 500001);
  assert.equal(m.round(2.5, 'JPY'), 3);
  assert.equal(m.round(1.005, 'USD'), 1.01);
  assert.equal(m.round(10.444, 'EUR'), 10.44);
  assert.equal(m.round(-2.5, 'VND'), -3);
  assert.equal(m.round(-0.4, 'VND'), 0);
  assert.equal(Object.is(m.round(-0.4, 'VND'), -0), false);
  assert.equal(m.decimals('KRW'), 0);
  assert.equal(m.decimals('USD'), 2);
});

test('Equal on 1,000,001 with payer P2 → 500,001 / 500,000', () => {
  const r = m.splitExpense(vnd({ method: 'equal' }));
  assert.deepEqual(amounts(r), [500001, 500000]);
  invariants(r, 1000001, 1000001);
});

test('Treating: P2 pays nothing, P1 all', () => {
  const r = m.splitExpense(vnd({ method: 'treating' }));
  assert.deepEqual(amounts(r), [1000001, 0]);
  assert.equal(r.shares[1].included, false);
  invariants(r, 1000001);
});

test('Personal with only P2 ticked → P2 all', () => {
  const r = m.splitExpense(vnd({ method: 'personal', paid_by: 'p1', shares: [{ person_id: 'p2', included: true }, { person_id: 'p1', included: false }] }));
  assert.deepEqual(amounts(r), [0, 1000001]);
  invariants(r, 1000001);
});

test('Percent 60/40 on 1,000,001 → 600,001 / 400,000', () => {
  const r = m.splitExpense(vnd({ method: 'percentage', shares: [{ person_id: 'p1', value: 60 }, { person_id: 'p2', value: 40 }] }));
  assert.deepEqual(amounts(r), [600001, 400000]);
  assert.deepEqual(r.shares.map((s) => s.weight_or_value), [60, 40]);
  invariants(r, 1000001);
});

test('Shares 1:1 + 3 % shared fee on 1,000,000 → 515,000 each', () => {
  const r = m.splitExpense(vnd({ amount: 1000000, method: 'ratio', shares: [{ person_id: 'p1', value: 1 }, { person_id: 'p2', value: 1 }], fee_type: 'percent', fee_value: 3, fee_shared: true }));
  assert.equal(r.fee_amount, 30000);
  assert.deepEqual(amounts(r), [515000, 515000]);
  invariants(r, 1000000, 1030000);
});

test('1,000,000 foreign at plan rate 320 + 3 % fee → base 329,600,000', () => {
  const r = m.splitExpense(vnd({ amount: 1000000, currency: 'RUB', rate: 320, method: 'equal', fee_type: 'percent', fee_value: 3 }));
  assert.equal(r.base_amount, 329600000);
  assert.deepEqual(bases(r), [164800000, 164800000]);
  invariants(r, 1000000);
});

test('Shares 2:1 rounding remainder goes to the payer', () => {
  const r = m.splitExpense(vnd({ amount: 100, method: 'ratio', paid_by: 'p1', people: ['p1', 'p2', 'p3'], shares: [{ person_id: 'p1', value: 1 }, { person_id: 'p2', value: 1 }, { person_id: 'p3', value: 1 }] }));
  assert.deepEqual(amounts(r), [34, 33, 33]);
  invariants(r, 100);
});

test('remainder goes to the first non-zero share when the payer is excluded', () => {
  const r = m.splitExpense(vnd({ amount: 100, method: 'treating', paid_by: 'p1', people: ['p1', 'p2', 'p3', 'p4'] }));
  // 100 / 3 = 33 each → Σ 99, remainder 1 to p2 (first non-zero)
  assert.deepEqual(amounts(r), [0, 34, 33, 33]);
  invariants(r, 100);
});

test('payer-borne fee is added to the payer only (even when the payer is excluded)', () => {
  const r = m.splitExpense(vnd({ amount: 1000000, method: 'equal', paid_by: 'p1', fee_type: 'absolute', fee_value: 20000, fee_shared: false }));
  assert.deepEqual(amounts(r), [520000, 500000]);
  invariants(r, 1000000, 1020000);
  const t = m.splitExpense(vnd({ amount: 1000000, method: 'treating', paid_by: 'p1', fee_type: 'percent', fee_value: 2, fee_shared: false }));
  assert.deepEqual(amounts(t), [20000, 1000000]);
  invariants(t, 1000000, 1020000);
});

test('shared % fee is proportional to the non-zero shares', () => {
  const r = m.splitExpense(vnd({ amount: 900000, method: 'percentage', paid_by: 'p1', fee_type: 'percent', fee_value: 10, shares: [{ person_id: 'p1', value: 66.6667 }, { person_id: 'p2', value: 33.3333 }] }));
  assert.equal(r.fee_amount, 90000);
  invariants(r, 900000, 990000);
  assert.deepEqual(amounts(r), [660000, 330000]);
});

test('exact validation: "Các phần cộng lại là X, không phải Y"', () => {
  const r = m.splitExpense(vnd({ amount: 1000, method: 'exact', shares: [{ person_id: 'p1', value: 600 }, { person_id: 'p2', value: 300 }] }));
  assert.equal(r.ok, false);
  assert.equal(r.message, 'Các phần cộng lại là 900, không phải 1.000');
  const ok = m.splitExpense(vnd({ amount: 1000, method: 'exact', shares: [{ person_id: 'p1', value: 600 }, { person_id: 'p2', value: 400 }] }));
  assert.deepEqual(amounts(ok), [600, 400]);
  invariants(ok, 1000);
});

test('percent validation: "Các phần trăm cộng lại là N, không phải 100"', () => {
  const r = m.splitExpense(vnd({ method: 'percentage', shares: [{ person_id: 'p1', value: 60 }, { person_id: 'p2', value: 30 }] }));
  assert.equal(r.message, 'Các phần trăm cộng lại là 90, không phải 100');
  const tiny = m.splitExpense(vnd({ method: 'percentage', shares: [{ person_id: 'p1', value: 33.33333 }, { person_id: 'p2', value: 66.66667 }] }));
  assert.equal(tiny.ok, true, 'compared at 4 decimals');
});

test('split errors: nobody picked / no share', () => {
  assert.equal(m.splitExpense(vnd({ method: 'personal', shares: [] })).message, 'Chọn ít nhất một người');
  assert.equal(m.splitExpense(vnd({ method: 'treating', people: ['p2'] })).message, 'Chọn ít nhất một người');
  assert.equal(m.splitExpense(vnd({ method: 'ratio', shares: [{ person_id: 'p1', value: 0 }] })).message, 'Cho ít nhất một người một phần');
});

test('validateExpense: messages in order amount → title → rate → fee → date → split', () => {
  const base = vnd({ method: 'equal' });
  assert.equal(m.validateExpense({ ...base, amount: 0, title: '' }).message, 'Nhập số tiền');
  assert.equal(m.validateExpense({ ...base, title: '  ', currency: 'JPY', rate: null }).message, 'Đặt tên cho khoản chi');
  assert.equal(m.validateExpense({ ...base, currency: 'JPY', rate: 0, fee_type: 'percent', fee_value: 200 }).message, 'Nhập tỷ giá');
  assert.equal(m.validateExpense({ ...base, fee_type: 'percent', fee_value: 101, spent_on: '' }).message, 'Phí phần trăm phải từ 0 đến 100 %');
  assert.equal(m.validateExpense({ ...base, spent_on: 'nope', method: 'personal' }).message, 'Chọn ngày và giờ');
  assert.equal(m.validateExpense({ ...base, spent_at: '25:00' }).message, 'Chọn ngày và giờ');
  assert.equal(m.validateExpense({ ...base, method: 'personal' }).message, 'Chọn ít nhất một người');
  assert.equal(m.validateExpense(base).ok, true);
});

test('2-decimal currency (USD base): cents rounding + invariants', () => {
  const r = m.splitExpense({ currency: 'USD', base_currency: 'USD', people: ['a', 'b', 'c'], paid_by: 'a', amount: 100, method: 'equal' });
  assert.deepEqual(amounts(r), [33.34, 33.33, 33.33]);
  invariants(r, 100, 100);
  const f = m.splitExpense({ currency: 'EUR', base_currency: 'USD', rate: 1.0837, people: ['a', 'b', 'c'], paid_by: 'b', amount: 10.01, method: 'equal', fee_type: 'percent', fee_value: 2.5 });
  assert.equal(f.fee_amount, 0.25);
  assert.equal(f.base_amount, m.round(10.26 * 1.0837, 'USD'));
  invariants(f, 10.01);
});

test('JPY expense in a VND trip converts at the frozen rate', () => {
  const r = m.splitExpense({ currency: 'JPY', base_currency: 'VND', rate: 170.5, people: P, paid_by: 'p1', amount: 3333, method: 'equal' });
  assert.deepEqual(amounts(r), [1666, 1667], 'payer p1 absorbs the −1 remainder');
  invariants(r, 3333, m.round(3333 * 170.5, 'VND'));
});

test('status lines', () => {
  assert.equal(m.splitStatus('exact', 1000, [600, 400], 'VND').text, 'Đã chia hết 1.000');
  assert.equal(m.splitStatus('exact', 1000, [600], 'VND').text, 'Còn 400 chưa chia');
  assert.equal(m.splitStatus('exact', 1000, [600, 500], 'VND').text, 'Thừa 100');
  assert.equal(m.splitStatus('percentage', 0, [60, 30]).text, 'Còn 10 %');
  assert.equal(m.splitStatus('percentage', 0, [60, 50]).text, 'Thừa 10 %');
  assert.equal(m.splitStatus('percentage', 0, [60, 40]).text, '100 %');
});

test('balances: Σnet = 0, settled threshold, greedy ≤ n−1 transfers', () => {
  const people = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const mk = (payer, amount, method = 'equal') => {
    const r = m.splitExpense({ currency: 'VND', base_currency: 'VND', people: people.map((p) => p.id), paid_by: payer, amount, method });
    return { paid_by: payer, base_amount: r.base_amount, split_method: method, shares: r.shares };
  };
  const expenses = [mk('a', 1000001), mk('b', 400000), mk('a', 300000, 'treating'), mk('c', 123457)];
  const settlements = [{ from_person: 'd', to_person: 'a', base_amount: 100000 }];
  const bal = m.computeBalances({ people, expenses, settlements, base_currency: 'VND' });
  assert.equal(sum(bal.people.map((p) => p.net)), 0);
  assert.ok(bal.transfers.length <= people.length - 1);
  // applying the transfers settles everyone
  const after = m.computeBalances({ people, expenses, settlements: [...settlements, ...bal.transfers.map((t) => ({ from_person: t.from, to_person: t.to, base_amount: t.amount }))], base_currency: 'VND' });
  assert.ok(after.people.every((p) => p.status === 'settled'), JSON.stringify(after.people));
  assert.equal(after.transfers.length, 0);
  const a = bal.people.find((p) => p.person_id === 'a');
  assert.equal(a.paid, 1300001);
  assert.equal(a.settled, -100000);
  assert.equal(a.status, 'owed');
  assert.equal(bal.counts.equal, 3);
  assert.equal(bal.counts.treating, 1);
});

test('settleUp: largest debtor pays largest creditor; ties by id; 0.5 threshold', () => {
  const t = m.settleUp([{ person_id: 'a', net: 300 }, { person_id: 'b', net: -200 }, { person_id: 'c', net: -100 }, { person_id: 'd', net: 0.4 }], 'VND');
  assert.deepEqual(t, [{ from: 'b', to: 'a', amount: 200 }, { from: 'c', to: 'a', amount: 100 }]);
  assert.deepEqual(m.settleUp([{ person_id: 'a', net: 0.5 }, { person_id: 'b', net: -0.5 }], 'VND'), []);
  const usd = m.settleUp([{ person_id: 'a', net: 0.4 }, { person_id: 'b', net: -0.4 }], 'USD');
  assert.deepEqual(usd, [{ from: 'b', to: 'a', amount: 0.4 }], 'USD threshold is half a cent');
});

test('glance rounds up to 5,000 only for VND', () => {
  assert.equal(m.glance(1231500, 'VND'), 1235000);
  assert.equal(m.glance(1235000, 'VND'), 1235000);
  assert.equal(m.glance(12.34, 'USD'), 12.34);
});

test('groupExpenses: Before / On / After, days newest first', () => {
  const ex = [
    { id: 1, spent_on: '2026-12-01', base_amount: 10 },
    { id: 2, spent_on: '2027-01-02', spent_at: '09:00', base_amount: 20 },
    { id: 3, spent_on: '2027-01-02', spent_at: '20:00', base_amount: 30 },
    { id: 4, spent_on: '2027-01-03', base_amount: 40 },
    { id: 5, spent_on: '2027-02-01', base_amount: 50 },
  ];
  const g = m.groupExpenses(ex, { start_date: '2027-01-01', end_date: '2027-01-05' });
  assert.deepEqual(g.map((s) => s.phase), ['after', 'on', 'before']);
  const on = g[1];
  assert.equal(on.count, 3);
  assert.equal(on.sum, 90);
  assert.deepEqual(on.days.map((d) => d.date), ['2027-01-03', '2027-01-02']);
  assert.deepEqual(on.days[1].items.map((e) => e.id), [3, 2]);
});

test('fxChoice / perPerson', () => {
  assert.deepEqual(m.fxChoice('VND', 'VND', []), { rate: 1, source: 'base', date: null });
  assert.equal(m.fxChoice('JPY', 'VND', [{ currency: 'JPY', rate_to_base: 170 }]).source, 'plan');
  assert.equal(m.fxChoice('USD', 'VND', [{ currency: 'JPY', rate_to_base: 170 }]).source, 'manual');
  assert.equal(m.perPerson({ shares: [{ computed_base_amount: 5 }, { computed_base_amount: 5 }, { computed_base_amount: 0 }] }, 'USD').each, 5);
  assert.equal(m.perPerson({ shares: [{ computed_base_amount: 5 }, { computed_base_amount: 6 }] }, 'USD').each, null);
  assert.equal(m.perPerson({ shares: [{ computed_base_amount: 7166666 }, { computed_base_amount: 7166667 }, { computed_base_amount: 7166667 }] }, 'VND').each, 7170000, 'at-a-glance equal');
  assert.equal(m.perPerson({ shares: [{ computed_base_amount: 600000 }, { computed_base_amount: 1200000 }] }, 'VND').each, null);
});

test('describeChange: create / edit diffs / share-only / settlement / receipt', () => {
  const name = (id) => ({ p1: 'An', p2: 'Bao' }[id] || id);
  const fmt = (n, cur) => `${m.fmtNum(n)} ${cur}`;
  const before = { title: 'Taxi', amount: 1000, currency: 'VND', base_amount: 1000, paid_by: 'p1', split_method: 'equal', spent_on: '2027-01-02', note: null, shares: [{ person_id: 'p1', computed_base_amount: 500 }, { person_id: 'p2', computed_base_amount: 500 }] };
  const c = m.describeChange({ entity: 'expense', action: 'create', after: before }, { name, fmt, base: 'VND' });
  assert.equal(c.verb, 'đã thêm');
  assert.equal(c.lines[0], '1.000 VND · Chia đều');
  const after = { ...before, title: 'Grab', paid_by: 'p2', note: 'airport' };
  const u = m.describeChange({ entity: 'expense', action: 'update', before, after }, { name, fmt, base: 'VND' });
  assert.deepEqual(u.lines, ['Tên: Taxi → Grab', 'Người trả: An → Bao', 'Ghi chú: không có → airport']);
  const s = m.describeChange({ entity: 'expense', action: 'update', before, after: { ...before, shares: [{ person_id: 'p1', computed_base_amount: 400 }, { person_id: 'p2', computed_base_amount: 600 }] } }, { name, fmt, base: 'VND' });
  assert.deepEqual(s.lines, ['Phần của An: 500 VND → 400 VND', 'Phần của Bao: 500 VND → 600 VND']);
  assert.deepEqual(m.describeChange({ entity: 'expense', action: 'update', before, after: before }, { name, fmt }).lines, ['Không có thay đổi nào hiển thị']);
  const st = m.describeChange({ entity: 'settlement', action: 'create', after: { from_person: 'p1', to_person: 'p2', amount: 5, currency: 'VND', base_amount: 5, note: 'bank' } }, { name, fmt });
  assert.equal(st.title, 'An đã trả Bao 5 VND');
  assert.equal(st.lines[0], 'Khoản thanh toán · bank');
  assert.equal(m.describeChange({ entity: 'receipt', action: 'delete', label: 'Taxi', before: { size: 2048 } }, { name, fmt }).verb, 'đã xóa hóa đơn của');
});
