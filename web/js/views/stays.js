// Stays page: nights bar (one cell per trip night, a segment per run at the chosen stay), bookings list,
// per-city sections with a strip of option cards (aligned slots), detail modal, compare modal, editor forms.
// Phone (< 760 px, same breakpoint as the frame): summary + "Nights, in order" rows with "N alternatives · from X"
// lines that open Compare; the city sections fold into one panel underneath (AC-ST-13).
// "Pick this instead" / "Undo pick" (AC-ST-11) live in Compare and in the detail modal; the server turns a unanimous
// pick of the linked travellers into the chosen stay. Pure helpers (score, money, night runs) are exported for tests.
import { html, render, md, safeUrl } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, syncNow, tripPath, personName, personColor } from '../core/store.js';
import { openModal, confirmDialog, submitForm, field, icon, toast, attempt, emptyState } from '../core/ui.js';
import { money, num, dateShort, dayShort, plural, addDays, daysBetween } from '../core/format.js';
import { mountReview, reviewsFor } from '../components/review.js';
import { chosenOf, isClosed, pickSummary, stillToPick, pickNote, paidTotal, payLater, bestValue, cardKey, findByCardKey, parseStaysHash } from '../shared/stays-picks.js';

export const title = 'Chỗ ở';

// ---------------------------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------------------------
const ZERO_DEC = new Set(['VND', 'JPY', 'KRW', 'IDR']);
const STEP = { VND: 5000 };

/** Round up to the currency's display step (VND: 5,000). */
export function roundUp(n, cur = 'VND') {
  if (n === null || n === undefined || !Number.isFinite(+n)) return null;
  const step = STEP[cur];
  if (step) return Math.ceil(+n / step) * step;
  return ZERO_DEC.has(cur) ? Math.ceil(+n) : Math.round(+n * 100) / 100;
}

/** "1,49 tr ₫", "850k ₫" for large-unit currencies (vi-VN: decimal comma); money() otherwise. */
export function shortMoney(n, cur = 'VND') {
  if (n === null || n === undefined || !Number.isFinite(+n)) return '—';
  const v = Math.abs(+n);
  const neg = +n < 0 ? '−' : '';
  if (cur === 'VND' && v >= 1000) {
    const body = v >= 1e6 ? `${String(+(v / 1e6).toFixed(2)).replace('.', ',')} tr` : `${Math.round(v / 1000)}k`;
    return `${neg}${body} ₫`;
  }
  return neg + money(v, cur);
}

/** Signed difference label; "±0" when under the rounding step. */
export function diffLabel(n, cur = 'VND') {
  if (n === null || n === undefined || !Number.isFinite(+n)) return '';
  const step = STEP[cur] || (ZERO_DEC.has(cur) ? 1 : 0.5);
  if (Math.abs(n) < step) return '±0';
  const r = roundUp(Math.abs(n), cur);
  return (n > 0 ? '+' : '−') + shortMoney(r, cur);
}

export const sectionNights = (s) => (s && s.check_in && s.check_out ? Math.max(0, daysBetween(s.check_in, s.check_out)) : null);
export const nightsOf = (o, s) => o.nights || sectionNights(s) || null;

/** Price per person per night (base currency), or null. */
export function perNight(o, s, pax = 1) {
  const nights = nightsOf(o, s);
  if (o.price_total === null || o.price_total === undefined || !nights) return null;
  return o.price_total / nights / Math.max(1, pax);
}

export const SCORE_WEIGHTS = { price: 30, location: 20, amenities: 30, cancel: 20 };
const PART_LABEL = { price: 'Giá', location: 'Vị trí', amenities: 'Tiện nghi', cancel: 'Hủy miễn phí' };

/** Amenities with fallbacks from the free-text room/breakfast fields (structured values win). */
export function amenitiesOf(o) {
  const a = { ...(o.amenities || {}) };
  const room = String(o.room || '');
  if (a.bed === undefined || a.bed === null) {
    // English + Vietnamese wording (no \b around Vietnamese: JS word boundaries ignore diacritics)
    if (/\b(king|queen|double)\b|giường (đôi|lớn)/i.test(room)) a.bed = 'double';
    else if (/\btwin\b|giường đơn/i.test(room)) a.bed = 'twin';
  }
  if (a.bath === undefined || a.bath === null) {
    if (/private\s+(bath|bathroom|shower)|(phòng tắm|nhà tắm|tắm|wc|vệ sinh) riêng/i.test(room)) a.bath = true;
    else if (/shared\s+(bath|bathroom|shower)|(phòng tắm|nhà tắm|tắm|wc|vệ sinh) chung/i.test(room)) a.bath = false;
  }
  if (a.breakfast === undefined || a.breakfast === null) {
    const b = String(o.breakfast || '');
    if (/^(no|none|not included)\b|^không/i.test(b)) a.breakfast = false;
    else if (/extra|paid|charge|surcharge|trả thêm|tính phí|phụ thu|mất phí/i.test(b)) a.breakfast = 'extra';
    else if (/included|free|yes|bao gồm|miễn phí|^có/i.test(b)) a.breakfast = true;
  }
  return a;
}

const listed = (v) => v !== undefined && v !== null;

function amenityScore(o) {
  const a = amenitiesOf(o);
  let got = 0; let max = 0;
  const add = (v, pts, val) => { if (!listed(v)) return; max += pts; got += val; };
  add(a.bath, 40, a.bath ? 40 : 0);
  add(a.bed, 20, ['double', 'king', 'queen'].includes(a.bed) ? 20 : a.bed === 'twin' ? 10 : 0);
  add(a.breakfast, 15, a.breakfast === true ? 15 : a.breakfast === 'extra' ? 7.5 : 0);
  add(a.lift, 10, a.lift ? 10 : 0);
  if (listed(a.ac) || listed(a.quiet)) { max += 10; got += a.ac || a.quiet ? 10 : 0; }
  add(a.kitchen, 5, a.kitchen ? 5 : 0);
  return max ? (got / max) * 100 : null;
}

function cancelScore(o, s) {
  if (/non[-\s]?refundable|no\s+refund|không (được )?hoàn/i.test(String(o.cancel_policy || ''))) return 0;
  if (!o.cancel_by || !s || !s.check_in) return null;
  const d = daysBetween(o.cancel_by, s.check_in); // days before the first night
  if (d < 0) return 100; // free cancellation even after check-in day starts
  if (d <= 1) return 100;
  if (d >= 7) return 80;
  return 100 - ((d - 1) * 20) / 6;
}

/** Stay score /100: weighted mean of 4 parts; parts without data get no weight (spread over the others). */
export function stayScore(o, s, options = [], weights = SCORE_WEIGHTS) {
  const pax = 1;
  const prices = options.filter((x) => x.status !== 'rejected').map((x) => perNight(x, s, pax)).filter((v) => v !== null && v > 0);
  const cheapest = prices.length ? Math.min(...prices) : null;
  const mine = perNight(o, s, pax);
  let price = null;
  if (mine !== null && cheapest) price = Math.max(0, Math.min(100, 100 - ((mine - cheapest) / cheapest) * 100));
  else if (mine === 0) price = 100;
  const walks = (o.walk || []).map((w) => +w.min).filter(Number.isFinite);
  let location = null;
  if (walks.length) {
    const mean = walks.reduce((x, y) => x + y, 0) / walks.length;
    location = mean <= 5 ? 100 : mean >= 30 ? 0 : 100 - ((mean - 5) / 25) * 100;
  }
  const values = { price, location, amenities: amenityScore(o), cancel: cancelScore(o, s) };
  const parts = Object.keys(weights).map((k) => ({ key: k, label: PART_LABEL[k], weight: weights[k], value: values[k] === null ? null : Math.round(values[k]) }));
  const used = parts.filter((p) => p.value !== null);
  const wsum = used.reduce((x, p) => x + p.weight, 0);
  const total = wsum ? Math.round(used.reduce((x, p) => x + p.value * p.weight, 0) / wsum) : null;
  return { total, parts };
}

/**
 * Runs of consecutive nights for the nights bar: each night d (start ≤ d < end) → the chosen option of the first
 * section covering it, else "air" (from the header summary), else "none". Same rule as the header's nights by city.
 */
export function nightRuns(trip, sections, air = []) {
  if (!trip || !trip.start_date || !trip.end_date || trip.end_date <= trip.start_date) return [];
  const airSet = new Set(air);
  const n = daysBetween(trip.start_date, trip.end_date);
  const runs = [];
  for (let i = 0; i < n; i += 1) {
    const d = addDays(trip.start_date, i);
    let run = { kind: 'none', key: 'none' };
    const sec = sections.find((s) => s.check_in && s.check_out && s.check_in <= d && d < s.check_out && (s.options || []).some((o) => o.status === 'chosen'));
    if (sec) {
      const o = sec.options.find((x) => x.status === 'chosen');
      run = { kind: 'stay', key: o.id, section: sec, option: o };
    } else if (airSet.has(d)) run = { kind: 'air', key: 'air' };
    const last = runs[runs.length - 1];
    if (last && last.key === run.key) { last.nights += 1; last.dates.push(d); last.end = addDays(d, 1); } else runs.push({ ...run, start: d, end: addDays(d, 1), nights: 1, dates: [d], col: i });
  }
  return runs;
}

// ---------------------------------------------------------------------------------------------
// View
// ---------------------------------------------------------------------------------------------
const STATUS_LABEL = { chosen: 'Đã chọn', option: 'Phương án', rejected: 'Đã loại' };
const STATUS_CHIP = { chosen: 'chip-ok', option: 'chip-soft', rejected: 'chip-bad' };
const AMENITIES = [
  ['bath', 'Phòng tắm riêng'], ['bed', 'Giường'], ['breakfast', 'Bữa sáng'], ['lift', 'Thang máy'], ['ac', 'Điều hòa'],
  ['quiet', 'Yên tĩnh'], ['kitchen', 'Bếp'], ['wifi', 'Wi-Fi'], ['washer', 'Máy giặt'], ['parking', 'Chỗ đỗ xe'],
];
const BED_LABEL = { double: 'Giường đôi', king: 'Giường King', queen: 'Giường Queen', twin: 'Hai giường đơn', single: 'Giường đơn', bunk: 'Giường tầng', sofa: 'Sofa giường' };
const SLOTS = 11;

const dayLabel = (d) => (d ? `${dayShort(d)} ${dateShort(d)}` : '');
// nights-bar axis: short weekday (dayShort) and, on the 1st / first night, a compact month ("thg 12")
const axisMonth = (d) => `thg ${+d.slice(5, 7)}`;
const stayDates = (a, b) => (a && b ? `${dayLabel(a)} → ${dayLabel(b)}` : a ? `từ ${dayLabel(a)}` : 'Chưa có ngày');
const scClass = (idx) => `sc-${(idx % 8) + 1}`;
const pax = () => Math.max(1, (state.trip && state.trip.pax) || 1);
const cur = () => (state.trip && state.trip.base_currency) || 'VND';

function amenityText(key, v) {
  if (!listed(v)) return 'Không rõ';
  if (key === 'bed') return BED_LABEL[v] || v;
  if (key === 'breakfast') return v === 'extra' ? 'Tính thêm phí' : v ? 'Đã gồm' : 'Không gồm';
  return v ? 'Có' : 'Không';
}
const amenityGood = (key, v) => (key === 'bed' ? ['double', 'king', 'queen'].includes(v) ? 1 : v === 'twin' ? 0.5 : 0 : key === 'breakfast' ? (v === true ? 1 : v === 'extra' ? 0.5 : 0) : v ? 1 : 0);

function ratingText(r) {
  const scale = r.score <= 5 ? 5 : r.score <= 10 ? 10 : 100;
  return `${num(r.score, 0, 2)}/${scale} ${r.source}${r.count ? ` (${num(r.count)})` : ''}`;
}
const ratingPct = (r) => (r.score <= 5 ? r.score / 5 : r.score <= 10 ? r.score / 10 : r.score / 100);

/** Display order in a strip: chosen first, then options, then rejected; by position inside each group. */
const ORDER = { chosen: 0, option: 1, rejected: 2 };
const sortedOptions = (s) => [...(s.options || [])].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.position - b.position);

const PHONE_MQ = '(max-width: 759px)'; // same breakpoint as the frame's phone shell

/** Price shown for an option: Paid (booked: linked expenses, else its price) or the planned total. */
function priceOf(o) {
  const paid = paidTotal(o);
  return paid !== null ? { total: paid, paid: true } : { total: o.price_total === undefined ? null : o.price_total, paid: false };
}
/** A planned figure rounds up to the display step (VND 5,000, AC-FR-24); a paid amount stays exact. */
function figure(v, c, paid = false) {
  if (v === null || v === undefined) return '—';
  return money(paid ? +v : roundUp(v, c), c);
}
function perNightOf(o, s, p) {
  const { total } = priceOf(o);
  const nights = nightsOf(o, s);
  return total === null || total === undefined || !nights ? null : total / nights / Math.max(1, p);
}

export async function mount(el, ctx) {
  let sections = [];
  let feedback = [];
  let loadError = null;
  let alive = true;
  const mq = typeof matchMedia === 'function' ? matchMedia(PHONE_MQ) : null;
  let phone = !!(mq && mq.matches);
  let moreOpen = false;   // phone: the "Cities, options and notes" panel
  let cmpOpen = null;     // { redraw } while Compare is open
  let detailOpen = null;  // { optionId, redraw } while a detail modal is open

  async function load() {
    try {
      const [s, f] = await Promise.all([
        api.get(tripPath('/stays')),
        api.get(tripPath('/feedback?type=stay_option')).catch(() => ({ feedback: [] })),
      ]);
      sections = s.sections || [];
      feedback = f.feedback || [];
      loadError = null;
    } catch (e) {
      loadError = e;
    }
  }

  const findOption = (id) => {
    for (const s of sections) for (const o of s.options || []) if (o.id === id) return { section: s, option: o };
    return null;
  };
  const me = () => (state.view && state.view.me) || null;
  const picksOf = (s) => pickSummary(s, (state.view && state.view.people) || [], me() && me().person_id);
  const personChip = (pid) => html`<span class="chip st-picker pc-${personColor(pid)}">${icon('check')}${personName(pid)}</span>`;
  const names = (ids) => ids.map((id) => personName(id)).join(', ');

  /** Σ per stay (planned: rounded up per stay, as the header sums ceil5000 per row; paid: exact). */
  function hotelsPerPerson() {
    return sections.reduce((a, s) => {
      const o = chosenOf(s);
      const pr = o ? priceOf(o) : null;
      if (!pr || !pr.total) return a;
      return a + (pr.paid ? pr.total / pax() : roundUp(pr.total / pax(), cur()));
    }, 0);
  }

  // ---- drawing ------------------------------------------------------------------------------
  function draw() {
    if (!alive) return;
    if (loadError) {
      render(el, html`<div class="page">${emptyState('Chưa dùng được phần Chỗ ở', loadError.status === 404 ? 'Phần này của ứng dụng chưa được cài trên máy chủ.' : loadError.message)}</div>`);
      return;
    }
    const edit = canEdit();
    const add = edit ? html`<button type="button" class="btn btn-sm btn-primary" data-add-section>${icon('plus')}Thêm thành phố</button>` : '';
    render(el, html`<div class="page stays-page ${phone ? 'is-phone' : ''}">
      ${!phone || edit ? html`<div class="tools"><div class="toolbar">
        ${phone ? '' : chipsRow()}
        <span class="grow"></span>
        ${add}
      </div></div>` : ''}
      ${sections.length ? (phone ? phoneLayout() : html`${nightsPanel()}${sections.map((s, i) => sectionCard(s, i))}`)
        : emptyState('Chưa có chỗ ở', edit ? 'Thêm một thành phố cho mỗi nơi bạn ngủ lại, rồi thêm các phương án bạn đang cân nhắc. Chọn một phương án cho mỗi thành phố để lấp các đêm.' : 'Chưa ai thêm chỗ ở cho chuyến đi này.',
          edit ? html`<button type="button" class="btn btn-primary" data-add-section>${icon('plus')}Thêm thành phố</button>` : '')}
    </div>`);
    wire();
  }

  function chipsRow() {
    const sources = new Set();
    for (const s of sections) for (const o of s.options || []) {
      if (o.channel) sources.add(o.channel);
      for (const r of o.ratings || []) sources.add(r.source);
    }
    const fx = (state.view && state.view.fx) || [];
    const used = new Set(sections.flatMap((s) => (s.options || []).map((o) => o.price_currency).filter(Boolean)));
    return html`<div class="st-chips" aria-label="Ý nghĩa của giá">
      <span class="chip chip-accent">Giá mỗi người mỗi đêm</span>
      <span class="chip">Tổng tính bằng ${cur()} · ${plural(pax(), 'người đi')}</span>
      ${fx.filter((f) => used.has(f.currency)).map((f) => html`<span class="chip">1 ${f.currency} = ${money(f.rate_to_base, cur())}</span>`)}
      ${sources.size ? html`<span class="chip">Nguồn: ${[...sources].slice(0, 6).join(', ')}</span>` : ''}
    </div>`;
  }

  const hasDates = () => { const t = state.trip; return !!(t.start_date && t.end_date && t.end_date > t.start_date); };
  const datesNotice = () => html`<section class="card st-nights"><div class="notice">${icon('info')}<span>Đặt ngày đi trong <a href="/app/t/${state.trip.id}/settings">Cài đặt</a> để xem thanh các đêm.</span></div></section>`;
  function nightStats() {
    const trip = state.trip;
    const air = (state.summary && state.summary.nights && state.summary.nights.air) || [];
    const runs = nightRuns(trip, sections, air);
    const total = daysBetween(trip.start_date, trip.end_date);
    const bed = runs.filter((r) => r.kind === 'stay').reduce((a, r) => a + r.nights, 0);
    const inAir = runs.filter((r) => r.kind === 'air').reduce((a, r) => a + r.nights, 0);
    return { runs, total, bed, inAir, none: total - bed - inAir };
  }

  function nightsPanel() {
    const trip = state.trip;
    if (!hasDates()) return datesNotice();
    const { runs, total, bed, inAir, none } = nightStats();
    const secIdx = new Map(sections.map((s, i) => [s.id, i]));
    const nights = [];
    for (let i = 0; i < total; i += 1) nights.push(addDays(trip.start_date, i));
    return html`<section class="card st-nights" aria-label="Các đêm">
      <div class="st-nights-head">
        <h2>Các đêm</h2>
        <span class="muted">${dayLabel(trip.start_date)} → ${dayLabel(trip.end_date)} · <b>${plural(total, 'đêm')}</b> · ${bed} đêm có giường${inAir ? `, ${inAir} đêm đang bay` : ''}${none ? html`, <span class="st-bad-text">${none} đêm chưa chọn chỗ ở</span>` : ''}</span>
        <span class="grow"></span>
        <span class="st-stat"><span class="tiny faint">Khách sạn mỗi người</span><b>${money(hotelsPerPerson(), cur())}</b></span>
      </div>
      <div class="st-bar-scroll">
        <div class="st-bar" style="--n:${total}">
          ${runs.map((r) => {
            const span = `grid-column:${r.col + 1} / span ${r.nights}`;
            const label = r.kind === 'stay' ? r.option.name : r.kind === 'air' ? 'Đêm đang bay' : 'Chưa chọn chỗ ở';
            const tip = `${label} · ${stayDates(r.start, r.end)} · ${plural(r.nights, 'đêm')}`;
            if (r.kind === 'stay') {
              return html`<a class="st-seg st-seg-stay ${scClass(secIdx.get(r.section.id))} ${r.option.booked ? 'is-booked' : ''}" style="${span}" href="#section-${r.section.id}" data-goto="${r.section.id}" data-option="${r.option.id}" title="${tip}"><span class="ellipsis">${r.option.name}</span></a>`;
            }
            return html`<div class="st-seg st-seg-${r.kind}" style="${span}" title="${tip}"><span class="ellipsis">${label}</span></div>`;
          })}
          ${nights.map((d, i) => html`<div class="st-axis" style="grid-column:${i + 1}"><b>${+d.slice(8)}</b><span>${i === 0 || d.slice(8) === '01' ? axisMonth(d) : dayShort(d)}</span></div>`)}
        </div>
      </div>
      <ul class="st-runs" aria-label="Đặt phòng">
        ${runs.map((r) => html`<li>
          ${r.kind === 'stay'
            ? html`<a class="st-run" href="#section-${r.section.id}" data-goto="${r.section.id}" data-option="${r.option.id}">
                <span class="st-swatch ${scClass(secIdx.get(r.section.id))}"></span>
                <span class="st-run-name ellipsis">${r.option.name}</span>
                <span class="st-run-dates">${stayDates(r.start, r.end)}</span>
                <span class="st-run-n">${plural(r.nights, 'đêm')}</span>
                <span class="st-run-city ellipsis">${r.section.flag ? `${r.section.flag} ` : ''}${r.section.city}</span>
                ${r.option.booked ? html`<span class="chip chip-ok">Đã đặt</span>` : html`<span class="chip chip-accent">Đã chọn</span>`}
              </a>`
            : html`<div class="st-run ${r.kind === 'none' ? 'st-run-gap' : ''}">
                <span class="st-swatch st-swatch-${r.kind}"></span>
                <span class="st-run-name">${r.kind === 'air' ? 'Đêm đang bay' : 'Chưa chọn chỗ ở'}</span>
                <span class="st-run-dates">${stayDates(r.start, r.end)}</span>
                <span class="st-run-n">${plural(r.nights, 'đêm')}</span>
                <span class="st-run-city"></span>
                ${r.kind === 'air' ? html`<span class="chip">Chuyến bay</span>` : html`<span class="chip chip-bad">Trống</span>`}
              </div>`}
        </li>`)}
      </ul>
    </section>`;
  }

  // ---- phone (AC-ST-13) ---------------------------------------------------------------------
  /** Cheapest per-person-per-night among options other than `exceptId` (rejected ones left out). */
  function cheapestOther(s, exceptId) {
    const others = sortedOptions(s).filter((x) => x.id !== exceptId && x.status !== 'rejected');
    const prices = others.map((x) => perNight(x, s, pax())).filter((v) => v !== null);
    return { n: others.length, from: prices.length ? Math.min(...prices) : null };
  }
  const altLine = (s, exceptId, word) => {
    const { n, from } = cheapestOther(s, exceptId);
    if (!n || isClosed(s)) return '';
    const c = cur();
    return html`<button type="button" class="st-ph-alts" data-compare="${s.id}">${plural(n, word)}${from !== null ? ` · từ ${figure(from, c)} /người/đêm` : ''}<span aria-hidden="true">›</span></button>`;
  };

  function phoneLayout() {
    const c = cur();
    const chosenCount = sections.filter((s) => chosenOf(s)).length;
    const stats = hasDates() ? nightStats() : null;
    const secIdx = new Map(sections.map((s, i) => [s.id, i]));
    const stayRuns = stats ? stats.runs.filter((r) => r.kind === 'stay') : [];
    const allBooked = stats && stayRuns.length && !stats.none && stayRuns.every((r) => r.option.booked);
    const seenAlt = new Set();
    const row = (r) => {
      if (r.kind === 'stay') {
        const s = r.section;
        const o = r.option;
        const photo = (o.photos || []).map((x) => safeUrl(x.url)).find(Boolean);
        const ppn = perNightOf(o, s, pax());
        const price = ppn !== null ? ppn * r.nights : null;
        const showAlts = !seenAlt.has(s.id);
        seenAlt.add(s.id);
        return html`<li class="st-ph-item ${scClass(secIdx.get(s.id))} ${o.booked ? 'is-booked' : ''}">
          <button type="button" class="st-ph-row" data-open="${o.id}" aria-label="${o.name}, ${stayDates(r.start, r.end)}">
            <span class="st-ph-photo">${photo ? html`<img src="${photo}" alt="" loading="lazy" referrerpolicy="no-referrer">` : html`<span class="type-tile t-hotel">${icon('bed')}</span>`}${o.booked ? html`<span class="st-disc st-disc-sm" title="Đã đặt">${icon('check')}</span>` : ''}</span>
            <span class="st-ph-main">
              <b class="st-ph-name ellipsis">${o.name}</b>
              <span class="small muted">${stayDates(r.start, r.end)} · ${plural(r.nights, 'đêm')}</span>
              <span class="small st-ph-city"><span class="st-swatch"></span><span class="ellipsis">${s.flag ? `${s.flag} ` : ''}${s.city}</span>${o.booked ? html`<span class="chip chip-ok">Đã đặt</span>` : html`<span class="chip chip-accent">Trong kế hoạch</span>`}</span>
            </span>
            <span class="st-ph-price">${price !== null ? html`<b>${figure(price, c, priceOf(o).paid)}</b><span class="tiny faint">${o.booked && priceOf(o).paid ? 'đã trả' : '/người'}</span>` : ''}</span>
          </button>
          ${showAlts ? altLine(s, o.id, 'phương án khác') : ''}
        </li>`;
      }
      if (r.kind === 'air') {
        return html`<li class="st-ph-item st-ph-quiet"><span class="st-swatch st-swatch-air"></span><span class="grow">Đêm đang bay</span><span class="small muted">${stayDates(r.start, r.end)} · ${plural(r.nights, 'đêm')}</span></li>`;
      }
      const s = sections.find((x) => x.check_in && x.check_out && x.check_in <= r.start && r.start < x.check_out);
      const showAlts = s && !seenAlt.has(s.id);
      if (s) seenAlt.add(s.id);
      return html`<li class="st-ph-item st-ph-gap">
        <div class="st-ph-gaprow"><span class="st-swatch st-swatch-none"></span><span class="grow st-bad-text">Chưa chọn chỗ ở${s ? html` <span class="muted">· ${s.city}</span>` : ''}</span><span class="small muted">${stayDates(r.start, r.end)} · ${plural(r.nights, 'đêm')}</span></div>
        ${showAlts ? altLine(s, null, 'phương án') : ''}
      </li>`;
    };
    return html`
      <section class="card st-ph-sum" aria-label="Tóm tắt các đêm">
        <div><span class="eyebrow">Số đêm</span><b class="st-ph-big">${stats ? stats.total : '–'}</b>
          ${stats ? html`<span class="small muted">${stats.bed} đêm có giường${stats.inAir ? `, ${stats.inAir} đêm đang bay` : ''}${stats.none ? html`, <span class="st-bad-text">${stats.none} đêm chưa chọn chỗ ở</span>` : ''}</span>` : ''}</div>
        <div><span class="eyebrow">Khách sạn mỗi người</span><b class="st-ph-big">${money(hotelsPerPerson(), c)}</b><span class="small muted">Đã chọn ${plural(chosenCount, 'chỗ ở')}</span></div>
      </section>
      ${stats ? html`<section class="st-ph-list" aria-labelledby="st-ph-h">
          <h2 class="st-ph-head" id="st-ph-h">Các đêm theo thứ tự${allBooked ? html` <span class="muted">· đã đặt hết</span>` : ''}</h2>
          <ul>${stats.runs.map(row)}</ul>
        </section>` : datesNotice()}
      <details class="st-ph-more" ${moreOpen ? 'open' : ''}>
        <summary><span>Thành phố, phương án và ghi chú</span><span class="small muted">${plural(sections.length, 'thành phố')}</span></summary>
        <div class="st-ph-more-body">${chipsRow()}${sections.map((s, i) => sectionCard(s, i))}</div>
      </details>`;
  }

  function sectionCard(s, idx) {
    const edit = canEdit();
    const n = sectionNights(s);
    const opts = sortedOptions(s);
    const chosen = opts.find((o) => o.status === 'chosen');
    const closed = isClosed(s);
    const ps = picksOf(s);
    return html`<section class="st-section ${scClass(idx)} ${closed ? 'is-closed' : ''}" id="section-${s.id}" aria-labelledby="sh-${s.id}">
      <header class="st-sec-head">
        <span class="st-swatch"></span>
        <div class="grow">
          <h2 id="sh-${s.id}">${s.flag ? html`<span class="flag">${s.flag}</span> ` : ''}${s.city}</h2>
          <p class="small muted">${stayDates(s.check_in, s.check_out)}${n ? ` · ${plural(n, 'đêm')}` : ''}${chosen ? html` · <b>${chosen.name}</b>${closed ? ' · đã đặt' : ''}` : opts.length ? html` · <span class="st-bad-text">Chưa chọn chỗ ở</span>` : ''}</p>
        </div>
        <div class="row gap wrap-row st-sec-actions">
          ${opts.length >= 2 && !closed ? html`<button type="button" class="btn btn-sm" data-compare="${s.id}">So sánh</button>` : ''}
          ${edit ? html`<button type="button" class="btn btn-sm" data-add-option="${s.id}">${icon('plus')}Thêm phương án</button>
            <button type="button" class="icon-btn" data-edit-section="${s.id}" aria-label="Sửa ${s.city}" title="Sửa thành phố">${icon('edit')}</button>` : ''}
        </div>
      </header>
      ${s.notes && s.notes.length ? html`<div class="st-notes notice">${icon('info')}<ul>${s.notes.map((t) => html`<li>${md(t)}</li>`)}</ul></div>` : ''}
      ${opts.length ? html`<div class="st-strip" style="--slots:${SLOTS}">${opts.map((o) => optionCard(s, o, opts, chosen, ps, closed))}</div>`
        : html`<p class="small faint st-empty-strip">Chưa có phương án.${edit ? ' Hãy thêm những nơi bạn đang cân nhắc.' : ''}</p>`}
    </section>`;
  }

  function optionCard(s, o, opts, chosen, ps, closed) {
    const p = pax();
    const c = cur();
    const pr = priceOf(o);
    const ppn = perNightOf(o, s, p);
    const nights = nightsOf(o, s);
    const sc = stayScore(o, s, opts);
    const photo = (o.photos || []).map((x) => safeUrl(x.url)).find(Boolean);
    const diff = chosen && o.id !== chosen.id && ppn !== null && perNightOf(chosen, s, p) !== null ? ppn - perNightOf(chosen, s, p) : null;
    const am = amenitiesOf(o);
    const rv = reviewsFor(feedback, 'stay_option', o.id);
    const ok = rv.filter((r) => r.status === 'confirmed').length;
    const no = rv.filter((r) => r.status === 'rejected').length;
    const amen = AMENITIES.filter(([k]) => listed(am[k]));
    const by = o.status === 'chosen' ? [] : ps.byOption.get(o.id) || [];
    const edit = canEdit();
    return html`<article class="st-card is-${o.status} ${o.booked ? 'is-booked' : ''} ${by.length ? 'is-picked' : ''}" id="option-${o.id}" data-open="${o.id}" tabindex="0" aria-label="${o.name}, ${o.booked ? 'đã đặt' : STATUS_LABEL[o.status]}">
      <div class="st-photo">
        ${photo ? html`<img src="${photo}" alt="" loading="lazy" referrerpolicy="no-referrer">` : html`<span class="st-photo-ph type-tile t-hotel">${icon('bed')}</span>`}
        <span class="chip ${STATUS_CHIP[o.status]} st-photo-chip">${o.status === 'chosen' ? 'Đã chọn' : STATUS_LABEL[o.status]}</span>
        ${o.booked ? html`<span class="st-disc" title="Đã đặt">${icon('check')}</span>` : ''}
        ${(o.photos || []).length > 1 ? html`<span class="st-photo-n">${icon('copy')} ${o.photos.length}</span>` : ''}
      </div>
      <div class="st-slot st-name"><h3 class="clamp2">${o.name}</h3>${o.channel || o.room ? html`<p class="tiny faint ellipsis">${[o.channel, o.room].filter(Boolean).join(' · ')}</p>` : ''}</div>
      <div class="st-slot st-chiprow">
        ${o.booked ? html`<span class="chip chip-ok">${icon('check')}Đã đặt</span>` : ''}
        ${nights ? html`<span class="chip chip-soft">${plural(nights, 'đêm')}</span>` : ''}
        ${o.cancel_by && !o.booked ? html`<span class="chip ${o.cancel_by < new Date().toISOString().slice(0, 10) ? 'chip-bad' : 'chip-warn'}" title="Hủy miễn phí đến hết ngày">Hủy trước ${dateShort(o.cancel_by)}</span>` : ''}
        ${by.map(personChip)}
      </div>
      <div class="st-slot st-price">
        ${ppn !== null ? html`<p><b class="st-big">${pr.paid ? shortMoney(ppn, c) : shortMoney(roundUp(ppn, c), c)}</b> <span class="small muted">/người/đêm</span>${pr.paid ? html` <span class="chip chip-ok st-paid">Đã trả</span>` : ''}</p>
          <p class="small muted">${pr.paid ? shortMoney(pr.total / p, c) : shortMoney(roundUp(pr.total / p, c), c)} /người · ${plural(nights, 'đêm')}${pr.paid ? ' · đã trả' : ''}</p>`
          : html`<p class="small faint">Chưa có giá</p>`}
      </div>
      <div class="st-slot st-diff">
        ${o.id === (chosen && chosen.id) ? html`<span class="small st-ok-text">${icon('check')} ${o.booked ? 'Đã đặt và trả tiền' : 'Chỗ ở đã chọn'}</span>`
          : closed ? html`<span class="small faint">Đã đóng: thành phố này đã đặt chỗ</span>`
          : diff !== null ? html`<span class="chip ${diff > 2500 ? 'chip-warn' : diff < -2500 ? 'chip-ok' : 'chip-soft'}" title="Mỗi người cho ${plural(nights || 1, 'đêm')}, so với chỗ ở đã chọn (${chosen.name})">${diffLabel(diff * (nights || 1), c)} /người</span>` : ''}
      </div>
      <div class="st-slot st-score" title="${sc.parts.map((x) => `${x.label} ${x.value === null ? '–' : x.value} (×${x.weight})`).join(' · ')}">
        ${sc.total !== null ? html`<span class="small muted">Điểm</span> <b>${sc.total}</b><span class="small faint">/100</span><span class="st-meter" aria-hidden="true"><i style="width:${sc.total}%"></i></span>` : html`<span class="small faint">Điểm –</span>`}
      </div>
      <div class="st-slot st-pc">
        ${(o.pros || []).slice(0, 2).map((t) => html`<p class="small st-pro">${t}</p>`)}
        ${(o.cons || []).slice(0, 2).map((t) => html`<p class="small st-con">${t}</p>`)}
      </div>
      <div class="st-slot st-ratings">${(o.ratings || []).slice(0, 3).map((r) => html`<span class="chip">${ratingText(r)}</span>`)}</div>
      <div class="st-slot st-walk">${(o.walk || []).length ? html`<p class="small">${icon('pin')} ${o.walk.slice(0, 3).map((w) => `${w.to} ${w.min} phút`).join(' · ')}</p>` : ''}</div>
      <div class="st-slot st-amen">${amen.map(([k, label]) => html`<span class="st-am ${amenityGood(k, am[k]) ? 'yes' : 'no'}" title="${label}: ${amenityText(k, am[k])}">${amenityGood(k, am[k]) ? '✓' : '✗'} ${k === 'bed' ? BED_LABEL[am.bed] || 'Giường' : label}</span>`)}</div>
      <div class="st-slot st-foot">
        <span class="btn-link small">Chi tiết ›</span>
        ${(ok || no) && !o.booked ? html`<span class="tiny faint">${ok ? `✓${ok}` : ''} ${no ? `✕${no}` : ''}</span>` : ''}
        <span class="grow"></span>
        ${edit && (s.options || []).length > 1 ? html`<button type="button" class="icon-btn st-move" data-move="-1" data-id="${o.id}" aria-label="Chuyển sang trái" title="Đưa lên trước">‹</button><button type="button" class="icon-btn st-move" data-move="1" data-id="${o.id}" aria-label="Chuyển sang phải" title="Đưa ra sau">›</button>` : ''}
      </div>
    </article>`;
  }

  // ---- events -------------------------------------------------------------------------------
  function wire() {
    el.querySelectorAll('[data-add-section]').forEach((b) => b.addEventListener('click', () => sectionForm(null)));
    el.querySelectorAll('[data-edit-section]').forEach((b) => b.addEventListener('click', () => sectionForm(sections.find((s) => s.id === b.dataset.editSection))));
    el.querySelectorAll('[data-add-option]').forEach((b) => b.addEventListener('click', () => optionForm(sections.find((s) => s.id === b.dataset.addOption), null)));
    el.querySelectorAll('[data-compare]').forEach((b) => b.addEventListener('click', () => compareModal(b.dataset.compare)));
    el.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      goTo(a.dataset.goto, a.dataset.option);
    }));
    el.querySelectorAll('.st-card').forEach((card) => {
      card.addEventListener('click', (e) => { if (e.target.closest('button')) return; openDetail(card.dataset.open); });
      card.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === card) { e.preventDefault(); openDetail(card.dataset.open); } });
    });
    el.querySelectorAll('button.st-ph-row[data-open]').forEach((b) => b.addEventListener('click', () => openDetail(b.dataset.open)));
    el.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); move(b.dataset.id, +b.dataset.move); }));
    const more = el.querySelector('.st-ph-more');
    if (more) more.addEventListener('toggle', () => { moreOpen = more.open; });
  }

  function goTo(sectionId, optionId) {
    const sec = el.querySelector(`#section-${CSS.escape(sectionId)}`);
    if (!sec) return;
    const more = sec.closest('details');
    if (more && !more.open) { more.open = true; moreOpen = true; }
    try { history.replaceState(history.state, '', `#section-${sectionId}`); } catch { /* ignore */ }
    const s = sections.find((x) => x.id === sectionId);
    const target = optionId || (s && (s.options || []).find((o) => o.status === 'chosen') || {}).id;
    const card = target ? sec.querySelector(`#option-${CSS.escape(target)}`) : null;
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    sec.scrollIntoView({ behavior: smooth, block: 'start' });
    if (card) {
      const strip = card.parentElement;
      if (strip && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: card.offsetLeft - strip.offsetLeft - 8, behavior: smooth });
      el.querySelectorAll('.st-card.ring').forEach((c) => c.classList.remove('ring'));
      card.classList.add('ring');
      setTimeout(() => card.classList.remove('ring'), 2600);
    } else {
      sec.classList.add('ring');
      setTimeout(() => sec.classList.remove('ring'), 2600);
    }
  }

  async function move(optionId, dir) {
    const f = findOption(optionId);
    if (!f) return;
    const ids = [...f.section.options].sort((a, b) => a.position - b.position).map((o) => o.id);
    // move within the displayed order (chosen first) so the arrows do what the eye expects
    const shown = sortedOptions(f.section).map((o) => o.id);
    const i = shown.indexOf(optionId);
    const j = i + dir;
    if (j < 0 || j >= shown.length) return;
    [shown[i], shown[j]] = [shown[j], shown[i]];
    if (shown.join() === ids.join()) return;
    const ok = await attempt(() => api.post(tripPath(`/stays/sections/${f.section.id}/reorder`), { ids: shown }));
    if (ok) await syncNow();
  }

  /** After a write: reload this page now (so open modals redraw with fresh data), then refresh the header. */
  async function reloadAll() {
    await load();
    draw();
    if (cmpOpen) cmpOpen.redraw(true);
    if (detailOpen) detailOpen.redraw();
    syncNow().catch(() => { /* header refresh only; polling retries */ });
  }

  // ---- Pick this instead / Undo pick (AC-ST-11) ----------------------------------------------
  async function doPick(o, note) {
    try {
      const r = await api.post(tripPath(`/stays/options/${o.id}/pick`), { note: note || null });
      if (r.chosen) toast(r.replaced ? `Mọi người đã chọn: thay cho ${r.replaced.name}` : `Mọi người đã chọn: ${o.name} giờ là chỗ ở đã chọn`, { kind: 'ok', timeout: 6000 });
      else {
        const waiting = (r.needed || []).filter((id) => !(r.picked_by || []).includes(id));
        toast(`Đã lưu lựa chọn của bạn; kế hoạch sẽ cập nhật khi mọi người cùng chọn${waiting.length ? ` (đang chờ ${names(waiting)})` : ''}`, { kind: 'ok', timeout: 6000 });
      }
      await reloadAll();
      return r;
    } catch (e) {
      toast(`Chưa lưu: ${e.message}`, { kind: 'error' });
      return null;
    }
  }
  async function doUndo(o) {
    try {
      await api.del(tripPath(`/stays/options/${o.id}/pick`));
      toast('Đã hủy chọn: góp ý trước đó của bạn đã được khôi phục', { kind: 'ok' });
      await reloadAll();
      return true;
    } catch (e) {
      toast(`Chưa hủy được: ${e.message}`, { kind: 'error' });
      return false;
    }
  }
  const myNoteOn = (o) => { const m = me(); const r = m && reviewsFor(feedback, 'stay_option', o.id).find((x) => x.person_id === m.person_id); return (r && r.note) || ''; };

  /** The note editor shown before a pick is saved (prefilled, editable). */
  const pickForm = (o, chosen, mine) => html`<form class="st-pick-form" data-pick-form novalidate>
      <label class="field"><span class="field-label">${mine ? 'Ghi chú cho lựa chọn của bạn' : `Vì sao chọn ${o.name}?`}</span>
        <textarea name="note" rows="2" maxlength="4000">${mine ? myNoteOn(o) || pickNote(chosen) : pickNote(chosen)}</textarea></label>
      <div class="row gap wrap-row"><button type="submit" class="btn btn-sm btn-primary">${icon('check')}${mine ? 'Lưu ghi chú' : 'Lưu lựa chọn'}</button>
        <button type="button" class="btn btn-sm" data-pick-cancel>Hủy</button>
        <span class="tiny faint">Được lưu thành góp ý Đồng ý của bạn kèm ghi chú này.</span></div>
    </form>`;

  /** Wire a pick form inside `root`; onDone(savedOk) after submit/cancel. */
  function wirePickForm(root, o, onDone) {
    const form = root.querySelector('[data-pick-form]');
    if (!form) return;
    const ta = form.querySelector('textarea');
    let busy = false;
    const submit = async () => {
      if (busy) return;
      busy = true;
      form.querySelector('[type=submit]').disabled = true;
      const r = await doPick(o, ta.value.trim());
      busy = false;
      onDone(!!r);
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } });
    form.querySelector('[data-pick-cancel]').addEventListener('click', () => onDone(false));
    ta.focus();
    ta.select();
  }

  /** "Pick this instead" block in the detail modal (alternatives of an open city only). */
  function pickBlock(s, o, editing) {
    const ps = picksOf(s);
    const chosen = chosenOf(s);
    const by = ps.byOption.get(o.id) || [];
    const mine = ps.mine === o.id;
    const waiting = stillToPick(ps, o.id);
    const m = me();
    let hint;
    if (!ps.needed.length) hint = 'Chưa ai trong chuyến đi được liên kết với tài khoản nên lựa chọn chưa quyết định được; Editor vẫn có thể chọn trực tiếp.';
    else if (by.length) hint = `Phương án này sẽ thay cho ${chosen ? chosen.name : 'chỗ còn trống'} khi mọi người cùng chọn${waiting.length ? ` · đang chờ ${names(waiting)}` : ''}.`;
    else hint = `Phương án này sẽ thay cho ${chosen ? chosen.name : 'chỗ còn trống'} khi ${ps.needed.length === 1 ? names(ps.needed) : `cả ${ps.needed.length} người đi có tài khoản`} chọn nó.`;
    return html`<section class="st-pick ${mine ? 'is-mine' : ''}" aria-label="Chọn phương án này">
      <div class="st-pick-head">
        <span class="eyebrow">Chọn phương án này</span>
        ${by.length ? html`<span class="st-pick-who">${by.map(personChip)}<span class="small muted">đã chọn</span></span>` : html`<span class="small faint">Chưa ai chọn phương án này</span>`}
      </div>
      <p class="tiny faint">${hint}</p>
      ${!m ? html`<div class="notice">${icon('info')}<span>Để chọn, trước hết hãy cho biết bạn là ai: <a href="/app/t/${state.trip.id}/settings">Cài đặt chuyến đi → Bạn là</a>.</span></div>`
        : editing ? pickForm(o, chosen, mine)
        : mine ? html`<div class="row gap wrap-row"><span class="chip chip-accent">${icon('check')}Bạn đã chọn</span>
            <button type="button" class="btn btn-sm" data-undo-pick>${icon('undo')}Hủy chọn</button>
            <button type="button" class="btn-link small" data-edit-pick>Sửa ghi chú</button></div>`
        : html`<div class="row gap wrap-row"><button type="button" class="btn btn-sm btn-primary" data-start-pick>${icon('check')}Chọn phương án này</button>
            ${ps.mine ? html`<span class="tiny faint">Lựa chọn này sẽ thay cho lựa chọn ${(findOption(ps.mine) || { option: { name: 'một chỗ ở khác' } }).option.name} trước đó của bạn.</span>` : ''}</div>`}
    </section>`;
  }

  // ---- detail modal -------------------------------------------------------------------------
  const cardHash = (o) => `#card=${encodeURIComponent(cardKey(o))}`;

  async function shareOption(box, o) {
    const url = `${location.origin}${location.pathname}${location.search}${cardHash(o)}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: o.name, url }); return; } catch { /* cancelled: fall back to copy */ }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('Đã sao chép liên kết', { kind: 'ok' });
    } catch {
      box.hidden = false;
      render(box, html`<label class="field"><span class="field-label">Sao chép liên kết này</span><input readonly value="${url}"></label>`);
      const input = box.querySelector('input');
      input.focus();
      input.select();
    }
  }

  function detailBody(s, o, editingPick) {
    const p = pax();
    const c = cur();
    const opts = sortedOptions(s);
    const chosen = opts.find((x) => x.status === 'chosen');
    const nights = nightsOf(o, s);
    const pr = priceOf(o);
    const ppn = perNightOf(o, s, p);
    const sc = stayScore(o, s, opts);
    const am = amenitiesOf(o);
    const photos = (o.photos || []).filter((x) => safeUrl(x.url));
    const idx = sections.indexOf(s);
    const diff = chosen && chosen.id !== o.id && ppn !== null && perNightOf(chosen, s, p) !== null ? ppn - perNightOf(chosen, s, p) : null;
    const closed = isClosed(s);
    const isAlt = o.status !== 'chosen';
    const edit = canEdit();
    const fact = (label, value) => (value ? html`<div><dt>${label}</dt><dd>${value}</dd></div>` : '');
    const mapUrl = safeUrl(o.map_url) || (o.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address)}` : '');
    const list = (heading, items, cls = '') => (items && items.length ? html`<div><h3 class="eyebrow">${heading}</h3><ul class="st-list ${cls}">${items.map((t) => html`<li>${t}</li>`)}</ul></div>` : '');
    const doneBits = [
      pr.paid && pr.total !== null ? `${figure(pr.total, c, true)} cho cả kỳ lưu trú (${figure(pr.total / p, c, true)} mỗi người)` : '',
      o.pay_note, o.cancel_by ? `Hủy miễn phí đến ${dateShort(o.cancel_by)}` : '',
    ].filter(Boolean).map((t) => `${t.replace(/\.$/, '')}.`).join(' ');
    return html`
        ${photos.length ? html`<div class="st-gallery">
            <div class="st-gal-track" tabindex="0" aria-label="Ảnh">${photos.map((ph, i) => html`<figure><img src="${safeUrl(ph.url)}" alt="Ảnh ${i + 1} của ${o.name}" loading="lazy" referrerpolicy="no-referrer">${ph.credit ? html`<figcaption>Ảnh: ${ph.credit}</figcaption>` : ''}</figure>`)}</div>
            ${photos.length > 1 ? html`<button type="button" class="st-gal-btn prev" data-gal="-1" aria-label="Ảnh trước">‹</button><button type="button" class="st-gal-btn next" data-gal="1" aria-label="Ảnh sau">›</button>` : ''}
            <span class="st-gal-n" aria-live="polite">1/${photos.length}</span>
            ${o.booked ? html`<span class="st-disc st-disc-lg" title="Đã đặt">${icon('check')}</span>` : ''}
          </div>` : ''}
        <div class="st-eyebrow ${scClass(idx)}">
          <span class="st-swatch"></span><span class="eyebrow">${s.flag ? `${s.flag} ` : ''}${s.city}</span>
          <span class="chip ${STATUS_CHIP[o.status]}">${o.status === 'chosen' ? 'Đã chọn' : isAlt && o.status === 'option' ? 'Phương án khác' : STATUS_LABEL[o.status]}</span>
          ${o.booked ? html`<span class="chip chip-ok">${icon('check')}Đã đặt</span>` : ''}
          ${o.channel ? html`<span class="chip">${o.channel}</span>` : ''}
          <span class="grow"></span>
          <button type="button" class="btn btn-sm" data-share>${icon('share')}Chia sẻ</button>
        </div>
        <div data-share-box hidden></div>
        ${o.booked ? html`<div class="st-done">${icon('check')}<span><b>Đã đặt và trả tiền.</b> ${doneBits}</span></div>` : ''}
        <div class="st-pricebox ${pr.paid ? 'is-paid' : ''}">
          <div class="st-pb-main"><span class="eyebrow">${pr.paid ? 'Đã trả cho cả kỳ lưu trú' : 'Tổng cho cả kỳ lưu trú'}</span>
            <p>${pr.total !== null && pr.total !== undefined ? html`<b class="st-big">${figure(pr.total, c, pr.paid)}</b>` : html`<span class="faint">Chưa có giá</span>`}
              <span class="small muted">${nights ? ` · ${plural(nights, 'đêm')}` : ''} · cả đoàn</span></p>
            ${o.price_local ? html`<p class="small muted">${money(o.price_local, o.price_currency || c)} bằng ${o.price_currency || c}</p>` : ''}
            ${pr.paid && o.price_total && Math.abs(o.price_total - pr.total) >= 1 ? html`<p class="small muted">Dự kiến ${money(roundUp(o.price_total, c), c)}</p>` : ''}
          </div>
          ${ppn !== null ? html`<dl class="st-pb-grid">
            <div><dt>Mỗi phòng mỗi đêm</dt><dd>${figure(pr.total / nights, c, pr.paid)}</dd></div>
            <div><dt>Mỗi người mỗi đêm</dt><dd><b>${figure(ppn, c, pr.paid)}</b></dd></div>
            <div><dt>Mỗi người cả kỳ lưu trú</dt><dd>${figure(pr.total / p, c, pr.paid)}</dd></div>
            ${diff !== null ? html`<div><dt>So với đã chọn (${chosen.name})</dt><dd>${diffLabel(diff, c)} /đêm · ${diffLabel(diff * nights, c)} /người cả kỳ lưu trú</dd></div>` : ''}
          </dl>` : ''}
        </div>
        <dl class="facts">
          ${fact('Các đêm', s.check_in ? `${stayDates(s.check_in, s.check_out)}${nights ? ` · ${plural(nights, 'đêm')}` : ''}` : nights ? plural(nights, 'đêm') : '')}
          ${fact('Phòng', o.room)}
          ${fact('Bữa sáng', o.breakfast || (listed(am.breakfast) ? amenityText('breakfast', am.breakfast) : ''))}
          ${fact('Check-in', o.check_in_time ? `từ ${o.check_in_time}` : '')}
          ${fact('Check-out', o.check_out_time ? `đến ${o.check_out_time}` : '')}
          ${fact('Hủy phòng', o.cancel_policy)}
          ${fact('Hủy trước', o.cancel_by ? `${dateShort(o.cancel_by)}/${o.cancel_by.slice(0, 4)}` : '')}
          ${fact('Thanh toán', o.pay_note)}
          ${fact('Nơi đặt', o.channel)}
          ${fact('Đăng ký người nước ngoài', o.registration)}
          ${fact('Địa chỉ', o.address ? html`${o.address}${mapUrl ? html` · <a href="${mapUrl}" target="_blank" rel="noopener noreferrer">Bản đồ ${icon('external')}</a>` : ''}` : mapUrl ? html`<a href="${mapUrl}" target="_blank" rel="noopener noreferrer">Mở bản đồ ${icon('external')}</a>` : '')}
          ${fact('Trang đặt phòng', safeUrl(o.link) ? html`<a href="${safeUrl(o.link)}" target="_blank" rel="noopener noreferrer">Mở trang đặt phòng ${icon('external')}</a>` : '')}
        </dl>
        <div class="st-detail-grid">
          <div>
            <h3 class="eyebrow">Điểm</h3>
            <p class="st-score-big">${sc.total !== null ? html`<b>${sc.total}</b><span class="faint">/100</span>` : html`<span class="faint">Chưa đủ dữ liệu</span>`}</p>
            <table class="table st-parts"><tbody>${sc.parts.map((x) => html`<tr><th scope="row">${x.label}</th><td class="num faint">×${x.weight}</td><td class="num"><b>${x.value === null ? '–' : x.value}</b></td></tr>`)}</tbody></table>
            <p class="tiny faint">Trọng số 30/20/30/20; phần nào thiếu dữ liệu sẽ được bỏ qua và trọng số của nó chia cho các phần còn lại.</p>
          </div>
          <div>
            <h3 class="eyebrow">Đánh giá</h3>
            ${(o.ratings || []).length ? html`<ul class="st-list">${o.ratings.map((r) => html`<li>${ratingText(r)}</li>`)}</ul>` : html`<p class="small faint">Chưa có đánh giá</p>`}
            <h3 class="eyebrow st-mt">Tiện nghi</h3>
            <ul class="st-amen-list">${AMENITIES.map(([k, label]) => html`<li class="${listed(am[k]) ? (amenityGood(k, am[k]) ? 'yes' : 'no') : 'unk'}"><span>${label}</span><b>${amenityText(k, am[k])}</b></li>`)}</ul>
          </div>
        </div>
        <div class="st-detail-grid">
          ${list('Ưu điểm', o.pros, 'st-pros')}
          ${list('Cần lưu ý (nhược điểm)', o.cons, 'st-cons')}
          ${list('Gần đó', o.near)}
          ${list('Đi bộ', (o.walk || []).map((w) => `${w.to} · ${w.min} phút`))}
        </div>
        ${o.note ? html`<div class="notice st-mt">${icon('info')}<div><b>Ghi chú của người lên kế hoạch</b><div>${md(o.note)}</div></div></div>` : ''}
        ${o.booked ? ''
          : closed && isAlt ? html`<div class="notice">${icon('info')}<span>${s.city} đã đặt ở ${chosen.name} nên các phương án khác đã đóng: không chọn hay góp ý được nữa.</span></div>`
          : html`${isAlt ? pickBlock(s, o, editingPick) : ''}<div data-review></div>`}
        <div class="form-actions st-mt">
          ${edit ? html`<button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Xóa</button>` : ''}
          <span class="grow"></span>
          ${opts.length >= 2 && !closed ? html`<button type="button" class="btn" data-cmp-from>So sánh</button>` : ''}
          ${edit ? html`<button type="button" class="btn" data-edit>${icon('edit')}Sửa</button>
            ${o.status !== 'chosen' ? html`<button type="button" class="btn btn-primary" data-choose title="Editor có thể chọn trực tiếp, không cần chờ mọi người chọn">${icon('check')}Chọn chỗ ở này</button>` : ''}` : ''}
        </div>`;
  }

  function openDetail(optionId) {
    const f = findOption(optionId);
    if (!f) return;
    if (detailOpen && detailOpen.optionId === optionId) return;
    let editingPick = false;
    openModal({
      title: f.option.name,
      wide: true,
      className: 'st-modal',
      body: html`<div class="st-detail" data-detail></div>`,
      onMount: (dlg, close) => {
        const host = dlg.querySelector('[data-detail]');
        const redraw = () => {
          const found = findOption(optionId);
          if (!found) { close(); return; }
          const { section: s, option: o } = found;
          render(host, detailBody(s, o, editingPick));
          const rv = host.querySelector('[data-review]');
          if (rv) mountReview(rv, { targetType: 'stay_option', targetId: o.id, feedback, label: o.name, onSaved: () => reloadAll() });
          const track = host.querySelector('.st-gal-track');
          if (track) {
            const n = track.children.length;
            const counter = host.querySelector('.st-gal-n');
            const at = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
            track.addEventListener('scroll', () => { counter.textContent = `${at() + 1}/${n}`; }, { passive: true });
            const go = (d) => track.scrollTo({ left: Math.max(0, Math.min(n - 1, at() + d)) * track.clientWidth, behavior: 'smooth' });
            host.querySelectorAll('[data-gal]').forEach((b) => b.addEventListener('click', () => go(+b.dataset.gal)));
            track.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } });
          }
          const on = (sel, fn) => { const b = host.querySelector(sel); if (b) b.addEventListener('click', fn); };
          on('[data-share]', () => shareOption(host.querySelector('[data-share-box]'), o));
          on('[data-start-pick]', () => { editingPick = true; redraw(); });
          on('[data-edit-pick]', () => { editingPick = true; redraw(); });
          on('[data-undo-pick]', async (e) => { e.currentTarget.disabled = true; await doUndo(o); });
          wirePickForm(host, o, () => { editingPick = false; redraw(); });
          on('[data-cmp-from]', () => { close(); compareModal(s.id, o.status === 'chosen' ? null : o.id); });
          on('[data-choose]', async () => { close(); await choose(o); });
          on('[data-edit]', () => { close(); optionForm(s, o); });
          on('[data-del]', async () => { close(); await deleteOption(o); });
        };
        detailOpen = { optionId, redraw: () => { if (!editingPick) redraw(); } };
        try { history.replaceState(history.state, '', cardHash(f.option)); } catch { /* ignore */ }
        redraw();
      },
      onClose: () => {
        detailOpen = null;
        // Clear only this detail's own hash: a close that lands after a newer #card= (another detail, or a deep link
        // that re-mounted the page) must not wipe it, or the new detail never opens.
        const h = parseStaysHash(location.hash);
        const mine = h && h.kind === 'card' && (h.key === optionId || findByCardKey(sections, h.key)?.option.id === optionId);
        if (mine) { try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* ignore */ } }
      },
    });
  }

  async function choose(o) {
    const r = await attempt(() => api.post(tripPath(`/stays/options/${o.id}/choose`), { version: o.version }), `${o.name} giờ là chỗ ở đã chọn`);
    await syncNow();
    return r;
  }

  async function deleteOption(o) {
    if (!(await confirmDialog(`Xóa “${o.name}”? Các góp ý vẫn được giữ trong nhật ký thay đổi.`, { okLabel: 'Xóa', danger: true }))) return;
    await attempt(() => api.del(tripPath(`/stays/options/${o.id}`), { version: o.version }), 'Đã xóa phương án');
    await syncNow();
  }

  // ---- compare modal (AC-ST-10): the picked stay vs one alternative, ← → to switch ----------
  /** base = the chosen option (else the first one shown), alts = every other option in display order. */
  function compareSet(s) {
    const opts = sortedOptions(s);
    const base = chosenOf(s) || opts[0];
    return { base, alts: opts.filter((o) => o.id !== base.id), all: opts };
  }

  function compareModal(sectionId, altId = null) {
    const s0 = sections.find((x) => x.id === sectionId);
    if (!s0) return;
    if (compareSet(s0).alts.length === 0) { toast('Thêm một phương án nữa để so sánh.'); return; }
    const st = { altId, editing: false };
    openModal({
      title: 'So sánh chỗ ở',
      wide: true,
      className: 'st-modal st-compare',
      body: html`<div class="st-cmp-host" data-cmp></div>`,
      onMount: (dlg, close) => {
        const host = dlg.querySelector('[data-cmp]');
        // The switcher lives in the modal head (fixed top: city · So sánh chỗ ở · ‹ Phương án khác j/n › · ×).
        const headEl = dlg.querySelector('.modal-head');
        const bar = document.createElement('div');
        bar.className = 'st-cmp-bar';
        headEl.insertBefore(bar, headEl.querySelector('[data-close]'));
        let alts = [];
        const redraw = () => {
          const s = sections.find((x) => x.id === sectionId);
          if (!s || !(s.options || []).length) { close(); return; }
          const set = compareSet(s);
          alts = set.alts;
          if (!alts.length) { render(bar, html``); render(host, html`<p class="small faint">Không còn gì để so sánh: ${s.city} chỉ có một phương án.</p>`); return; }
          let j = alts.findIndex((a) => a.id === st.altId);
          if (j < 0) j = 0;
          st.altId = alts[j].id;
          render(bar, compareBar(s, alts, j));
          render(host, compareBody(s, set, j, st.editing));
          dlg.style.setProperty('--cmp-top', `${headEl.offsetHeight}px`);
          bar.querySelectorAll('[data-alt]').forEach((b) => b.addEventListener('click', () => go(+b.dataset.alt)));
          host.querySelectorAll('[data-cmp-open]').forEach((b) => b.addEventListener('click', () => { close(); openDetail(b.dataset.cmpOpen); }));
          host.querySelectorAll('[data-cmp-choose]').forEach((b) => b.addEventListener('click', async () => { const f = findOption(b.dataset.cmpChoose); close(); if (f) await choose(f.option); }));
          host.querySelectorAll('[data-cmp-pick]').forEach((b) => b.addEventListener('click', () => { st.editing = true; redraw(); }));
          host.querySelectorAll('[data-cmp-undo]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; const f = findOption(b.dataset.cmpUndo); if (f) await doUndo(f.option); }));
          const alt = alts[j];
          wirePickForm(host, alt, () => { st.editing = false; redraw(); });
        };
        const go = (d) => {
          const j = alts.findIndex((a) => a.id === st.altId);
          const k = Math.max(0, Math.min(alts.length - 1, j + d));
          if (k === j) return;
          st.altId = alts[k].id;
          st.editing = false;
          redraw();
          const btn = bar.querySelector(`[data-alt="${d}"]`);
          if (btn && !btn.disabled) btn.focus({ preventScroll: true });
        };
        dlg.addEventListener('keydown', (e) => {
          if (e.target.closest('textarea, input, select') || e.altKey || e.ctrlKey || e.metaKey) return;
          if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
          if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
        });
        cmpOpen = { redraw: (force) => { if (force || !st.editing) { if (force) st.editing = false; redraw(); } } };
        redraw();
      },
      onClose: () => { cmpOpen = null; },
    });
  }

  function compareBar(s, alts, j) {
    return html`<span class="st-cmp-city ${scClass(sections.indexOf(s))}"><span class="st-swatch"></span><span class="eyebrow ellipsis">${s.flag ? `${s.flag} ` : ''}${s.city}</span></span>
      <span class="st-cmp-switch" role="group" aria-label="Đổi phương án khác">
        <button type="button" class="icon-btn" data-alt="-1" aria-label="Phương án trước" ${j === 0 ? 'disabled' : ''}>‹</button>
        <span class="small" aria-live="polite">Phương án khác <b>${j + 1}</b>/${alts.length}</span>
        <button type="button" class="icon-btn" data-alt="1" aria-label="Phương án sau" ${j === alts.length - 1 ? 'disabled' : ''}>›</button>
      </span>`;
  }

  function compareBody(s, { base, alts, all }, j, editing) {
    const alt = alts[j];
    const sel = [base, alt];
    const p = pax();
    const c = cur();
    const chosen = chosenOf(s);
    const ps = picksOf(s);
    const m = me();
    const edit = canEdit();
    const scores = new Map(sel.map((o) => [o.id, stayScore(o, s, all)]));
    const ams = new Map(sel.map((o) => [o.id, amenitiesOf(o)]));
    const rows = [];
    const row = (label, cell, value, better) => rows.push({ label, cell, value, better });
    const tot = (o) => { const t = priceOf(o).total; return t === null || t === undefined ? null : t / p; };
    row('Ảnh', (o) => { const u = (o.photos || []).map((x) => safeUrl(x.url)).find(Boolean); return u ? html`<img class="st-cmp-img" src="${u}" alt="" loading="lazy" referrerpolicy="no-referrer">` : html`<span class="type-tile t-hotel">${icon('bed')}</span>`; });
    row('Khu vực và đường', (o) => o.address || (o.near && o.near[0]) || '–');
    const sources = [...new Set(sel.flatMap((o) => (o.ratings || []).map((r) => r.source)))];
    for (const src of sources) {
      const get = (o) => (o.ratings || []).find((r) => r.source === src);
      row(`Đánh giá · ${src}`, (o) => (get(o) ? ratingText(get(o)) : '–'), (o) => (get(o) ? ratingPct(get(o)) : null), 'high');
    }
    row('Phòng và giường', (o) => [o.room, listed(ams.get(o.id).bed) ? BED_LABEL[ams.get(o.id).bed] : ''].filter(Boolean).join(' · ') || '–');
    row('Mỗi người mỗi đêm', (o) => { const v = perNightOf(o, s, p); return v === null ? '–' : html`<b>${figure(v, c, priceOf(o).paid)}</b>`; }, (o) => perNightOf(o, s, p), 'low');
    row('Cả kỳ lưu trú', (o) => (tot(o) === null ? '–' : `${figure(tot(o), c, priceOf(o).paid)} /người · ${plural(nightsOf(o, s) || 0, 'đêm')}${priceOf(o).paid ? ' · đã trả' : ''}`), tot, 'low');
    row('Chênh lệch', (o) => {
      if (o.id === base.id) return chosen ? 'Chỗ ở đã chọn' : '–';
      const a = perNightOf(o, s, p); const b = perNightOf(base, s, p);
      if (a === null || b === null) return '–';
      const d = (a - b) * (nightsOf(o, s) || 1);
      const label = diffLabel(d, c);
      return label === '±0' ? 'Cùng giá' : d > 0 ? `${label} /người` : `Rẻ hơn ${shortMoney(roundUp(-d, c), c)} /người`;
    });
    row('Thanh toán', (o) => o.pay_note || '–', payLater, 'high');
    row('Hủy phòng', (o) => [o.cancel_policy, o.cancel_by ? `miễn phí đến ${dateShort(o.cancel_by)}` : ''].filter(Boolean).join(' · ') || '–', (o) => scores.get(o.id).parts.find((x) => x.key === 'cancel').value, 'high');
    row('Bữa sáng', (o) => o.breakfast || (listed(ams.get(o.id).breakfast) ? amenityText('breakfast', ams.get(o.id).breakfast) : '–'), (o) => (listed(ams.get(o.id).breakfast) ? amenityGood('breakfast', ams.get(o.id).breakfast) : null), 'high');
    row('Check-in / out', (o) => (o.check_in_time || o.check_out_time ? `${o.check_in_time || '–'} / ${o.check_out_time || '–'}` : '–'));
    const places = [...new Set(sel.flatMap((o) => (o.walk || []).map((w) => w.to)))];
    for (const to of places) {
      const get = (o) => (o.walk || []).find((w) => w.to === to);
      row(`Đi bộ đến ${to}`, (o) => (get(o) ? `${get(o).min} phút` : '–'), (o) => (get(o) ? get(o).min : null), 'low');
    }
    row('Gần đó', (o) => ((o.near || []).length ? o.near.slice(0, 4).join(' · ') : '–'));
    for (const [k, label] of AMENITIES) {
      if (k === 'bed' || k === 'breakfast' || !sel.some((o) => listed(ams.get(o.id)[k]))) continue;
      row(label, (o) => { const v = ams.get(o.id)[k]; return listed(v) ? html`<span class="st-am ${amenityGood(k, v) ? 'yes' : 'no'}">${amenityGood(k, v) ? '✓' : '✗'} ${amenityText(k, v)}</span>` : html`<span class="faint">–</span>`; },
        (o) => (listed(ams.get(o.id)[k]) ? amenityGood(k, ams.get(o.id)[k]) : null), 'high');
    }
    row('Trang đặt phòng', (o) => html`${safeUrl(o.link) ? html`<a href="${safeUrl(o.link)}" target="_blank" rel="noopener noreferrer">Mở trang đặt phòng ↗</a>` : '–'}${safeUrl(o.map_url) ? html` · <a href="${safeUrl(o.map_url)}" target="_blank" rel="noopener noreferrer">Bản đồ ↗</a>` : ''}`);
    row(html`<b>Điểm /100</b>`, (o) => { const t = scores.get(o.id).total; return t === null ? '–' : html`<b>${t}</b>`; }, (o) => scores.get(o.id).total, 'high');
    for (const key of Object.keys(SCORE_WEIGHTS)) {
      row(html`<span class="st-sub">${PART_LABEL[key]} (×${SCORE_WEIGHTS[key]})</span>`, (o) => { const v = scores.get(o.id).parts.find((x) => x.key === key).value; return v === null ? '–' : String(v); },
        (o) => scores.get(o.id).parts.find((x) => x.key === key).value, 'high');
    }

    const head = (o, isBase) => {
      const by = o.status === 'chosen' ? [] : ps.byOption.get(o.id) || [];
      const mine = ps.mine === o.id;
      const pill = o.status === 'chosen' ? html`<span class="chip chip-ok">${o.booked ? 'Đã đặt' : 'Đã chọn'}</span>`
        : o.status === 'rejected' ? html`<span class="chip chip-bad">Đã loại</span>` : html`<span class="chip chip-soft">${isBase ? 'Phương án' : 'Phương án khác'}</span>`;
      return html`<div class="st-cmp-head">
        ${pill}
        <button type="button" class="btn-link st-cmp-name" data-cmp-open="${o.id}">${o.name}</button>
        ${!isBase && m && !editing ? (mine
          ? html`<span class="st-cmp-mine"><span class="chip chip-accent">${icon('check')}Bạn đã chọn</span><button type="button" class="btn-link small" data-cmp-undo="${o.id}">Hủy chọn</button></span>`
          : o.status !== 'chosen' ? html`<button type="button" class="btn btn-sm btn-primary" data-cmp-pick="${o.id}">Chọn phương án này</button>` : '') : ''}
        ${by.length ? html`<span class="st-pick-who">${by.map(personChip)}<span class="tiny muted">đã chọn</span></span>` : ''}
        ${edit && o.status !== 'chosen' ? html`<button type="button" class="btn btn-sm st-cmp-choose" data-cmp-choose="${o.id}" title="Editor có thể chọn trực tiếp">Chọn</button>` : ''}
      </div>`;
    };
    const waiting = stillToPick(ps, alt.id);
    return html`
      <p class="tiny faint st-cmp-hint">← → đổi phương án · giá trị tốt hơn ở mỗi hàng được tô xanh${
        ps.needed.length && alt.status !== 'chosen' ? ` · ${alt.name} sẽ thay cho ${chosen ? chosen.name : 'chỗ còn trống'} khi mọi người có tài khoản cùng chọn${(ps.byOption.get(alt.id) || []).length && waiting.length ? ` (đang chờ ${names(waiting)})` : ''}` : ''}</p>
      ${editing && m ? pickForm(alt, chosen, ps.mine === alt.id) : ''}
      <div class="st-cmp-wrap">
        <table class="table st-cmp st-cmp2">
          <thead><tr><th scope="col"><span class="sr-only">Mục</span></th><th scope="col">${head(base, true)}</th><th scope="col">${head(alt, false)}</th></tr></thead>
          <tbody>${rows.map((r) => {
            const b = r.better ? bestValue(sel.map((o) => r.value(o)), r.better) : null;
            return html`<tr><th scope="row">${r.label}</th>${sel.map((o) => {
              const v = r.value ? r.value(o) : null;
              const win = b !== null && v === b;
              return html`<td class="${win ? 'st-best' : ''}">${r.cell(o)}${win ? html`<span class="sr-only"> (tốt hơn)</span>` : ''}</td>`;
            })}</tr>`;
          })}</tbody>
        </table>
      </div>`;
  }
  // ---- forms --------------------------------------------------------------------------------
  function sectionForm(s) {
    const trip = state.trip;
    const last = sections.filter((x) => x.check_out).map((x) => x.check_out).sort().pop();
    let version = s ? s.version : null;
    const fill = (v) => html`
      <div class="grid2">
        ${field('Thành phố', html`<input name="city" required maxlength="80" value="${v.city || ''}" autocomplete="off">`)}
        ${field('Cờ', html`<input name="flag" maxlength="16" value="${v.flag || ''}" placeholder="🇯🇵">`, 'Emoji, tùy chọn')}
      </div>
      <div class="grid2">
        ${field('Check-in (đêm đầu tiên)', html`<input type="date" name="check_in" value="${v.check_in || ''}">`)}
        ${field('Check-out (sáng ngày rời đi)', html`<input type="date" name="check_out" value="${v.check_out || ''}">`)}
      </div>
      ${field('Ghi chú', html`<textarea name="notes" data-type="lines" rows="4" placeholder="Mỗi dòng một ghi chú">${(v.notes || []).join('\n')}</textarea>`, 'Mỗi dòng một ghi chú, tối đa 20. Dùng được **đậm**, ==tô sáng== và [nhãn](https://…).')}
      <div class="form-actions">
        ${s ? html`<button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Xóa thành phố</button><span class="grow"></span>` : ''}
        <button type="button" class="btn" data-close>Hủy</button>
        <button type="submit" class="btn btn-primary">${s ? 'Lưu' : 'Thêm thành phố'}</button>
      </div>`;
    openModal({
      title: s ? `Sửa ${s.city}` : 'Thêm thành phố',
      body: html`<form class="form" novalidate></form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        render(form, fill(s || { check_in: last || trip.start_date || '', notes: [] }));
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await submitForm(form, (d) => {
            const body = { ...d, notes: d.notes || [] };
            return s ? api.patch(tripPath(`/stays/sections/${s.id}`), { ...body, version }) : api.post(tripPath('/stays/sections'), body);
          }, { onConflict: (current) => { version = current.version; render(form, fill({ ...current, notes: Array.isArray(current.notes) ? current.notes : [] })); wireDel(); } });
          if (r) { close(); toast(s ? 'Đã lưu thành phố' : 'Đã thêm thành phố', { kind: 'ok' }); await syncNow(); }
        });
        const wireDel = () => {
          const del = form.querySelector('[data-del]');
          if (!del) return;
          del.addEventListener('click', async () => {
            close();
            if (!(await confirmDialog(`Xóa ${s.city} và ${plural((s.options || []).length, 'phương án')} của thành phố này?`, { okLabel: 'Xóa', danger: true }))) return;
            await attempt(() => api.del(tripPath(`/stays/sections/${s.id}`), { version }), 'Đã xóa thành phố');
            await syncNow();
          });
        };
        wireDel();
        form.querySelector('[name=city]').focus();
      },
    });
  }

  function optionForm(s, o) {
    if (!s) return;
    let version = o ? o.version : null;
    const c = cur();
    const lines = {
      photos: (v) => (v || []).map((x) => (x.credit ? `${x.url} | ${x.credit}` : x.url)).join('\n'),
      ratings: (v) => (v || []).map((x) => [x.source, x.score, x.count].filter((y) => y !== null && y !== undefined && y !== '').join(' | ')).join('\n'),
      walk: (v) => (v || []).map((x) => `${x.to} | ${x.min}`).join('\n'),
      text: (v) => (v || []).join('\n'),
    };
    const amSel = (key, label, choices, v) => field(label, html`<select name="am_${key}">${choices.map(([val, l]) => html`<option value="${val}" ${String(listed(v) ? v : '') === val ? 'selected' : ''}>${l}</option>`)}</select>`);
    const YN = [['', 'Không rõ'], ['true', 'Có'], ['false', 'Không']];
    const fill = (v) => {
      const a = v.amenities || {};
      return html`
      <fieldset><legend>Thông tin chính</legend><div class="form">
        ${field('Tên', html`<input name="name" required maxlength="160" value="${v.name || ''}" autocomplete="off">`)}
        <div class="grid3">
          ${field('Trạng thái', html`<select name="status">${Object.entries(STATUS_LABEL).map(([k, l]) => html`<option value="${k}" ${(v.status || 'option') === k ? 'selected' : ''}>${l}</option>`)}</select>`)}
          ${field('Nơi đặt', html`<input name="channel" maxlength="80" value="${v.channel || ''}" placeholder="Booking, Agoda, đặt trực tiếp…">`)}
          <label class="check st-booked"><input type="checkbox" name="booked" ${v.booked ? 'checked' : ''}> Đã đặt</label>
        </div>
        ${field('Phòng', html`<input name="room" maxlength="300" value="${v.room || ''}" placeholder="Phòng đôi, phòng tắm riêng">`)}
      </div></fieldset>
      <fieldset><legend>Giá</legend><div class="form">
        <div class="grid2">
          ${field(`Tổng cho cả kỳ lưu trú (${c}, cả đoàn)`, html`<input name="price_total" type="number" min="0" step="any" data-type="number" value="${v.price_total ?? ''}">`)}
          ${field('Số đêm', html`<input name="nights" type="number" min="1" max="366" step="1" data-type="int" value="${v.nights ?? ''}" placeholder="${sectionNights(s) || ''}">`, 'Để trống = số đêm của thành phố')}
        </div>
        <div class="grid2">
          ${field('Giá nội tệ', html`<input name="price_local" type="number" min="0" step="any" data-type="number" value="${v.price_local ?? ''}">`)}
          ${field('Đơn vị nội tệ', html`<input name="price_currency" maxlength="3" value="${v.price_currency || ''}" placeholder="JPY">`)}
        </div>
        ${field('Thanh toán', html`<input name="pay_note" maxlength="500" value="${v.pay_note || ''}" placeholder="Trả tại khách sạn, bằng thẻ">`)}
      </div></fieldset>
      <fieldset><legend>Điều kiện đặt phòng</legend><div class="form">
        <div class="grid2">
          ${field('Hủy phòng', html`<input name="cancel_policy" maxlength="500" value="${v.cancel_policy || ''}" placeholder="Hủy miễn phí / Không hoàn tiền">`)}
          ${field('Hủy trước', html`<input type="date" name="cancel_by" value="${v.cancel_by || ''}">`)}
        </div>
        <div class="grid3">
          ${field('Check-in từ', html`<input type="time" name="check_in_time" value="${v.check_in_time || ''}">`)}
          ${field('Check-out trước', html`<input type="time" name="check_out_time" value="${v.check_out_time || ''}">`)}
          ${field('Bữa sáng', html`<input name="breakfast" maxlength="200" value="${v.breakfast || ''}" placeholder="Đã gồm / tính thêm / không có">`)}
        </div>
        ${field('Đăng ký người nước ngoài', html`<input name="registration" maxlength="300" value="${v.registration || ''}">`)}
      </div></fieldset>
      <fieldset><legend>Vị trí</legend><div class="form">
        ${field('Địa chỉ', html`<input name="address" maxlength="300" value="${v.address || ''}">`)}
        <div class="grid2">
          ${field('Liên kết bản đồ', html`<input name="map_url" type="url" maxlength="1000" value="${v.map_url || ''}" placeholder="https://maps…">`)}
          ${field('Liên kết trang đặt phòng', html`<input name="link" type="url" maxlength="1000" value="${v.link || ''}" placeholder="https://…">`)}
        </div>
      </div></fieldset>
      <fieldset><legend>Chi tiết</legend><div class="form">
        ${field('Ảnh', html`<textarea name="photos" rows="3" placeholder="https://…/photo.jpg | Nguồn ảnh">${lines.photos(v.photos)}</textarea>`, 'Mỗi dòng một ảnh: url | nguồn ảnh (tối đa 12)')}
        <div class="grid2">
          ${field('Đánh giá', html`<textarea name="ratings" rows="3" placeholder="Booking | 9.1 | 1200">${lines.ratings(v.ratings)}</textarea>`, 'nguồn | điểm | số lượt (tối đa 6)')}
          ${field('Thời gian đi bộ', html`<textarea name="walk" rows="3" placeholder="Ga | 4">${lines.walk(v.walk)}</textarea>`, 'địa điểm | số phút (tối đa 8)')}
        </div>
        <div class="grid3">
          ${field('Ưu điểm', html`<textarea name="pros" data-type="lines" rows="3">${lines.text(v.pros)}</textarea>`, 'Mỗi dòng một mục')}
          ${field('Nhược điểm', html`<textarea name="cons" data-type="lines" rows="3">${lines.text(v.cons)}</textarea>`, 'Mỗi dòng một mục')}
          ${field('Gần đó', html`<textarea name="near" data-type="lines" rows="3">${lines.text(v.near)}</textarea>`, 'Mỗi dòng một mục')}
        </div>
      </div></fieldset>
      <fieldset><legend>Tiện nghi</legend>
        <div class="grid3">
          ${amSel('bath', 'Phòng tắm riêng', YN, a.bath)}
          ${amSel('bed', 'Giường', [['', 'Không rõ'], ...Object.entries(BED_LABEL)], a.bed)}
          ${amSel('breakfast', 'Bữa sáng', [['', 'Không rõ'], ['true', 'Đã gồm'], ['extra', 'Tính thêm phí'], ['false', 'Không có']], a.breakfast)}
          ${amSel('lift', 'Thang máy', YN, a.lift)}
          ${amSel('ac', 'Điều hòa', YN, a.ac)}
          ${amSel('quiet', 'Yên tĩnh', YN, a.quiet)}
          ${amSel('kitchen', 'Bếp', YN, a.kitchen)}
          ${amSel('wifi', 'Wi-Fi', YN, a.wifi)}
          ${amSel('washer', 'Máy giặt', YN, a.washer)}
        </div>
      </fieldset>
      ${field('Ghi chú', html`<textarea name="note" rows="3" maxlength="4000">${v.note || ''}</textarea>`)}
      <div class="form-actions">
        <button type="button" class="btn" data-close>Hủy</button>
        <button type="submit" class="btn btn-primary">${o ? 'Lưu' : 'Thêm phương án'}</button>
      </div>`;
    };
    openModal({
      title: o ? `Sửa ${o.name}` : `Thêm phương án · ${s.city}`,
      wide: true,
      body: html`<form class="form st-opt-form" novalidate></form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        render(form, fill(o || { status: (s.options || []).some((x) => x.status === 'chosen') ? 'option' : 'chosen' }));
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await submitForm(form, (d) => {
            const body = toOptionBody(d);
            return o ? api.patch(tripPath(`/stays/options/${o.id}`), { ...body, version }) : api.post(tripPath(`/stays/sections/${s.id}/options`), body);
          }, { onConflict: (current) => { version = current.version; render(form, fill(current)); } });
          if (r) { close(); toast(o ? 'Đã lưu phương án' : 'Đã thêm phương án', { kind: 'ok' }); await syncNow(); }
        });
        form.querySelector('[name=name]').focus();
      },
    });
  }

  // ---- hash: #section-<id> scrolls + rings; #card=stays|<name> (or #option-<id>) opens the detail (AC-ST-14) ----
  function followHash() {
    const h = parseStaysHash(location.hash);
    if (!h) return;
    if (h.kind === 'section') { goTo(h.key); return; }
    const f = findByCardKey(sections, h.key);
    if (f) openDetail(f.option.id);
  }
  const onHash = () => { if (alive) followHash(); };
  const onMq = () => { const next = !!(mq && mq.matches); if (next !== phone) { phone = next; draw(); } };

  await load();
  draw();
  const hashTimer = setTimeout(followHash, 120); // after the router's scrollTo(0, 0)
  window.addEventListener('hashchange', onHash);
  if (mq) mq.addEventListener('change', onMq);

  return {
    refresh: async () => { await load(); draw(); if (cmpOpen) cmpOpen.redraw(false); },
    unmount() {
      alive = false;
      clearTimeout(hashTimer);
      window.removeEventListener('hashchange', onHash);
      if (mq) mq.removeEventListener('change', onMq);
    },
  };
}

/** Form data → option payload (parses "a | b" lines and amenity selects). */
function toOptionBody(d) {
  const split = (t) => String(t || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const parts = (l) => l.split('|').map((x) => x.trim());
  const num = (x) => (x === undefined || x === '' ? null : Number.isFinite(Number(x)) ? Number(x) : x);
  const body = {};
  const amenities = {};
  for (const [k, v] of Object.entries(d)) {
    if (k.startsWith('am_')) {
      if (v === null || v === '') continue;
      amenities[k.slice(3)] = v === 'true' ? true : v === 'false' ? false : v;
    } else body[k] = v;
  }
  body.amenities = amenities;
  body.photos = split(d.photos).map((l) => { const [url, ...credit] = parts(l); return { url, credit: credit.join(' | ') || null }; });
  body.ratings = split(d.ratings).map((l) => { const [source, score, count] = parts(l); return { source, score: num(score), count: num(count) }; });
  body.walk = split(d.walk).map((l) => {
    const p = parts(l);
    if (p.length === 1) { const m = /^(.*?)\s+(\d+)\s*(?:min)?$/i.exec(p[0]); if (m) return { to: m[1], min: Number(m[2]) }; }
    return { to: p[0], min: num((p[1] || '').replace(/\s*min$/i, '')) };
  });
  for (const k of ['pros', 'cons', 'near']) body[k] = body[k] || [];
  if (body.price_currency) body.price_currency = body.price_currency.toUpperCase();
  return body;
}
