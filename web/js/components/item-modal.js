// Timeline item modal + item editor, and the plan helpers shared by the Timeline and Board views
// (model building, day ordering, parts of day, Show / To action / Price filters, price + review marks).
//
//   openItemModal({ itemId, days, feedback, onChanged, getOrder }) → { close } | null
//     days      GET /timeline days (with items)      feedback  item reviews (GET /feedback?type=item)
//     onChanged async () → { days, feedback } | void  (called after every write; return fresh data to redraw)
//     getOrder  () → [itemId…] page order for ← / → (defaults to every item in day order)
//   openItemEditor({ item?, dayId?, parent?, days, onSaved })
import { html, render, md, safeUrl, safeImageUrl, raw } from '../core/html.js';
import { api, isQueued } from '../core/api.js';
import { state, canEdit, tripPath, personName, personColor } from '../core/store.js';
import { openModal, confirmDialog, submitForm, field, icon, toast, attempt } from '../core/ui.js';
import { money, dateLong, dateFull, dateShort, dayName, plural } from '../core/format.js';
import { computePlan, stateChip, priceTier, tierThresholds } from '../shared/plan.js';
import { flightOf } from '../shared/journeys.js';
import { parseLatLng } from '../shared/geo.js';
import { mountReview } from './review.js';

// ---------------------------------------------------------------- kinds + icons
export const KINDS = ['flight', 'transport', 'hotel', 'resto', 'sight', 'activity', 'tour', 'shopping', 'visa', 'rest', 'other'];
export const KIND_LABEL = { flight: 'Chuyến bay', transport: 'Di chuyển', hotel: 'Khách sạn', resto: 'Ăn uống', sight: 'Tham quan', activity: 'Hoạt động', shopping: 'Mua sắm', tour: 'Tour', visa: 'Visa', rest: 'Nghỉ ngơi', other: 'Khác' };
const KIND_PATH = {
  flight: 'M14.5 1.5L1.5 7l5 2 2 5.5zM6.5 9l8-7.5',
  transport: 'M4.5 2h7A1.5 1.5 0 0113 3.5V10a1.5 1.5 0 01-1.5 1.5h-7A1.5 1.5 0 013 10V3.5A1.5 1.5 0 014.5 2zM3 7.5h10M5.5 9.5h.01M10.5 9.5h.01M5.5 11.5L4 14M10.5 11.5L12 14',
  hotel: 'M2 12.5V3.5M2 9h12v3.5M14 9V7.5A1.5 1.5 0 0012.5 6H7v3M4.5 7.5h.01',
  resto: 'M4 1.5v4a1.5 1.5 0 003 0v-4M5.5 7v7.5M11.5 14.5v-13C9.8 2.1 9 4 9 6.5V9h2.5',
  sight: 'M2 14h12M3.5 14V7.5M6.5 14V7.5M9.5 14V7.5M12.5 14V7.5M1.5 6L8 2l6.5 4z',
  activity: 'M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z',
  tour: 'M3.5 14.5V2M3.5 2.5h8.5L10.5 5.5 12 8.5H3.5',
  shopping: 'M3 5h10l-.8 9.5H3.8zM5.5 5V4a2.5 2.5 0 015 0v1',
  visa: 'M4 1.5h8v13H4zM8 8.5a2 2 0 100-4 2 2 0 000 4zM6 11.5h4',
  rest: 'M12.5 9.5A5 5 0 016.5 3.5a5 5 0 106 6z',
  other: 'M8 14.5a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM5.5 8h.01M8 8h.01M10.5 8h.01',
  sunrise: 'M1.5 12.5h13M4.5 12.5a3.5 3.5 0 017 0M8 3v3.5M3.4 6.9l1 1M12.6 6.9l-1 1',
  sun: 'M8 5.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1',
  bolt: 'M9 1.5L3.5 9H8l-1 5.5L12.5 7H8z',
  hourglass: 'M4 1.5h8M4 14.5h8M5 1.5c0 3.5 6 3.5 6 6.5s-6 3-6 6.5M11 1.5c0 3.5-6 3.5-6 6.5s6 3 6 6.5',
};
export const svgIcon = (name, cls = '') => raw(`<i class="ic ${cls}" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="${KIND_PATH[name] || KIND_PATH.other}"/></svg></i>`);
export const kindIcon = (kind) => svgIcon(KIND_PATH[kind] ? kind : 'other');
export const typeTile = (kind, cls = '') => html`<span class="type-tile t-${kind} ${cls}" title="${KIND_LABEL[kind] || kind}">${kindIcon(kind)}</span>`;
export const PARTS = [{ id: 0, label: 'Sáng', icon: 'sunrise' }, { id: 1, label: 'Chiều', icon: 'sun' }, { id: 2, label: 'Tối', icon: 'rest' }];

// Same mapping as server/domain/summary.js (breakdown "By type" columns).
const KIND_COL = { flight: 'flight', transport: 'transport', hotel: 'hotel', resto: 'resto', sight: 'activity', activity: 'activity', tour: 'tour', shopping: 'other', visa: 'visa', rest: 'other', other: 'other' };
export const BD_TYPE_LABEL = { flight: 'Chuyến bay', hotel: 'Khách sạn', transport: 'Di chuyển', tour: 'Tour', activity: 'Hoạt động', resto: 'Ăn uống', other: 'Mua sắm & khác', visa: 'Visa', prep: 'Chuẩn bị' };

// ---------------------------------------------------------------- local storage
export function loadPref(key, fallback) {
  try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
}
export function savePref(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: ignore */ }
}

// ---------------------------------------------------------------- time helpers
export const minutes = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);
const hhmm = (m) => `${String(Math.floor((((m % 1440) + 1440) % 1440) / 60)).padStart(2, '0')}:${String((((m % 60) + 60) % 60)).padStart(2, '0')}`;
export const utcLabel = (off) => {
  if (off === null || off === undefined) return '';
  const a = Math.abs(off);
  return `UTC${off < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`;
};
/** The viewer's own UTC offset stands in for "home" (days with tz_offset NULL are at home). */
export const homeOffset = () => -new Date().getTimezoneOffset();
/** "HH:MM" at home for a local time on a day with tz_offset, or '' when the day is at home time. */
export function homeTime(time, tzOffset) {
  if (!time || tzOffset === null || tzOffset === undefined || tzOffset === homeOffset()) return '';
  const m = minutes(time) - tzOffset + homeOffset();
  const shift = m < 0 ? ' −1 ngày' : m >= 1440 ? ' +1 ngày' : '';
  return hhmm(m) + shift;
}

// ---------------------------------------------------------------- model
/**
 * Minutes since the day's midnight for each timed item, in position order. An early time (before 06:00) placed
 * after a time more than 12 h later counts as after midnight (+24 h), e.g. a 00:30 arrival after a 23:00 flight.
 */
function absMinutes(items) {
  const out = new Map();
  let prev = null;
  for (const it of items) {
    if (!it.time_start) continue;
    const raw = minutes(it.time_start);
    out.set(it.id, prev !== null && raw < 360 && raw < prev - 720 ? raw + 1440 : raw);
    prev = raw;
  }
  return out;
}

/**
 * Order a day's top-level items (given in position order): timed items by time; untimed items keep their place
 * after the item they follow; untimed hotels go last.
 */
export function orderDay(items) {
  const abs = absMinutes(items);
  const groups = [];
  let cur = { key: -1, list: [] };
  groups.push(cur);
  for (const it of items) {
    if (abs.has(it.id)) { cur = { key: abs.get(it.id), list: [it] }; groups.push(cur); } else cur.list.push(it);
  }
  groups.sort((a, b) => a.key - b.key);
  const flat = groups.flatMap((g) => g.list);
  const lastHotel = (it) => it.kind === 'hotel' && !it.time_start;
  return flat.filter((it) => !lastHotel(it)).concat(flat.filter(lastHotel));
}

/** Minutes in a free-text duration ("5 h 30", "~2 h", "1h30", "45 min", "1.5 hours"), or null. */
export function durationMinutes(text) {
  const t = String(text || '').toLowerCase();
  const h = /(\d+(?:[.,]\d+)?)\s*(?:hours?|hrs?|h)(?![a-z])\s*(\d{1,2})?/.exec(t);
  if (h) return Math.round(Number(h[1].replace(',', '.')) * 60) + (h[2] ? Number(h[2]) : 0);
  const m = /(\d+)\s*(?:minutes?|mins?|m)(?![a-z])/.exec(t);
  return m ? Number(m[1]) : null;
}

/**
 * Timeline Compact rows (AC-TL-2): the day's core rows (`core` flag; flights always count as core — [I], the reference
 * data flags them). A day without any falls back to long transport (≥ 1 h, [I] threshold) and tours.
 * `ordered` = the day's top-level items in display order.
 */
export function coreRows(ordered) {
  const core = ordered.filter((it) => it.core || it.kind === 'flight');
  if (core.length) return core;
  return ordered.filter((it) => it.kind === 'tour' || (it.kind === 'transport' && (durationMinutes(it.duration) || 0) >= 60));
}

/** Part of day per item id (0 morning < 12:00, 1 afternoon < 18:00, 2 evening); never goes backwards within a day. */
export function partsOf(ordered) {
  const abs = absMinutes(ordered);
  const out = new Map();
  let part = 0;
  for (const it of ordered) {
    if (abs.has(it.id)) {
      const m = abs.get(it.id);
      part = Math.max(part, m >= 1440 ? 2 : m < 720 ? 0 : m < 1080 ? 1 : 2);
    }
    out.set(it.id, part);
  }
  return out;
}

export function buildModel(days, feedback) {
  const view = state.view;
  const base = view.trip.base_currency;
  const reviewers = view.people.filter((p) => p.user_id).map((p) => p.id);
  const items = [];
  const byId = new Map();
  const dayOf = new Map();
  const altsOf = new Map();
  days.forEach((d, i) => {
    d.index = i;
    for (const it of d.items) {
      items.push(it); byId.set(it.id, it); dayOf.set(it.id, d);
      if (it.parent_id) { if (!altsOf.has(it.parent_id)) altsOf.set(it.parent_id, []); altsOf.get(it.parent_id).push(it); }
    }
  });
  const plan = computePlan({ items, feedback, reviewers });
  const ordered = new Map();
  const parts = new Map();
  for (const d of days) {
    const list = orderDay(d.items.filter((it) => !it.parent_id && byId.has(it.id)));
    ordered.set(d.id, list);
    for (const [id, p] of partsOf(list)) { parts.set(id, p); for (const a of altsOf.get(id) || []) parts.set(a.id, p); }
  }
  const model = { days, feedback, items, byId, dayOf, altsOf, plan, ordered, parts, reviewers, base, thresholds: tierThresholds(base), facets: new Map() };
  for (const it of items) model.facets.set(it.id, facetsOf(model, it));
  return model;
}

/** Every item in page order: day by day, each item followed by its alternatives. */
export function sequence(model) {
  const out = [];
  for (const d of model.days) for (const it of model.ordered.get(d.id)) { out.push(it.id); for (const a of model.altsOf.get(it.id) || []) out.push(a.id); }
  return out;
}

export const priceOf = (it) => (it.price_pp !== null && it.price_pp !== undefined ? Number(it.price_pp) : it.paid_amount !== null && it.paid_amount !== undefined ? Number(it.paid_amount) : null);

function facetsOf(model, it) {
  const st = model.plan.get(it.id);
  const me = state.view.me ? state.view.me.person_id : null;
  const parent = it.parent_id ? model.plan.get(it.parent_id) : null;
  const closed = st.booked || (parent && parent.booked);
  const reviewed = st.confirmed.length + st.rejected.length > 0;
  return {
    decide: !closed && st.toDecide,
    hold: !closed && st.onHold,
    review: !closed && !st.fixed && !!me && st.waiting.includes(me),
    act: !closed && !st.fixed && reviewed ? st.waiting : [],
    tier: priceTier(priceOf(it), model.thresholds),
  };
}

export function bdKey(model, it, view) {
  const d = model.dayOf.get(it.id) || {};
  if (view === 'type') return KIND_COL[it.kind] || 'other';
  if (view === 'currency') return it.est_currency || model.base;
  if (view === 'country') return d.place || '—';
  return it.city || d.city || '—';
}
export const bdLabel = (bd) => (bd.view === 'type' ? BD_TYPE_LABEL[bd.key] || bd.key : bd.key);

// ---------------------------------------------------------------- filters (Show / To action / Price)
export const SHOWS = [['all', 'Tất cả'], ['decide', 'Cần quyết định'], ['hold', 'Tạm hoãn'], ['review', 'Cần góp ý']];
export const TIERS = [1, 2, 3, 4];
export const tierText = (t) => '$'.repeat(t);
export const emptyFilters = () => ({ show: 'all', act: null, tiers: [] });
export const filtersActive = (f) => f.show !== 'all' || !!f.act || f.tiers.length > 0 || !!(f.bd && f.bd.key !== null && f.bd.key !== undefined);

/** Does an item pass the filters? `skip` leaves one group out (to compute that group's counts). */
export function matches(model, it, f, skip = '') {
  const s = model.facets.get(it.id);
  if (!s) return false;
  if (skip !== 'show' && f.show !== 'all' && !s[f.show]) return false;
  if (skip !== 'act' && f.act && !s.act.includes(f.act)) return false;
  if (skip !== 'tier' && f.tiers.length && !f.tiers.includes(s.tier)) return false;
  if (skip !== 'bd' && f.bd && f.bd.key !== null && f.bd.key !== undefined && bdKey(model, it, f.bd.view) !== f.bd.key) return false;
  return true;
}

export function filterCounts(model, list, f) {
  const c = { show: {}, act: {}, tier: {} };
  for (const [v] of SHOWS) c.show[v] = 0;
  for (const p of model.reviewers) c.act[p] = 0;
  for (const t of TIERS) c.tier[t] = 0;
  for (const it of list) {
    const s = model.facets.get(it.id);
    if (matches(model, it, f, 'show')) { c.show.all += 1; for (const [v] of SHOWS.slice(1)) if (s[v]) c.show[v] += 1; }
    if (matches(model, it, f, 'act')) for (const p of s.act) if (p in c.act) c.act[p] += 1;
    if (matches(model, it, f, 'tier') && s.tier) c.tier[s.tier] += 1;
  }
  return c;
}

/** Toolbar groups; wire with wireFilters(). */
export function filterBar(f, c) {
  const people = state.view.people.filter((p) => p.user_id);
  return html`
    <div class="tb-group" role="group" aria-label="Hiển thị"><span class="toolbar-label">Hiển thị</span>
      <div class="seg">${SHOWS.map(([v, l]) => html`<button type="button" data-show="${v}" aria-pressed="${f.show === v}" ${!c.show[v] && f.show !== v ? 'disabled' : ''}>${l}<span class="n">${c.show[v]}</span></button>`)}</div></div>
    ${people.length > 1 ? html`<div class="tb-group" role="group" aria-label="Cần làm"><span class="toolbar-label">Cần làm</span>
      <div class="seg">${people.map((p) => html`<button type="button" class="pc-${p.color}" data-act="${p.id}" aria-pressed="${f.act === p.id}" ${!c.act[p.id] && f.act !== p.id ? 'disabled' : ''} title="${p.name} chưa góp ý, người khác đã góp ý"><span class="dot"></span> ${p.name}<span class="n">${c.act[p.id] || 0}</span></button>`)}</div></div>` : ''}
    <div class="tb-group" role="group" aria-label="Giá"><span class="toolbar-label">Giá</span>
      <div class="seg">${TIERS.map((t) => html`<button type="button" data-tier="${t}" aria-pressed="${f.tiers.includes(t)}" ${!c.tier[t] && !f.tiers.includes(t) ? 'disabled' : ''}>${tierText(t)}<span class="n">${c.tier[t]}</span></button>`)}</div></div>`;
}

export function wireFilters(root, f, onChange) {
  root.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => { f.show = b.dataset.show; onChange(); }));
  root.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => { f.act = f.act === b.dataset.act ? null : b.dataset.act; onChange(); }));
  root.querySelectorAll('[data-tier]').forEach((b) => b.addEventListener('click', () => {
    const t = Number(b.dataset.tier);
    f.tiers = f.tiers.includes(t) ? f.tiers.filter((x) => x !== t) : [...f.tiers, t].sort();
    onChange();
  }));
}

export function filterSummary(f) {
  const parts = [];
  if (f.show !== 'all') parts.push(SHOWS.find(([v]) => v === f.show)[1]);
  if (f.act) parts.push(`Cần làm: ${personName(f.act)}`);
  if (f.tiers.length) parts.push(f.tiers.map(tierText).join(' '));
  return parts.join(' · ');
}

/** "Góp ý của bạn: N đồng ý · N không đồng ý · N ghi chú" for the viewer, over items that still exist. */
export function reviewTally(model) {
  const me = state.view.me;
  const t = { confirmed: 0, rejected: 0, notes: 0 };
  if (!me) return null;
  for (const r of model.feedback) {
    if (r.target_type !== 'item' || r.person_id !== me.person_id || !model.byId.has(r.target_id)) continue;
    if (r.status === 'confirmed') t.confirmed += 1;
    if (r.status === 'rejected') t.rejected += 1;
    if (r.note) t.notes += 1;
  }
  return t;
}
export const tallyHtml = (t) => (t ? html`<span class="legend-item"><span class="dot pc-${personColor(state.view.me.person_id)}"></span>Góp ý của bạn: ${t.confirmed} đồng ý · ${t.rejected} không đồng ý · ${plural(t.notes, 'ghi chú')}</span>` : '');

// ---------------------------------------------------------------- everyone's review (Board hover card + modal, AC-BO-12)
let versionsCache = { trip: null, list: null, p: null };
/** Published versions of the trip (cached per trip) — to say which version addressed a review. */
export function loadVersions() {
  const tid = state.trip ? state.trip.id : null;
  if (versionsCache.trip === tid && versionsCache.p) return versionsCache.p;
  const entry = { trip: tid, list: null, p: null };
  entry.p = api.get(tripPath('/versions')).then((r) => { entry.list = (r && r.versions) || []; return entry.list; }).catch(() => { entry.list = []; return entry.list; });
  versionsCache = entry;
  return entry.p;
}
/** Version that shipped an addressed review = first version published at/after addressed_at (same rule as review.js). */
export function addressedIn(at, versions = versionsCache.list || []) {
  const v = versions.filter((x) => x.created_at >= at).sort((a, b) => (a.created_at < b.created_at ? -1 : 1))[0];
  return v ? v.label : 'phiên bản kế tiếp';
}
/** "10 tháng 11 lúc 16:49" in the viewer's time zone. */
export function reviewWhen(iso) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} tháng ${d.getMonth() + 1} lúc ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
/** One line per reviewer (people with an account): status, note, when, addressed. */
export function reviewLines(model, it) {
  const rows = model.feedback.filter((r) => r.target_type === 'item' && r.target_id === it.id);
  return model.reviewers.map((pid) => {
    const r = rows.find((x) => x.person_id === pid);
    const has = !!(r && (r.status || r.note));
    return { person: pid, status: has ? r.status : null, note: has ? r.note || '' : '', when: has ? r.updated_at : null, addressed: has ? r.addressed_at : null, has };
  });
}
export function reviewLinesHtml(lines, { notes = true } = {}) {
  if (!lines.length) return '';
  return html`<ul class="rv-lines">${lines.map((l) => html`<li class="pc-${personColor(l.person)}">
    <span class="person">${personName(l.person)}</span>
    ${l.status === 'confirmed' ? html`<span class="chip chip-ok chip-xs">Đã đồng ý</span>` : l.status === 'rejected' ? html`<span class="chip chip-bad chip-xs">Không đồng ý</span>` : l.has ? html`<span class="chip chip-xs">Chỉ ghi chú</span>` : html`<span class="faint">Chưa góp ý</span>`}
    ${l.when ? html`<span class="faint">${reviewWhen(l.when)}</span>` : ''}
    ${l.addressed ? html`<span class="chip chip-accent chip-xs">Đã xử lý trong ${addressedIn(l.addressed)}</span>` : ''}
    ${notes && l.note ? html`<span class="rv-line-note">“${l.note.length > 220 ? `${l.note.slice(0, 220)}…` : l.note}”</span>` : ''}
  </li>`)}</ul>`;
}

// ---------------------------------------------------------------- bits of an item
export const itemTitle = (it) => it.short_title || it.title;

/** Review marks: one per person who reviewed (✓ / ✕ / note). */
export function reviewMarks(model, it) {
  const rows = model.feedback.filter((r) => r.target_type === 'item' && r.target_id === it.id && (r.status || r.note));
  if (!rows.length) return '';
  return html`<span class="rv-marks">${rows.map((r) => html`<span class="rv pc-${personColor(r.person_id)} ${r.status ? `rv-${r.status}` : 'rv-note'}" title="${personName(r.person_id)}: ${r.status === 'confirmed' ? 'đồng ý' : r.status === 'rejected' ? 'không đồng ý' : 'ghi chú'}${r.note ? ` — ${r.note.slice(0, 120)}` : ''}">${r.status === 'confirmed' ? '✓' : r.status === 'rejected' ? '✕' : '✎'}</span>`)}</span>`;
}

export function chipsFor(model, it, { withState = true } = {}) {
  const st = model.plan.get(it.id);
  const chip = withState ? stateChip(st, personName) : null;
  const out = [];
  if (st.toDecide && !(chip && chip.text === 'Cần quyết định')) out.push(html`<span class="chip chip-warn">${svgIcon('hourglass')}Cần quyết định</span>`);
  if (st.booked && !(chip && chip.text === 'Đã đặt')) out.push(html`<span class="chip chip-ok">${icon('check')}Đã đặt</span>`);
  if (chip) {
    const waiting = st.state === 'in' && !st.agreed && !st.toDecide && !st.booked && st.waiting.length === 1 ? st.waiting[0] : null;
    out.push(html`<span class="chip chip-${chip.tone} ${waiting ? `pc-${personColor(waiting)} chip-person` : ''}">${chip.text}</span>`);
  }
  return out;
}

/**
 * Price block: base per person (bold, VND rounded up to 5,000 as a planned figure, AC-FR-24), local amount small,
 * "ước tính" tag, "?" when unpriced, "Miễn phí" for 0, "đã gồm" for a later flight leg priced on its first leg (`included`).
 * Paid amounts stay exact.
 */
export function priceHtml(model, it, { saving = true, included = false } = {}) {
  const base = model.base;
  const local = it.est_amount !== null && it.est_amount !== undefined && it.est_currency && it.est_currency !== base ? money(it.est_amount, it.est_currency) : '';
  const st = model.plan.get(it.id);
  const est = it.est_placeholder ? html`<span class="est-tag" title="Ước tính ngân sách, chưa phải giá thật">ước tính</span>` : '';
  let main;
  if (included && !it.price_pp && !it.paid_amount) main = html`<span class="pr-incl" title="Đã gồm trong giá chặng đầu của vé này">đã gồm</span>`;
  else if (it.price_pp === 0) main = html`<span class="pr-free">Miễn phí</span>`;
  else if (it.price_pp === null || it.price_pp === undefined) main = it.paid_amount ? html`<b>${money(it.paid_amount, base)}</b>` : html`<span class="pr-none" title="Chưa có giá">?</span>`;
  else main = html`<b class="${it.est_placeholder ? 'pr-est' : ''}">${money(it.price_pp, base, { glance: true })}</b>`;
  const paid = it.paid_amount !== null && it.paid_amount !== undefined && it.price_pp !== null && it.price_pp !== undefined
    ? html`<span class="pr-paid">${it.paid_amount >= it.price_pp ? 'đã trả' : `đã trả ${money(it.paid_amount, base)}`}</span>` : '';
  const sv = saving && it.parent_id && st && st.saving !== null && st.saving !== 0
    ? html`<span class="pr-saving ${st.saving > 0 ? 'good' : ''}">${st.saving > 0 ? `tiết kiệm ${money(st.saving, base, { glance: true })}` : `+${money(-st.saving, base, { glance: true })}`}</span>` : '';
  return html`<span class="price">${local ? html`<span class="pr-local">${local}</span>` : ''}${main}${est}${paid}${sv}</span>`;
}

export function timeHtml(it, day, { home = true } = {}) {
  if (!it.time_start) return '';
  const ht = home ? homeTime(it.time_start, day && day.tz_offset) : '';
  return html`<span class="tm ${it.time_fixed ? 'tm-fixed' : ''}" title="${it.time_fixed ? 'Giờ cố định' : 'Giờ địa phương'}">${it.time_fixed ? icon('clock') : ''}${it.time_start}</span>${ht ? html`<span class="tm-home" title="Giờ của bạn">${ht}</span>` : ''}`;
}

// ---------------------------------------------------------------- deep link
export const hashItemId = () => {
  const m = /^#card=([^&]+)/.exec(location.hash || '');
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
};
const setHash = (id) => history.replaceState(history.state, '', `${location.pathname}${location.search}#card=${encodeURIComponent(id)}`);
const clearHash = () => { if (location.hash) history.replaceState(history.state, '', `${location.pathname}${location.search}`); };

// ---------------------------------------------------------------- the modal
export function openItemModal({ itemId, days, feedback, onChanged, getOrder }) {
  let model = buildModel(days, feedback);
  if (!model.byId.has(itemId)) return null;
  let current = itemId;
  const order = () => {
    const seq = (getOrder && getOrder()) || [];
    return seq.includes(current) ? seq.filter((id) => model.byId.has(id)) : sequence(model);
  };

  const m = openModal({
    title: '',
    wide: true,
    className: 'item-modal',
    body: html`<div class="im" data-im></div><p class="sr-only" aria-live="polite" data-live></p>`,
    onClose: clearHash,
  });
  const dlg = m.el;
  const host = dlg.querySelector('[data-im]');
  const live = dlg.querySelector('[data-live]');

  const refreshData = async () => {
    const fresh = onChanged ? await onChanged() : null;
    if (fresh && fresh.days) model = buildModel(fresh.days, fresh.feedback || model.feedback);
  };

  const go = (id) => {
    if (!id || id === current || !model.byId.has(id)) return;
    host.querySelector('[data-save]')?.click(); // keep a typed comment (the review block skips unchanged notes)
    current = id;
    draw();
    dlg.querySelector('.modal-body')?.scrollTo?.(0, 0);
    dlg.scrollTo?.(0, 0);
  };
  const step = (delta) => { const seq = order(); const i = seq.indexOf(current); const j = i + delta; if (j >= 0 && j < seq.length) go(seq[j]); };
  const dayEdge = (end) => {
    const seq = order(); const d = model.dayOf.get(current);
    const same = seq.filter((id) => model.dayOf.get(id) === d);
    go(end ? same[same.length - 1] : same[0]);
  };
  const dayStep = (delta) => {
    const seq = order(); const d = model.dayOf.get(current);
    const idx = d.index;
    const target = delta > 0 ? seq.find((id) => model.dayOf.get(id).index > idx) : (() => {
      const before = seq.filter((id) => model.dayOf.get(id).index < idx);
      if (!before.length) return null;
      const di = model.dayOf.get(before[before.length - 1]).index;
      return before.find((id) => model.dayOf.get(id).index === di);
    })();
    go(target);
  };

  dlg.addEventListener('keydown', (e) => {
    const t = e.target;
    const typing = t && t.matches && t.matches('input, textarea, select, [contenteditable="true"]');
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { if (!typing) { e.preventDefault(); host.querySelector('[data-save]')?.click(); } return; }
    if (typing || e.altKey || e.ctrlKey || e.metaKey) return;
    const keys = {
      ArrowRight: () => step(1), j: () => step(1), J: () => step(1),
      ArrowLeft: () => step(-1), k: () => step(-1), K: () => step(-1),
      Home: () => dayEdge(false), End: () => dayEdge(true),
      PageDown: () => dayStep(1), PageUp: () => dayStep(-1),
      n: () => host.querySelector('.review-note')?.focus(), N: () => host.querySelector('.review-note')?.focus(),
    };
    if (keys[e.key]) { e.preventDefault(); keys[e.key](); }
  });

  function draw() {
    const it = model.byId.get(current);
    if (!it) { m.close(); return; }
    const day = model.dayOf.get(it.id);
    const st = model.plan.get(it.id);
    const seq = order();
    const pos = seq.indexOf(it.id);
    setHash(it.id);
    dlg.setAttribute('aria-label', `${KIND_LABEL[it.kind]}: ${itemTitle(it)}`);
    dlg.querySelector('.modal-title').textContent = `Ngày ${day.index + 1}/${model.days.length} · ${dayName(day.date)} ${dateShort(day.date)}${day.city ? ` · ${day.city}` : ''}`;
    live.textContent = `Thẻ ${pos + 1}/${seq.length}: ${itemTitle(it)}, ${dateLong(day.date)}`;
    const img = safeImageUrl(it.image_url);
    const parent = it.parent_id ? model.byId.get(it.parent_id) : null;
    const alts = model.altsOf.get(it.id) || [];
    const editor = canEdit();
    const notesOnly = !st.booked && st.fixed;
    const bullets = (it.detail || '').split(' · ').map((s) => s.trim()).filter(Boolean);
    const noteLines = (it.note || '').split('\n').map((s) => s.trim()).filter(Boolean);

    render(host, html`
      <div class="im-hero t-${it.kind} ${img ? 'has-photo' : ''}">
        <div class="im-face">${kindIcon(it.kind)}</div>
        ${img ? html`<img class="im-photo" src="${img}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
        ${img && it.image_credit ? html`<span class="im-credit">Ảnh: ${it.image_credit}</span>` : ''}
        <div class="im-hero-tools"><button type="button" class="btn btn-sm im-share" data-share>${icon('share')}<span>Chia sẻ</span></button></div>
      </div>
      <div class="im-share-box" hidden></div>
      <div class="im-eyebrow">${typeTile(it.kind, 'sm')}<span class="eyebrow">${KIND_LABEL[it.kind]}${parent ? ' · Phương án khác' : ''}</span><span class="im-chips" data-chips>${chipsFor(model, it)}</span></div>
      <h3 class="im-title">${md(it.title)}</h3>
      ${it.sub ? html`<p class="muted im-sub">${md(it.sub)}</p>` : ''}
      <dl class="facts im-facts">${facts(model, it, day, st)}</dl>
      ${parent ? html`<div class="im-rel"><span class="eyebrow">Phương án khác của</span> <button type="button" class="btn-link" data-goto="${parent.id}">${itemTitle(parent)}</button>
        ${st.saving !== null && st.saving !== 0 ? html` · <span class="pr-saving ${st.saving > 0 ? 'good' : ''}">${st.saving > 0 ? `tiết kiệm ${money(st.saving, model.base, { glance: true })}` : `đắt hơn ${money(-st.saving, model.base, { glance: true })}`}</span>` : ''}
        ${it.tradeoff ? html`<p class="small"><b>Đánh đổi:</b> ${md(it.tradeoff)}</p>` : ''}</div>` : ''}
      ${alts.length ? html`<div class="im-rel"><span class="eyebrow">${plural(alts.length, 'phương án khác')}</span><ul class="im-alts">${alts.map((a) => {
        const ast = model.plan.get(a.id);
        return html`<li><button type="button" class="btn-link" data-goto="${a.id}">${itemTitle(a)}</button>
          ${ast.saving !== null && ast.saving !== 0 ? html` <span class="pr-saving ${ast.saving > 0 ? 'good' : ''}">${ast.saving > 0 ? `tiết kiệm ${money(ast.saving, model.base, { glance: true })}` : `+${money(-ast.saving, model.base, { glance: true })}`}</span>` : ''}
          ${chipsFor(model, a)}${a.tradeoff ? html`<span class="small muted"> — ${a.tradeoff}</span>` : ''}</li>`;
      })}</ul></div>` : ''}
      ${bullets.length > 1 ? html`<ul class="im-detail">${bullets.map((b) => html`<li>${md(b)}</li>`)}</ul>` : bullets.length ? html`<p class="im-detail">${md(bullets[0])}</p>` : ''}
      ${noteLines.length ? html`<div class="im-note"><span class="eyebrow">Ghi chú của người lên kế hoạch</span>${noteLines.length > 1 ? html`<ul>${noteLines.map((l) => html`<li>${md(l)}</li>`)}</ul>` : html`<p>${md(noteLines[0])}</p>`}</div>` : ''}
      ${model.reviewers.length > 1 ? html`<div class="im-everyone"><span class="eyebrow">Ý kiến của mọi người</span>${reviewLinesHtml(reviewLines(model, it), { notes: st.booked })}</div>` : ''}
      ${st.booked ? html`<div class="im-booked">${icon('check')}<div><b>Đã đặt${it.paid_amount ? ' và trả tiền' : ''}</b>
          <p class="small">${it.paid_amount ? html`Đã trả ${money(it.paid_amount, model.base)} mỗi người. ` : ''}${it.done ? (it.done_set ? 'Đã đánh dấu xong. ' : 'Được tính là xong cho đến khi có người bỏ đánh dấu. ') : 'Đã bỏ đánh dấu trên Bảng tổng. '}Mục đã đặt là đã chốt: không cần góp ý.</p></div></div>`
        : html`${notesOnly ? html`<p class="notice small">${icon('info')}<span>${KIND_LABEL[it.kind]} là mục cố định: góp ý ở đây là ghi chú cho người lên kế hoạch, không làm thay đổi kế hoạch.</span></p>` : ''}
          <div class="im-review ${notesOnly ? 'notes-only' : ''}" data-review></div>`}
      ${editor ? html`<div class="im-actions">
          <button type="button" class="btn btn-sm" data-edit>${icon('edit')}Sửa</button>
          ${!parent ? html`<button type="button" class="btn btn-sm" data-alt>${icon('plus')}Thêm phương án khác</button>` : ''}
          <label class="check small im-done"><input type="checkbox" data-done ${it.done ? 'checked' : ''}> ${st.booked ? 'Đã đặt hoặc xong' : 'Xong'}</label>
          ${!parent && !it.time_start ? html`<button type="button" class="btn btn-sm btn-ghost" data-move="-1" title="Sớm hơn trong ngày">↑ Sớm hơn</button><button type="button" class="btn btn-sm btn-ghost" data-move="1" title="Muộn hơn trong ngày">↓ Muộn hơn</button>` : ''}
          <span class="grow"></span>
          <button type="button" class="btn btn-sm btn-danger-ghost" data-delete>${icon('trash')}Xóa</button>
        </div>` : ''}
      <nav class="im-nav" aria-label="Chuyển giữa các mục">
        <button type="button" class="icon-btn im-arrow" data-step="-1" ${pos <= 0 ? 'disabled' : ''} aria-label="Mục trước">${icon('back')}</button>
        <span class="small faint">${pos + 1}/${seq.length}</span>
        <button type="button" class="icon-btn im-arrow im-next" data-step="1" ${pos >= seq.length - 1 ? 'disabled' : ''} aria-label="Mục sau">${icon('back')}</button>
        <span class="tiny faint im-hint">← → chuyển mục · Home/End đầu/cuối ngày · PgUp/PgDn đổi ngày · N góp ý · Esc đóng</span>
      </nav>`);

    const photo = host.querySelector('.im-photo');
    if (photo) photo.addEventListener('error', () => { photo.remove(); host.querySelector('.im-hero').classList.remove('has-photo'); host.querySelector('.im-credit')?.remove(); });
    host.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => go(b.dataset.goto)));
    host.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step))));
    host.querySelector('[data-share]').addEventListener('click', (e) => share(e.currentTarget, it));
    const rv = host.querySelector('[data-review]');
    if (rv) {
      mountReview(rv, {
        targetType: 'item', targetId: it.id, feedback: model.feedback,
        onSaved: (row) => {
          const fb = model.feedback.filter((r) => r.id !== row.id && !(r.target_id === row.target_id && r.person_id === row.person_id && r.target_type === row.target_type));
          fb.push(row);
          model = buildModel(model.days, fb);
          const chips = host.querySelector('[data-chips]');
          if (chips && model.byId.has(current)) render(chips, html`${chipsFor(model, model.byId.get(current))}`);
          refreshData().catch(() => {});
        },
      });
    }
    if (!editor) return;
    host.querySelector('[data-edit]').addEventListener('click', () => openItemEditor({ item: it, days: model.days, onSaved: async () => { await refreshData(); draw(); } }));
    host.querySelector('[data-alt]')?.addEventListener('click', () => openItemEditor({ parent: it, days: model.days, onSaved: async (saved) => { await refreshData(); if (saved && model.byId.has(saved.id)) current = saved.id; draw(); } }));
    host.querySelector('[data-done]').addEventListener('change', async (e) => {
      const box = e.currentTarget;
      const want = box.checked;
      const r = await attempt(() => api.post(tripPath(`/items/${it.id}/done`), { done: want }, { queue: { label: `${want ? 'Xong' : 'Chưa xong'}: ${itemTitle(it)}`, meta: { kind: 'item-done', itemId: it.id, done: want } } }));
      if (!r) { box.checked = !want; return; }
      if (isQueued(r)) {
        Object.assign(it, { done: want, done_set: true, pending: true });
        toast('Đã lưu trên trình duyệt này: sẽ gửi khi có mạng trở lại.');
        draw();
        return;
      }
      it.done = r.item.done;
      it.done_set = r.item.done_set;
      await refreshData();
      draw();
    });
    host.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', async () => {
      const list = model.ordered.get(day.id).map((x) => x.id);
      const i = list.indexOf(it.id); const j = i + Number(b.dataset.move);
      if (i < 0 || j < 0 || j >= list.length) return;
      // swap in position order (the server keeps items by position; timed items still sort by time)
      const byPos = day.items.filter((x) => !x.parent_id).map((x) => x.id);
      const a = byPos.indexOf(list[i]); const c = byPos.indexOf(list[j]);
      [byPos[a], byPos[c]] = [byPos[c], byPos[a]];
      const ok = await attempt(() => api.post(tripPath(`/days/${day.id}/reorder`), { ids: byPos }));
      if (ok) { await refreshData(); draw(); }
    }));
    host.querySelector('[data-delete]').addEventListener('click', async () => {
      const n = alts.length;
      if (!await confirmDialog(`Xóa "${itemTitle(it)}"${n ? ` và ${plural(n, 'phương án khác')} của mục này` : ''}? Góp ý về mục này chỉ còn lưu trong nhật ký thay đổi.`, { okLabel: 'Xóa', danger: true })) return;
      const seqNow = order(); const i = seqNow.indexOf(it.id);
      const next = seqNow.slice(i + 1).find((id) => id !== it.id && model.byId.get(id)?.parent_id !== it.id) || seqNow.slice(0, i).reverse().find((id) => model.byId.get(id)?.parent_id !== it.id);
      const ok = await attempt(() => api.del(tripPath(`/items/${it.id}`), { version: it.version }), 'Đã xóa');
      if (!ok) { await refreshData(); draw(); return; }
      await refreshData();
      if (next && model.byId.has(next)) { current = next; draw(); } else m.close();
    });
  }

  draw();
  return { close: m.close, el: dlg };
}

function facts(model, it, day, st) {
  const base = model.base;
  const out = [];
  const add = (label, value) => { if (value !== '' && value !== null && value !== undefined && value !== false) out.push(html`<div><dt>${label}</dt><dd>${value}</dd></div>`); };
  add('Ngày', dateFull(day.date));
  if (it.time_start) {
    const ht = homeTime(it.time_start, day.tz_offset);
    add('Giờ', html`${it.time_start}${ht ? html` giờ địa phương (${utcLabel(day.tz_offset)})<br><span class="muted">${ht} giờ của bạn</span>` : ''}${it.time_fixed ? html` <span class="chip chip-strict">${icon('clock')}Giờ cố định</span>` : ''}`);
  }
  if (it.is_action) add('Cần làm', html`<span class="chip chip-strict">${svgIcon('bolt')}Cần thực hiện</span>`);
  add('Thời lượng', it.duration);
  add('Thành phố', it.city || day.city ? html`${day.flag ? `${day.flag} ` : ''}${it.city || day.city}` : '');
  add('Địa điểm', it.location);
  const local = it.est_amount !== null && it.est_amount !== undefined && it.est_currency ? money(it.est_amount, it.est_currency) : '';
  const est = it.est_placeholder ? html` <span class="est-tag">ước tính</span>` : '';
  if (it.paid_amount !== null && it.paid_amount !== undefined) {
    add('Dự kiến', it.price_pp !== null && it.price_pp !== undefined ? html`${money(it.price_pp, base, { glance: true })}${local && it.est_currency !== base ? html` <span class="muted">(${local})</span>` : ''}${est}` : '—');
    add('Đã trả', money(it.paid_amount, base));
  } else {
    add('Giá mỗi người', it.price_pp === 0 ? 'Miễn phí' : it.price_pp === null || it.price_pp === undefined ? (local ? html`${local}${est} <span class="muted">· chưa quy đổi</span>` : 'Chưa có giá')
      : html`${money(it.price_pp, base, { glance: true })}${local && it.est_currency !== base ? html` <span class="muted">(${local})</span>` : ''}${est}`);
  }
  const rawX = it.extra && typeof it.extra === 'object' ? it.extra : {};
  const x = { ...rawX, ...(rawX.flight && typeof rawX.flight === 'object' ? rawX.flight : {}) };
  delete x.flight;
  const route = it.kind === 'flight' ? flightOf(it) : x;
  if (route.dep || route.arr) add('Lộ trình', `${route.dep || '?'} → ${route.arr || '?'}`);
  const XL = { airline: 'Hãng bay', code: 'Số hiệu chuyến bay', aircraft: 'Máy bay', bags: 'Hành lý', ticket: 'Vé', seat: 'Ghế', terminal: 'Nhà ga', checkin: 'Check-in', checkout: 'Check-out', room: 'Phòng', breakfast: 'Bữa sáng', cancel: 'Chính sách hủy' };
  for (const [k, label] of Object.entries(XL)) if (x[k] !== undefined && x[k] !== null && x[k] !== '') add(label, typeof x[k] === 'boolean' ? (x[k] ? 'Đã gồm' : 'Không gồm') : String(x[k]));
  for (const [k, v] of Object.entries(x)) if (!XL[k] && !['dep', 'arr'].includes(k) && (typeof v === 'string' || typeof v === 'number')) add(k.replace(/_/g, ' '), String(v));
  const map = safeUrl(it.map_url);
  if (map) add('Bản đồ', html`<a href="${map}" target="_blank" rel="noopener noreferrer">${icon('pin')} Mở bản đồ</a>`);
  const link = safeUrl(it.link);
  if (link) add('Liên kết', html`<a href="${link}" target="_blank" rel="noopener noreferrer">${icon('external')} ${linkHost(link)}</a>`);
  if (it.done) add('Xong', it.done_set ? 'Đã đánh dấu trên Bảng tổng' : 'Đã đặt nên được tính là xong');
  if (st.agreed) add('Đồng thuận', 'Mọi người đã đồng ý');
  return out;
}
const linkHost = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return 'Mở liên kết'; } };

async function share(btn, it) {
  const url = `${location.origin}${location.pathname}${location.search}#card=${encodeURIComponent(it.id)}`;
  const label = btn.querySelector('span');
  if (navigator.share && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: itemTitle(it), url }); return; } catch { /* cancelled: fall back to copy */ }
  }
  try {
    await navigator.clipboard.writeText(url);
    label.textContent = 'Đã sao chép liên kết';
    setTimeout(() => { label.textContent = 'Chia sẻ'; }, 1800);
  } catch {
    const box = btn.closest('.im').querySelector('.im-share-box');
    box.hidden = false;
    render(box, html`<label class="field"><span class="field-label">Sao chép liên kết này</span><input readonly value="${url}"></label>`);
    const input = box.querySelector('input');
    input.focus();
    input.select();
  }
}

/** Open the item at #card=<id> (if any). Returns true when a modal opened. */
export function openFromHash(opts) {
  const id = hashItemId();
  if (!id) return false;
  return !!openItemModal({ ...opts, itemId: id });
}

// ---------------------------------------------------------------- editor
const X_FIELDS = [['code', 'Số hiệu chuyến bay'], ['airline', 'Hãng bay'], ['dep', 'Từ (sân bay)'], ['arr', 'Đến (sân bay)'], ['aircraft', 'Máy bay'], ['bags', 'Hành lý'], ['ticket', 'Vé'], ['seat', 'Ghế']];

export function openItemEditor({ item = null, dayId = null, parent = null, days, onSaved }) {
  const base = state.view.trip.base_currency;
  const isAlt = !!(parent || (item && item.parent_id));
  const v = item || { kind: parent ? parent.kind : 'activity', day_id: parent ? parent.day_id : dayId || (days[0] && days[0].id) };
  let version = item ? item.version : null;
  const x0 = (item && item.extra && typeof item.extra === 'object') ? item.extra : {};
  // flight details live in extra.flight (schema comment in 002_features.sql); older rows kept them flat in extra
  const xf = x0.flight && typeof x0.flight === 'object' ? x0.flight : {};
  const x = { ...x0, ...xf };
  const val = (k) => (v[k] === null || v[k] === undefined ? '' : v[k]);
  const check = (name, label, hint = '') => html`<label class="check small" title="${hint}"><input type="checkbox" name="${name}" ${v[name] ? 'checked' : ''}> ${label}</label>`;
  const title = item ? `Sửa ${isAlt ? 'phương án khác' : 'mục'}` : parent ? `Phương án khác cho “${itemTitle(parent)}”` : 'Mục mới';

  openModal({
    title,
    wide: true,
    body: html`<form class="form item-form" novalidate>
      <div class="grid2">
        ${field('Loại', html`<select name="kind">${KINDS.map((k) => html`<option value="${k}" ${v.kind === k ? 'selected' : ''}>${KIND_LABEL[k]}</option>`)}</select>`)}
        ${field('Ngày', html`<select name="day_id" ${isAlt ? 'disabled' : ''}>${days.map((d, i) => html`<option value="${d.id}" ${v.day_id === d.id ? 'selected' : ''}>Ngày ${i + 1} · ${dayName(d.date)} ${dateShort(d.date)}${d.city ? ` · ${d.city}` : ''}</option>`)}</select>`, isAlt ? 'Phương án khác luôn ở cùng ngày với mục gốc' : '')}
      </div>
      ${field('Tiêu đề', html`<input name="title" required maxlength="300" value="${val('title')}" placeholder="Fushimi Inari lúc bình minh">`, 'Hỗ trợ **in đậm**, ==điểm chính==, [[cần kiểm tra]] và [nhãn](https://…)')}
      <div class="grid2">
        ${field('Tiêu đề ngắn', html`<input name="short_title" maxlength="120" value="${val('short_title')}">`, 'Tiêu đề trên thẻ khi tiêu đề chính dài')}
        ${field('Phụ đề', html`<input name="sub" maxlength="300" value="${val('sub')}">`)}
      </div>
      <div class="grid3">
        ${field('Giờ (địa phương)', html`<input name="time_start" type="time" value="${val('time_start')}">`)}
        ${field('Thời lượng', html`<input name="duration" maxlength="40" value="${val('duration')}" placeholder="~2 h">`)}
        ${field('Thành phố', html`<input name="city" maxlength="80" value="${val('city')}">`)}
      </div>
      ${field('Địa điểm', html`<input name="location" maxlength="300" value="${val('location')}" placeholder="Địa chỉ, nhà ga hoặc “A → B”">`)}
      <fieldset class="row gap wrap-row"><legend>Đánh dấu</legend>
        ${check('time_fixed', 'Giờ cố định', 'Không dời được (vé, đặt chỗ)')}
        ${check('is_action', 'Cần thực hiện', 'Đặt chỗ, gọi điện, mua…')}
        ${check('to_decide', 'Cần quyết định')}
        ${check('core', 'Bước chính', 'Hiện trong “Chính & có giá” kể cả khi miễn phí')}
        ${check('booked', 'Đã đặt')}
      </fieldset>
      <fieldset class="form"><legend>Giá mỗi người</legend>
        <div class="grid3">
          ${field(`Giá (${base})`, html`<input name="price_pp" type="number" min="0" step="any" data-type="number" value="${val('price_pp')}">`, 'Để trống = chưa có giá · 0 = miễn phí')}
          ${field('Số tiền địa phương', html`<input name="est_amount" type="number" min="0" step="any" data-type="number" value="${val('est_amount')}">`)}
          ${field('Tiền tệ', html`<input name="est_currency" maxlength="3" value="${val('est_currency')}" placeholder="JPY" autocapitalize="characters">`)}
        </div>
        <div class="grid2">
          ${field(`Đã trả (${base})`, html`<input name="paid_amount" type="number" min="0" step="any" data-type="number" value="${val('paid_amount')}">`)}
          <div class="field">${check('est_placeholder', 'Ước tính ngân sách, chưa phải giá thật')}</div>
        </div>
      </fieldset>
      <fieldset class="form" data-flight ${v.kind === 'flight' ? '' : 'hidden'}><legend>Chi tiết chuyến bay</legend>
        <div class="grid3">${X_FIELDS.map(([k, l]) => field(l, html`<input name="x_${k}" maxlength="80" value="${x[k] === undefined || x[k] === null ? '' : x[k]}">`))}</div>
      </fieldset>
      <details class="item-form-more" ${v.map_url || v.link || v.image_url || (v.lat !== null && v.lat !== undefined) ? 'open' : ''}><summary>Liên kết, bản đồ và ảnh</summary>
        <div class="form">
          <div class="grid2">
            ${field('Link bản đồ', html`<input name="map_url" type="url" maxlength="2000" value="${val('map_url')}" placeholder="https://maps.google.com/…">`)}
            ${field('Trang web', html`<input name="link" type="url" maxlength="2000" value="${val('link')}" placeholder="https://…">`)}
          </div>
          <div class="grid3">
            ${field('Vĩ độ', html`<input name="lat" type="number" data-type="number" step="any" min="-90" max="90" value="${val('lat')}" placeholder="35.0116">`)}
            ${field('Kinh độ', html`<input name="lng" type="number" data-type="number" step="any" min="-180" max="180" value="${val('lng')}" placeholder="135.7681">`)}
            ${field('Dán link Google Maps', html`<input data-geo-paste type="text" inputmode="url" placeholder="https://www.google.com/maps/…/@35.01,135.76" aria-describedby="geo-paste-hint">`, html`<span id="geo-paste-hint" data-geo-hint>Tự điền vĩ độ, kinh độ để mục hiện trên Bản đồ</span>`)}
          </div>
          <div class="grid2">
            ${field('URL ảnh', html`<input name="image_url" type="text" inputmode="url" maxlength="2000" value="${val('image_url')}" placeholder="https://… hoặc /assets/photos/…">`)}
            ${field('Nguồn ảnh', html`<input name="image_credit" maxlength="300" value="${val('image_credit')}">`)}
          </div>
        </div>
      </details>
      ${field('Chi tiết', html`<textarea name="detail" rows="3" maxlength="8000">${val('detail')}</textarea>`, 'Ngăn cách các ý bằng “ · ” để hiện thành danh sách gạch đầu dòng')}
      ${field('Ghi chú của người lên kế hoạch', html`<textarea name="note" rows="2" maxlength="4000">${val('note')}</textarea>`)}
      ${field('Tóm tắt', html`<input name="brief" maxlength="500" value="${val('brief')}">`, 'Một dòng hiện trên Bảng tổng')}
      ${isAlt ? field('Đánh đổi', html`<textarea name="tradeoff" rows="2" maxlength="1000">${val('tradeoff')}</textarea>`, 'Lý do có thể chọn phương án này') : ''}
      <div class="form-actions"><button class="btn" type="button" data-close>Hủy</button><button class="btn btn-primary" type="submit">${item ? 'Lưu' : 'Thêm'}</button></div>
    </form>`,
    onMount: (dlg, close) => {
      const form = dlg.querySelector('form');
      const flight = form.querySelector('[data-flight]');
      const syncKind = () => {
        const on = form.elements.kind.value === 'flight';
        flight.hidden = !on;
        flight.querySelectorAll('input').forEach((i) => { i.disabled = !on; });
      };
      syncKind();
      form.elements.kind.addEventListener('change', syncKind);
      // Map page: a pasted Google Maps / OSM link (or "lat, lng") fills the coordinates; the link becomes map_url.
      const geoHint = form.querySelector('[data-geo-hint]');
      const takeGeo = (text, setUrl) => {
        const p = parseLatLng(text);
        if (!p) return false;
        form.elements.lat.value = String(p.lat);
        form.elements.lng.value = String(p.lng);
        if (setUrl && !form.elements.map_url.value.trim() && /^https?:\/\//i.test(text.trim())) form.elements.map_url.value = text.trim();
        geoHint.textContent = `Đã lấy tọa độ ${p.lat}, ${p.lng}`;
        return true;
      };
      form.querySelector('[data-geo-paste]').addEventListener('input', (e) => {
        if (!e.target.value.trim()) return;
        if (!takeGeo(e.target.value, true)) geoHint.textContent = 'Link này không có tọa độ. Mở địa điểm trên Google Maps rồi sao chép link đầy đủ (có @vĩ độ,kinh độ).';
      });
      form.elements.map_url.addEventListener('change', (e) => { if (!form.elements.lat.value && !form.elements.lng.value) takeGeo(e.target.value, false); });
      form.elements.title.focus();
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await submitForm(form, async (d) => {
          const body = {};
          const extra = { ...x0 };
          const flight = { ...xf };
          for (const [k] of X_FIELDS) if (k in extra) { if (!(k in flight)) flight[k] = extra[k]; delete extra[k]; } // migrate flat keys
          delete extra.flight;
          for (const [k, value] of Object.entries(d)) {
            if (k.startsWith('x_')) { const key = k.slice(2); if (value === null) delete flight[key]; else flight[key] = value; } else body[k] = value;
          }
          if (Object.keys(flight).length) extra.flight = flight;
          body.extra = Object.keys(extra).length ? extra : null;
          if (body.est_currency) body.est_currency = String(body.est_currency).toUpperCase();
          const dayTo = body.day_id;
          delete body.day_id;
          if (!item) {
            return api.post(tripPath('/items'), parent ? { ...body, parent_id: parent.id } : { ...body, day_id: dayTo });
          }
          let res = await api.patch(tripPath(`/items/${item.id}`), { ...body, version });
          version = res.item.version;
          if (!item.parent_id && dayTo && dayTo !== item.day_id) res = await api.post(tripPath(`/items/${item.id}/move`), { day_id: dayTo, version });
          return res;
        }, {
          onConflict: (cur) => { version = cur.version; fillForm(form, cur); },
        });
        if (!r) return;
        close();
        toast(item ? 'Đã lưu' : 'Đã thêm', { kind: 'ok' });
        onSaved && onSaved(r.item);
      });
    },
  });
}

function fillForm(form, row) {
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.name.startsWith('x_')) { const k = el.name.slice(2); const e = row.extra || {}; const x = { ...e, ...(e.flight || {}) }; el.value = x[k] === undefined || x[k] === null ? '' : x[k]; continue; }
    if (!(el.name in row)) continue;
    if (el.type === 'checkbox') el.checked = !!row[el.name];
    else el.value = row[el.name] === null || row[el.name] === undefined ? '' : row[el.name];
  }
}
