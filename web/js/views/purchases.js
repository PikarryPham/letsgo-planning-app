// Purchases page: bookings and purchases to buy, grouped by Country | Person | Site | Due day.
// Spec: docs/features/reference/money-purchases-checklist.md §2 (AC-PU-1…12).
//   Tiles (first site's total, the viewer's share of rooms booked by others, paid so far, cash still to buy per person), group cards with a table
//   (# · Item · Who · Price · Per person · Dates · Paid), booked rows fold at the end of each group, Paid tick
//   (optimistic, editor), charged amount with variance vs plan, notes + copyable message, editor CRUD for groups/items.
// Money: "at-a-glance" figures round up to 5,000 only when the base currency is VND; exact figures elsewhere.
// Past trips (end_date < today) are read-only.
// Offline (AC-PU-11): a Paid tick or charged amount that cannot reach the server waits in the outbox ("Đang chờ gửi")
// and is re-sent on the next load / when back online; a server rejection reverts with a toast.
import { html, render, md, safeUrl } from '../core/html.js';
import { api, outbox, isQueued } from '../core/api.js';
import { state, canEdit, syncNow, tripPath, personName, personColor } from '../core/store.js';
import { openModal, confirmDialog, submitForm, field, icon, toast, emptyState } from '../core/ui.js';
import { money, dateLong, dateShort, dayShort, plural, daysBetween } from '../core/format.js';

export const title = 'Mua trước';

/**
 * PU-7 tile 2 (§2.4): the viewer's share of the rooms other people book = Σ spent/pax over non-optional hotel items
 * whose buyers (`whoOf(item)`, the item's `who` else its site's buyer) do not include the viewer. spent = the charged
 * amount once ticked, else the plan. `half` when every such item is for 2 people. Without a viewer: null.
 */
export function roomsShare(items, viewerId, whoOf = (it) => it.who || []) {
  if (!viewerId) return null;
  const num = (v) => (v === null || v === undefined || Number.isNaN(+v) ? 0 : +v);
  const rooms = (items || []).filter((it) => it.kind === 'hotel' && !it.optional && !whoOf(it).includes(viewerId));
  const sum = rooms.reduce((a, it) => {
    const spent = it.done && num(it.charged) > 0 ? num(it.charged) : num(it.amount);
    return a + spent / Math.max(1, Math.floor(num(it.pax)) || 1);
  }, 0);
  return { sum, count: rooms.length, half: rooms.length > 0 && rooms.every((it) => Math.floor(num(it.pax)) === 2) };
}

const KINDS = { hotel: 'Khách sạn', flight: 'Chuyến bay', train: 'Tàu', tour: 'Tour', ticket: 'Vé', insurance: 'Bảo hiểm', esim: 'eSIM', cash: 'Tiền mặt', gear: 'Đồ dùng', other: 'Khác' };
const GLYPH = { hotel: '🛏', flight: '✈', train: '🚆', tour: '🧭', ticket: '🎟', insurance: '🛡', esim: '📶', cash: '💴', gear: '🎒', other: '•' };
const TILE = { hotel: 'hotel', flight: 'flight', train: 'transport', tour: 'tour', ticket: 'activity', insurance: 'other', esim: 'other', cash: 'shopping', gear: 'shopping', other: 'other' };
const VIA = { app: 'Ứng dụng', tours: 'Trang tour', official: 'Trang chính thức', online: 'Trực tuyến', shop: 'Cửa hàng', cash: 'Tiền mặt' };
const MODES = [['country', 'Quốc gia'], ['person', 'Người'], ['site', 'Nơi mua'], ['due', 'Hạn mua']];

const K = { by: 'tp-purchases-groupby', folds: 'tp-purchases-folds' };
const load = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const short = (d) => dateShort(d.slice(0, 10));
const bullets = (t) => String(t || '').split(/\s+·\s+|\n/).map((s) => s.trim()).filter(Boolean);
const n = (v) => (v === null || v === undefined || Number.isNaN(+v) ? 0 : +v);

export async function mount(el) {
  const ui = { by: load(K.by, 'country') };
  if (!MODES.some((m) => m[0] === ui.by)) ui.by = 'country';
  let folds;
  try { folds = new Set(JSON.parse(load(K.folds, '[]'))); } catch { folds = new Set(); }
  const openNotes = new Set();
  let data = { groups: [], items: [] };
  let loaded = false;
  let missing = false;
  const mq = window.matchMedia('(max-width: 759px)');

  const fetchAll = async () => {
    try { data = await api.get(tripPath('/purchases')); missing = false; overlay(); } catch (e) { if (e.status === 404) missing = true; else toast(e.message, { kind: 'error' }); }
    loaded = true;
  };

  // ---- offline queue overlay ---------------------------------------------------------
  const pend = (kind) => (state.trip ? outbox.pending(state.trip.id, kind) : []);
  const isPend = (id) => pend('purchase-done').some((e) => e.meta.id === id) || pend('purchase-charged').some((e) => e.meta.id === id);
  const overlay = () => {
    for (const e of pend('purchase-done')) { const it = data.items.find((x) => x.id === e.meta.id); if (it) it.done = e.meta.done; }
    for (const e of pend('purchase-charged')) { const it = data.items.find((x) => x.id === e.meta.id); if (it) it.charged = e.meta.charged; }
  };

  // ---- money + derived -----------------------------------------------------------
  const cur = () => state.trip.base_currency;
  const glance = (v) => (cur() === 'VND' ? Math.ceil(v / 5000) * 5000 : v);
  const fmtG = (v) => money(glance(v), cur());
  const fmtX = (v) => money(cur() === 'VND' ? Math.round(v) : Math.round(v * 100) / 100, cur());
  const today = () => localToday();
  const past = () => !!(state.trip.end_date && state.trip.end_date < today());
  const tickable = () => canEdit() && !past();
  const people = () => state.view.people;
  const pax = (it) => Math.max(1, Math.floor(n(it.pax)) || 1);
  const booked = (it) => !!it.done || n(it.charged) > 0;
  const actual = (it) => (n(it.charged) > 0 ? n(it.charged) : n(it.amount));
  const spent = (it) => (it.done ? actual(it) : n(it.amount));
  const inPlan = (it) => it.in_total && !it.optional && n(it.amount) > 0;
  const groupOf = (it) => data.groups.find((g) => g.id === it.group_id) || null;
  const whoIds = (it) => (it.who && it.who.length ? it.who : groupOf(it)?.buyer_person_id ? [groupOf(it).buyer_person_id] : []);
  const ddOf = (d) => (d ? daysBetween(today(), d.slice(0, 10)) : null);
  const soon = (it, d) => !booked(it) && d && ddOf(d) <= 7;
  const everyoneLabel = () => (people().length === 2 ? 'Cả hai' : 'Mọi người');

  // ---- grouping ------------------------------------------------------------------
  const buildGroups = () => {
    const out = new Map();
    const add = (key, label, extra, it) => {
      if (!out.has(key)) out.set(key, { key, label, items: [], idx: out.size, ...extra });
      if (it) out.get(key).items.push(it);
    };
    const items = data.items;
    if (ui.by === 'site') {
      for (const g of data.groups) add(g.id, g.label, { group: g }, null);
      for (const it of items) { const g = groupOf(it); add(g ? g.id : 'other', g ? g.label : 'Khác', { tail: !g }, it); }
    } else if (ui.by === 'country') {
      for (const it of items) { const c = (it.country || '').trim(); const whole = !c || /^(whole trip|cả chuyến( đi)?)$/i.test(c); add(whole ? '~whole' : c.toLowerCase(), whole ? 'Cả chuyến đi' : c, { tail: whole }, it); }
    } else if (ui.by === 'person') {
      for (const it of items) {
        const ids = whoIds(it);
        if (!ids.length) add('~anyone', 'Ai cũng được', { tail: true }, it);
        else if (ids.length === 1) add(ids[0], personName(ids[0]), { person: ids[0] }, it);
        else if (ids.length >= people().length) add('~all', everyoneLabel(), {}, it);
        else add([...ids].sort().join('+'), ids.map(personName).join(' & '), {}, it);
      }
    } else {
      for (const it of items) {
        const dd = ddOf(it.buy_by);
        if (booked(it)) add('4', 'Đã trả', { sub: 'đã đặt hết' }, it);
        else if (!it.buy_by) add('3', 'Chưa có ngày', {}, it);
        else if (dd < 0) add('0', 'Quá hạn', { warn: true }, it);
        else if (dd <= 7) add('1', 'Tuần này', { sub: '7 ngày tới', warn: true }, it);
        else add(`2${it.buy_by.slice(0, 10)}`, `${dayShort(it.buy_by.slice(0, 10))} ${short(it.buy_by)}`, { sub: `còn ${plural(dd, 'ngày')}` }, it);
      }
      return [...out.values()].sort((a, b) => a.key.localeCompare(b.key));
    }
    const list = [...out.values()];
    const rank = (g) => (!g.items.length ? 2 : g.items.every(booked) ? 1 : 0);
    const ratio = (g) => (g.items.length ? g.items.filter(booked).length / g.items.length : 0);
    return list.sort((a, b) => rank(a) - rank(b) || (a.tail ? 1 : 0) - (b.tail ? 1 : 0) || ratio(a) - ratio(b) || a.idx - b.idx);
  };

  // ---- cells ---------------------------------------------------------------------
  const whoPill = (it) => {
    const ids = whoIds(it);
    if (!ids.length) return html`<span class="chip chip-soft">Ai cũng được</span>`;
    if (ids.length === 1) return html`<span class="chip person pc-${personColor(ids[0])}">${personName(ids[0])}</span>`;
    const label = ids.length >= people().length ? everyoneLabel() : ids.map(personName).join(' và ');
    return html`<span class="chip chip-soft" title="${ids.map(personName).join(', ')}">${label}</span>`;
  };
  const dateChips = (it) => html`${it.cancel_by ? html`<span class="chip ${soon(it, it.cancel_by) ? 'chip-warn' : 'chip-soft'}">Hủy miễn phí đến <b>${short(it.cancel_by)}</b></span>` : ''}${it.buy_by ? html`<span class="chip ${soon(it, it.buy_by) ? 'chip-warn' : 'chip-soft'}">${ddOf(it.buy_by) < 0 && !booked(it) ? 'Quá hạn · mua trước ngày' : 'Mua trước ngày'} <b>${short(it.buy_by)}</b></span>` : ''}`;
  const variance = (it) => {
    if (!(n(it.charged) > 0) || !(n(it.amount) > 0)) return '';
    const d = Math.round(n(it.charged) - n(it.amount));
    if (d === 0) return html`<span class="pu-var faint">đúng dự kiến</span>`;
    return d < 0 ? html`<span class="pu-var pu-under">−${fmtX(-d)} so với dự kiến</span>` : html`<span class="pu-var pu-over">+${fmtX(d)} so với dự kiến</span>`;
  };
  const paidCell = (it) => {
    const b = booked(it);
    if (past()) {
      return it.done ? html`<span class="pu-paid-text">${n(it.charged) > 0 ? html`<b>${fmtX(it.charged)}</b>${variance(it)}` : html`<b>Đã trả</b>`}</span>` : html`<span class="faint small">Chưa trả</span>`;
    }
    const box = tickable()
      ? html`<button type="button" class="pu-tick ${it.done ? 'on' : ''}" data-act="tick" data-id="${it.id}" aria-pressed="${!!it.done}" aria-label="Đã trả: ${it.title}">${it.done ? icon('check') : ''}</button>`
      : html`<span class="pu-tick ro ${it.done ? 'on' : ''}" role="img" aria-label="${it.done ? 'Đã trả' : 'Chưa trả'}">${it.done ? icon('check') : ''}</span>`;
    const text = b
      ? (n(it.charged) > 0
        ? html`${tickable() ? html`<button type="button" class="btn-link pu-charged" data-act="charged" data-id="${it.id}" title="Nhập số tiền đã bị trừ"><b>${fmtX(it.charged)}</b></button>` : html`<b>${fmtX(it.charged)}</b>`}${variance(it)}`
        : html`<b>Đã trả</b>${tickable() ? html`<button type="button" class="btn-link small" data-act="charged" data-id="${it.id}">Nhập số tiền</button>` : ''}`)
      : html`<span class="faint">Cần trả</span>`;
    return html`<div class="pu-paid">${box}<span class="pu-paid-text">${text}${isPend(it.id) ? html`<span class="chip chip-wait pu-wait">${icon('clock')}Đang chờ gửi</span>` : ''}</span></div>`;
  };
  const notes = (it) => {
    const det = bullets(it.detail);
    if (!det.length && !it.message) return '';
    const label = det.length && it.message ? 'Ghi chú và tin nhắn' : det.length ? 'Ghi chú' : 'Tin nhắn';
    return html`<details class="pu-notes" data-notes="${it.id}" ${openNotes.has(it.id) ? 'open' : ''}><summary>${label}</summary>
      ${det.length ? html`<ul class="pu-bullets">${det.map((b) => html`<li>${md(b)}</li>`)}</ul>` : ''}
      ${it.message ? html`<div class="pu-msg"><div class="row gap"><span class="eyebrow grow">Sẵn sàng để gửi</span><button type="button" class="btn btn-sm" data-act="copy" data-id="${it.id}">${icon('copy')}<span>Sao chép</span></button></div><p class="pu-msg-text">${it.message}</p></div>` : ''}
    </details>`;
  };
  const itemRow = (it, num) => {
    const link = safeUrl(it.link);
    return html`<tr class="pu-row ${booked(it) ? 'is-booked' : ''}" data-row="${it.id}">
      <td class="pu-n faint">${num}</td>
      <td class="pu-item">
        <div class="pu-item-in">
          <span class="type-tile t-${TILE[it.kind] || 'other'}" title="${KINDS[it.kind] || it.kind}" aria-hidden="true">${GLYPH[it.kind] || '•'}</span>
          <div class="pu-item-text">
            <div class="pu-title"><b>${md(it.title)}</b>${it.optional ? html` <span class="chip chip-soft">Tùy chọn</span>` : ''}${inPlan(it) ? html` <span class="chip chip-accent">Trong tổng kế hoạch</span>` : ''}</div>
            ${it.sub || link ? html`<div class="small muted">${it.sub || ''}${it.sub && link ? ' · ' : ''}${link ? html`<a href="${link}" target="_blank" rel="noopener noreferrer">Mở ↗</a>` : ''}</div>` : ''}
            ${it.buy_by || it.cancel_by ? html`<div class="pu-dates-inline">${dateChips(it)}</div>` : ''}
            ${notes(it)}
          </div>
        </div>
      </td>
      <td class="pu-who" data-label="Cho ai">${whoPill(it)}</td>
      <td class="pu-price num" data-label="${pax(it) === 1 ? 'Giá' : pax(it) === 2 ? 'Cho hai người' : `Cho ${pax(it)} người`}">${it.amount === null || it.amount === undefined ? html`<span class="faint small">Chưa có giá</span>` : fmtG(n(it.amount))}</td>
      <td class="pu-pp num" data-label="Mỗi người">${it.amount === null || it.amount === undefined ? html`<span class="faint">—</span>` : fmtG(n(it.amount) / pax(it))}</td>
      <td class="pu-dates">${dateChips(it)}</td>
      <td class="pu-paidcell">${paidCell(it)}</td>
      ${canEdit() && !past() ? html`<td class="pu-act"><button type="button" class="icon-btn" data-act="edit" data-id="${it.id}" aria-label="Sửa ${it.title}">${icon('edit')}</button></td>` : ''}
    </tr>`;
  };

  // ---- tiles ---------------------------------------------------------------------
  const tiles = () => {
    const items = data.items;
    const firstGroup = data.groups.find((g) => items.some((i) => i.group_id === g.id));
    let t1;
    if (firstGroup) {
      const buyer = firstGroup.buyer_person_id || people()[0]?.id;
      const mine = items.filter((i) => i.group_id === firstGroup.id && !i.optional && (!i.who?.length || i.who.includes(buyer)));
      const dates = mine.map((i) => i.buy_by).filter(Boolean).sort();
      const [name] = firstGroup.label.split(' · ');
      t1 = html`<div class="pu-tile"><span class="eyebrow">${name}</span><b>${fmtG(mine.reduce((a, i) => a + spent(i), 0))}</b><span class="small muted">${buyer ? html`Thẻ của <span class="person pc-${personColor(buyer)}">${personName(buyer)}</span>` : 'Dùng chung'}${dates.length ? ` · trước ${short(dates[0])}` : ''} · ${plural(mine.length, 'mục')}</span></div>`;
    } else t1 = html`<div class="pu-tile"><span class="eyebrow">Nơi mua đầu tiên</span><b>—</b><span class="small muted">Chưa có nơi mua nào có mục</span></div>`;
    const me = state.view.me;
    const share = roomsShare(items, me && me.person_id, whoIds);
    const t2 = share
      ? html`<div class="pu-tile"><span class="eyebrow">${share.half ? 'Nửa tiền phòng' : 'Phần tiền phòng'} của <span class="person pc-${personColor(me.person_id)}">${personName(me.person_id)}</span></span><b>${fmtG(share.sum)}</b><span class="small muted">${share.count ? `${plural(share.count, 'phòng')} người khác đặt` : 'Không có phòng nào người khác đặt'}</span></div>`
      : html`<div class="pu-tile"><span class="eyebrow">Phần tiền phòng của bạn</span><b>—</b><span class="small muted"><a href="/app/t/${state.trip.id}/settings#you">Chọn bạn là ai</a> để xem phần của bạn</span></div>`;
    const bookedList = items.filter(booked);
    const paidSum = bookedList.reduce((a, i) => a + actual(i), 0);
    const cash = items.filter((i) => i.kind === 'cash' && !i.optional);
    const cashLeft = cash.filter((i) => !i.done);
    const cashSum = cashLeft.reduce((a, i) => a + n(i.amount) / pax(i), 0);
    return html`<div class="pu-tiles">
      ${t1}
      ${t2}
      <div class="pu-tile pu-tile-ok"><span class="eyebrow">Đã trả đến nay</span><b>${fmtX(paidSum)}</b><span class="small muted">Đã trả ${bookedList.length}/${items.length}</span></div>
      <div class="pu-tile"><span class="eyebrow">Tiền mặt còn cần đổi</span><b>${fmtG(cashSum)}<small> /người</small></b><span class="small muted">Còn ${cashLeft.length}/${cash.length} khoản cần đổi, mỗi người</span></div>
    </div>`;
  };

  // ---- page ----------------------------------------------------------------------
  const priceHead = () => {
    const p = data.items.map(pax);
    return p.length && p.every((x) => x === 1) ? 'Giá' : p.length && p.every((x) => x === 2) ? 'Cho hai người' : 'Tổng';
  };

  const groupCard = (g, startNum) => {
    let num = startNum;
    const open = g.items.filter((i) => !booked(i));
    const done = g.items.filter(booked);
    const nonOpt = g.items.filter((i) => !i.optional);
    const total = nonOpt.reduce((a, i) => a + spent(i), 0);
    const foldKey = `${ui.by}|${g.key}`;
    const foldOpen = past() || folds.has(foldKey);
    const foldSum = done.filter((i) => !i.optional).reduce((a, i) => a + actual(i), 0);
    const cols = canEdit() && !past() ? 8 : 7;
    const [head, ...rest] = g.label.split(' · ');
    const grp = g.group;
    const rows = [];
    for (const it of open) rows.push(itemRow(it, num++));
    const foldRows = [];
    for (const it of done) foldRows.push(itemRow(it, num++));
    const card = html`<section class="pu-group card ${g.items.length && !open.length ? 'is-done' : ''}" aria-label="${g.label}">
      <header class="pu-group-h">
        <h3 class="pu-group-title ${g.warn ? 'pu-warn' : ''}">${g.person ? html`<span class="person pc-${personColor(g.person)}">${head}</span>` : head}${rest.length ? html` <span class="faint">· ${rest.join(' · ')}</span>` : ''}${g.sub ? html` <span class="faint">· ${g.sub}</span>` : ''}</h3>
        ${grp ? html`<span class="pu-group-meta small muted">${grp.via ? html`<span class="chip chip-soft">${VIA[grp.via] || grp.via}</span> ` : ''}${grp.buyer_person_id ? html`<span class="person pc-${personColor(grp.buyer_person_id)}">${personName(grp.buyer_person_id)}</span> mua` : ''}</span>` : ''}
        <span class="grow"></span>
        <span class="small muted">${plural(g.items.length, 'mục')} · ${fmtG(total)} · đã trả ${done.length}</span>
        ${grp && tickable() ? html`<button type="button" class="icon-btn" data-act="add-in" data-id="${grp.id}" aria-label="Thêm mục mua vào ${grp.label}">${icon('plus')}</button><button type="button" class="icon-btn" data-act="edit-group" data-id="${grp.id}" aria-label="Sửa ${grp.label}">${icon('edit')}</button>` : ''}
      </header>
      ${grp && grp.note ? html`<p class="small muted pu-group-note">${md(grp.note)}</p>` : ''}
      ${g.items.length ? html`<div class="pu-table-wrap"><table class="table pu-table">
        <thead><tr><th scope="col" class="pu-n">#</th><th scope="col">Mục</th><th scope="col" class="pu-h-who">Cho ai</th><th scope="col" class="num pu-h-price">${priceHead()}</th><th scope="col" class="num pu-h-pp">Mỗi người</th><th scope="col" class="pu-dates">Ngày</th><th scope="col" class="pu-h-paid">Đã trả</th>${cols === 8 ? html`<th scope="col" class="pu-h-act"><span class="sr-only">Sửa</span></th>` : ''}</tr></thead>
        <tbody>${rows}
          ${done.length && !past() ? html`<tr class="pu-fold-row"><td colspan="${cols}"><button type="button" class="pu-fold" data-act="fold" data-key="${foldKey}" aria-expanded="${foldOpen}"><span class="pu-ok">✔</span> <b>Đã đặt ${done.length}</b> · ${fmtX(foldSum)} <span class="pu-fold-chev">${icon('chevron')}</span></button></td></tr>` : ''}
          ${foldOpen ? foldRows : ''}
        </tbody></table></div>` : html`<p class="small faint pu-empty-group">Nhóm này chưa có mục mua nào.</p>`}
    </section>`;
    return { card, next: startNum + g.items.length };
  };

  const toolbar = () => {
    const phone = mq.matches;
    const b = data.items.filter(booked).length;
    // Phone: Checklist | Purchases are the frame's sticky place tabs (AC-FR-2).
    return html`
      ${phone ? '' : html`<span class="toolbar-label">Nhóm theo</span>`}
      <div class="seg ${phone ? 'seg-lg pu-by-phone' : ''}" role="group" aria-label="Nhóm theo">${MODES.map(([v, l]) => html`<button type="button" data-by="${v}" aria-pressed="${ui.by === v}">${l}</button>`)}</div>
      <span class="grow"></span>
      <span class="small muted" aria-live="polite">Đã trả ${b}/${data.items.length}</span>
      ${tickable() ? html`<button type="button" class="btn btn-sm" data-act="add-group">${icon('plus')}${phone ? '' : 'Nơi mua'}<span class="sr-only">Thêm nhóm nơi mua</span></button><button type="button" class="btn btn-sm btn-primary" data-act="add">${icon('plus')}${phone ? '' : 'Mục mua'}<span class="sr-only">Thêm mục mua</span></button>` : ''}`;
  };

  const draw = () => {
    if (!loaded) { render(el, html`<div class="page"><p class="faint" style="padding:24px 0">Đang tải…</p></div>`); return; }
    if (missing) { render(el, html`<div class="page">${emptyState('Chưa dùng được phần Mua trước', 'Phần này của ứng dụng hiện chưa dùng được.')}</div>`); return; }
    const focus = document.activeElement;
    const focusSel = focus?.dataset?.act && focus.dataset.id ? `[data-act="${focus.dataset.act}"][data-id="${CSS.escape(focus.dataset.id)}"]` : focus?.dataset?.by ? `[data-by="${focus.dataset.by}"]` : focus?.dataset?.key ? `[data-key="${CSS.escape(focus.dataset.key)}"]` : null;
    let num = 1;
    const cards = data.items.length || data.groups.length ? buildGroups().filter((g) => g.items.length || (ui.by === 'site' && canEdit())).map((g) => { const r = groupCard(g, num); num = r.next; return r.card; }) : [];
    render(el, html`<div class="page pu-page ${mq.matches ? 'is-phone' : ''}">
      <div class="tools"><div class="toolbar">${toolbar()}</div></div>
      ${past() ? html`<p class="notice pu-past">${icon('info')}<span>Chuyến đi đã kết thúc nên phần Mua trước chỉ xem được.</span></p>` : ''}
      ${data.items.length ? tiles() : ''}
      ${cards.length ? cards : emptyState('Chưa có gì cần mua', 'Theo dõi các chỗ cần đặt và món cần mua: khách sạn, vé, tour, eSIM, tiền mặt — kèm hạn mua, mua cho ai và số tiền thực tế đã bị trừ.',
        tickable() ? html`<div class="row gap"><button type="button" class="btn" data-act="add-group">${icon('plus')}Thêm nơi mua</button><button type="button" class="btn btn-primary" data-act="add">${icon('plus')}Thêm mục mua</button></div>` : '')}
    </div>`);
    if (focusSel) el.querySelector(focusSel)?.focus();
  };

  // ---- actions -------------------------------------------------------------------
  const toggleDone = async (id) => {
    const it = data.items.find((x) => x.id === id);
    if (!it || !tickable()) return;
    const next = !it.done;
    it.done = next;
    draw();
    try {
      const r = await api.post(tripPath(`/purchases/${id}/done`), { done: next }, { queue: { label: `${next ? 'Đã trả' : 'Chưa trả'}: ${it.title}`, meta: { kind: 'purchase-done', id, done: next } } });
      if (isQueued(r)) { draw(); return; }
      Object.assign(it, r.item);
      syncNow();
    } catch (e) {
      it.done = !next;
      draw();
      toast(`Chưa lưu: ${e.message}`, { kind: 'error' });
    }
  };

  const copyMessage = async (btn) => {
    const it = data.items.find((x) => x.id === btn.dataset.id);
    if (!it) return;
    const label = btn.querySelector('span');
    const done = (txt) => { label.textContent = txt; setTimeout(() => { if (label.isConnected) label.textContent = 'Sao chép'; }, 1600); };
    try { await navigator.clipboard.writeText(it.message); done('Đã sao chép'); } catch {
      const p = btn.closest('.pu-msg')?.querySelector('.pu-msg-text');
      if (p) { const r = document.createRange(); r.selectNodeContents(p); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
      done('Đã chọn văn bản');
    }
  };

  const chargedForm = (it) => {
    if (pend('purchase-charged').some((e) => e.meta.id === it.id)) { toast('Số tiền đã bị trừ lần trước vẫn đang chờ gửi. Bạn có thể sửa sau khi đã gửi.', { kind: 'warn' }); return; }
    openModal({
      title: 'Nhập số tiền đã bị trừ',
      body: html`<form class="form" novalidate>
        <p class="small muted">${md(it.title)} · dự kiến ${it.amount === null || it.amount === undefined ? 'chưa có giá' : fmtX(n(it.amount))} cho cả đoàn</p>
        ${field(`Số tiền thực tế đã bị trừ (${cur()}, cả đoàn)`, html`<input name="charged" type="number" min="0" step="any" data-type="number" value="${it.charged ?? ''}">`, 'Để trống để xóa. Mục có số tiền đã bị trừ được tính là đã đặt.')}
        ${it.charged_at ? html`<p class="small faint">Cập nhật lần cuối ${it.charged_by ? html`bởi <span class="person pc-${personColor(it.charged_by)}">${personName(it.charged_by)}</span> ` : ''}ngày ${dateLong(it.charged_at.slice(0, 10))}</p>` : ''}
        <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button type="submit" class="btn btn-primary">Lưu</button></div>
      </form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        let version = it.version;
        form.elements.charged.focus();
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await submitForm(form, (d) => api.post(tripPath(`/purchases/${it.id}/charged`), { charged: d.charged, version }, {
            queue: { label: `Đã bị trừ: ${it.title}`, meta: { kind: 'purchase-charged', id: it.id, charged: d.charged } },
          }), {
            onConflict: (current) => { version = current.version; form.elements.charged.value = current.charged ?? ''; },
          });
          if (isQueued(r)) { it.charged = r.entry.meta.charged; close(); draw(); return; }
          if (r) { Object.assign(it, r.item); close(); draw(); syncNow(); }
        });
      },
    });
  };

  const itemForm = (it = null, groupId = null) => {
    const v = it || { kind: 'other', pax: people().length || 1, who: [], group_id: groupId, optional: false, in_total: false };
    const countries = [...new Set(data.items.map((i) => (i.country || '').trim()).filter(Boolean))];
    openModal({
      title: it ? 'Sửa mục mua' : 'Mục mua mới',
      wide: true,
      body: html`<form class="form" novalidate>
        ${field('Cần mua gì', html`<input name="title" required maxlength="300" value="${v.title || ''}" placeholder="Tour một ngày ở Nara">`)}
        ${field('Dòng phụ', html`<input name="sub" maxlength="300" value="${v.sub || ''}" placeholder="Đón lúc 8:00 tại khách sạn">`)}
        <div class="grid3">
          ${field('Loại', html`<select name="kind">${Object.entries(KINDS).map(([k, l]) => html`<option value="${k}" ${v.kind === k ? 'selected' : ''}>${l}</option>`)}</select>`)}
          ${field('Nơi mua / nhóm', html`<select name="group_id"><option value="">Khác (không có nơi mua)</option>${data.groups.map((g) => html`<option value="${g.id}" ${v.group_id === g.id ? 'selected' : ''}>${g.label}</option>`)}</select>`)}
          ${field('Quốc gia', html`<input name="country" maxlength="60" list="pu-countries" value="${v.country || ''}" placeholder="Nhật Bản / Cả chuyến đi"><datalist id="pu-countries">${countries.map((c) => html`<option value="${c}"></option>`)}</datalist>`)}
        </div>
        <div class="grid3">
          ${field(`Giá cho cả đoàn (${cur()})`, html`<input name="amount" type="number" min="0" step="any" data-type="number" value="${v.amount ?? ''}">`, 'Để trống = chưa có giá')}
          ${field('Cho bao nhiêu người', html`<input name="pax" type="number" min="1" max="99" step="1" data-type="int" value="${v.pax || 1}">`)}
          ${field('Liên kết', html`<input name="link" type="url" maxlength="1000" value="${v.link || ''}" placeholder="https://…">`)}
        </div>
        <fieldset><legend>Mua cho ai</legend><div class="row gap wrap-row">
          ${people().map((p) => html`<label class="check"><input type="checkbox" name="who_${p.id}" data-who="${p.id}" ${(v.who || []).includes(p.id) ? 'checked' : ''}><span class="person pc-${p.color}">${p.name}</span></label>`)}
          <span class="field-hint">Không chọn ai = người mua của nơi mua</span></div><input type="hidden" name="who"></fieldset>
        <div class="grid2">
          ${field('Mua trước ngày', html`<input name="buy_by" type="date" value="${(v.buy_by || '').slice(0, 10)}">`)}
          ${field('Hủy miễn phí đến', html`<input name="cancel_by" type="date" value="${(v.cancel_by || '').slice(0, 10)}">`)}
        </div>
        ${field('Ghi chú', html`<textarea name="detail" maxlength="4000" rows="3" placeholder="Mỗi dòng một ý (hoặc ngăn cách bằng ·)">${v.detail || ''}</textarea>`)}
        ${field('Tin nhắn cần gửi', html`<textarea name="message" maxlength="2000" rows="3" placeholder="Nội dung để sao chép vào email hoặc tin nhắn">${v.message || ''}</textarea>`)}
        <div class="row gap wrap-row">
          <label class="check"><input type="checkbox" name="optional" ${v.optional ? 'checked' : ''}>Tùy chọn (không tính vào tổng)</label>
          <label class="check"><input type="checkbox" name="in_total" ${v.in_total ? 'checked' : ''}>Tính vào tổng kế hoạch chuyến đi</label>
        </div>
        <div class="form-actions">
          ${it ? html`<button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Xóa</button><button type="button" class="btn" data-charged>Nhập số tiền đã bị trừ</button>` : ''}
          <span class="grow"></span><button type="button" class="btn" data-close>Hủy</button><button type="submit" class="btn btn-primary">${it ? 'Lưu' : 'Thêm mục mua'}</button></div>
      </form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        let version = it?.version;
        form.elements.title.focus();
        const payload = (d) => {
          const body = {};
          for (const k of ['title', 'sub', 'kind', 'country', 'link', 'amount', 'pax', 'buy_by', 'cancel_by', 'detail', 'message', 'optional', 'in_total']) body[k] = d[k];
          body.group_id = d.group_id || null;
          body.pax = d.pax || 1;
          body.who = [...form.querySelectorAll('[data-who]')].filter((x) => x.checked).map((x) => x.dataset.who);
          return body;
        };
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await submitForm(form, (d) => (it ? api.patch(tripPath(`/purchases/${it.id}`), { ...payload(d), version }) : api.post(tripPath('/purchases'), payload(d))), {
            onConflict: (c) => {
              version = c.version;
              for (const k of ['title', 'sub', 'kind', 'country', 'link', 'amount', 'pax', 'buy_by', 'cancel_by', 'detail', 'message']) if (form.elements[k]) form.elements[k].value = c[k] ?? '';
              form.elements.group_id.value = c.group_id || '';
              form.elements.optional.checked = !!c.optional; form.elements.in_total.checked = !!c.in_total;
              const who = Array.isArray(c.who) ? c.who : [];
              form.querySelectorAll('[data-who]').forEach((x) => { x.checked = who.includes(x.dataset.who); });
            },
          });
          if (!r) return;
          close();
          toast(it ? 'Đã lưu mục mua' : 'Đã thêm mục mua', { kind: 'ok' });
          syncNow();
        });
        dlg.querySelector('[data-charged]')?.addEventListener('click', () => { close(); chargedForm(data.items.find((x) => x.id === it.id) || it); });
        dlg.querySelector('[data-del]')?.addEventListener('click', async () => {
          close();
          if (!(await confirmDialog(`Xóa “${it.title}” cho mọi người?`, { okLabel: 'Xóa', danger: true }))) return;
          try { await api.del(tripPath(`/purchases/${it.id}`), { version }); data.items = data.items.filter((x) => x.id !== it.id); draw(); syncNow(); toast('Đã xóa mục mua', { kind: 'ok' }); }
          catch (e) { toast(`Chưa xóa được: ${e.message}`, { kind: e.status === 409 ? 'warn' : 'error' }); syncNow(); }
        });
      },
    });
  };

  const groupForm = (g = null) => {
    const v = g || {};
    openModal({
      title: g ? 'Sửa nơi mua' : 'Nơi mua mới',
      body: html`<form class="form" novalidate>
        ${field('Tên', html`<input name="label" required maxlength="200" value="${v.label || ''}" placeholder="Klook · tour và vé">`, 'Phần chữ sau “ · ” hiển thị màu xám')}
        <div class="grid2">
          ${field('Mua qua', html`<select name="via"><option value="">—</option>${Object.entries(VIA).map(([k, l]) => html`<option value="${k}" ${v.via === k ? 'selected' : ''}>${l}</option>`)}</select>`)}
          ${field('Người mua', html`<select name="buyer_person_id"><option value="">Ai cũng được</option>${people().map((p) => html`<option value="${p.id}" ${v.buyer_person_id === p.id ? 'selected' : ''}>${p.name}</option>`)}</select>`)}
        </div>
        ${field('Ghi chú', html`<textarea name="note" maxlength="2000" rows="2">${v.note || ''}</textarea>`)}
        <div class="form-actions">${g ? html`<button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Xóa</button>` : ''}<span class="grow"></span><button type="button" class="btn" data-close>Hủy</button><button type="submit" class="btn btn-primary">${g ? 'Lưu' : 'Thêm nơi mua'}</button></div>
      </form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        let version = g?.version;
        form.elements.label.focus();
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const body = (d) => ({ label: d.label, via: d.via || null, buyer_person_id: d.buyer_person_id || null, note: d.note });
          const r = await submitForm(form, (d) => (g ? api.patch(tripPath(`/purchase-groups/${g.id}`), { ...body(d), version }) : api.post(tripPath('/purchase-groups'), body(d))), {
            onConflict: (c) => { version = c.version; form.elements.label.value = c.label; form.elements.via.value = c.via || ''; form.elements.buyer_person_id.value = c.buyer_person_id || ''; form.elements.note.value = c.note || ''; },
          });
          if (!r) return;
          close();
          toast(g ? 'Đã lưu nơi mua' : 'Đã thêm nơi mua', { kind: 'ok' });
          syncNow();
        });
        dlg.querySelector('[data-del]')?.addEventListener('click', async () => {
          close();
          const count = data.items.filter((i) => i.group_id === g.id).length;
          if (!(await confirmDialog(`Xóa nơi mua “${g.label}”?${count ? ` ${plural(count, 'mục mua')} của nơi này vẫn được giữ và chuyển sang “Khác”.` : ''}`, { okLabel: 'Xóa', danger: true }))) return;
          try { await api.del(tripPath(`/purchase-groups/${g.id}`), { version }); syncNow(); toast('Đã xóa nơi mua', { kind: 'ok' }); }
          catch (e) { toast(`Chưa xóa được: ${e.message}`, { kind: e.status === 409 ? 'warn' : 'error' }); syncNow(); }
        });
      },
    });
  };

  // ---- events --------------------------------------------------------------------
  const onClick = (e) => {
    const by = e.target.closest('[data-by]');
    if (by) { ui.by = by.dataset.by; keep(K.by, ui.by); draw(); return; }
    const a = e.target.closest('[data-act]');
    if (!a) return;
    const id = a.dataset.id;
    const act = a.dataset.act;
    if (act === 'tick') toggleDone(id);
    else if (act === 'fold') {
      const k = a.dataset.key;
      if (folds.has(k)) folds.delete(k); else folds.add(k);
      keep(K.folds, JSON.stringify([...folds].slice(-100)));
      draw();
    } else if (act === 'copy') copyMessage(a);
    else if (act === 'charged') { const it = data.items.find((x) => x.id === id); if (it) chargedForm(it); }
    else if (act === 'edit') { const it = data.items.find((x) => x.id === id); if (it) itemForm(it); }
    else if (act === 'add') itemForm();
    else if (act === 'add-in') itemForm(null, id);
    else if (act === 'add-group') groupForm();
    else if (act === 'edit-group') { const g = data.groups.find((x) => x.id === id); if (g) groupForm(g); }
  };
  const onToggle = (e) => {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement) || !d.dataset.notes) return;
    if (d.open) openNotes.add(d.dataset.notes); else openNotes.delete(d.dataset.notes);
  };
  el.addEventListener('click', onClick);
  el.addEventListener('toggle', onToggle, true);
  const onMq = () => draw();
  mq.addEventListener('change', onMq);

  const refresh = async () => { await fetchAll(); draw(); };
  draw();
  await refresh();
  return {
    refresh,
    unmount() { el.removeEventListener('click', onClick); el.removeEventListener('toggle', onToggle, true); mq.removeEventListener('change', onMq); },
  };
}
