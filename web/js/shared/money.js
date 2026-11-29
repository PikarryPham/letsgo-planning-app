// Shared expense engine: split maths, balances, settle-up suggestions, list grouping and history lines.
// PURE (no DOM, no I/O). The server require()s this ES module and is authoritative: it recomputes every
// share with splitExpense(); the browser imports the same file for the live preview in the add sheet.
// Formulas follow docs/features/reference/money-purchases-checklist.md §1.4.

// Currencies without a minor unit in our app (kept in sync with web/js/core/format.js).
export const ZERO_DECIMAL = new Set(['VND', 'JPY', 'KRW', 'IDR', 'CLP', 'ISK', 'HUF', 'TWD']);
export const METHODS = ['equal', 'personal', 'treating', 'ratio', 'exact', 'percentage'];
export const METHOD_LABEL = { equal: 'Chia đều', personal: 'Cá nhân', treating: 'Khao', ratio: 'Theo phần', exact: 'Số tiền cụ thể', percentage: 'Phần trăm' };
export const CATEGORIES = ['food', 'transport', 'activities', 'shopping', 'lodging'];
export const CATEGORY_LABEL = { food: 'Ăn uống', transport: 'Di chuyển', activities: 'Hoạt động', shopping: 'Mua sắm', lodging: 'Khách sạn', flights: 'Chuyến bay', other: 'Khác' };

export const decimals = (cur) => (ZERO_DECIMAL.has(String(cur || '').toUpperCase()) ? 0 : 2);

/** Currency-aware half-up rounding (away from zero): integer for zero-decimal currencies, else 2 decimals. */
export function round(n, cur = 'VND') {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  const f = 10 ** decimals(cur);
  // toPrecision(15) removes binary noise (1.005 * 100 = 100.49999999999999 → 100.5) before rounding.
  const r = (Math.sign(x) * Math.round(Number((Math.abs(x) * f).toPrecision(15)))) / f;
  return r === 0 ? 0 : r;
}

/** Plain number formatting used in validation messages (vi-VN: "1.000.001", decimal comma). */
export const fmtNum = (n, cur) => Number(n || 0).toLocaleString('vi-VN', { maximumFractionDigits: cur ? Math.max(decimals(cur), 2) : 4 });

/** Threshold under which a balance counts as settled: half of the smallest unit (0.5 for VND). */
export const settleEpsilon = (cur) => 0.5 / 10 ** decimals(cur);

/** "At a glance" figure: rounded UP to the next 5,000 when the base is VND; unchanged otherwise. */
export function glance(n, cur = 'VND') {
  const x = Number(n) || 0;
  if (String(cur).toUpperCase() !== 'VND') return x;
  return Math.sign(x) * Math.ceil(Math.abs(x) / 5000) * 5000 || 0;
}

const num = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));

/**
 * Split one expense. Input:
 *   { amount, currency, base_currency, rate, method, paid_by, people: [personId…] (trip order),
 *     shares: [{ person_id, included, value }], fee_type: 'percent'|'absolute'|null, fee_value, fee_shared }
 * Output: { ok: true, fee_amount, total, base_amount, shares: [{ person_id, included, weight_or_value, computed_amount, computed_base_amount }] }
 *      or { ok: false, field: 'shares', message }.
 * Invariants: Σcomputed_amount = amount + fee, Σcomputed_base_amount = base_amount; the rounding
 * remainder goes to the payer's share if non-zero, else to the first non-zero share.
 */
export function splitExpense(input) {
  const C = input.currency;
  const B = input.base_currency || C;
  const A = Number(input.amount);
  const r = C === B ? 1 : Number(input.rate);
  const method = input.method;
  const payer = input.paid_by;
  const people = [...(input.people || [])];
  const inp = new Map();
  for (const s of input.shares || []) if (s && s.person_id) inp.set(s.person_id, s);
  const fail = (message) => ({ ok: false, field: 'shares', message });
  if (!METHODS.includes(method)) return fail('Chọn cách chia');

  const fv = Number(input.fee_value);
  let F = input.fee_type === 'percent' && Number.isFinite(fv) ? round((A * fv) / 100, C)
    : input.fee_type === 'absolute' && Number.isFinite(fv) ? round(fv, C) : 0;
  if (F < 0) F = 0;
  const total = round(A + F, C);
  const baseAmount = round(total * r, B);

  const isIncluded = (pid) => {
    if (method === 'personal') return !!(inp.get(pid) && inp.get(pid).included);
    if (method === 'treating') return pid !== payer;
    return true;
  };
  const inc = people.filter(isIncluded);
  if (!inc.length) return fail('Chọn ít nhất một người');

  const value = (pid) => num(inp.get(pid) && inp.get(pid).value);
  const a = new Map(people.map((p) => [p, 0]));
  const stored = new Map(people.map((p) => [p, null]));
  if (['ratio', 'exact', 'percentage'].includes(method)) {
    const vals = inc.map((p) => { const v = value(p); return Number.isFinite(v) ? v : 0; });
    if (vals.some((v) => v < 0)) return fail('Các phần không được âm');
    const S = vals.reduce((s, v) => s + v, 0);
    inc.forEach((p, i) => stored.set(p, vals[i]));
    if (method === 'ratio') {
      if (!(S > 0)) return fail('Cho ít nhất một người một phần');
      inc.forEach((p, i) => a.set(p, round((A * vals[i]) / S, C)));
    } else if (method === 'exact') {
      if (Math.round(S * 100) !== Math.round(A * 100)) return fail(`Các phần cộng lại là ${fmtNum(round(S, 'USD'), C)}, không phải ${fmtNum(A, C)}`);
      inc.forEach((p, i) => a.set(p, round(vals[i], C)));
    } else {
      const P = Math.round(S * 1e4) / 1e4;
      if (P !== 100) return fail(`Các phần trăm cộng lại là ${fmtNum(P)}, không phải 100`);
      inc.forEach((p, i) => a.set(p, round((A * vals[i]) / 100, C)));
    }
  } else {
    const each = round(A / inc.length, C);
    for (const p of inc) a.set(p, each);
  }

  // Fee: proportional to the non-zero shares, or the payer's alone.
  if (F > 0) {
    if (input.fee_shared !== false && A !== 0) {
      for (const p of people) { const v = a.get(p); if (v !== 0) a.set(p, round(v + round((v * F) / A, C), C)); }
    } else {
      if (!a.has(payer)) { people.push(payer); a.set(payer, 0); stored.set(payer, null); }
      a.set(payer, round(a.get(payer) + F, C));
    }
  }

  // Unit reconciliation.
  const target = a.get(payer) ? payer : people.find((p) => a.get(p) !== 0);
  const sumA = people.reduce((s, p) => s + a.get(p), 0);
  const rem = round(total - sumA, C);
  if (rem !== 0 && target) a.set(target, round(a.get(target) + rem, C));
  const base = new Map(people.map((p) => [p, round(a.get(p) * r, B)]));
  const sumBase = people.reduce((s, p) => s + base.get(p), 0);
  const baseRem = round(baseAmount - sumBase, B);
  if (baseRem !== 0 && target) base.set(target, round(base.get(target) + baseRem, B));

  return {
    ok: true,
    fee_amount: F,
    total,
    base_amount: baseAmount,
    shares: people.map((p) => ({
      person_id: p,
      included: isIncluded(p),
      weight_or_value: stored.get(p),
      computed_amount: a.get(p),
      computed_base_amount: base.get(p),
    })),
  };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Validation on Save, in the reference order: amount → title → rate (foreign) → fee % → date/time → split.
 * Returns the splitExpense() result, or { ok: false, field, message } for the first problem.
 */
export function validateExpense(e) {
  const A = Number(e.amount);
  if (e.amount === null || e.amount === undefined || e.amount === '' || !Number.isFinite(A) || A <= 0) return { ok: false, field: 'amount', message: 'Nhập số tiền' };
  if (A >= 1e15) return { ok: false, field: 'amount', message: 'Số tiền quá lớn' };
  if (!String(e.title || '').trim()) return { ok: false, field: 'title', message: 'Đặt tên cho khoản chi' };
  if (e.currency !== (e.base_currency || e.currency)) {
    const r = Number(e.rate);
    if (e.rate === null || e.rate === undefined || e.rate === '' || !Number.isFinite(r) || r <= 0) return { ok: false, field: 'fx_rate_to_base', message: 'Nhập tỷ giá' };
  }
  if (e.fee_type === 'percent') {
    const v = Number(e.fee_value);
    if (!Number.isFinite(v) || v < 0 || v > 100) return { ok: false, field: 'fee_value', message: 'Phí phần trăm phải từ 0 đến 100 %' };
  }
  if (e.fee_type === 'absolute') {
    const v = Number(e.fee_value);
    if (!Number.isFinite(v) || v < 0) return { ok: false, field: 'fee_value', message: 'Nhập phí' };
  }
  if (!e.spent_on || !DATE_RE.test(e.spent_on) || Number.isNaN(Date.parse(e.spent_on + 'T00:00:00Z')) || (e.spent_at && !TIME_RE.test(e.spent_at))) {
    return { ok: false, field: 'spent_on', message: 'Chọn ngày và giờ' };
  }
  if (!(e.people || []).includes(e.paid_by)) return { ok: false, field: 'paid_by', message: 'Chọn người trả' };
  return splitExpense(e);
}

/** Live status line under the per-person inputs (Exact / Percent / Shares). */
export function splitStatus(method, amount, values, cur) {
  const S = values.reduce((s, v) => s + (Number.isFinite(Number(v)) ? Number(v) : 0), 0);
  const A = Number(amount) || 0;
  if (method === 'ratio') return { ok: S > 0, text: S > 0 ? 'Mỗi người trả theo tỷ lệ phần của mình' : 'Cho ít nhất một người một phần' };
  if (method === 'exact') {
    const d = Math.round((A - S) * 100) / 100;
    if (d === 0) return { ok: true, text: `Đã chia hết ${fmtNum(A, cur)}` };
    return { ok: false, text: d > 0 ? `Còn ${fmtNum(d, cur)} chưa chia` : `Thừa ${fmtNum(-d, cur)}` };
  }
  if (method === 'percentage') {
    const d = Math.round((100 - S) * 1e4) / 1e4;
    if (d === 0) return { ok: true, text: '100 %' };
    return { ok: false, text: d > 0 ? `Còn ${fmtNum(d)} %` : `Thừa ${fmtNum(-d)} %` };
  }
  return { ok: true, text: '' };
}

// ---------------------------------------------------------------------------------------- balances

/**
 * Net per person (base currency): paid − share + settlements paid − settlements received.
 * people: [{ id }] ; expenses: [{ paid_by, base_amount, split_method, shares: [{ person_id, computed_base_amount }] }]
 * settlements: [{ from_person, to_person, base_amount }]
 */
export function computeBalances({ people, expenses, settlements, base_currency: B = 'VND' }) {
  const rows = new Map();
  const row = (id) => {
    if (!rows.has(id)) rows.set(id, { person_id: id, paid: 0, share: 0, settled: 0, net: 0, status: 'settled' });
    return rows.get(id);
  };
  for (const p of people || []) row(p.id);
  const counts = {};
  for (const e of expenses || []) {
    row(e.paid_by).paid += Number(e.base_amount) || 0;
    for (const s of e.shares || []) row(s.person_id).share += Number(s.computed_base_amount) || 0;
    counts[e.split_method] = (counts[e.split_method] || 0) + 1;
  }
  for (const s of settlements || []) {
    row(s.from_person).settled += Number(s.base_amount) || 0;
    row(s.to_person).settled -= Number(s.base_amount) || 0;
  }
  const eps = settleEpsilon(B);
  const list = [...rows.values()].map((r) => {
    const paid = round(r.paid, B); const share = round(r.share, B); const settled = round(r.settled, B);
    const net = round(paid - share + settled, B);
    return { ...r, paid, share, settled, net, status: net > eps ? 'owed' : net < -eps ? 'owes' : 'settled' };
  });
  return { currency: B, people: list, transfers: settleUp(list, B), counts, expense_count: (expenses || []).length };
}

/** Greedy settle-up: largest debtor pays largest creditor, repeat (≤ n−1 transfers). */
export function settleUp(nets, B = 'VND') {
  const eps = settleEpsilon(B);
  const cred = nets.filter((r) => r.net > eps).map((r) => ({ id: r.person_id, amt: r.net }));
  const debt = nets.filter((r) => r.net < -eps).map((r) => ({ id: r.person_id, amt: -r.net }));
  const order = (x, y) => y.amt - x.amt || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
  const out = [];
  let guard = 0;
  while (guard++ < 1000) {
    const d = debt.filter((x) => x.amt > eps).sort(order)[0];
    const c = cred.filter((x) => x.amt > eps).sort(order)[0];
    if (!d || !c) break;
    const pay = Math.min(d.amt, c.amt);
    const amount = round(pay, B);
    if (amount > 0) out.push({ from: d.id, to: c.id, amount });
    d.amt -= pay; c.amt -= pay;
  }
  return out;
}

// ---------------------------------------------------------------------------------------- list grouping

export function phaseOf(date, start, end) {
  if (start && date < start) return 'before';
  if (end && date > end) return 'after';
  return 'on';
}
export const PHASE_LABEL = { before: 'Trước chuyến đi', on: 'Trong chuyến đi', after: 'Sau chuyến đi' };

/** Sections (After / On / Before — newest first) → days (newest first) → expenses (latest time first). */
export function groupExpenses(expenses, { start_date: start, end_date: end } = {}) {
  const sorted = [...(expenses || [])].sort((x, y) => (y.spent_on || '').localeCompare(x.spent_on || '')
    || (y.spent_at || '').localeCompare(x.spent_at || '') || (y.created_at || '').localeCompare(x.created_at || ''));
  const sections = [];
  for (const e of sorted) {
    const phase = phaseOf(e.spent_on, start, end);
    let s = sections.find((x) => x.phase === phase);
    if (!s) { s = { phase, label: PHASE_LABEL[phase], count: 0, sum: 0, days: [] }; sections.push(s); }
    let d = s.days.find((x) => x.date === e.spent_on);
    if (!d) { d = { date: e.spent_on, sum: 0, items: [] }; s.days.push(d); }
    d.items.push(e); d.sum += Number(e.base_amount) || 0;
    s.count += 1; s.sum += Number(e.base_amount) || 0;
  }
  const rank = { after: 0, on: 1, before: 2 };
  return sections.sort((x, y) => rank[x.phase] - rank[y.phase]);
}

/**
 * "625,000 ₫ each" when every non-zero share rounds to the same at-a-glance figure (whole units outside VND);
 * otherwise the list of non-zero shares. `each` is that rounded figure.
 */
export function perPerson(e, B = 'VND') {
  const nz = (e.shares || []).filter((s) => Number(s.computed_base_amount) !== 0);
  if (!nz.length) return { each: null, list: [] };
  const key = (v) => (String(B).toUpperCase() === 'VND' ? glance(v, B) : Math.round(v));
  const first = key(nz[0].computed_base_amount);
  if (nz.length > 1 && nz.every((s) => key(s.computed_base_amount) === first)) return { each: first, list: nz };
  return { each: null, list: nz };
}

// ---------------------------------------------------------------------------------------- FX

/** Default rate for a new entry: base → 1; the trip plan's rate; else none (manual). */
export function fxChoice(currency, base, fx) {
  if (!currency || currency === base) return { rate: 1, source: 'base', date: null };
  const f = (fx || []).find((x) => x.currency === currency);
  if (f && Number(f.rate_to_base) > 0) return { rate: Number(f.rate_to_base), source: 'plan', date: f.as_of || null };
  return { rate: null, source: 'manual', date: null };
}
export function fxWhy(source, date) {
  if (source === 'plan') return date ? `tỷ giá của kế hoạch ngày ${date}` : 'tỷ giá của kế hoạch';
  if (source === 'manual') return 'nhập tay';
  return '';
}

// ---------------------------------------------------------------------------------------- history

/**
 * One History line for a change-log row { entity, action, before, after, label }.
 * opts: { name(personId) → string, fmt(amount, currency) → string, base, linkLabel(type, id) → string }
 * Returns { verb, title, lines: [string], amount: number|null }.
 */
export function describeChange(c, opts) {
  const name = opts.name || ((id) => id);
  const fmt = opts.fmt || ((n, cur) => `${fmtNum(n, cur)} ${cur}`);
  const B = opts.base || 'VND';
  const b = c.before || null;
  const a = c.after || null;
  const x = a || b || {};
  if (c.entity === 'settlement') {
    const line = `${name(x.from_person)} đã trả ${name(x.to_person)} ${fmt(x.amount, x.currency)}`;
    return c.action === 'delete'
      ? { verb: 'đã xóa', title: `khoản thanh toán ${name(x.from_person)} → ${name(x.to_person)}`, lines: [`Không còn tính: ${line}`], amount: x.base_amount }
      : { verb: 'đã ghi nhận', title: line, lines: [`Khoản thanh toán${x.note ? ` · ${x.note}` : ''}`], amount: x.base_amount };
  }
  if (c.entity === 'receipt') {
    return c.action === 'delete'
      ? { verb: 'đã xóa hóa đơn của', title: c.label || '', lines: [], amount: null }
      : { verb: 'đã thêm hóa đơn cho', title: c.label || '', lines: [x.size ? `Ảnh ${x.size < 1024 ? `${x.size} B` : `${Math.round(x.size / 1024)} KB`}` : ''].filter(Boolean), amount: null };
  }
  const title = x.title || c.label || '';
  const amt = (e) => `${fmt(e.amount, e.currency)}${e.currency !== B ? ` (${fmt(e.base_amount, B)})` : ''}`;
  const feeText = (e) => (!e.fee_type || !e.fee_amount ? 'không có' : e.fee_type === 'percent' ? `${fmtNum(e.fee_value)} %${e.fee_shared === false || e.fee_shared === 0 ? ', người trả chịu' : ''}` : `${fmt(e.fee_amount, e.currency)}${e.fee_shared === false || e.fee_shared === 0 ? ', người trả chịu' : ''}`);
  const when = (e) => `${e.spent_on || ''}${e.spent_at ? ' ' + e.spent_at : ''}`;
  const link = (e) => (e.link_type ? (opts.linkLabel ? opts.linkLabel(e.link_type, e.link_id) : `${e.link_type}`) : 'không có');
  if (c.action === 'create' || c.action === 'delete' || c.action === 'restore') {
    const verb = { create: 'đã thêm', delete: 'đã xóa', restore: 'đã khôi phục' }[c.action];
    const parts = [amt(x), METHOD_LABEL[x.split_method] || x.split_method];
    if (x.fee_amount) parts.push(`+ phí ${feeText(x)}`);
    return { verb, title, lines: [parts.join(' · ')], amount: x.base_amount };
  }
  // update: field-level diffs in reference order
  const lines = [];
  const add = (label, f) => { const o = f(b || {}); const n = f(a || {}); if (o !== n) lines.push(`${label}: ${o || 'không có'} → ${n || 'không có'}`); };
  add('Tên', (e) => e.title || '');
  add('Số tiền', (e) => (e.amount === undefined ? '' : amt(e)));
  add('Người trả', (e) => (e.paid_by ? name(e.paid_by) : ''));
  add('Chia', (e) => METHOD_LABEL[e.split_method] || e.split_method || '');
  add('Phí', (e) => feeText(e));
  add('Ngày', when);
  add('Mục kế hoạch', link);
  add('Ghi chú', (e) => e.note || '');
  if (!lines.length) {
    const sb = new Map(((b && b.shares) || []).map((s) => [s.person_id, s.computed_base_amount]));
    for (const s of (a && a.shares) || []) {
      const o = sb.get(s.person_id) || 0;
      if (o !== s.computed_base_amount) lines.push(`Phần của ${name(s.person_id)}: ${fmt(o, B)} → ${fmt(s.computed_base_amount, B)}`);
    }
  }
  if (!lines.length) lines.push('Không có thay đổi nào hiển thị');
  return { verb: 'đã sửa', title, lines, amount: x.base_amount };
}
