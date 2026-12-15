// Board page: one spreadsheet of every item of every day (merged Date / Flight / Stay / City cells, done ticks,
// review state, prices) with Type / Show / To action / Price / Core-and-costed filters and a money footer.
// Flight and Stay columns start collapsed on every load (AC-BO-9; not persisted). Desktop rows have a hover card with
// everyone's review (AC-BO-12). Whole-board feedback = comment only (AC-BO-17, PUT /feedback/trip/board).
// Phone (< 760 px): money summary card + per-day lists. Rows open the shared item modal (#card=<id>).
// Hotel-kind rows are not listed (AC-BO-1: the Stay column covers them). Display options Spacing (Comfortable/Compact)
// and Row detail (One line/Detailed) are remembered per browser (tp-board-density, tp-board-detail).
import { html, render, md, safeUrl } from '../core/html.js';
import { api, isQueued, outbox } from '../core/api.js';
import { state, canEdit, syncNow, tripPath, personName, personColor } from '../core/store.js';
import { icon, toast, emptyState, openModal } from '../core/ui.js';
import { money, glance, dateLong, dateRange, dateShort, dayName, plural, todayISO } from '../core/format.js';
import {
  KINDS, KIND_LABEL, BD_TYPE_LABEL, svgIcon, kindIcon, typeTile, buildModel, matches, filterCounts, filterBar, wireFilters,
  filtersActive, filterSummary, emptyFilters, reviewTally, tallyHtml, reviewMarks, chipsFor, priceHtml, timeHtml, itemTitle,
  bdKey, bdLabel, openItemModal, hashItemId, loadPref, savePref, loadVersions, reviewLines, reviewLinesHtml, reviewWhen,
  addressedIn, tierText, homeTime, utcLabel,
} from '../components/item-modal.js';
import { buildJourneys, journeyOfRows, flightKeys, includedLegs } from '../shared/journeys.js';
import { stayForNight, stayRuns, staysTotal } from '../shared/nights.js';

export { stayForNight } from '../shared/nights.js';

const PHONE = '(max-width: 759px)';
const HOVER = '(hover: hover) and (pointer: fine)';

// ---------------------------------------------------------------- pure helpers (unit-tested)
/** Core = core flag, flight, priced or paid. */
export const isCore = (it) => !!(it.core || it.kind === 'flight' || Number(it.price_pp) > 0 || Number(it.paid_amount) > 0);

/**
 * AC-BO-1: the Board lists every non-hotel row (stays have their own column). An alternative of a hotel row goes too.
 * `byId` = Map id → item (the timeline model's), to look up the parent.
 */
export const onBoard = (it, byId = null) => {
  if (!it || it.kind === 'hotel') return false;
  const parent = it.parent_id && byId ? byId.get(it.parent_id) : null;
  return !(parent && parent.kind === 'hotel');
};

/** Display options remembered per browser (reference A2): Spacing and Row detail. Unknown stored values → default. */
export const DENSITIES = [['comfortable', 'Thoáng'], ['compact', 'Gọn']];
export const DETAILS = [['one', 'Một dòng'], ['detailed', 'Chi tiết']];
export const pickPref = (v, options, dflt) => (options.some(([k]) => k === v) ? v : dflt);

/** "Core & costed" keeps top-level core rows that are still in the plan. */
export const inCoreScope = (it, st) => !it.parent_id && isCore(it) && !(st && (st.state === 'hold' || st.state === 'removed'));

/**
 * Money total of the items, using the same rule as server/domain/summary.js: Σ price_pp of counted items
 * (agreed state in / kept / picked alternative). `kinds` limits it to some item kinds (Type filter).
 * With `cur` = 'VND' every row is rounded up to 5,000 before summing (AC-FR-24: the reference sums ceil5000 per row,
 * so a footer / day total equals the sum of the figures shown on the rows).
 */
export function itemsTotal(items, plan, kinds = null, cur = null) {
  let t = 0;
  for (const it of items) {
    if (kinds && !kinds.includes(it.kind)) continue;
    const st = plan.get(it.id);
    const counted = st ? st.counted : !it.parent_id;
    if (counted && it.price_pp !== null && it.price_pp !== undefined) t += glance(Number(it.price_pp) || 0, cur);
  }
  return Math.round(t);
}

/** Row spans for merged cells: equal consecutive keys merge. → [span at run start, 0 inside a run]. */
export function mergeRuns(keys) {
  const spans = new Array(keys.length).fill(0);
  let start = 0;
  for (let i = 1; i <= keys.length; i += 1) {
    if (i === keys.length || keys[i] !== keys[start]) { spans[start] = i - start; start = i; }
  }
  return spans;
}

/** Whole-journey price per person: Σ of the legs, each rounded up to 5,000 in VND (the figures shown per leg). */
export const journeyTotal = (j, cur = null) => (j.total === null ? null : j.legs.reduce((a, l) => a + (l.price ? glance(l.price, cur) : 0), 0));

/**
 * Footer money (AC-BO-2/3/7): Show / Core / Price never change it. Unfiltered = the header total (one rule, incl. stays,
 * preparation and purchases); Type = that type's rows + stays; a breakdown column = that column of the breakdown.
 */
export function footerMoney({ items, plan, type = '', bd = null, summary = null, sections = null, pax = 1, label = (k) => k, cur = null }) {
  const stays = staysTotal(sections, pax, cur);
  if (type) return { total: Math.round(itemsTotal(items, plan, [type], cur) + stays), scope: `dự kiến, các dòng ${label(type)} của mọi ngày${sections ? ' (gồm chỗ ở)' : ''}` };
  if (bd && bd.key !== null && bd.key !== undefined) {
    const col = summary && summary.breakdown && (summary.breakdown[bd.view] || []).find((c) => c.key === bd.key);
    return { total: col ? col.planned : 0, scope: `dự kiến, cột ${bd.label || bd.key} của bảng phân tích` };
  }
  if (summary) return { total: summary.total_pp, scope: 'dự kiến, cả chuyến đi (gồm chỗ ở, chuẩn bị và mua trước)' };
  return { total: Math.round(itemsTotal(items, plan, null, cur) + stays), scope: `dự kiến, cả chuyến đi${sections ? ' (gồm chỗ ở)' : ''}` };
}

/** Detail text → bullet lines (" · "-separated, as the item modal shows them). */
const bullets = (t) => String(t || '').split(' · ').map((s) => s.trim()).filter(Boolean);

const isPast = (trip) => !!(trip && ((trip.end_date && trip.end_date < todayISO()) || trip.archived_at));

// ---------------------------------------------------------------- view
export async function mount(el) {
  const tripId = state.trip.id;
  const FKEY = `tp-board-filters-${tripId}`;
  const S = {
    days: [], feedback: [], boardFb: [], sections: null, model: null, runs: [], journeys: [], jById: new Map(), jOf: new Map(), incl: new Set(), hotelNights: new Set(),
    f: { ...emptyFilters(), ...loadPref(FKEY, {}), bd: null },
    type: '',
    scope: loadPref('tp-board-scope', 'all'),
    cols: { flight: false, stay: false }, // AC-BO-9: both start collapsed on every load; toggling is not saved
    density: pickPref(loadPref('tp-board-density', 'comfortable'), DENSITIES, 'comfortable'),
    detail: pickPref(loadPref('tp-board-detail', 'one'), DETAILS, 'one'),
    phone: window.matchMedia(PHONE).matches,
    modal: null,
  };

  async function load() {
    const [tl, fb, tfb, stays] = await Promise.all([
      api.get(tripPath('/timeline')),
      api.get(tripPath('/feedback?type=item')),
      api.get(tripPath('/feedback?type=trip')).catch(() => ({ feedback: [] })),
      api.get(tripPath('/stays')).catch(() => null), // the Stays module may be absent → hide the column
    ]);
    S.days = tl.days;
    S.feedback = fb.feedback;
    S.boardFb = (tfb.feedback || []).filter((r) => r.target_type === 'trip' && r.target_id === 'board');
    S.sections = stays && Array.isArray(stays.sections) ? stays.sections : null;
    S.model = buildModel(S.days, S.feedback);
    overlayPendingTicks(S.model);
    S.runs = stayRuns(S.sections, state.view.trip.pax);
    computeJourneys();
  }

  /** Ticks saved offline (outbox, kind 'item-done') win over the server copy until they are sent (AC-BO-14). */
  function overlayPendingTicks(m) {
    let pending = [];
    try { pending = outbox.pending ? outbox.pending(tripId, 'item-done') : []; } catch { pending = []; }
    for (const e of pending) {
      const it = m.byId.get(e.meta.itemId);
      if (it) Object.assign(it, { done: !!e.meta.done, done_set: true, pending: true });
    }
  }

  function computeJourneys() {
    const m = S.model;
    S.hotelNights = new Set();
    for (const d of S.days) if (d.items.some((it) => it.kind === 'hotel' && !it.parent_id && m.plan.get(it.id)?.counted)) S.hotelNights.add(d.date);
    const seq = [];
    const ids = [];
    for (const d of S.days) {
      ids.push(`day:${d.id}`);
      for (const it of m.ordered.get(d.id)) {
        seq.push({ item: it, date: d.date });
        ids.push(it.id);
        for (const a of m.altsOf.get(it.id) || []) ids.push(a.id);
      }
    }
    S.journeys = buildJourneys(seq, { stayNight: (date) => S.hotelNights.has(date) || !!stayForNight(S.sections, date) });
    S.jById = new Map(S.journeys.map((j) => [j.id, j]));
    S.incl = includedLegs(S.journeys);
    S.jOf = journeyOfRows(ids, S.journeys, (id) => { const x = m.byId.get(id); return x ? x.parent_id : null; });
  }
  const saveFilters = () => savePref(FKEY, { show: S.f.show, act: S.f.act, tiers: S.f.tiers });
  const past = () => isPast(state.view.trip);

  /** Board rows (no hotel rows, AC-BO-1), then rows in scope (before Show / To action / Price): type + scope. */
  const boardItems = () => S.model.items.filter((it) => onBoard(it, S.model.byId));
  const scoped = () => {
    const m = S.model;
    return boardItems().filter((it) => (!S.type || it.kind === S.type) && (S.scope === 'all' || inCoreScope(it, m.plan.get(it.id))));
  };
  const visible = (it) => matches(S.model, it, S.f);

  function draw() {
    hideHover();
    const m = S.model;
    const prevFocus = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.card : null;
    const typeCount = {};
    const listed = boardItems().filter((it) => S.scope === 'all' || inCoreScope(it, m.plan.get(it.id)));
    for (const it of listed) typeCount[it.kind] = (typeCount[it.kind] || 0) + 1;
    const inScope = scoped();
    const counts = filterCounts(m, inScope, S.f);
    const hasFlight = S.journeys.length > 0;
    const hasStay = !!S.sections;

    render(el, html`<div class="page bo-page ${S.phone ? 'is-phone' : ''}">
      <div class="tools"><div class="toolbar">
        <label class="tb-group"><span class="toolbar-label">Loại</span>
          <select class="bo-type" data-type aria-label="Loại">
            <option value="">Tất cả loại (${listed.length})</option>
            ${KINDS.filter((k) => typeCount[k] || S.type === k).map((k) => html`<option value="${k}" ${S.type === k ? 'selected' : ''}>${KIND_LABEL[k]} (${typeCount[k] || 0})</option>`)}
          </select></label>
        <div class="seg" role="group" aria-label="Dòng">
          <button type="button" data-scope="core" aria-pressed="${S.scope === 'core'}" title="Mục có giá, đã trả, chuyến bay và bước chính; không gồm phương án khác và mục tạm hoãn">Chính &amp; có giá</button>
          <button type="button" data-scope="all" aria-pressed="${S.scope === 'all'}">Tất cả</button>
        </div>
        ${filterBar(S.f, counts)}
        ${S.phone ? '' : html`<span class="grow"></span>
          <div class="tb-group bo-display" role="group" aria-label="Giãn dòng"><span class="toolbar-label">Giãn dòng</span>
            <div class="seg">${DENSITIES.map(([k, l]) => html`<button type="button" data-density="${k}" aria-pressed="${S.density === k}">${l}</button>`)}</div></div>
          <div class="tb-group bo-display" role="group" aria-label="Chi tiết dòng"><span class="toolbar-label">Chi tiết dòng</span>
            <div class="seg">${DETAILS.map(([k, l]) => html`<button type="button" data-detail="${k}" aria-pressed="${S.detail === k}" title="${k === 'one' ? 'Mỗi dòng một hàng, ghi chú bị cắt' : 'Hiện đủ ghi chú và các ý chi tiết'}">${l}</button>`)}</div></div>
          ${hasFlight || hasStay ? html`<div class="tb-group bo-display" role="group" aria-label="Cột"><span class="toolbar-label">Cột</span>
          <div class="seg">${hasFlight ? html`<button type="button" data-col="flight" aria-pressed="${S.cols.flight}" title="Mở rộng hoặc thu gọn cột Chuyến bay">${svgIcon('flight')}Chuyến bay</button>` : ''}${hasStay ? html`<button type="button" data-col="stay" aria-pressed="${S.cols.stay}" title="Mở rộng hoặc thu gọn cột Chỗ ở">${icon('bed')}Chỗ ở</button>` : ''}</div></div>` : ''}
          <button type="button" class="icon-btn bo-keysbtn" data-keys aria-label="Phím tắt" title="Phím tắt (?)">?</button>`}
      </div>
      <div class="tl-legend small">${tallyHtml(reviewTally(m))}<span class="legend-item"><span class="chip chip-strict">${icon('clock')}Giờ cố định</span></span><span class="legend-item"><span class="chip chip-strict">${svgIcon('bolt')}Cần làm</span></span><span class="legend-item"><span class="booked-disc">${icon('check')}</span>Đã đặt (tính là xong)</span></div>
      </div>
      ${S.f.bd && S.f.bd.key !== null ? html`<p class="tl-note">${icon('info')}Chỉ hiển thị <b>${bdLabel(S.f.bd)}</b> · <button type="button" class="btn-link" data-clear-bd>bỏ lọc</button></p>` : ''}
      ${!S.days.length ? emptyState('Bảng tổng chưa có gì', 'Bảng tổng liệt kê mọi mục của mọi ngày. Hãy tạo các ngày trong Lịch trình trước.', html`<a class="btn btn-primary" href="/app/t/${tripId}/timeline">Mở Lịch trình</a>`)
        : S.phone ? phone(inScope) : sheet(inScope)}
    </div>`);

    if (prevFocus) el.querySelector(`[data-card="${CSS.escape(prevFocus)}"]`)?.focus({ preventScroll: true });
    wire();
  }

  // ---- desktop sheet --------------------------------------------------------------
  function sheet(inScope) {
    const m = S.model;
    const inScopeSet = new Set(inScope.map((it) => it.id));
    const active = filtersActive(S.f) || !!S.type;
    const rows = []; // { day, it|null, hidden (count of free rows hidden) }
    let freeHidden = 0;
    for (const d of S.days) {
      const dayRows = [];
      let hiddenHere = 0;
      for (const it of m.ordered.get(d.id)) {
        const list = [it, ...(m.altsOf.get(it.id) || [])];
        for (const x of list) {
          if (!onBoard(x, m.byId)) continue;
          if (!inScopeSet.has(x.id)) { if (S.scope === 'core' && (!S.type || x.kind === S.type)) hiddenHere += 1; continue; }
          if (!visible(x)) continue;
          dayRows.push({ day: d, it: x });
        }
      }
      freeHidden += hiddenHere;
      if (dayRows.length) rows.push(...dayRows);
      else if (!active) rows.push({ day: d, it: null, hidden: hiddenHere });
    }
    const showStay = !!S.sections;
    const showFlight = S.journeys.length > 0;
    const lastDay = S.days[S.days.length - 1];
    const air = new Set((state.summary && state.summary.nights && state.summary.nights.air) || []);
    const dateSpans = mergeRuns(rows.map((r) => r.day.id));
    const stayKeys = rows.map((r) => {
      const s = showStay ? stayForNight(S.sections, r.day.date) : null;
      if (s) return s.key;
      return r.day.id === lastDay.id ? 'none-last' : air.has(r.day.date) ? 'none-air' : 'none-gap';
    });
    const staySpans = mergeRuns(stayKeys);
    const fKeys = flightKeys(rows.map((r) => ({ id: r.it ? r.it.id : `day:${r.day.id}`, dayId: r.day.id })), S.jOf);
    const flightSpans = mergeRuns(fKeys);
    const cityOf = (r) => (r.it ? r.it.city || r.day.city || '' : r.day.city || '');
    const citySpans = mergeRuns(rows.map(cityOf));
    const n = S.days.length;
    const shownItems = rows.filter((r) => r.it).length;
    const total = inScope.length;
    const doneN = rows.filter((r) => r.it && r.it.done).length;
    const unpriced = rows.filter((r) => r.it && !r.it.parent_id && r.it.price_pp === null && r.it.paid_amount === null).length;
    const foot = footerMoney({
      items: m.items, plan: m.plan, type: S.type, summary: state.summary, sections: S.sections, pax: state.view.trip.pax,
      bd: S.f.bd && S.f.bd.key !== null ? { ...S.f.bd, label: bdLabel(S.f.bd) } : null, label: (k) => KIND_LABEL[k] || k, cur: m.base,
    });
    const editor = canEdit();
    const base = m.base;
    const colsBefore = 7 + (showFlight ? 1 : 0) + (showStay ? 1 : 0);
    const detailed = S.detail === 'detailed';
    const fbN = S.boardFb.filter((r) => r.note).length;

    if (!rows.length) {
      return emptyState(`Không có dòng nào cho ${[S.type ? KIND_LABEL[S.type] : '', filterSummary(S.f)].filter(Boolean).join(' · ') || 'chế độ xem này'}`, `Có ${plural(boardItems().length, 'dòng')} trong Tất cả.`, html`<button type="button" class="btn" data-show-all>Xem tất cả</button>`);
    }
    const colHead = (key, label, ic) => {
      const open = S.cols[key];
      return html`<th class="c-${key} ${open ? '' : 'is-collapsed'}" scope="col"><button type="button" class="bo-colbtn" data-col="${key}" aria-expanded="${open}" title="${open ? 'Thu gọn' : 'Mở rộng'} cột ${label}">${ic}${open ? html`<span>${label}</span>` : ''}<span class="bo-colarrow" aria-hidden="true">${open ? '⇤' : '⇥'}</span></button></th>`;
    };
    return html`<div class="bo-card">
      <div class="bo-scroll" tabindex="-1">
      <table class="bo-sheet ${S.density === 'compact' ? 'is-compact' : ''} ${detailed ? 'is-detailed' : ''}">
        <thead><tr>
          <th class="c-date" scope="col"><span class="bo-datehead">Ngày${past() ? '' : html`<button type="button" class="bo-fbpill" data-board-fb title="Góp ý cho cả bảng (chỉ bình luận)">${icon('edit')}Góp ý${fbN ? html`<span class="n">${fbN}</span>` : ''}</button>`}</span></th>
          ${showFlight ? colHead('flight', 'Chuyến bay', svgIcon('flight')) : ''}
          ${showStay ? colHead('stay', 'Chỗ ở', icon('bed')) : ''}
          <th class="c-done" scope="col"><span title="Xong">✓</span></th>
          <th class="c-time" scope="col">Giờ</th>
          <th class="c-dur" scope="col">Thời lượng</th>
          <th class="c-type" scope="col">Loại</th>
          <th class="c-item" scope="col">Mục</th>
          <th class="c-city" scope="col">Địa điểm</th>
          <th class="c-price num" scope="col">Giá</th>
          <th class="c-note" scope="col">Ghi chú</th>
          <th class="c-status" scope="col">Trạng thái</th>
        </tr></thead>
        <tbody>${rows.map((r, i) => {
          const d = r.day;
          const dateCell = dateSpans[i] ? html`<th class="c-date" scope="rowgroup" rowspan="${dateSpans[i]}"><span class="bo-wd">${dayName(d.date)}</span><b>${dateLong(d.date)}</b><span class="tiny faint">ngày ${d.index + 1}/${n}</span></th>` : '';
          const flightCell = showFlight && flightSpans[i] ? flightCellHtml(S.jById.get(fKeys[i]), flightSpans[i]) : '';
          const stayCell = showStay && staySpans[i] ? stayCellHtml(stayForNight(S.sections, d.date), staySpans[i], stayKeys[i]) : '';
          const cityCell = citySpans[i] ? html`<td class="c-city" rowspan="${citySpans[i]}">${cityOf(r) ? html`<span class="bo-city">${d.flag ? html`<span class="flag">${d.flag}</span> ` : ''}<b>${cityOf(r)}</b></span>` : ''}</td>` : '';
          if (!r.it) {
            return html`<tr class="bo-row bo-empty" data-dayrow="${d.id}">${dateCell}${flightCell}${stayCell}<td class="c-done"></td><td colspan="4" class="small faint">${r.hidden ? html`Đang ẩn ${plural(r.hidden, 'dòng miễn phí')} · chọn <button type="button" class="btn-link" data-scope="all">Tất cả</button> để hiện` : 'Chưa có kế hoạch.'}</td>${cityCell}<td></td><td></td><td></td></tr>`;
          }
          const it = r.it;
          const st = m.plan.get(it.id);
          const map = safeUrl(it.map_url);
          const brief = it.brief || (it.note || '').split('\n')[0];
          return html`<tr class="bo-row t-${it.kind} ${it.parent_id ? 'is-alt' : ''} ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''} ${st.state === 'removed' || st.state === 'swapped' ? 'is-out' : ''} ${st.toDecide ? 'is-decide' : ''} ${it.done ? 'is-done' : ''}" data-card="${it.id}" tabindex="0">
            ${dateCell}${flightCell}${stayCell}
            <td class="c-done ${it.pending ? 'is-pending' : ''}"><input type="checkbox" data-done="${it.id}" ${it.done ? 'checked' : ''} ${editor && !past() ? '' : 'disabled'} aria-label="Xong: ${itemTitle(it)}" title="${it.pending ? 'Đang chờ trên trình duyệt này: sẽ gửi khi có mạng trở lại' : st.booked && !it.done_set ? 'Đã đặt: tính là xong cho đến khi có người bỏ đánh dấu' : it.done ? 'Xong' : 'Chưa xong'}"></td>
            <td class="c-time">${timeHtml(it, d)}</td>
            <td class="c-dur">${it.duration || html`<span class="faint">–</span>`}</td>
            <td class="c-type"><span class="bo-kind t-${it.kind}">${kindIcon(it.kind)}${KIND_LABEL[it.kind]}</span></td>
            <td class="c-item"><div class="bo-item">${it.parent_id ? html`<span class="bo-alt-mark" aria-label="Phương án khác">↳</span>` : ''}${st.booked ? html`<span class="booked-disc" title="Đã đặt: không cần góp ý">${icon('check')}</span>` : reviewMarks(m, it)}
              <b class="bo-title">${md(itemTitle(it))}</b>${it.is_action ? html`<span class="chip chip-strict chip-xs">${svgIcon('bolt')}Cần làm</span>` : ''}${map ? html`<a class="bo-map" href="${map}" target="_blank" rel="noopener noreferrer" title="Mở bản đồ" aria-label="Mở bản đồ">↗</a>` : ''}</div>
              ${it.location || it.sub ? html`<div class="tiny muted ${detailed ? '' : 'ellipsis'} bo-sub">${[it.location, it.sub].filter(Boolean).join(' · ')}</div>` : ''}
              ${detailed && bullets(it.detail).length ? html`<ul class="bo-bullets small">${bullets(it.detail).map((b) => html`<li>${md(b)}</li>`)}</ul>` : ''}</td>
            ${cityCell}
            <td class="c-price num">${priceHtml(m, it, { included: S.incl.has(it.id) })}</td>
            <td class="c-note">${detailed
              ? html`<div class="bo-note is-full">${st.toDecide ? svgIcon('hourglass') : ''}${it.brief ? html`<b>${md(it.brief)}</b>` : ''}${it.note ? html`<p>${md(it.note)}</p>` : ''}</div>`
              : html`<span class="ellipsis bo-note">${st.toDecide ? svgIcon('hourglass') : ''}${brief}</span>`}</td>
            <td class="c-status">${chipsFor(m, it)}</td>
          </tr>`;
        })}</tbody>
        <tfoot><tr>
          <td class="bo-foot-text" colspan="${colsBefore}">Hiển thị ${shownItems}/${plural(total, 'dòng')}${freeHidden ? ` (ẩn ${plural(freeHidden, 'dòng miễn phí')})` : ''} · ${doneN} xong · ${unpriced} chưa có giá · <span class="bo-scope">${foot.scope}</span>${active ? html` · <button type="button" class="btn-link" data-show-all>Xem tất cả</button>` : ''}</td>
          <td class="c-price num bo-foot-total"><b>${money(foot.total, base, { glance: true })}</b><span class="tiny muted">mỗi người</span></td>
          <td colspan="2"></td>
        </tr></tfoot>
      </table>
      </div>
    </div>`;
  }

  function flightCellHtml(j, span) {
    const open = S.cols.flight;
    if (!j) return html`<td class="c-flight ${open ? '' : 'is-collapsed'} is-empty" rowspan="${span}"><span class="bo-none" title="Không có chuyến bay">–</span></td>`;
    const chain = j.chain.join(' → ') || j.legs.map((l) => l.code).filter(Boolean).join(' · ');
    if (!open) {
      return html`<td class="c-flight is-collapsed ${j.booked ? 'is-booked' : ''}" rowspan="${span}"><button type="button" class="bo-jcell" data-journey="${j.id}" title="${j.label}${j.booked ? ' · đã đặt' : ''} — mở hành trình">
        <span class="bo-vert">${svgIcon('flight')}<span>${j.airlines.length ? `${j.airlines.join(' / ')} / ` : ''}${j.chain.join(' – ')}</span></span></button></td>`;
    }
    return html`<td class="c-flight ${j.booked ? 'is-booked' : ''}" rowspan="${span}"><button type="button" class="bo-jcell" data-journey="${j.id}" title="Mở hành trình">
      <b class="bo-chain">${chain}</b>
      ${j.airlines.length ? html`<span class="tiny muted">${j.airlines.join(' / ')}</span>` : ''}
      <ul class="bo-legs">${j.legs.map((l) => html`<li>${[l.code || 'Chặng', `${dateShort(l.date)}`, l.time, l.duration].filter(Boolean).join(' · ')}</li>`)}</ul>
      <span class="bo-jprice">${j.total !== null ? html`<b>${money(journeyTotal(j, S.model.base), S.model.base)}</b>` : html`<span class="pr-none">?</span>`}${j.booked ? html`<span class="chip chip-ok chip-xs">${icon('check')}đã đặt</span>` : ''}</span>
    </button></td>`;
  }

  function stayCellHtml(stay, span, key) {
    const open = S.cols.stay;
    if (!stay) {
      const kind = key.endsWith('gap') ? 'no-bed' : key.endsWith('air') ? 'in-air' : 'is-last';
      const text = kind === 'no-bed' ? 'Chưa chọn chỗ ở' : kind === 'in-air' ? 'đang bay' : '';
      return html`<td class="c-stay ${open ? '' : 'is-collapsed'} ${kind}" rowspan="${span}">${text ? (open ? html`<span class="tiny">${text}</span>` : html`<span class="bo-vert tiny">${text}</span>`) : ''}</td>`;
    }
    if (!open) {
      return html`<td class="c-stay is-collapsed has-stay" rowspan="${span}"><button type="button" class="bo-scell" data-stay="${stay.key}" title="${stay.name}${stay.booked ? ' · đã đặt' : ''} — mở chỗ ở"><span class="bo-vert">${icon('bed')}<span>${stay.name}</span></span></button></td>`;
    }
    const run = S.runs.find((x) => x.key === stay.key);
    return html`<td class="c-stay has-stay" rowspan="${span}"><button type="button" class="bo-scell bo-stay" data-stay="${stay.key}" title="Mở chỗ ở">
      <b>${stay.name}</b><span class="tiny muted">${stay.flag ? `${stay.flag} ` : ''}${stay.city}</span>
      ${run ? html`<span class="tiny muted">${plural(run.nights, 'đêm')}${run.option.room ? ` · ${run.option.room}` : ''}</span>${run.totalPP !== null ? html`<b class="small">${money(run.totalPP, S.model.base, { glance: true })}</b>` : ''}` : ''}
      ${stay.booked ? html`<span class="chip chip-ok chip-xs">Đã đặt</span>` : ''}</button></td>`;
  }

  // ---- phone -------------------------------------------------------------------------
  function phone(inScope) {
    const m = S.model;
    const s = state.summary;
    const base = m.base;
    const inScopeSet = new Set(inScope.map((it) => it.id));
    const cols = s ? s.breakdown.type.filter((c) => c.planned > 0) : [];
    const sum = cols.reduce((a, c) => a + c.planned, 0) || 1;
    const fbN = S.boardFb.filter((r) => r.note).length;
    const fbRow = past() ? '' : html`<button type="button" class="bo-fbrow" data-board-fb>${icon('edit')}<span>Góp ý cho cả bảng${fbN ? html` <span class="n">${fbN}</span>` : ''}</span><span class="bo-chev" aria-hidden="true">›</span></button>`;
    return html`
      ${s ? html`<section class="bo-money card">
        <div class="bo-money-top"><div><span class="eyebrow">Dự kiến mỗi người</span><b class="bo-money-big">${money(s.total_pp, base, { glance: true })}</b></div>
          <div class="bo-money-sub"><span><span class="eyebrow">Đã trả</span><b>${money(s.paid_pp, base)}</b></span><span><span class="eyebrow">Còn lại</span><b class="warn">${money(s.remaining_pp, base)}</b></span></div></div>
        ${cols.length ? html`<div class="bo-bar" role="img" aria-label="Dự kiến mỗi người theo loại">${cols.map((c) => html`<span class="bo-bar-seg bt-${c.key}" style="flex-grow:${Math.max(1, Math.round((c.planned / sum) * 1000))}"></span>`)}</div>
          <ul class="bo-bar-legend">${cols.map((c) => html`<li><span class="bo-sw bt-${c.key}"></span>${BD_TYPE_LABEL[c.key] || c.key}<b>${money(c.planned, base, { glance: true })}</b></li>`)}</ul>` : html`<p class="small muted">Chưa có mục nào có giá.</p>`}
        ${fbRow}
      </section>` : fbRow}
      ${S.days.map((d) => {
        const list = [];
        for (const it of m.ordered.get(d.id)) for (const x of [it, ...(m.altsOf.get(it.id) || [])]) if (inScopeSet.has(x.id) && visible(x)) list.push(x);
        if (!list.length && (filtersActive(S.f) || S.type)) return '';
        const dayTotal = itemsTotal(d.items, m.plan, null, base);
        return html`<section class="bo-pday" data-day="${d.id}">
          <header class="bo-phead"><b>${dayName(d.date)} ${dateShort(d.date)}</b>${d.city ? html` · ${d.flag ? `${d.flag} ` : ''}${d.city}` : ''} · ${plural(list.length, 'dòng')}<span class="grow"></span>${dayTotal ? html`<b>${money(dayTotal, base, { glance: true })}</b>` : ''}</header>
          ${list.length ? html`<ul class="bo-plist">${list.map((it) => {
            const st = m.plan.get(it.id);
            return html`<li class="bo-prow ${it.parent_id ? 'is-alt' : ''} ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''}" data-card="${it.id}" tabindex="0" role="button">
              <span class="bo-ptile">${typeTile(it.kind)}${st.booked ? html`<span class="booked-disc">${icon('check')}</span>` : ''}</span>
              <span class="bo-pmain"><b>${it.is_action ? html`<span class="chip chip-strict chip-xs">${svgIcon('bolt')}</span> ` : ''}${md(itemTitle(it))}</b>
                <span class="tiny muted ellipsis">${[it.time_start, it.duration, it.location || it.city].filter(Boolean).join(' · ')}</span>
                <span class="bo-ptags">${it.done ? html`<span class="chip chip-ok chip-xs">Xong</span>` : ''}${it.pending ? html`<span class="chip chip-warn chip-xs" title="Chỉ lưu trên trình duyệt này">${icon('clock')}Đang chờ gửi</span>` : ''}${st.booked ? '' : reviewMarks(m, it)}${chipsFor(m, it)}</span></span>
              ${priceHtml(m, it, { included: S.incl.has(it.id) })}<span class="bo-chev" aria-hidden="true">›</span>
            </li>`;
          })}</ul>` : html`<p class="small faint bo-pnone">Chưa có kế hoạch.</p>`}
        </section>`;
      })}`;
  }

  // ---- hover card (desktop, AC-BO-12) ---------------------------------------------------
  const hoverEl = document.createElement('div');
  hoverEl.className = 'bo-hover';
  hoverEl.setAttribute('role', 'tooltip');
  hoverEl.hidden = true;
  document.body.append(hoverEl);
  let hoverT = null;
  function hideHover() { clearTimeout(hoverT); hoverT = null; hoverEl.hidden = true; }
  function scheduleHover(row, x) {
    clearTimeout(hoverT);
    if (S.phone || !window.matchMedia(HOVER).matches) return;
    // A dialog that is still closing (Escape just pressed) must not cancel the card for good: the pointer may not
    // move again, so check for an open dialog when the card is due instead.
    const due = () => {
      hoverT = null; // fired: a later mousemove may schedule again
      if (!document.querySelector('dialog[open]')) { showHover(row, x); return; }
      if (row.isConnected && row.matches(':hover')) hoverT = setTimeout(due, 200); // still on the row: try again
    };
    hoverT = setTimeout(due, 380);
  }
  function showHover(row, x) {
    const m = S.model;
    const it = m.byId.get(row.dataset.card);
    if (!it || !row.isConnected) return;
    const d = m.dayOf.get(it.id);
    const st = m.plan.get(it.id);
    const tier = m.facets.get(it.id).tier;
    const ht = homeTime(it.time_start, d.tz_offset);
    const local = it.est_amount !== null && it.est_amount !== undefined && it.est_currency && it.est_currency !== m.base ? money(it.est_amount, it.est_currency) : '';
    const priceText = S.incl.has(it.id) && !it.price_pp && !it.paid_amount ? 'Đã gồm trong chặng đầu' : it.price_pp === 0 ? 'Miễn phí' : it.price_pp === null || it.price_pp === undefined ? (it.paid_amount ? money(it.paid_amount, m.base) : 'Chưa có giá') : money(it.price_pp, m.base, { glance: true });
    const brief = it.brief || (it.note || '').split('\n')[0];
    render(hoverEl, html`
      <div class="bo-hc-head"><span class="bo-kind t-${it.kind}">${kindIcon(it.kind)}${KIND_LABEL[it.kind]}</span>${tier ? html`<span class="tier-tag">${tierText(tier)}</span>` : ''}${st.booked ? html`<span class="chip chip-ok chip-xs">${icon('check')}Đã đặt</span>` : ''}${st.toDecide ? html`<span class="decide-tag">Cần quyết định</span>` : ''}</div>
      <b class="bo-hc-title">${md(it.title)}</b>
      <dl class="bo-hc-facts">
        ${it.time_start ? html`<div><dt>Giờ</dt><dd>${it.time_start}${ht ? html` giờ địa phương${d.tz_offset !== null && d.tz_offset !== undefined ? ` (${utcLabel(d.tz_offset)})` : ''} · <span class="muted">${ht} giờ của bạn</span>` : ''}</dd></div>` : ''}
        ${it.duration ? html`<div><dt>Thời lượng</dt><dd>${it.duration}</dd></div>` : ''}
        ${it.city || d.city ? html`<div><dt>Thành phố</dt><dd>${d.flag ? `${d.flag} ` : ''}${it.city || d.city}</dd></div>` : ''}
        <div><dt>Giá</dt><dd><b>${priceText}</b>${local ? html` <span class="muted">(${local})</span>` : ''}${it.est_placeholder ? html` <span class="est-tag">Ước tính</span>` : ''}${it.price_pp ? html` <span class="muted">mỗi người</span>` : ''}</dd></div>
      </dl>
      ${brief ? html`<p class="bo-hc-brief">${md(brief)}</p>` : ''}
      ${m.reviewers.length > 1 && !st.booked ? html`<div class="bo-hc-reviews">${reviewLinesHtml(reviewLines(m, it))}</div>` : ''}
      <p class="tiny faint bo-hc-foot">Bấm để xem chi tiết</p>`);
    hoverEl.hidden = false;
    const r = row.getBoundingClientRect();
    const w = hoverEl.offsetWidth;
    const h = hoverEl.offsetHeight;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, x - 40));
    const below = r.bottom + 6;
    const top = below + h > window.innerHeight - 8 && r.top - h - 6 > 8 ? r.top - h - 6 : Math.min(below, window.innerHeight - h - 8);
    hoverEl.style.left = `${Math.round(left)}px`;
    hoverEl.style.top = `${Math.round(Math.max(8, top))}px`;
  }

  // ---- whole-board feedback (AC-BO-17) ----------------------------------------------------
  function boardFeedback() {
    hideHover();
    const me = state.view.me;
    const fbList = () => html`${S.boardFb.filter((r) => r.note).length ? html`<ul class="bo-fb-list">${S.boardFb.filter((r) => r.note).map((r) => html`<li class="pc-${personColor(r.person_id)}">
        <div class="small"><span class="person">${personName(r.person_id)}</span>${me && r.person_id === me.person_id ? html` <span class="faint">(bạn)</span>` : ''} · <span class="faint">${reviewWhen(r.updated_at)}</span>${r.addressed_at ? html` · <span class="chip chip-accent chip-xs">Đã xử lý trong ${addressedIn(r.addressed_at)}</span>` : ''}</div>
        <p class="review-note-text">${r.note}</p></li>`)}</ul>` : html`<p class="small faint">Chưa có bình luận nào cho cả bảng.</p>`}`;
    const mine = () => (me ? S.boardFb.find((r) => r.person_id === me.person_id) : null);
    openModal({
      title: 'Góp ý cho cả bảng',
      className: 'bo-fb-modal',
      body: html`<div class="bo-fb">
        <p class="small muted">Bình luận gửi người lên kế hoạch về toàn bộ kế hoạch (nhịp độ, thứ tự các ngày, ngân sách). Ở đây không có Đồng ý hay Không đồng ý: hãy góp ý từng dòng trong thẻ của dòng đó.</p>
        ${me ? html`<form class="bo-fb-form review-mine pc-${personColor(me.person_id)}" novalidate>
            <div class="review-head"><span class="eyebrow">Bình luận của bạn</span><span class="chip person">${me.name}</span><span class="small faint" data-status aria-live="polite"></span></div>
            <textarea name="note" class="review-note" rows="4" maxlength="4000" placeholder="Bình luận của bạn về cả bảng">${(mine() && mine().note) || ''}</textarea>
            <div class="row gap"><button type="submit" class="btn btn-sm btn-primary">Lưu</button><span class="tiny faint">hoặc Ctrl + Enter · xóa trống rồi lưu để gỡ bình luận</span></div>
          </form>`
        : html`<p class="notice">${icon('info')}<span>Để bình luận, trước hết hãy chọn bạn là ai trong chuyến đi này: <a href="/app/t/${tripId}/settings#you">Cài đặt chuyến đi → Bạn là</a>.</span></p>`}
        <section class="bo-fb-all"><h3 class="eyebrow">Bình luận của mọi người</h3><div data-list>${fbList()}</div></section>
      </div>`,
      onMount: (dlg) => {
        const form = dlg.querySelector('form');
        if (!form) return;
        const status = form.querySelector('[data-status]');
        const note = form.elements.note;
        note.focus();
        const save = async () => {
          const value = note.value.trim();
          const cur = (mine() && mine().note) || '';
          if (value === cur.trim()) { status.textContent = 'Không có gì mới để lưu'; return; }
          status.textContent = 'Đang lưu…';
          try {
            const r = await api.put(tripPath('/feedback/trip/board'), { note: value || null });
            S.boardFb = S.boardFb.filter((x) => x.id !== r.feedback.id && x.person_id !== r.feedback.person_id).concat(r.feedback);
            status.textContent = 'Đã lưu';
            render(dlg.querySelector('[data-list]'), fbList());
            S.freshAt = Date.now();
            draw();
            syncNow();
          } catch (e) {
            status.textContent = '';
            if (e.status === 409) toast('Hãy chọn bạn là ai trong chuyến đi này trước (Cài đặt chuyến đi → Bạn là), rồi bình luận.', { kind: 'error' });
            else toast(`Chưa lưu: ${e.message}`, { kind: 'error' });
          }
        };
        form.addEventListener('submit', (e) => { e.preventDefault(); save(); });
        note.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); } });
      },
    });
  }

  // ---- flight journey + stay modals --------------------------------------------------------
  function openJourney(id) {
    hideHover();
    const j = S.jById.get(id);
    if (!j) return;
    const base = S.model.base;
    // Deep link = the first leg (as the reference): #card=<first leg id> opens that leg's card on load.
    const cardHash = `#card=${encodeURIComponent(j.id)}`;
    history.replaceState(history.state, '', `${location.pathname}${location.search}${cardHash}`);
    openModal({
      title: 'Hành trình bay',
      wide: true,
      className: 'bo-jmodal',
      body: html`<div class="bo-jm">
        <p class="bo-jm-chain">${svgIcon('flight')}<b>${j.chain.join(' → ') || 'Chuyến bay'}</b>${j.booked ? html`<span class="chip chip-ok">${icon('check')}Đã đặt</span>` : ''}</p>
        <p class="small muted">${[j.airlines.join(' / '), j.ticket ? `Vé ${j.ticket}` : '', plural(j.legs.length, 'chặng'), dateRange(j.first, j.last)].filter(Boolean).join(' · ')}</p>
        <div class="bo-jm-scroll"><table class="bo-jm-legs">
          <thead><tr><th scope="col">Chuyến bay</th><th scope="col">Lộ trình</th><th scope="col">Ngày</th><th scope="col">Giờ</th><th scope="col">Thời lượng</th><th scope="col">Hành lý</th><th scope="col" class="num">Giá</th></tr></thead>
          <tbody>${j.legs.map((l) => {
            const d = S.model.dayOf.get(l.id);
            const ht = homeTime(l.time, d && d.tz_offset);
            return html`<tr>
              <td><button type="button" class="btn-link" data-leg="${l.id}" title="Mở chặng này">${l.code || itemTitle(l.item)}</button>${l.booked ? html` <span class="booked-disc" title="Đã đặt">${icon('check')}</span>` : ''}</td>
              <td>${l.dep || '?'} → ${l.arr || '?'}</td>
              <td>${dayName(l.date)} ${dateShort(l.date)}</td>
              <td>${l.time || '—'}${ht ? html`<span class="tm-home">${ht} giờ của bạn</span>` : ''}</td>
              <td>${l.duration || '—'}</td>
              <td>${l.bags || '—'}</td>
              <td class="num">${l.price === null ? html`<span class="pr-none">?</span>` : l.price === 0 ? html`<span class="faint">đã gồm</span>` : money(l.price, base, { glance: true })}</td>
            </tr>`;
          })}</tbody>
          <tfoot><tr><th scope="row" colspan="6">Giá cả hành trình <span class="tiny muted">mỗi người${j.unpriced ? ` · ${plural(j.unpriced, 'chặng')} chưa có giá` : ''}</span></th><td class="num"><b>${j.total === null ? '?' : money(journeyTotal(j, base), base)}</b></td></tr></tfoot>
        </table></div>
        ${j.legs.some((l) => l.aircraft) ? html`<p class="tiny faint">${j.legs.filter((l) => l.aircraft).map((l) => `${l.code || 'Chặng'}: ${l.aircraft}`).join(' · ')}</p>` : ''}
      </div>`,
      onMount: (dlg, close) => {
        dlg.querySelectorAll('[data-leg]').forEach((b) => b.addEventListener('click', () => { const leg = b.dataset.leg; close(); openItem(leg); }));
      },
      onClose: () => {
        // a leg's card opened from here owns the hash now; otherwise drop the journey's deep link
        if (location.hash === cardHash && !document.querySelector('dialog[open]')) history.replaceState(history.state, '', `${location.pathname}${location.search}`);
      },
    });
  }

  // ---- keyboard shortcuts (AC-FR-17) ----------------------------------------------------------
  function shortcuts() {
    hideHover();
    openModal({
      title: 'Phím tắt',
      className: 'bo-keys',
      body: html`<dl class="keys">
        <div><dt><kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Dòng trước / dòng sau</dd></div>
        <div><dt><kbd>[</kbd> <kbd>]</kbd></dt><dd>Ngày trước / ngày sau</dd></div>
        <div><dt><kbd>Enter</kbd> <kbd>Space</kbd></dt><dd>Mở dòng</dd></div>
        <div><dt><kbd>/</kbd></dt><dd>Đến bộ lọc Loại</dd></div>
        <div><dt><kbd>?</kbd></dt><dd>Danh sách này</dd></div>
        <div><dt>Trong thẻ</dt><dd><kbd>←</kbd> <kbd>→</kbd> hoặc <kbd>K</kbd> <kbd>J</kbd> trước / sau · <kbd>Home</kbd> <kbd>End</kbd> đầu / cuối ngày · <kbd>PgUp</kbd> <kbd>PgDn</kbd> ngày trước / ngày sau · <kbd>N</kbd> góp ý · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> lưu · <kbd>Esc</kbd> đóng</dd></div>
      </dl>
      <p class="tiny faint">Phím tắt không có tác dụng khi bạn đang gõ trong ô nhập.</p>`,
    });
  }
  function pageKeys(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (t && t.matches && t.matches('input, textarea, select, [contenteditable="true"]')) return;
    if (document.querySelector('dialog[open]')) return;
    if (e.key === '?') { e.preventDefault(); shortcuts(); return; }
    if (e.key === '/') { const sel = el.querySelector('[data-type]'); if (sel) { e.preventDefault(); sel.focus(); } return; }
    if ((e.key === '[' || e.key === ']') && !(t && t.closest && t.closest('[data-card]'))) {
      // nothing focused yet: start at the first row in view
      const first = [...el.querySelectorAll('[data-card]')].find((r) => r.getBoundingClientRect().bottom > 120);
      if (first) { e.preventDefault(); first.focus(); }
    }
  }

  function openStay(key) {
    hideHover();
    const run = S.runs.find((r) => r.key === key);
    if (!run) return;
    const o = run.option;
    const base = S.model.base;
    const fact = (label, value) => (value ? html`<div><dt>${label}</dt><dd>${value}</dd></div>` : '');
    const map = safeUrl(o.map_url);
    openModal({
      title: run.name,
      className: 'bo-smodal',
      body: html`<div class="bo-sm">
        <p class="small muted">${run.flag ? `${run.flag} ` : ''}${run.city} · ${plural(run.nights, 'đêm')} · ${dayName(run.checkIn)} ${dateShort(run.checkIn)} → ${dayName(run.checkOut)} ${dateShort(run.checkOut)}${run.booked ? html` · <span class="chip chip-ok chip-xs">Đã đặt</span>` : ''}</p>
        <dl class="facts">
          ${fact('Cho cả kỳ ở', run.totalPP !== null ? html`<b>${money(run.totalPP, base, { glance: true })}</b> <span class="muted">mỗi người</span>` : 'Chưa có giá')}
          ${fact('Mỗi đêm', run.nightPP !== null ? html`${money(run.nightPP, base, { glance: true })} <span class="muted">mỗi người</span>` : '')}
          ${fact('Phòng', o.room)}
          ${fact('Bữa sáng', o.breakfast)}
          ${fact('Check-in', o.check_in_time ? `từ ${o.check_in_time}` : '')}
          ${fact('Check-out', o.check_out_time ? `trước ${o.check_out_time}` : '')}
          ${fact('Chính sách hủy', o.cancel_policy)}
          ${fact('Địa chỉ', o.address)}
          ${fact('Bản đồ', map ? html`<a href="${map}" target="_blank" rel="noopener noreferrer">${icon('pin')} Mở bản đồ</a>` : '')}
        </dl>
        <p><a class="btn btn-sm" href="/app/t/${tripId}/stays#section-${run.section}">${icon('bed')}Mở trong Chỗ ở</a></p>
      </div>`,
    });
  }

  // ---- events --------------------------------------------------------------------------
  const order = () => [...el.querySelectorAll('[data-card]')].map((c) => c.dataset.card);
  const openItem = (id) => { hideHover(); S.modal = openItemModal({ itemId: id, days: S.days, feedback: S.feedback, getOrder: order, onChanged: changed }); };
  async function changed() {
    await load();
    draw();
    S.freshAt = Date.now();
    syncNow();
    return { days: S.days, feedback: S.feedback };
  }

  function wire() {
    el.querySelector('[data-type]')?.addEventListener('change', (e) => { S.type = e.target.value; draw(); });
    el.querySelectorAll('[data-scope]').forEach((b) => b.addEventListener('click', () => { S.scope = b.dataset.scope; savePref('tp-board-scope', S.scope); draw(); }));
    wireFilters(el, S.f, () => { saveFilters(); draw(); });
    el.querySelectorAll('[data-show-all]').forEach((b) => b.addEventListener('click', () => { Object.assign(S.f, emptyFilters(), { bd: null }); S.type = ''; saveFilters(); draw(); }));
    el.querySelector('[data-clear-bd]')?.addEventListener('click', () => { S.f.bd = null; draw(); });
    el.querySelectorAll('[data-col]').forEach((b) => b.addEventListener('click', () => { S.cols[b.dataset.col] = !S.cols[b.dataset.col]; draw(); }));
    el.querySelectorAll('[data-density]').forEach((b) => b.addEventListener('click', () => { S.density = b.dataset.density; savePref('tp-board-density', S.density); draw(); }));
    el.querySelectorAll('[data-detail]').forEach((b) => b.addEventListener('click', () => { S.detail = b.dataset.detail; savePref('tp-board-detail', S.detail); draw(); }));
    el.querySelectorAll('[data-board-fb]').forEach((b) => b.addEventListener('click', boardFeedback));
    el.querySelector('[data-keys]')?.addEventListener('click', shortcuts);
    el.querySelectorAll('[data-journey]').forEach((b) => b.addEventListener('click', () => openJourney(b.dataset.journey)));
    el.querySelectorAll('[data-stay]').forEach((b) => b.addEventListener('click', () => openStay(b.dataset.stay)));
    el.querySelectorAll('[data-card]').forEach((row) => {
      row.addEventListener('click', (e) => { if (e.target.closest('a, input, button, label')) return; openItem(row.dataset.card); });
      row.addEventListener('keydown', (e) => { hideHover(); rowKeys(e, row); });
      if (row.tagName === 'TR') {
        row.addEventListener('mouseenter', (e) => scheduleHover(row, e.clientX));
        // the pointer may already be inside the row (a dialog opened from it just closed, or the board redrew under
        // it): moving it brings the card back
        row.addEventListener('mousemove', (e) => { if (hoverEl.hidden && !hoverT) scheduleHover(row, e.clientX); });
        row.addEventListener('mouseleave', hideHover);
      }
    });
    el.querySelectorAll('[data-done]').forEach((box) => box.addEventListener('change', () => tick(box)));
    el.querySelector('.bo-scroll')?.addEventListener('scroll', hideHover, { passive: true });
  }

  async function tick(box) {
    const id = box.dataset.done;
    const it = S.model.byId.get(id);
    const done = box.checked;
    box.closest('tr')?.classList.toggle('is-done', done); // optimistic
    try {
      // Offline-capable (core outbox): a tick that cannot reach the server waits in this browser and is re-sent later.
      const r = await api.post(tripPath(`/items/${id}/done`), { done }, { queue: { label: `${done ? 'Xong' : 'Chưa xong'}: ${it ? itemTitle(it) : 'dòng'}`, meta: { kind: 'item-done', itemId: id, done } } });
      if (isQueued(r)) {
        if (it) Object.assign(it, { done, done_set: true, pending: true });
        toast('Đã lưu trên trình duyệt này: sẽ gửi khi có mạng trở lại.');
        draw();
        return;
      }
      if (it) Object.assign(it, { done: r.item.done, done_set: r.item.done_set, done_by: r.item.done_by, done_at: r.item.done_at, pending: false });
      S.freshAt = Date.now();
      syncNow();
      draw();
    } catch (e) {
      box.checked = !done;
      box.closest('tr')?.classList.toggle('is-done', !done);
      toast(`Chưa lưu: ${e.message}`, { kind: 'error' });
    }
  }

  function rowKeys(e, row) {
    if (e.target !== row) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openItem(row.dataset.card); return; }
    const rows = [...el.querySelectorAll('[data-card]')];
    const i = rows.indexOf(row);
    let target = null;
    if (e.key === 'ArrowDown') target = rows[i + 1];
    else if (e.key === 'ArrowUp') target = rows[i - 1];
    else if (e.key === ']' || e.key === '[') {
      const dayOf = (r) => S.model.dayOf.get(r.dataset.card).id;
      const cur = dayOf(row);
      if (e.key === ']') target = rows.slice(i).find((r) => dayOf(r) !== cur);
      else { const prev = rows.slice(0, i).reverse().find((r) => dayOf(r) !== cur); if (prev) target = rows.find((r) => dayOf(r) === dayOf(prev)); }
    }
    if (target) { e.preventDefault(); target.focus(); target.scrollIntoView({ block: 'nearest' }); }
  }

  const onBreakdown = (e) => {
    const { view, key } = e.detail || {};
    S.f.bd = !key || (S.f.bd && S.f.bd.view === view && S.f.bd.key === key) ? null : { view, key };
    draw();
  };
  const mq = window.matchMedia(PHONE);
  const onMq = () => { S.phone = mq.matches; draw(); };
  window.addEventListener('tp:breakdown-filter', onBreakdown);
  window.addEventListener('scroll', hideHover, { passive: true });
  document.addEventListener('keydown', pageKeys);
  mq.addEventListener('change', onMq);
  // queued ticks were sent (or dropped by the server): reload so the board shows the server state again
  let unsubOutbox = () => {};
  try {
    unsubOutbox = outbox.on((ev) => { if (ev.type === 'flushed' && (ev.sent || ev.dropped)) load().then(draw).catch(() => {}); });
  } catch { /* outbox unavailable */ }

  loadVersions(); // prefetch: "Addressed in <version>" in hover cards and modals
  await load();
  if (filtersActive(S.f) && !scoped().some(visible)) { Object.assign(S.f, emptyFilters()); saveFilters(); }
  draw();
  const deep = hashItemId();
  if (deep && S.model.byId.has(deep)) {
    el.querySelector(`[data-card="${CSS.escape(deep)}"]`)?.scrollIntoView({ block: 'center' });
    openItem(deep);
  }

  return {
    refresh: async () => {
      if (S.freshAt && Date.now() - S.freshAt < 1500) return;
      await load();
      draw();
    },
    unmount() {
      window.removeEventListener('tp:breakdown-filter', onBreakdown);
      window.removeEventListener('scroll', hideHover);
      document.removeEventListener('keydown', pageKeys);
      mq.removeEventListener('change', onMq);
      unsubOutbox();
      hideHover();
      hoverEl.remove();
      if (S.modal && S.modal.el && S.modal.el.open) S.modal.close();
    },
  };
}
