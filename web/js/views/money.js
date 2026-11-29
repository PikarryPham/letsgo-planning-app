// Money page: shared expenses (list + balance card), Balances (nets, settle up, settlements) and History.
// Split maths live in ../shared/money.js — the same code the server runs (it is authoritative).
// Offline (AC-MO-15): expense add / edit / delete / restore that cannot reach the server wait in the outbox. They are
// laid over the server list at once with a "Đang chờ gửi" chip (balances recomputed locally with the same maths),
// cannot be edited or deleted while waiting, and are sent in order later; a rejection shows "Chưa lưu: …" once.
import { html, render, md } from '../core/html.js';
import { api, outbox, isQueued } from '../core/api.js';
import { state, canEdit, syncNow, tripPath, personName, personColor } from '../core/store.js';
import { openModal, confirmDialog, icon, toast, emptyState } from '../core/ui.js';
import { money, num, dateLong, dateFull } from '../core/format.js';
import {
  CATEGORIES, CATEGORY_LABEL, METHOD_LABEL, round, decimals, glance, splitExpense, validateExpense, splitStatus,
  groupExpenses, perPerson, fxChoice, fxWhy, describeChange, computeBalances,
} from '../shared/money.js';

export const title = 'Chi tiêu';

const TABS = [['expenses', 'Khoản chi', 'list'], ['balances', 'Số dư', 'money'], ['history', 'Lịch sử', 'clock']];
const GLYPH = { food: '🍜', transport: '🚆', activities: '🎟', shopping: '🛍', lodging: '🏨', flights: '✈', other: '•' };
const TILE = { food: 't-resto', transport: 't-transport', activities: 't-activity', shopping: 't-shopping', lodging: 't-hotel', flights: 't-flight', other: 't-other' };
// weekday + date headings come from dateFull() (format.js)
const SYM = { VND: '₫', USD: '$', EUR: '€', JPY: '¥', CNY: 'CN¥', RUB: '₽', GBP: '£', KRW: '₩', THB: '฿' };

let root = null;
let data = null;      // what the page shows: the server answer + writes still waiting on this device
let server = null;    // the last server answer
let tab = 'expenses';
let tripId = null;

const B = () => state.view.trip.base_currency;
const people = () => state.view.people;
const sym = (c) => SYM[c] || c;
const exact = (n, cur = B()) => money(round(n, cur), cur);
const atGlance = (n) => money(glance(n, B()), B());
const who = (id) => html`<span class="person pc-${personColor(id)}">${personName(id)}</span>`;
const avatar = (id) => html`<span class="avatar pc-${personColor(id)}" aria-hidden="true">${(personName(id) || '?').slice(0, 1).toUpperCase()}</span>`;
const dayHeading = (d) => dateFull(d);
const nowHHMM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** AC-MO-16: a past trip (end_date < today, same rule as Checklist and Purchases) shows no Add, Edit, Delete or Settle. */
const past = () => !!(state.trip && state.trip.end_date && state.trip.end_date < localToday());
const writable = () => canEdit() && !past();
/** Typed amounts use vi-VN: "." groups thousands, "," is the decimal mark ("1.234.567,5"). Display → machine "1234567.5". */
const toMachine = (s) => { const [i, ...d] = String(s ?? '').replace(/[^\d,]/g, '').split(','); return d.length ? `${i}.${d.join('')}` : i; };
const parseAmount = (s) => { const t = toMachine(s); return t === '' ? null : Number(t); };
/** A typed rate: "," is the decimal mark when present (then "." groups thousands); otherwise "." is the decimal mark. */
const parseRate = (s) => { const t = String(s ?? '').replace(/\s/g, ''); return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); };
const stripMarkup = (s) => String(s || '').replace(/\*\*|==|\[\[|\]\]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

/** The trip's main local currency: the most used foreign currency in expenses, else the first plan rate. */
function mainLocal() {
  const fx = state.view.fx || [];
  if (!fx.length) return null;
  const n = new Map();
  for (const e of (data && data.expenses) || []) if (e.currency !== B()) n.set(e.currency, (n.get(e.currency) || 0) + 1);
  const best = [...n.entries()].filter(([c]) => fx.some((f) => f.currency === c)).sort((a, b) => b[1] - a[1])[0];
  return fx.find((f) => f.currency === (best ? best[0] : fx[0].currency));
}
function localEquivalent(baseAmount) {
  const l = mainLocal();
  if (!l || !(l.rate_to_base > 0)) return '';
  return money(round(baseAmount / l.rate_to_base, l.currency), l.currency);
}

export async function mount(el, ctx) {
  root = el;
  tripId = ctx.tripId;
  tab = TABS.some(([t]) => t === ctx.query.get('tab')) ? ctx.query.get('tab') : 'expenses';
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-act="tab"][role="button"]')) { e.preventDefault(); onClick(e); } });
  render(root, html`<div class="page"><p class="empty">Đang tải chi tiêu…</p></div>`);
  await load();
  draw();
  return {
    refresh: async () => { await load(); draw(); },
    unmount() { root = null; },
  };
}

async function load() {
  try {
    server = await api.get(tripPath('/money'));
    data = overlay(server);
  } catch (e) {
    data = null;
    if (root) render(root, html`<div class="page">${emptyState('Không tải được chi tiêu', e.message)}</div>`);
  }
}

// ------------------------------------------------------------------------------------------ offline overlay
const pendingMoney = () => outbox.pending(tripId, 'expense');
const WAIT_LABEL = { create: 'Đang chờ gửi', edit: 'Bản sửa đang chờ gửi', delete: 'Lệnh xóa đang chờ gửi', restore: 'Lệnh khôi phục đang chờ gửi' };

/** Server data + queued expense writes, in queue order. Balances are recomputed with the shared maths when needed. */
function overlay(s) {
  const pend = pendingMoney();
  if (!s || !pend.length) return s;
  let expenses = s.expenses.map((e) => ({ ...e }));
  let deleted = [...(s.deleted || [])];
  for (const p of pend) {
    const m = p.meta;
    if (m.op === 'create') expenses.unshift({ ...m.preview, id: `pending-${p.id}`, _pending: 'create' });
    else if (m.op === 'edit') expenses = expenses.map((e) => (e.id === m.id ? { ...e, ...m.preview, id: e.id, _pending: 'edit' } : e));
    else if (m.op === 'delete') expenses = expenses.map((e) => (e.id === m.id ? { ...e, _pending: 'delete' } : e));
    else if (m.op === 'restore') {
      const before = (s.log || []).find((c) => c.entity === 'expense' && c.action === 'delete' && c.entity_id === m.id && c.before);
      deleted = deleted.filter((d) => d.id !== m.id);
      if (before && !expenses.some((e) => e.id === m.id)) expenses.unshift({ ...before.before, id: m.id, deleted_at: null, _pending: 'restore' });
    }
  }
  const counted = expenses.filter((e) => e._pending !== 'delete');
  const balances = computeBalances({ people: people(), expenses: counted, settlements: s.settlements, base_currency: B() });
  return { ...s, expenses, deleted, balances };
}
const isWaiting = (e) => !!(e && e._pending);
const waitChip = (e) => html`<span class="chip chip-wait mo-wait">${icon('clock')}${WAIT_LABEL[e._pending] || 'Đang chờ gửi'}</span>`;
const redrawPending = () => { data = overlay(server); draw(); };

function setTab(t) {
  tab = t;
  const u = new URL(location.href);
  if (t === 'expenses') u.searchParams.delete('tab'); else u.searchParams.set('tab', t);
  history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  draw();
  window.scrollTo(0, 0);
}

// ------------------------------------------------------------------------------------------ page
function draw() {
  if (!root || !data) return;
  const edit = writable();
  render(root, html`<div class="page money-page">
    <div class="tools"><div class="toolbar mo-toolbar">
      <nav class="seg mo-tabs" aria-label="Các mục chi tiêu">${TABS.map(([id, label, ic]) => html`
        <a href="/app/t/${tripId}/money${id === 'expenses' ? '' : `?tab=${id}`}" data-act="tab" data-tab="${id}" class="mo-tab" ${tab === id ? html`aria-current="page"` : ''}>${icon(ic)}<span>${label}</span></a>`)}</nav>
      <span class="mo-rate small muted">${rateNote()}</span>
      ${edit ? html`<button type="button" class="btn btn-primary mo-add" data-act="add">${icon('plus')}Thêm khoản chi</button>` : ''}
    </div></div>
    ${past() ? html`<p class="notice mo-past">${icon('info')}<span>Chuyến đi đã kết thúc nên phần chi tiêu chỉ xem được.</span></p>` : ''}
    ${tab === 'balances' ? balancesView() : tab === 'history' ? historyView() : expensesView()}
    ${edit && tab !== 'history' ? html`<button type="button" class="btn btn-primary mo-fab" data-act="add">${icon('plus')}Thêm khoản chi</button>` : ''}
  </div>`);
}

function rateNote() {
  const l = mainLocal();
  if (!l) return `Mọi số tiền tính bằng ${B()}`;
  return `1 ${sym(l.currency)} = ${money(l.rate_to_base, B())}, tỷ giá của kế hoạch${l.as_of ? ` ngày ${l.as_of}` : ''}`;
}

// ------------------------------------------------------------------------------------------ expenses tab
function expensesView() {
  const groups = groupExpenses(data.expenses, state.view.trip);
  return html`<div class="mo-grid">
    <aside class="mo-aside">${balanceCard()}</aside>
    <div class="mo-list">${groups.length ? groups.map(section)
      : emptyState('Chưa có khoản chi', writable() ? 'Thêm những khoản ai đó đã trả cho cả nhóm: ứng dụng sẽ tính ai nợ ai.' : 'Chưa ai thêm khoản chi nào.',
        writable() ? html`<button type="button" class="btn btn-primary" data-act="add">${icon('plus')}Thêm khoản chi</button>` : '')}</div>
  </div>`;
}

function balanceCard() {
  const t = data.balances.transfers;
  if (!data.expenses.length && !data.settlements.length) return '';
  const first = t[0];
  return html`<div class="card mo-balance" data-act="tab" data-tab="balances" role="button" tabindex="0" aria-label="Mở số dư">
    <span class="eyebrow">Số dư</span>
    ${first ? html`
      <div class="mo-bal-who">${who(first.from)} <span aria-hidden="true">→</span><span class="sr-only">trả cho</span> ${who(first.to)}</div>
      <div class="mo-bal-amt">${atGlance(first.amount)}</div>
      ${localEquivalent(first.amount) ? html`<div class="small muted">≈ ${localEquivalent(first.amount)}</div>` : ''}
      <div class="small muted">${t.length > 1 ? `Khoản 1/${t.length} để quyết toán xong` : 'Sau khoản này, mọi người đã quyết toán xong'}</div>
      ${writable() ? html`<button type="button" class="btn btn-sm mo-settle-btn" data-act="settle" data-i="0">Quyết toán</button>` : ''}`
    : html`<div class="mo-bal-amt mo-ok">${icon('check')} Đã quyết toán xong</div><div class="small muted">Không ai nợ ai.</div>`}
  </div>`;
}

function section(s) {
  return html`<section class="mo-section" aria-label="${s.label}">
    <header class="mo-sec-head"><h2 class="eyebrow">${s.label}</h2><span class="small muted">${s.count} khoản chi · ${atGlance(s.sum)}</span></header>
    ${s.days.map((d) => html`<div class="mo-day">
      <h3 class="mo-day-head"><span>${dayHeading(d.date)}</span><span class="muted small">${atGlance(d.sum)}</span></h3>
      <div class="list-card">${d.items.map(row)}</div>
    </div>`)}
  </section>`;
}

function feeLine(e) {
  const parts = [];
  if (!e.fee_amount) parts.push('Không phí');
  else parts.push(e.fee_type === 'percent' ? `Phí ${num(e.fee_value, 0, 2)} %` : `Phí ${money(e.fee_amount, e.currency)}`);
  if (e.currency !== B()) parts.push(`1 ${sym(e.currency)} = ${money(e.fx_rate_to_base, B())}`);
  return parts.join(' · ');
}

function ppText(e) {
  const pp = perPerson(e, B());
  if (pp.each !== null) return `${money(pp.each, B())} mỗi người`;
  return pp.list.slice(0, 2).map((s) => `${personName(s.person_id)} ${atGlance(s.computed_base_amount)}`).join(' · ') + (pp.list.length > 2 ? ` · +${pp.list.length - 2}` : '');
}

function row(e) {
  const cat = e.category || 'other';
  return html`<button type="button" class="mo-row ${e._pending ? `is-pending mo-p-${e._pending}` : ''}" data-act="open" data-id="${e.id}" aria-label="${e.title}, ${exact(e.base_amount)}${e._pending ? ` (${WAIT_LABEL[e._pending]})` : ''}">
    <span class="type-tile ${TILE[cat] || 't-other'}" aria-hidden="true">${GLYPH[cat] || '•'}</span>
    <span class="mo-row-main">
      <span class="mo-row-title ellipsis">${e.title}</span>${e._pending ? waitChip(e) : ''}
      <span class="mo-row-sub small muted">Người trả: ${who(e.paid_by)}${e.spent_at ? ` · ${e.spent_at}` : ''}${e.has_receipt ? html` ${icon('receipt')}<span class="sr-only">có hóa đơn</span>` : ''}</span>
      <span class="mo-row-narrow small muted"><span class="chip chip-soft">${METHOD_LABEL[e.split_method]}</span> ${ppText(e)}</span>
    </span>
    <span class="mo-row-split"><span class="chip chip-soft">${METHOD_LABEL[e.split_method]}</span></span>
    <span class="mo-row-link small"><span class="ellipsis ${e.link_label ? '' : 'faint'}">${e.link_label ? html`${icon('link')} ${stripMarkup(e.link_label)}` : 'Chưa liên kết'}</span><span class="faint ellipsis">${feeLine(e)}</span></span>
    <span class="mo-row-amt"><b>${atGlance(e.base_amount)}</b>${e.currency !== B() ? html`<span class="tiny faint">${money(e.amount + (e.fee_amount || 0), e.currency)}</span>` : ''}</span>
    <span class="mo-row-pp small muted">${ppText(e)}</span>
    <span class="mo-row-open" aria-hidden="true">${icon('external')}</span>
  </button>`;
}

// ------------------------------------------------------------------------------------------ detail
function openDetail(id) {
  const e = data.expenses.find((x) => x.id === id);
  if (!e) { toast('Khoản chi này không còn nữa.', { kind: 'warn' }); return; }
  const foreign = e.currency !== B();
  const shareMap = new Map(e.shares.map((s) => [s.person_id, s]));
  const body = html`<div class="mo-detail">
    <div class="mo-eyebrow">${avatar(e.paid_by)} <span>Người trả: ${who(e.paid_by)}</span> <span class="chip chip-soft">${METHOD_LABEL[e.split_method]}</span></div>
    <div class="mo-detail-amt">${exact(e.base_amount)}${foreign ? html` <span class="small muted">${money(e.amount + (e.fee_amount || 0), e.currency)}</span>` : ''}</div>
    <dl class="facts">
      <div><dt>Thời gian</dt><dd>${dateLong(e.spent_on)}${e.spent_at ? ` · ${e.spent_at}` : ''} <span class="faint small">giờ địa phương</span></dd></div>
      <div><dt>Số tiền</dt><dd>${money(e.amount, e.currency)}</dd></div>
      ${e.fee_amount ? html`<div><dt>Phí</dt><dd>${money(e.fee_amount, e.currency)}${e.fee_type === 'percent' ? ` (${num(e.fee_value, 0, 2)} %)` : ''} · ${e.fee_shared ? 'Chia như khoản chi' : 'Người trả tự chịu'}</dd></div>` : ''}
      ${foreign ? html`<div><dt>Tỷ giá</dt><dd>1 ${sym(e.currency)} = ${money(e.fx_rate_to_base, B())} · ${fxWhy(e.fx_source, e.fx_rate_date)}, giữ cố định cho khoản chi này</dd></div>` : ''}
      <div><dt>Mục kế hoạch</dt><dd>${e.link_label ? stripMarkup(e.link_label) : html`<span class="faint">Chưa liên kết</span>`}</dd></div>
      ${e.category ? html`<div><dt>Loại</dt><dd>${CATEGORY_LABEL[e.category] || e.category}</dd></div>` : ''}
    </dl>
    <h3 class="eyebrow">Phần chia</h3>
    <div class="mo-shares">${people().map((p) => {
      const s = shareMap.get(p.id);
      const has = s && s.computed_base_amount !== 0;
      return html`<div class="mo-share-row"><span>${who(p.id)}</span><span class="num">${has ? html`${exact(s.computed_base_amount)}${foreign ? html` <span class="tiny faint">${money(s.computed_amount, e.currency)}</span>` : ''}` : html`<span class="faint">Không có</span>`}</span></div>`;
    })}</div>
    ${e.note ? html`<h3 class="eyebrow">Ghi chú</h3><div class="mo-note">${md(e.note)}</div>` : ''}
    ${isWaiting(e) ? html`<p class="notice notice-warn">${icon('clock')}<span>${WAIT_LABEL[e._pending]}: đã lưu trên trình duyệt này, sẽ gửi theo thứ tự khi có kết nối lại. Bạn có thể sửa hoặc xóa sau khi đã gửi.</span></p>` : ''}
    ${e.has_receipt && e._pending !== 'create' ? html`<h3 class="eyebrow">Hóa đơn</h3><div class="mo-receipt"><img src="/api/trips/${tripId}/expenses/${e.id}/receipt?v=${e.updated_at}-${Date.now()}" alt="Hóa đơn của ${e.title}" loading="lazy"></div>` : ''}
    <p class="tiny faint mo-meta">Thêm bởi ${e.created_by_name || '—'}, ${dateLong(String(e.created_at || '').slice(0, 10))}${e.version > 1 && e.updated_at !== e.created_at ? ` · Sửa bởi ${e.updated_by_name || '—'}, ${dateLong(e.updated_at.slice(0, 10))}` : ''}</p>
    ${writable() && !isWaiting(e) ? html`<div class="form-actions"><button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Xóa</button><button type="button" class="btn btn-primary" data-edit>${icon('edit')}Sửa</button></div>` : ''}
  </div>`;
  openModal({
    title: e.title, body, className: 'mo-modal',
    onMount: (dlg, close) => {
      const img = dlg.querySelector('.mo-receipt img');
      if (img) img.addEventListener('error', () => render(img.parentElement, html`<p class="small muted">Không tải được hóa đơn.</p>`));
      const ed = dlg.querySelector('[data-edit]');
      if (ed) ed.onclick = () => { close(); openSheet(e); };
      const del = dlg.querySelector('[data-del]');
      if (del) del.onclick = async () => {
        if (!(await confirmDialog(`Xóa “${e.title}”? Mọi người sẽ không thấy khoản này nữa; Lịch sử vẫn giữ lại.`, { okLabel: 'Xóa', danger: true }))) return;
        try {
          const r = await api.del(tripPath(`/expenses/${e.id}`), { version: e.version }, {
            queue: { label: `Xóa khoản chi: ${e.title}`, meta: { kind: 'expense', op: 'delete', id: e.id, okStatuses: [404] } },
          });
          close();
          if (isQueued(r)) { toast('Đã xóa trên thiết bị này: đang chờ gửi', { kind: 'warn', action: { label: 'Hoàn tác', run: () => restore(e.id) } }); redrawPending(); return; }
          toast('Đã xóa', { kind: 'ok', action: { label: 'Hoàn tác', run: () => restore(e.id) } });
          await syncNow();
        } catch (err) { failToast(err); if (err.status === 409 || err.status === 404) { close(); await syncNow(); } }
      };
    },
  });
}

async function restore(id) {
  // Undo of a delete that never left this device: forget the delete instead of sending delete + restore.
  const localDelete = pendingMoney().find((p) => p.meta.op === 'delete' && p.meta.id === id);
  if (localDelete) { outbox.remove(localDelete.id); toast('Đã khôi phục', { kind: 'ok' }); redrawPending(); return; }
  try {
    const r = await api.post(tripPath(`/expenses/${id}/restore`), {}, { queue: { label: 'Khôi phục khoản chi', meta: { kind: 'expense', op: 'restore', id } } });
    if (isQueued(r)) { toast('Đã khôi phục trên thiết bị này: đang chờ gửi', { kind: 'warn' }); redrawPending(); return; }
    toast('Đã khôi phục', { kind: 'ok' });
    await syncNow();
  } catch (e) { failToast(e); }
}

function failToast(e) {
  const msg = e.status === 0 ? 'Bạn đang ngoại tuyến: chưa có gì được lưu. Hãy thử lại khi có mạng.'
    : e.status === 409 ? 'Người khác vừa sửa mục này. Trang đang hiển thị phiên bản của họ.' : e.message;
  toast(msg, { kind: e.status === 409 ? 'warn' : 'error', timeout: 6000 });
}

// ------------------------------------------------------------------------------------------ add / edit sheet
function openSheet(existing = null) {
  const base = B();
  const ids = people().map((p) => p.id);
  if (!ids.length) { toast('Hãy thêm người đi của chuyến đi trước (Cài đặt).', { kind: 'warn' }); return; }
  const fx = state.view.fx || [];
  const me = state.view.me && ids.includes(state.view.me.person_id) ? state.view.me.person_id : ids[0];
  const trip = state.view.trip;
  const today = localToday();
  const onTrip = trip.start_date && trip.end_date && today >= trip.start_date && today <= trip.end_date;
  const currencies = [...new Set([base, ...(mainLocal() ? [mainLocal().currency] : []), ...fx.map((f) => f.currency), ...(existing ? [existing.currency] : [])])];
  let f;
  if (existing) {
    const sh = new Map(existing.shares.map((s) => [s.person_id, s]));
    f = {
      currency: existing.currency, amount: fmtTyped(existing.amount), rate: existing.fx_rate_to_base, fx_source: existing.fx_source, fx_rate_date: existing.fx_rate_date,
      category: existing.category, title: existing.title, paid_by: existing.paid_by, method: existing.split_method,
      more: ['ratio', 'exact', 'percentage'].includes(existing.split_method),
      inputs: Object.fromEntries(ids.map((id) => { const s = sh.get(id); return [id, { included: s ? !!s.included : false, value: s && s.weight_or_value !== null && s.weight_or_value !== undefined ? String(s.weight_or_value) : '' }]; })),
      fee: existing.fee_type ? { type: existing.fee_type, value: String(existing.fee_value ?? ''), shared: existing.fee_shared !== false } : null,
      spent_on: existing.spent_on, spent_at: existing.spent_at || '', link: existing.link_type ? `${existing.link_type}:${existing.link_id}` : '',
      note: existing.note || '', receipt: { existing: !!existing.has_receipt, blob: null, url: null, remove: false, busy: false },
    };
  } else {
    const cur = onTrip && mainLocal() ? mainLocal().currency : base;
    const ch = fxChoice(cur, base, fx);
    f = {
      currency: cur, amount: '', rate: ch.rate, fx_source: ch.source, fx_rate_date: ch.date, category: null, title: '', paid_by: me, method: 'equal', more: false,
      inputs: Object.fromEntries(ids.map((id) => [id, { included: id === me, value: '' }])),
      fee: null, spent_on: today, spent_at: nowHHMM(), link: '', note: '', receipt: { existing: false, blob: null, url: null, remove: false, busy: false },
    };
  }
  let linkOptions = null;
  const bust = Date.now();
  let dlg = null;
  let closeFn = null;

  const input = () => ({
    amount: parseAmount(f.amount), title: f.title, currency: f.currency, base_currency: base, rate: f.currency === base ? 1 : f.rate,
    method: f.method, paid_by: f.paid_by, people: ids,
    shares: ids.map((id) => ({ person_id: id, included: !!f.inputs[id].included, value: f.inputs[id].value === '' ? null : Number(f.inputs[id].value) })),
    fee_type: f.fee ? f.fee.type : null, fee_value: f.fee ? (f.fee.value === '' ? null : Number(f.fee.value)) : null, fee_shared: f.fee ? f.fee.shared : true,
    spent_on: f.spent_on, spent_at: f.spent_at || null,
  });

  const draw = () => {
    const form = dlg.querySelector('form');
    const active = document.activeElement;
    const focusKey = active && active.dataset ? (active.dataset.focus || '') : '';
    render(form, sheetBody());
    fillLinks();
    live();
    if (focusKey) { const el = form.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`); if (el) el.focus(); }
  };

  const sheetBody = () => {
    const foreign = f.currency !== base;
    const manyPeople = ids.length > 4;
    const valued = ['ratio', 'exact', 'percentage'].includes(f.method);
    return html`<div class="mo-sheet-body">
      <div class="mo-cur">
        <div class="seg" role="group" aria-label="Tiền tệ">${currencies.map((c) => html`<button type="button" data-act="cur" data-val="${c}" data-focus="cur-${c}" aria-pressed="${f.currency === c}">${sym(c)}<span class="sr-only"> ${c}</span></button>`)}</div>
        <label class="mo-amount-wrap"><span class="sr-only">Số tiền bằng ${f.currency}</span><input class="mo-amount" name="amount" data-k="amount" inputmode="${decimals(f.currency) ? 'decimal' : 'numeric'}" autocomplete="off" placeholder="0" value="${f.amount}" aria-describedby="mo-conv"><span class="mo-amount-cur">${f.currency}</span></label>
        <p class="small muted" id="mo-conv" data-part="conv"></p>
        ${foreign ? html`<label class="mo-rate-line small">1 ${sym(f.currency)} = <input name="fx_rate_to_base" data-k="rate" inputmode="decimal" value="${f.rate ?? ''}" aria-label="Tỷ giá: ${base} cho 1 ${f.currency}"> ${base} <span>· <span data-part="why">${fxWhy(f.fx_source, f.fx_rate_date)}</span>, giữ cố định cho khoản chi này</span></label>` : ''}
      </div>
      <fieldset><legend>Tên khoản chi</legend>
        <div class="mo-tiles" role="group" aria-label="Loại">${CATEGORIES.map((c) => html`<button type="button" class="mo-tile" data-act="cat" data-val="${c}" data-focus="cat-${c}" aria-pressed="${f.category === c}"><span class="type-tile ${TILE[c]}" aria-hidden="true">${GLYPH[c]}</span><span>${CATEGORY_LABEL[c]}</span></button>`)}</div>
        <input name="title" data-k="title" maxlength="200" placeholder="Chi cho việc gì? Ví dụ: Ăn tối ở chợ" value="${f.title}" aria-label="Tên khoản chi">
      </fieldset>
      <fieldset><legend>Người trả</legend>
        ${manyPeople ? html`<select name="paid_by" data-k="paid_by" aria-label="Người trả">${people().map((p) => html`<option value="${p.id}" ${p.id === f.paid_by ? 'selected' : ''}>${p.name}</option>`)}</select>`
          : html`<div class="seg" role="group" aria-label="Người trả">${people().map((p) => html`<button type="button" class="pc-${p.color}" data-act="payer" data-val="${p.id}" data-focus="payer-${p.id}" aria-pressed="${f.paid_by === p.id}"><span class="dot"></span> ${p.name}</button>`)}</div>`}
      </fieldset>
      <fieldset><legend>Chia</legend>
        <div class="seg" role="group" aria-label="Cách chia">
          ${['equal', 'personal', 'treating'].map((m) => html`<button type="button" data-act="method" data-val="${m}" data-focus="m-${m}" aria-pressed="${f.method === m}">${METHOD_LABEL[m]}</button>`)}
          <button type="button" data-act="more" data-focus="m-more" aria-pressed="${valued}" aria-expanded="${f.more}">Thêm ▾</button>
        </div>
        ${f.more ? html`<div class="mo-more" role="radiogroup" aria-label="Cách chia khác">${[['ratio', METHOD_LABEL.ratio, 'Ví dụ A 2, B 1'], ['exact', METHOD_LABEL.exact, 'Nhập phần của từng người'], ['percentage', METHOD_LABEL.percentage, 'Ví dụ 60 và 40']].map(([m, l, h]) => html`
          <label class="check"><input type="radio" name="more" data-act="method" data-val="${m}" data-focus="r-${m}" ${f.method === m ? 'checked' : ''}> <b>${l}</b> <span class="small muted">${h}</span></label>`)}</div>` : ''}
        ${f.method === 'personal' ? html`<div class="mo-people">${people().map((p) => html`<label class="check mo-tick"><input type="checkbox" data-k="included" data-pid="${p.id}" data-focus="tick-${p.id}" ${f.inputs[p.id].included ? 'checked' : ''}> ${who(p.id)}</label>`)}</div>` : ''}
        ${valued ? html`<div class="mo-people">${people().map((p) => html`<label class="mo-pp-input"><span>${who(p.id)}</span><input data-k="value" data-pid="${p.id}" data-focus="v-${p.id}" inputmode="decimal" value="${f.inputs[p.id].value}" aria-label="${p.name}: ${f.method === 'ratio' ? 'số phần' : f.method === 'exact' ? `số tiền bằng ${f.currency}` : 'phần trăm'}"><span class="faint small">${f.method === 'ratio' ? '×' : f.method === 'exact' ? sym(f.currency) : '%'}</span></label>`)}</div>` : ''}
        <p class="small" data-part="status" aria-live="polite"></p>
        <p class="small mo-preview" data-part="preview" aria-live="polite"></p>
      </fieldset>
      ${f.fee ? html`<fieldset><legend>Phí</legend>
        <div class="mo-fee-row">
          <div class="seg" role="group" aria-label="Loại phí"><button type="button" data-act="fee-type" data-val="percent" data-focus="ft-p" aria-pressed="${f.fee.type === 'percent'}">%</button><button type="button" data-act="fee-type" data-val="absolute" data-focus="ft-a" aria-pressed="${f.fee.type === 'absolute'}">${sym(f.currency)}</button></div>
          <input name="fee_value" data-k="fee" inputmode="decimal" value="${f.fee.value}" aria-label="Phí ${f.fee.type === 'percent' ? 'theo phần trăm' : `bằng ${f.currency}`}" class="mo-fee-input">
          <div class="seg" role="group" aria-label="Ai chịu phí"><button type="button" data-act="fee-shared" data-val="1" data-focus="fs-1" aria-pressed="${f.fee.shared}">Chia chung</button><button type="button" data-act="fee-shared" data-val="0" data-focus="fs-0" aria-pressed="${!f.fee.shared}">Người trả</button></div>
          <button type="button" class="btn-link" data-act="fee-remove">Bỏ</button>
        </div>
        <span class="field-hint">${f.fee.shared ? 'Chia như khoản chi' : 'Người trả tự chịu'}</span>
      </fieldset>` : html`<button type="button" class="btn-link mo-fee-add" data-act="fee-add" data-focus="fee-add">${icon('plus')} Thêm phí</button>`}
      <fieldset><legend>Thời gian</legend>
        <div class="mo-when"><input type="date" name="spent_on" data-k="spent_on" value="${f.spent_on}" aria-label="Ngày"><input type="time" name="spent_at" data-k="spent_at" value="${f.spent_at}" aria-label="Giờ"></div>
        <span class="field-hint">Giờ địa phương nơi trả tiền</span>
      </fieldset>
      <label class="field"><span class="field-label">Mục kế hoạch</span>
        <select name="link_id" data-k="link" data-part="link" aria-describedby="mo-link-hint"></select>
        <span class="field-hint" id="mo-link-hint">Chỉ chọn khi khoản chi này trả trọn một mục kế hoạch; khi đó khoản chi được tính thay cho mục đó. Một phương án chỗ ở gồm mọi đêm của kỳ lưu trú.</span></label>
      <label class="field"><span class="field-label">Ghi chú</span><textarea name="note" data-k="note" maxlength="2000" rows="2" placeholder="Tùy chọn">${f.note}</textarea></label>
      <div class="field"><span class="field-label">Hóa đơn</span>
        <div class="mo-receipt-row">
          ${f.receipt.url ? html`<img class="mo-thumb" src="${f.receipt.url}" alt="Ảnh hóa đơn mới">`
            : f.receipt.existing && !f.receipt.remove && existing ? html`<img class="mo-thumb" src="/api/trips/${tripId}/expenses/${existing.id}/receipt?v=${bust}" alt="Hóa đơn hiện tại">` : ''}
          <label class="btn btn-sm" data-focus="rc-add">📷 ${f.receipt.url || (f.receipt.existing && !f.receipt.remove) ? 'Thay ảnh' : 'Thêm ảnh'}<input type="file" accept="image/*" data-k="receipt" class="sr-only"></label>
          ${f.receipt.url || (f.receipt.existing && !f.receipt.remove) ? html`<button type="button" class="btn-link" data-act="receipt-remove">Bỏ</button>` : ''}
          ${f.receipt.busy ? html`<span class="small muted">Đang nén…</span>` : ''}
        </div>
        <span class="field-hint">Hãy che số thẻ nếu có. Mọi người trong chuyến đi đều xem được hóa đơn.</span>
      </div>
    </div>
    <div class="mo-sheet-foot">
      <p class="form-error" data-part="error" role="alert" hidden></p>
      <button type="submit" class="btn btn-primary btn-block" ${f.receipt.busy ? 'disabled' : ''}>${existing ? 'Lưu thay đổi' : 'Lưu'}</button>
      <p class="tiny faint">Lưu được cả khi ngoại tuyến; hóa đơn cần có mạng và được tải lên sau khi lưu khoản chi.</p>
    </div>`;
  };

  const fillLinks = () => {
    const sel = dlg.querySelector('[data-part="link"]');
    if (!sel) return;
    const groups = linkOptions || [];
    const known = groups.some((g) => g.options.some((o) => o.value === f.link));
    const currentLabel = existing && existing.link_label ? stripMarkup(existing.link_label) : 'Mục đã liên kết';
    render(sel, html`<option value="">Chưa liên kết</option>
      ${f.link && !known ? html`<option value="${f.link}" selected>${linkOptions ? currentLabel : `${currentLabel} (đang tải…)`}</option>` : ''}
      ${groups.map((g) => html`<optgroup label="${g.label}">${g.options.map((o) => html`<option value="${o.value}" ${o.value === f.link ? 'selected' : ''}>${o.label}</option>`)}</optgroup>`)}`);
  };

  const live = () => {
    const q = (p) => dlg.querySelector(`[data-part="${p}"]`);
    const inp = input();
    const r = inp.amount > 0 && (f.currency === base || f.rate > 0) ? splitExpense(inp) : null;
    const conv = q('conv');
    if (conv) render(conv, f.currency !== base ? (r && r.ok ? html`<b>${exact(r.base_amount)}</b>${r.fee_amount ? ' kèm phí' : ''}` : f.rate > 0 ? '' : html`<span class="mo-warn">Kế hoạch chưa có tỷ giá ${f.currency}: hãy nhập tỷ giá</span>`) : (r && r.ok && r.fee_amount ? html`<b>${exact(r.base_amount)}</b> kèm phí` : ''));
    const why = q('why');
    if (why) why.textContent = fxWhy(f.fx_source, f.fx_rate_date);
    const st = q('status');
    if (st) {
      const s = splitStatus(f.method, inp.amount, ids.map((id) => f.inputs[id].value), f.currency);
      st.textContent = s.text;
      st.className = `small ${s.ok ? 'muted' : 'mo-warn'}`;
    }
    const pv = q('preview');
    if (pv) {
      if (!r) render(pv, '');
      else if (!r.ok) render(pv, html`<span class="mo-warn">${r.message}</span>`);
      else {
        const nz = r.shares.filter((s) => s.computed_amount !== 0);
        const allSame = f.method === 'equal' && !r.fee_amount && nz.length > 1;
        render(pv, allSame ? html`Mỗi người ${exact(nz[nz.length - 1].computed_base_amount)}` : html`${nz.map((s, i) => html`${i ? ' · ' : ''}${who(s.person_id)} ${exact(s.computed_base_amount)}`)}`);
      }
    }
  };

  const showError = (message, field) => {
    const box = dlg.querySelector('[data-part="error"]');
    box.hidden = !message;
    box.textContent = message || '';
    dlg.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
    const map = { amount: 'amount', title: 'title', fx_rate_to_base: 'fx_rate_to_base', fee_value: 'fee_value', spent_on: 'spent_on', spent_at: 'spent_at', link_id: 'link_id', note: 'note' };
    const el = field && map[field] ? dlg.querySelector(`[name="${map[field]}"]`) : null;
    if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); }
  };

  const onInput = (ev) => {
    const t = ev.target;
    const k = t.dataset.k;
    if (!k) return;
    if (k === 'amount') {
      const allowDot = decimals(f.currency) > 0;
      let raw = allowDot ? toMachine(t.value) : t.value.replace(/\D/g, '');
      if (allowDot) { const [i, ...rest] = raw.split('.'); raw = rest.length ? `${i}.${rest.join('').slice(0, 2)}` : i; }
      raw = raw.replace(/^0+(?=\d)/, '').slice(0, 18);
      f.amount = fmtTyped(raw);
      if (t.value !== f.amount) t.value = f.amount;
    } else if (k === 'rate') { f.rate = t.value === '' ? null : parseRate(t.value); f.fx_source = 'manual'; f.fx_rate_date = null; }
    else if (k === 'title') f.title = t.value;
    else if (k === 'paid_by') { f.paid_by = t.value; }
    else if (k === 'included') f.inputs[t.dataset.pid].included = t.checked;
    else if (k === 'value') f.inputs[t.dataset.pid].value = t.value.replace(/,/g, '.').replace(/[^\d.]/g, '');
    else if (k === 'fee') f.fee.value = t.value.replace(/,/g, '.').replace(/[^\d.]/g, '');
    else if (k === 'spent_on') f.spent_on = t.value;
    else if (k === 'spent_at') f.spent_at = t.value;
    else if (k === 'link') f.link = t.value;
    else if (k === 'note') f.note = t.value;
    else return;
    live();
  };

  const onClickSheet = (ev) => {
    const b = ev.target.closest('[data-act]');
    if (!b || !dlg.contains(b)) return;
    const act = b.dataset.act;
    const v = b.dataset.val;
    if (act === 'cur') {
      if (v === f.currency) return;
      f.currency = v;
      if (existing && v === existing.currency) { f.rate = existing.fx_rate_to_base; f.fx_source = existing.fx_source; f.fx_rate_date = existing.fx_rate_date; }
      else { const ch = fxChoice(v, base, fx); f.rate = ch.rate; f.fx_source = ch.source; f.fx_rate_date = ch.date; }
      if (!decimals(v)) f.amount = fmtTyped(toMachine(f.amount).split('.')[0]);
    } else if (act === 'cat') {
      const labels = Object.values(CATEGORY_LABEL);
      f.category = f.category === v ? null : v;
      if (f.category && (!f.title.trim() || labels.includes(f.title.trim()))) f.title = CATEGORY_LABEL[v];
    } else if (act === 'payer') {
      f.paid_by = v;
      if (f.method === 'personal' && !ids.some((id) => f.inputs[id].included)) f.inputs[v].included = true;
    } else if (act === 'method') {
      const prev = f.method;
      f.method = v;
      if (v === 'personal' && !ids.some((id) => f.inputs[id].included)) f.inputs[f.paid_by].included = true;
      if ((v === 'exact' || v === 'percentage') && prev !== v) for (const id of ids) if (f.inputs[id].value === '1') f.inputs[id].value = '';
      if (v === 'ratio' && prev !== 'ratio') for (const id of ids) if (f.inputs[id].value === '') f.inputs[id].value = '1';
      if (!['ratio', 'exact', 'percentage'].includes(v)) f.more = false;
    } else if (act === 'more') {
      f.more = !f.more;
      if (f.more && !['ratio', 'exact', 'percentage'].includes(f.method)) { f.method = 'ratio'; for (const id of ids) if (f.inputs[id].value === '') f.inputs[id].value = '1'; }
    } else if (act === 'fee-add') f.fee = { type: 'percent', value: '', shared: true };
    else if (act === 'fee-remove') f.fee = null;
    else if (act === 'fee-type') f.fee.type = v;
    else if (act === 'fee-shared') f.fee.shared = v === '1';
    else if (act === 'receipt-remove') {
      if (f.receipt.url) { URL.revokeObjectURL(f.receipt.url); f.receipt.url = null; f.receipt.blob = null; } else f.receipt.remove = true;
    } else return;
    draw();
    if (act === 'fee-add') { const el = dlg.querySelector('[name="fee_value"]'); if (el) el.focus(); }
  };

  const onFile = async (ev) => {
    const t = ev.target;
    if (t.dataset.k !== 'receipt' || !t.files || !t.files[0]) return;
    f.receipt.busy = true; draw();
    try {
      const blob = await compressImage(t.files[0]);
      if (f.receipt.url) URL.revokeObjectURL(f.receipt.url);
      f.receipt.blob = blob; f.receipt.url = URL.createObjectURL(blob); f.receipt.remove = false;
    } catch (e) { toast(e.message, { kind: 'error', timeout: 7000 }); }
    f.receipt.busy = false;
    if (dlg.open) draw();
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    const inp = input();
    const v = validateExpense(inp);
    if (!v.ok) { showError(v.message, v.field); return; }
    showError('');
    const [linkType, linkId] = f.link ? f.link.split(':') : [null, null];
    const body = {
      title: f.title.trim(), note: f.note.trim() || null, category: f.category, amount: inp.amount, currency: f.currency,
      fx_source: f.currency === base ? 'base' : f.fx_source === 'manual' ? 'manual' : 'plan',
      fx_rate_to_base: f.currency === base ? 1 : f.rate, fee_type: inp.fee_type, fee_value: inp.fee_value, fee_shared: inp.fee_shared,
      paid_by: f.paid_by, split_method: f.method, shares: inp.shares, spent_on: f.spent_on, spent_at: f.spent_at || null,
      link_type: linkType, link_id: linkId,
    };
    const btn = dlg.querySelector('[type=submit]');
    btn.disabled = true;
    const linkSel = dlg.querySelector('[data-part="link"]');
    const linkLabel = !f.link ? null : existing && existing.link_type && `${existing.link_type}:${existing.link_id}` === f.link ? existing.link_label
      : (linkSel && linkSel.selectedOptions[0] ? linkSel.selectedOptions[0].textContent : null);
    const nowIso = new Date().toISOString();
    const preview = {
      ...body, fx_rate_date: f.currency === base ? null : f.fx_rate_date, base_amount: v.base_amount, fee_amount: v.fee_amount, shares: v.shares,
      link_label: linkLabel, has_receipt: existing ? !!existing.has_receipt : false, version: existing ? existing.version : 1,
      created_at: existing ? existing.created_at : nowIso, updated_at: nowIso,
      created_by_name: existing ? existing.created_by_name : (state.user && state.user.display_name) || null,
    };
    const queue = { label: `${existing ? 'Sửa' : 'Thêm'} khoản chi: ${body.title}`, meta: { kind: 'expense', op: existing ? 'edit' : 'create', id: existing ? existing.id : null, preview } };
    let saved;
    try {
      const r = existing
        ? await api.patch(tripPath(`/expenses/${existing.id}`), { ...body, version: existing.version }, { queue })
        : await api.post(tripPath('/expenses'), body, { queue });
      if (isQueued(r)) {
        closeFn();
        if (f.receipt.blob || f.receipt.remove) toast('Đã lưu trên thiết bị này, đang chờ gửi. Ảnh hóa đơn cần có mạng: hãy thêm sau khi khoản chi đã được gửi.', { kind: 'warn', timeout: 9000 });
        else toast('Đã lưu trên thiết bị này: đang chờ gửi', { kind: 'warn' });
        redrawPending();
        return;
      }
      saved = r.expense;
    } catch (e) {
      btn.disabled = false;
      if (e.status === 409) {
        closeFn();
        toast('Người khác vừa sửa khoản chi này trong lúc bạn đang sửa. Đây là phiên bản của họ: hãy áp dụng lại thay đổi của bạn.', { kind: 'warn', timeout: 8000 });
        await syncNow();
        const fresh = data && data.expenses.find((x) => x.id === existing.id);
        if (fresh) openSheet(fresh);
        return;
      }
      const field = e.fields && Object.keys(e.fields)[0];
      showError(e.status === 0 ? 'Bạn đang ngoại tuyến: khoản chi chưa được lưu. Hãy thử lại khi có mạng.' : (field && e.fields[field]) || e.message, field);
      return;
    }
    let receiptError = null;
    try {
      if (f.receipt.blob) await api.post(tripPath(`/expenses/${saved.id}/receipt`), { mime: 'image/jpeg', b64: await blobToBase64(f.receipt.blob) });
      else if (f.receipt.remove && existing && existing.has_receipt) await api.del(tripPath(`/expenses/${saved.id}/receipt`));
    } catch (e) { receiptError = e.message; }
    closeFn();
    if (receiptError) toast(`Đã lưu, nhưng hóa đơn chưa lưu được: ${receiptError}`, { kind: 'warn', timeout: 8000 });
    else toast('Đã lưu', { kind: 'ok' });
    await syncNow();
  };

  const m = openModal({
    title: existing ? 'Sửa khoản chi' : 'Thêm khoản chi', body: html`<form class="mo-sheet" novalidate></form>`, className: 'mo-modal mo-sheet-modal',
    onMount: (el, close) => {
      dlg = el; closeFn = close;
      const form = el.querySelector('form');
      form.addEventListener('input', onInput);
      form.addEventListener('change', (ev) => { if (ev.target.dataset.k === 'receipt') onFile(ev); else if (ev.target.type === 'radio') onClickSheet(ev); else onInput(ev); });
      form.addEventListener('click', (ev) => { if (ev.target.type !== 'radio') onClickSheet(ev); });
      form.addEventListener('submit', onSubmit);
    },
    onClose: () => { if (f.receipt.url) URL.revokeObjectURL(f.receipt.url); },
  });
  dlg = m.el;
  draw();
  const first = dlg.querySelector(existing ? '[name="title"]' : '[name="amount"]');
  if (first) first.focus();
  loadLinkOptions().then((g) => { linkOptions = g; if (dlg.open) fillLinks(); });
}

/** vi-VN separators while typing: machine "1234567.5" → "1.234.567,5". */
function fmtTyped(v) {
  const s = String(v ?? '');
  if (s === '' || s === 'null') return '';
  const [i, d] = s.split('.');
  const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return d !== undefined ? `${int},${d}` : int;
}

/** Plan-row picker: checklist (Preparation), timeline days, stay options, purchases. Missing modules → skipped. */
async function loadLinkOptions() {
  const get = (p) => api.get(tripPath(p)).catch(() => null);
  const [tl, stays, chk, pur] = await Promise.all([get('/timeline'), get('/stays'), get('/checklist'), get('/purchases')]);
  const groups = [];
  const B0 = B();
  if (chk && Array.isArray(chk.items) && chk.items.length) {
    groups.push({ label: 'Chuẩn bị', options: chk.items.map((c) => ({ value: `checklist:${c.id}`, label: `${stripMarkup(c.title)}${c.price ? ` · ${money(c.price, B0)}` : ''}` })) });
  }
  if (tl && Array.isArray(tl.days)) {
    for (const d of tl.days) {
      const items = (d.items || []).filter((it) => Number(it.price_pp) > 0 || Number(it.est_amount) > 0 || it.booked);
      if (items.length) groups.push({ label: `${dayHeading(d.date)}${d.city ? ` · ${d.city}` : ''}`, options: items.map((it) => ({ value: `item:${it.id}`, label: `${stripMarkup(it.short_title || it.title)}${it.price_pp ? ` · ${money(it.price_pp, B0)} /người` : ''}` })) });
    }
  }
  if (stays && Array.isArray(stays.sections)) {
    const opts = [];
    for (const s of stays.sections) {
      for (const o of s.options || []) {
        if (o.status === 'rejected') continue;
        const nights = o.nights || (s.check_in && s.check_out ? Math.round((Date.parse(s.check_out) - Date.parse(s.check_in)) / 864e5) : null);
        opts.push({ value: `stay_option:${o.id}`, label: `${o.name} · ${s.city}${nights ? ` · ${nights} đêm` : ''}${o.status === 'chosen' ? ' ✓' : ''}` });
      }
    }
    if (opts.length) groups.push({ label: 'Chỗ ở', options: opts });
  }
  if (pur && Array.isArray(pur.items) && pur.items.length) {
    groups.push({ label: 'Mua trước', options: pur.items.map((p) => ({ value: `purchase:${p.id}`, label: `${stripMarkup(p.title)}${p.amount ? ` · ${money(p.amount, B0)}` : ''}` })) });
  }
  return groups;
}

/** Re-encode on a white canvas (strips EXIF/GPS), long side ≤ 1600 px, JPEG ≤ 400 KB. */
async function compressImage(file) {
  if (!/^image\//.test(file.type)) throw new Error('Hãy chọn một ảnh (JPEG, PNG hoặc WebP).');
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('Không đọc được ảnh này. Hãy thử ảnh khác.'); }
  const scale = Math.min(1, 1600 / Math.max(src.width, src.height));
  const w = Math.max(1, Math.round(src.width * scale));
  const h = Math.max(1, Math.round(src.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.drawImage(src, 0, 0, w, h);
  if (src.close) src.close();
  for (const q of [0.85, 0.78, 0.7, 0.62, 0.54, 0.46, 0.38, 0.3]) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q));
    if (blob && blob.size <= 400 * 1024) return blob;
  }
  throw new Error('Ảnh này vẫn lớn hơn 400 KB dù đã nén: hãy cắt gọn hơn rồi thử lại.');
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(new Error('Không đọc được ảnh.'));
    r.readAsDataURL(blob);
  });
}

// ------------------------------------------------------------------------------------------ balances tab
function balancesView() {
  const bal = data.balances;
  const t = bal.transfers;
  const ppl = people();
  const byId = new Map(bal.people.map((p) => [p.person_id, p]));
  const counts = Object.entries(bal.counts || {}).map(([k, n]) => `${n} ${METHOD_LABEL[k] || k}`).join(', ');
  const signed = (n) => (n === 0 ? exact(0) : money(round(n, B()), B(), { sign: true }));
  const edit = writable();
  return html`<div class="mo-bal-grid">
    <div class="mo-bal-main">
      ${t.length ? t.map((x, i) => html`<div class="card mo-settle ${i ? '' : 'mo-settle-main'}">
        <span class="eyebrow">${i ? 'Và' : 'Để quyết toán xong'}</span>
        <div class="mo-bal-who">${who(x.from)} <span aria-hidden="true">→</span><span class="sr-only">trả cho</span> ${who(x.to)}</div>
        <div class="mo-bal-amt">${exact(x.amount)}</div>
        ${localEquivalent(x.amount) ? html`<div class="small muted">≈ ${localEquivalent(x.amount)}</div>` : ''}
        <p class="tiny faint">Chỉ ghi nhận thanh toán, không chuyển tiền</p>
        ${edit ? html`<button type="button" class="btn ${i ? '' : 'btn-primary'} btn-sm" data-act="settle" data-i="${i}">Quyết toán</button>` : ''}
      </div>`) : html`<div class="card mo-settle"><span class="eyebrow">Số dư</span><div class="mo-bal-amt mo-ok">${icon('check')} Mọi người đã quyết toán xong</div><p class="small muted">${data.expenses.length ? 'Hiện không ai nợ ai.' : 'Thêm khoản chi để xem ai nợ ai.'}</p></div>`}
      <h2 class="mo-h2">Số dư của từng người</h2>
      <div class="mo-net-scroll"><table class="table mo-net">
        <thead><tr><th scope="col"><span class="sr-only">Chỉ số</span></th>${ppl.map((p) => html`<th scope="col" class="num">${who(p.id)}</th>`)}</tr></thead>
        <tbody>
          <tr class="mo-net-row"><th scope="row">Số dư</th>${ppl.map((p) => { const r = byId.get(p.id) || { net: 0, status: 'settled' }; return html`<td class="num"><b class="${r.status === 'owes' ? 'mo-neg' : r.status === 'owed' ? 'mo-pos' : ''}">${signed(r.net)}</b><span class="tiny faint mo-status">${r.status === 'owed' ? 'được nhận' : r.status === 'owes' ? 'còn nợ' : 'đã xong'}</span></td>`; })}</tr>
          <tr><th scope="row">Đã trả cho nhóm</th>${ppl.map((p) => html`<td class="num">${exact((byId.get(p.id) || {}).paid || 0)}</td>`)}</tr>
          <tr><th scope="row">Phần phải chịu</th>${ppl.map((p) => html`<td class="num">${signed(-((byId.get(p.id) || {}).share || 0))}</td>`)}</tr>
          <tr><th scope="row">Đã thanh toán</th>${ppl.map((p) => html`<td class="num">${signed((byId.get(p.id) || {}).settled || 0)}</td>`)}</tr>
        </tbody></table></div>
      <p class="tiny faint">Chính xác đến ${decimals(B()) ? 'xu' : `từng ${B()}`}. ${bal.expense_count} khoản chi${counts ? `: ${counts}` : ''}.</p>
    </div>
    <aside class="mo-setts">
      <div class="mo-setts-head"><h2 class="mo-h2">Khoản thanh toán <span class="faint">${data.settlements.length}</span></h2>${edit && ppl.length > 1 ? html`<button type="button" class="btn btn-sm" data-act="settle">${icon('plus')}Ghi nhận thanh toán</button>` : ''}</div>
      ${data.settlements.length ? html`<div class="list-card">${data.settlements.map((s) => html`<div class="mo-sett-row">
        ${avatar(s.from_person)}
        <div class="grow"><div>${who(s.from_person)} đã trả ${who(s.to_person)}</div><div class="small muted">${dateLong(s.settled_on)}${s.note ? ` · ${s.note}` : ''}</div></div>
        <div class="num"><b>${exact(s.base_amount)}</b>${s.currency !== B() ? html`<div class="tiny faint">${money(s.amount, s.currency)}</div>` : ''}</div>
        ${edit ? html`<button type="button" class="icon-btn" data-act="del-settlement" data-id="${s.id}" aria-label="Xóa khoản thanh toán ${personName(s.from_person)} cho ${personName(s.to_person)}">${icon('trash')}</button>` : ''}
      </div>`)}</div>` : html`<p class="small muted mo-empty-small">Chưa ghi nhận khoản thanh toán nào.</p>`}
    </aside>
  </div>`;
}

function openSettle(prefill = {}) {
  const base = B();
  const ppl = people();
  const fx = state.view.fx || [];
  const transfers = data.balances.transfers;
  const first = prefill.from ? prefill : transfers[0] || { from: ppl[0].id, to: (ppl[1] || ppl[0]).id, amount: null };
  const f = { from: first.from, to: first.to, currency: base, amount: first.amount ? fmtTyped(String(first.amount)) : '', rate: 1, source: 'base', note: '', settled_on: localToday() };
  const debt = () => { const t = transfers.find((x) => x.from === f.from && x.to === f.to); return t ? t.amount : null; };
  let dlg; let closeFn;
  const hint = () => {
    const d = debt();
    const amt = parseAmount(f.amount);
    const baseAmt = amt > 0 && f.rate > 0 ? round(amt * f.rate, base) : null;
    const conv = f.currency !== base && baseAmt !== null ? `${exact(baseAmt)} · ` : '';
    if (d === null) return `${conv}Hiện hai người này không nợ nhau.`;
    return `${conv}${baseAmt !== null && Math.abs(baseAmt - d) <= 0.5 ? 'Đúng bằng toàn bộ số dư' : `Toàn bộ số dư là ${exact(d)}`}`;
  };
  const body = () => {
    const others = ppl.filter((p) => p.id !== f.from);
    const currencies = [base, ...fx.map((x) => x.currency)];
    return html`<div class="mo-sheet-body">
      <fieldset><legend>Người trả</legend><div class="seg" role="group" aria-label="Người trả">${ppl.map((p) => html`<button type="button" data-act="from" data-val="${p.id}" aria-pressed="${f.from === p.id}"><span class="dot pc-${p.color}"></span> ${p.name}</button>`)}</div></fieldset>
      <fieldset><legend>Người nhận</legend>${others.length === 1 ? html`<span class="chip">${who(others[0].id)}</span>`
        : html`<div class="seg" role="group" aria-label="Người nhận">${others.map((p) => html`<button type="button" data-act="to" data-val="${p.id}" aria-pressed="${f.to === p.id}"><span class="dot pc-${p.color}"></span> ${p.name}</button>`)}</div>`}</fieldset>
      <div class="mo-cur">
        ${currencies.length > 1 ? html`<div class="seg" role="group" aria-label="Tiền tệ">${currencies.map((c) => html`<button type="button" data-act="cur" data-val="${c}" aria-pressed="${f.currency === c}">${sym(c)}<span class="sr-only"> ${c}</span></button>`)}</div>` : ''}
        <label class="mo-amount-wrap"><span class="sr-only">Số tiền bằng ${f.currency}</span><input class="mo-amount" name="amount" data-k="amount" inputmode="decimal" autocomplete="off" placeholder="0" value="${f.amount}"><span class="mo-amount-cur">${f.currency}</span></label>
        ${f.currency !== base ? html`<label class="mo-rate-line small">1 ${sym(f.currency)} = <input name="fx_rate_to_base" data-k="rate" inputmode="decimal" value="${f.rate ?? ''}" aria-label="Tỷ giá"> ${base} <span>· <span data-part="why">${fxWhy(f.source)}</span></span></label>` : ''}
        <p class="small muted" data-part="hint" aria-live="polite">${hint()}</p>
      </div>
      <label class="field"><span class="field-label">Ngày</span><input type="date" name="settled_on" data-k="settled_on" value="${f.settled_on}"></label>
      <label class="field"><span class="field-label">Ghi chú</span><input name="note" data-k="note" maxlength="500" placeholder="Tùy chọn, ví dụ: chuyển khoản" value="${f.note}"></label>
    </div>
    <div class="mo-sheet-foot"><p class="form-error" data-part="error" role="alert" hidden></p>
      <button type="submit" class="btn btn-primary btn-block">Ghi nhận thanh toán</button>
      <p class="tiny faint">Ghi nhận ${personName(f.from)} đã trả ${personName(f.to)}; không chuyển tiền.</p></div>`;
  };
  const draw = () => render(dlg.querySelector('form'), body());
  const convert = () => {
    const d = debt();
    if (d === null) return;
    f.amount = fmtTyped(String(f.currency === base ? d : f.rate > 0 ? round(d / f.rate, f.currency) : ''));
  };
  openModal({
    title: 'Quyết toán', body: html`<form class="mo-sheet" novalidate></form>`, className: 'mo-modal mo-sheet-modal',
    onMount: (el, close) => {
      dlg = el; closeFn = close;
      const form = el.querySelector('form');
      form.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-act]');
        if (!b) return;
        const v = b.dataset.val;
        if (b.dataset.act === 'from') { f.from = v; if (f.to === v) f.to = (ppl.find((p) => p.id !== v) || {}).id; convert(); }
        else if (b.dataset.act === 'to') { f.to = v; convert(); }
        else if (b.dataset.act === 'cur') { f.currency = v; const ch = fxChoice(v, base, fx); f.rate = ch.rate; f.source = ch.source; convert(); }
        else return;
        draw();
      });
      form.addEventListener('input', (ev) => {
        const t = ev.target; const k = t.dataset.k;
        if (k === 'amount') { f.amount = fmtTyped(toMachine(t.value)); if (t.value !== f.amount) t.value = f.amount; }
        else if (k === 'rate') { f.rate = parseRate(t.value) || null; f.source = 'manual'; const w = form.querySelector('[data-part="why"]'); if (w) w.textContent = fxWhy(f.source); }
        else if (k === 'note') f.note = t.value;
        else if (k === 'settled_on') f.settled_on = t.value;
        const h = form.querySelector('[data-part="hint"]');
        if (h) h.textContent = hint();
      });
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const err = form.querySelector('[data-part="error"]');
        const amount = parseAmount(f.amount);
        const msg = !(amount > 0) ? 'Nhập số tiền' : f.currency !== base && !(f.rate > 0) ? 'Nhập tỷ giá' : f.from === f.to ? 'Chọn hai người khác nhau' : !f.settled_on ? 'Chọn ngày' : '';
        if (msg) { err.hidden = false; err.textContent = msg; return; }
        const btn = form.querySelector('[type=submit]');
        btn.disabled = true;
        try {
          await api.post(tripPath('/settlements'), {
            from_person: f.from, to_person: f.to, amount, currency: f.currency, fx_source: f.currency === base ? 'base' : f.source === 'manual' ? 'manual' : 'plan',
            fx_rate_to_base: f.currency === base ? 1 : f.rate, note: f.note.trim() || null, settled_on: f.settled_on,
          });
          closeFn();
          toast('Đã ghi nhận thanh toán', { kind: 'ok' });
          await syncNow();
        } catch (e) {
          btn.disabled = false;
          err.hidden = false;
          err.textContent = e.status === 0 ? 'Bạn đang ngoại tuyến: khoản thanh toán chưa được ghi nhận.' : (e.fields && Object.values(e.fields)[0]) || e.message;
        }
      });
    },
  });
  draw();
  const a = dlg.querySelector('[name="amount"]');
  if (a) a.focus();
}

// ------------------------------------------------------------------------------------------ history tab
function historyView() {
  const log = data.log || [];
  if (!log.length) return html`<div class="mo-history">${emptyState('Chưa có lịch sử', 'Mọi thay đổi về khoản chi, thanh toán và hóa đơn sẽ hiện ở đây.')}</div>`;
  const live = new Set(data.expenses.map((e) => e.id));
  const deleted = new Map((data.deleted || []).map((d) => [d.id, d]));
  const linkLabels = new Map(data.expenses.filter((e) => e.link_type).map((e) => [`${e.link_type}:${e.link_id}`, e.link_label]));
  const opts = {
    name: (id) => personName(id), fmt: (n, cur) => money(n, cur), base: B(),
    linkLabel: (t, id) => stripMarkup(linkLabels.get(`${t}:${id}`) || 'một mục kế hoạch'),
  };
  const days = [];
  for (const c of log) {
    const d = new Date(c.at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    let g = days[days.length - 1];
    if (!g || g.key !== key) { g = { key, rows: [] }; days.push(g); }
    g.rows.push(c);
  }
  const shownRestore = new Set();
  return html`<div class="mo-history">
    <p class="eyebrow">Mọi thay đổi · ${log.length} mục, mới nhất trước</p>
    ${days.map((g) => html`<section class="mo-h-day"><h3 class="mo-day-head"><span>${dayHeading(g.key)}</span><span class="muted small">${g.rows.length} mục</span></h3>
      <div class="list-card">${g.rows.map((c) => {
        const dsc = describeChange(c, opts);
        const t = new Date(c.at);
        const isExpense = c.entity === 'expense' || c.entity === 'receipt';
        const canOpen = isExpense && live.has(c.entity_id);
        const canRestore = writable() && c.entity === 'expense' && c.action === 'delete' && deleted.has(c.entity_id) && !shownRestore.has(c.entity_id);
        if (canRestore) shownRestore.add(c.entity_id);
        return html`<div class="mo-h-row">
          <span class="mono small faint mo-h-time">${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}</span>
          <div class="grow"><div><b>${c.by || 'Ai đó'}</b> ${dsc.verb} <b>${dsc.title}</b></div>${dsc.lines.map((l) => html`<div class="small muted mo-h-line">${l}</div>`)}</div>
          ${dsc.amount !== null && dsc.amount !== undefined ? html`<span class="num small">${exact(dsc.amount)}</span>` : ''}
          ${canOpen ? html`<button type="button" class="icon-btn" data-act="open" data-id="${c.entity_id}" aria-label="Mở ${dsc.title}">${icon('external')}</button>` : ''}
          ${canRestore ? html`<button type="button" class="btn btn-sm" data-act="restore" data-id="${c.entity_id}">${icon('undo')}Khôi phục</button>` : ''}
        </div>`;
      })}</div></section>`)}
  </div>`;
}

// ------------------------------------------------------------------------------------------ events
async function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || !root || !root.contains(b)) return;
  const act = b.dataset.act;
  if (act === 'tab') {
    if (e.type === 'click' && (e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0)) return;
    e.preventDefault();
    e.stopPropagation();
    setTab(b.dataset.tab);
  } else if (act !== 'open' && !writable()) {
    // a past trip is read-only (AC-MO-16); controls are hidden, this guards stale markup
  } else if (act === 'add') {
    openSheet();
  } else if (act === 'open') {
    openDetail(b.dataset.id);
  } else if (act === 'settle') {
    e.stopPropagation();
    const t = b.dataset.i !== undefined ? data.balances.transfers[Number(b.dataset.i)] : null;
    if (people().length < 2) { toast('Cần ít nhất hai người trong chuyến đi để ghi nhận thanh toán.', { kind: 'warn' }); return; }
    openSettle(t || {});
  } else if (act === 'del-settlement') {
    const s = data.settlements.find((x) => x.id === b.dataset.id);
    if (!s) return;
    if (!(await confirmDialog(`Xóa khoản thanh toán ${personName(s.from_person)} → ${personName(s.to_person)} (${exact(s.base_amount)})? Lịch sử vẫn giữ lại.`, { okLabel: 'Xóa', danger: true }))) return;
    try { await api.del(tripPath(`/settlements/${s.id}`), { version: s.version }); toast('Đã xóa khoản thanh toán', { kind: 'ok' }); await syncNow(); } catch (err) { failToast(err); await syncNow(); }
  } else if (act === 'restore') {
    await restore(b.dataset.id);
  }
}

