// Timeline page: every day of the trip with its items (cards), in three view modes
// (Explore = cards grouped into Morning / Afternoon / Evening, Compact = dense rows, Bird's-eye = whole-trip grid),
// Show / To action / Price filters, breakdown-column filter, item modal with #card= deep link, phone agenda.
import { html, render, md, safeImageUrl, raw } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, syncNow, tripPath } from '../core/store.js';
import { openModal, confirmDialog, submitForm, field, icon, toast, attempt, emptyState } from '../core/ui.js';
import { money, dateLong, dateShort, dayName, dayShort, plural } from '../core/format.js';
import {
  KIND_LABEL, PARTS, svgIcon, kindIcon, typeTile, buildModel, matches, filterCounts, filterBar, wireFilters, filtersActive,
  filterSummary, emptyFilters, reviewTally, tallyHtml, reviewMarks, chipsFor, priceHtml, timeHtml, itemTitle, bdLabel,
  tierText, openItemModal, openItemEditor, hashItemId, loadPref, savePref, utcLabel, coreRows, loadVersions, minutes,
} from '../components/item-modal.js';
import { stayRuns, stayMarkers } from '../shared/nights.js';
import { buildJourneys, includedLegs } from '../shared/journeys.js';

const MODES = [['compact', 'Gọn'], ['explore', 'Chi tiết'], ['birds', 'Toàn cảnh']];
const PHONE = '(max-width: 759px)';
/** Phone agenda only (AC-TL-14): night markers and a late check-in get their own "Night" group after Evening. */
const NIGHT = { id: 3, label: 'Đêm', icon: 'hotel' };
const partInfo = (id) => (id === NIGHT.id ? NIGHT : PARTS[id]);
const FUNNEL = raw('<i class="ic" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M1.5 2.5h13l-5 6v5l-3 1.5V8.5z"/></svg></i>');
/** Planned VND figures round up to 5,000 (AC-FR-24). */
const planned = (v, cur) => money(v, cur, { glance: true });

export async function mount(el) {
  const tripId = state.trip.id;
  const FKEY = `tp-timeline-filters-${tripId}`;
  const S = {
    days: [], feedback: [], model: null, runs: [], core: new Set(), incl: new Set(),
    mode: loadPref('tp-timeline-mode', 'explore'),
    f: { ...emptyFilters(), ...loadPref(FKEY, {}), bd: null },
    phone: window.matchMedia(PHONE).matches,
    modal: null,
  };
  if (!MODES.some(([m]) => m === S.mode)) S.mode = 'explore';

  async function load() {
    const [tl, fb, stays] = await Promise.all([
      api.get(tripPath('/timeline')),
      api.get(tripPath('/feedback?type=item')),
      api.get(tripPath('/stays')).catch(() => null), // Stays module may be absent → no check-in cards / night markers
    ]);
    S.days = tl.days;
    S.feedback = fb.feedback;
    S.model = buildModel(S.days, S.feedback);
    S.runs = stayRuns(stays && Array.isArray(stays.sections) ? stays.sections : [], state.view.trip.pax);
    S.core = new Set();
    for (const d of S.days) for (const it of coreRows(S.model.ordered.get(d.id))) S.core.add(it.id);
    // later legs of a ticket priced on its first leg show "incl.", not "Free" (AC-TL-4)
    const seq = [];
    const hotelNight = new Set();
    for (const d of S.days) {
      for (const it of S.model.ordered.get(d.id)) {
        seq.push({ item: it, date: d.date });
        if (it.kind === 'hotel' && S.model.plan.get(it.id)?.counted) hotelNight.add(d.date);
      }
    }
    S.incl = includedLegs(buildJourneys(seq, { stayNight: (date) => hotelNight.has(date) || !!stayMarkers(S.runs, date).night }));
  }
  const saveFilters = () => savePref(FKEY, { show: S.f.show, act: S.f.act, tiers: S.f.tiers });

  // ---- what is visible --------------------------------------------------------
  // Explore = every row + alternatives; Compact = core rows only (fallback rule, AC-TL-2); Bird's-eye = every top-level row.
  const baseList = () => {
    const m = S.model;
    if (S.mode === 'compact' && !S.phone) return m.items.filter((it) => S.core.has(it.id));
    if (S.mode === 'birds' && !S.phone) return m.items.filter((it) => !it.parent_id);
    return m.items;
  };
  /** Stay entries (check-in card, night markers) show unless a filter other than "Hotel" is on. */
  const showStays = () => !filtersActive(S.f) || (S.f.show === 'all' && !S.f.act && !S.f.tiers.length && S.f.bd && S.f.bd.view === 'type' && S.f.bd.key === 'hotel');
  const visible = (it) => matches(S.model, it, S.f);

  function draw() {
    const m = S.model;
    const prevFocus = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.card : null;
    const scroll = {};
    el.querySelectorAll('[data-strip]').forEach((s) => { scroll[s.dataset.strip] = s.scrollLeft; });

    const list = baseList();
    const counts = filterCounts(m, list, S.f);
    const active = filtersActive(S.f);
    const shown = list.filter(visible).length;
    const editor = canEdit();
    const trip = state.trip;

    render(el, html`<div class="page tl-page ${S.phone ? 'is-phone' : ''}">
      <div class="tools tl-tools"><div class="toolbar" ${S.phone && !(editor && S.days.length) ? 'hidden' : ''}>
        ${S.phone ? '' : html`<div class="seg tl-modes" role="group" aria-label="Chế độ xem">${MODES.map(([v, l], i) => html`<button type="button" data-mode="${v}" aria-pressed="${S.mode === v}" title="${l} (phím ${i + 1})">${l}</button>`)}<a class="seg-link" href="/app/t/${trip.id}/map" role="button" aria-pressed="false" title="Xem các mục trên bản đồ">Bản đồ</a></div>`}
        ${m.items.length && !S.phone ? filterBar(S.f, counts) : ''}
        <span class="grow"></span>
        ${editor && S.days.length ? html`<button type="button" class="btn btn-sm" data-add-day>${icon('plus')}Ngày</button>` : ''}
        ${S.phone ? '' : html`<button type="button" class="icon-btn" data-keys aria-label="Phím tắt" title="Phím tắt (?)">?</button>`}
      </div>
      ${S.days.length ? html`<div class="tl-legend small">
        ${places(S.days).map((p) => html`<button type="button" class="legend-item legend-place" data-place="${p.first}" title="Đến ngày đầu tiên">${p.flag ? html`<span>${p.flag}</span>` : ''}${p.place} · ${plural(p.days, 'ngày')}</button>`)}
        <span class="legend-item"><span class="chip chip-strict">${icon('clock')}Giờ cố định</span></span>
        <span class="legend-item"><span class="chip chip-strict">${svgIcon('bolt')}Cần làm</span></span>
        ${tallyHtml(reviewTally(m))}
      </div>` : ''}
      ${S.phone && S.days.length ? html`<div class="tl-phrow">${dayStrip(S.days)}${m.items.length ? html`<button type="button" class="tl-fbtn ${active ? 'is-on' : ''}" data-filters aria-haspopup="dialog" aria-label="Bộ lọc${active ? `: ${filterSummary(S.f)}` : ''}" title="Lọc theo Hiển thị, Cần làm và Giá">${FUNNEL}${active ? html`<span class="n">${shown}</span>` : ''}</button>` : ''}</div>` : ''}
      </div>
      ${S.f.bd && S.f.bd.key !== null ? html`<p class="tl-note">${icon('info')}Chỉ hiển thị <b>${bdLabel(S.f.bd)}</b> · <button type="button" class="btn-link" data-clear-bd>bỏ lọc</button></p>` : ''}
      ${active && filterSummary(S.f) ? html`<p class="tl-note">${icon('info')}Đang hiển thị ${filterSummary(S.f)} · ${shown}/${list.length} ${S.mode === 'birds' ? 'mục được tô sáng' : 'mục'} · <button type="button" class="btn-link" data-show-all>Xem tất cả</button></p>` : ''}
      ${!S.days.length ? noDays(trip, editor)
        : active && !shown && S.mode !== 'birds' ? emptyState('Không có mục nào khớp bộ lọc', `Chuyến đi có ${plural(list.length, 'mục')}.`, html`<button type="button" class="btn" data-show-all>Xem tất cả</button>`)
        : S.phone ? agenda() : S.mode === 'birds' ? birds() : S.mode === 'compact' ? compact() : explore()}
    </div>`);

    // restore scroll + focus
    el.querySelectorAll('[data-strip]').forEach((s) => { if (scroll[s.dataset.strip]) s.scrollLeft = scroll[s.dataset.strip]; });
    if (prevFocus) el.querySelector(`[data-card="${CSS.escape(prevFocus)}"]`)?.focus({ preventScroll: true });
    wire();
    measureStrips();
  }

  // ---- renderers ----------------------------------------------------------------
  const dayHead = (d, n, shownN = null) => {
    const cnt = d.items.filter((it) => !it.parent_id).length;
    return html`<div class="tl-date">
      <span class="tl-daynum" aria-hidden="true">${d.index + 1}</span>
      <div class="tl-date-main"><b>${dayName(d.date)} ${dateShort(d.date)}</b><span class="tiny faint">${dateLong(d.date)}</span></div>
      <div class="tl-date-place">${d.flag ? html`<span class="flag">${d.flag}</span> ` : ''}${d.city || d.place || html`<span class="faint">Chưa có thành phố</span>`}${d.tz_offset !== null && d.tz_offset !== undefined ? html` <span class="tiny faint">${utcLabel(d.tz_offset)}</span>` : ''}</div>
      ${d.title ? html`<div class="small tl-date-title">${md(d.title)}</div>` : ''}
      <div class="tiny faint">Ngày ${d.index + 1}/${n} · ${shownN !== null ? html`<span title="Số mục hiện ở chế độ Gọn / tổng số mục trong ngày">${shownN}/${plural(cnt, 'mục')}</span>` : plural(cnt, 'mục')}</div>
      ${canEdit() ? html`<div class="tl-date-tools"><button type="button" class="btn btn-sm" data-add-item="${d.id}">${icon('plus')}Mục</button><button type="button" class="icon-btn" data-edit-day="${d.id}" aria-label="Sửa ngày ${d.index + 1}" title="Sửa ngày">${icon('edit')}</button></div>` : ''}
    </div>`;
  };

  const partOfMinutes = (mm) => (mm < 720 ? 0 : mm < 1080 ? 1 : 2);

  /**
   * [{part, items:[entry…]}] for a day, filtered. entry = { it, alts } for an item, or a stay entry
   * { stay: 'checkin', run, time } (the check-in card carrying the stay total, AC-TL-7) / { stay: 'night', run, k, n, price }.
   * The check-in card sits at its check-in time (default 15:00), or after the day's last flight / transport if later.
   */
  function dayGroups(d, { alts = true, keepHidden = false, only = null, stays = true, night = false } = {}) {
    const m = S.model;
    const flat = [];
    for (const it of m.ordered.get(d.id)) {
      if (only && !only.has(it.id)) continue;
      const altList = alts ? (m.altsOf.get(it.id) || []).filter((a) => keepHidden || visible(a)) : [];
      if (!keepHidden && !visible(it) && !altList.length) continue;
      flat.push({ it, alts: altList, part: m.parts.get(it.id) || 0 });
    }
    if (stays && (keepHidden || showStays())) {
      const sm = stayMarkers(S.runs, d.date);
      if (sm.checkIn) {
        const time = sm.checkIn.checkInTime || '15:00';
        const cin = minutes(time);
        let at = 0;
        flat.forEach((e, i) => { if ((e.it.time_start && minutes(e.it.time_start) <= cin) || e.it.kind === 'flight' || e.it.kind === 'transport') at = i + 1; });
        const prev = at ? flat[at - 1].part : 0;
        const part = Math.max(prev, partOfMinutes(cin));
        // phone: a check-in after the evening's last row (e.g. after a late flight) belongs to the night
        flat.splice(at, 0, { stay: 'checkin', run: sm.checkIn, time, part: night && part === 2 && at === flat.length && at > 0 ? NIGHT.id : part });
      }
      if (sm.night) flat.push({ stay: 'night', ...sm.night, part: night ? NIGHT.id : 2 });
    }
    const groups = [];
    let part = 0;
    for (const e of flat) {
      part = Math.max(part, e.part);
      let g = groups[groups.length - 1];
      if (!g || g.part !== part) { g = { part, items: [] }; groups.push(g); }
      g.items.push(e);
    }
    return groups;
  }
  const stayHref = (run) => `/app/t/${tripId}/stays#section-${run.section}`;

  function card(it, d, { alt = false } = {}) {
    const m = S.model;
    const st = m.plan.get(it.id);
    const img = safeImageUrl(it.image_url);
    const tier = m.facets.get(it.id).tier;
    const hidden = !visible(it);
    return html`<article class="tl-card t-${it.kind} ${alt ? 'is-alt' : ''} ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''} ${st.state === 'removed' || st.state === 'swapped' ? 'is-out' : ''} ${hidden ? 'is-dim' : ''}"
        data-card="${it.id}" tabindex="0" role="button" aria-label="${KIND_LABEL[it.kind]}: ${itemTitle(it)}${it.time_start ? `, ${it.time_start}` : ''}">
      <div class="tl-face ${img ? 'has-photo' : ''}">
        <span class="tl-face-icon">${kindIcon(it.kind)}</span>
        ${img ? html`<img src="${img}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
        <div class="tl-face-top">${tier ? html`<span class="tier-tag">${tierText(tier)}</span>` : ''}${st.booked ? html`<span class="booked-disc" title="Đã đặt">${icon('check')}</span>` : ''}${reviewMarks(m, it)}<span class="grow"></span>${st.toDecide ? html`<span class="decide-tag">Cần quyết định</span>` : ''}</div>
        ${img && it.image_credit ? html`<span class="tl-credit">${it.image_credit}</span>` : ''}
      </div>
      <div class="tl-body">
        <h3 class="tl-title">${md(itemTitle(it))}</h3>
        ${it.location || it.city ? html`<p class="tl-place ellipsis">${it.location || it.city}</p>` : ''}
        ${it.sub ? html`<p class="tl-sub clamp2">${md(it.sub)}</p>` : ''}
      </div>
      <div class="tl-foot">
        <div class="tl-when">${typeTile(it.kind, 'xs')}<div><div class="tl-time">${timeHtml(it, d)}${it.is_action ? html`<span class="chip chip-strict chip-xs" title="Cần thực hiện">${svgIcon('bolt')}Cần làm</span>` : ''}</div>${it.duration ? html`<div class="tiny faint">${it.duration}</div>` : ''}</div></div>
        ${priceHtml(m, it, { included: S.incl.has(it.id) })}
      </div>
      ${chipsFor(m, it).length ? html`<div class="tl-chips">${chipsFor(m, it)}</div>` : ''}
    </article>`;
  }

  /** Check-in card: the stay shown at its check-in time, carrying the stay total (per person). */
  function stayCard(e, { dim = false } = {}) {
    const r = e.run;
    const base = S.model.base;
    return html`<a class="tl-card tl-stay t-hotel ${r.booked ? 'is-booked' : ''} ${dim ? 'is-dim' : ''}" href="${stayHref(r)}" aria-label="Check-in: ${r.name}, ${plural(r.nights, 'đêm')}">
      <div class="tl-face">
        <span class="tl-face-icon">${kindIcon('hotel')}</span>
        <div class="tl-face-top">${r.booked ? html`<span class="booked-disc" title="Đã đặt">${icon('check')}</span>` : ''}<span class="grow"></span></div>
        <span class="tl-checkin-tag">Check-in từ ${e.time}</span>
      </div>
      <div class="tl-body">
        <h3 class="tl-title">${r.name}</h3>
        <p class="tl-place ellipsis">${r.flag ? `${r.flag} ` : ''}${r.city}</p>
        <p class="tl-sub clamp2">${plural(r.nights, 'đêm')} · check-out ${dayName(r.checkOut)} ${dateShort(r.checkOut)}${r.option.room ? ` · ${r.option.room}` : ''}</p>
      </div>
      <div class="tl-foot">
        <div class="tl-when">${typeTile('hotel', 'xs')}<div><div class="tl-time"><span class="tm">${e.time}</span></div><div class="tiny faint">${plural(r.nights, 'đêm')}</div></div></div>
        <span class="price">${r.totalPP !== null ? html`<b>${planned(r.totalPP, base)}</b><span class="pr-local">cho cả kỳ ở</span>` : html`<span class="pr-none" title="Chưa có giá">?</span>`}${r.booked ? html`<span class="pr-paid">đã đặt</span>` : ''}</span>
      </div>
    </a>`;
  }

  /** Narrow "Đêm k/n" marker; no price on check-in day (the check-in card carries the total). */
  function nightMarker(e, { dim = false } = {}) {
    const base = S.model.base;
    return html`<a class="tl-night ${dim ? 'is-dim' : ''}" href="${stayHref(e.run)}" title="${e.run.name}: đêm ${e.k}/${e.n}${e.checkOut ? ` · check-out ${e.checkOut}` : ''}">
      <span class="tl-night-disc">${icon('bed')}</span>
      <b>Đêm ${e.k}/${e.n}</b>
      <span class="tl-night-name">${e.run.name}</span>
      ${e.price !== null && e.price !== undefined ? html`<span class="tl-night-price">${planned(e.price, base)}<span class="tiny faint"> /đêm</span></span>` : ''}
      ${e.checkOut ? html`<span class="tl-night-out">Check-out ${e.checkOut}</span>` : ''}
    </a>`;
  }
  const entry = (e, d) => (e.stay === 'checkin' ? stayCard(e) : e.stay === 'night' ? nightMarker(e) : html`${card(e.it, d)}${e.alts.map((a) => card(a, d, { alt: true }))}`);

  /** Explore (all rows + alternatives) and Compact (core rows only, no alternatives) share the strip layout. */
  function strips({ compact = false } = {}) {
    const n = S.days.length;
    const active = filtersActive(S.f);
    return html`<div class="tl-days ${compact ? 'is-compact' : ''}">${S.days.map((d) => {
      const groups = dayGroups(d, compact ? { alts: false, only: S.core } : {});
      if (active && !groups.some((g) => g.items.some((e) => e.it))) return '';
      const dayItems = d.items.filter((it) => !it.parent_id).length;
      return html`<section class="tl-day" id="day-${d.id}" data-day="${d.id}">
        ${dayHead(d, n, compact ? d.items.filter((it) => !it.parent_id && S.core.has(it.id)).length : null)}
        <div class="tl-strip-wrap">
          <div class="tl-strip" data-strip="${d.id}">
            ${groups.length ? groups.map((g) => html`<div class="tl-part" aria-label="${partInfo(g.part).label}"><span>${svgIcon(partInfo(g.part).icon)}${partInfo(g.part).label}</span></div>
              ${g.items.map((e) => entry(e, d))}`)
              : html`<div class="tl-empty-day small faint">${compact && dayItems ? html`Không có dòng chính · ${plural(dayItems, 'mục')} ở chế độ <button type="button" class="btn-link" data-mode="explore">Chi tiết</button>` : 'Chưa có kế hoạch.'}${canEdit() && !(compact && dayItems) ? html` <button type="button" class="btn-link" data-add-item="${d.id}">Thêm mục</button>` : ''}</div>`}
          </div>
          <span class="tl-hint tiny" aria-hidden="true">cuộn ngang →</span>
        </div>
      </section>`;
    })}</div>`;
  }
  const explore = () => strips();
  const compact = () => strips({ compact: true });

  function birds() {
    const m = S.model;
    const base = m.base;
    return html`<div class="tl-birds">${S.days.map((d) => {
      const groups = dayGroups(d, { alts: false, keepHidden: true });
      const dimStays = !showStays();
      return html`<section class="tl-bday" id="day-${d.id}" data-day="${d.id}">
        <header class="tl-bhead"><span class="tl-daynum sm">${d.index + 1}</span><b>${dayName(d.date)} ${dateShort(d.date)}</b><span class="small muted ellipsis">${d.flag ? `${d.flag} ` : ''}${d.city || ''}</span></header>
        ${PARTS.map((p) => {
          const entries = groups.filter((g) => g.part === p.id).flatMap((g) => g.items);
          return html`<div class="tl-bpart"><span class="tl-blabel" title="${p.label}">${svgIcon(p.icon)}</span><div class="tl-btiles">${entries.length ? entries.map((e) => {
            if (e.stay === 'checkin') {
              return html`<a class="tl-tile t-hotel tl-tile-stay ${dimStays ? 'is-dim' : ''} ${e.run.booked ? 'is-booked' : ''}" href="${stayHref(e.run)}">
                <span class="tl-tile-l1">${kindIcon('hotel')}<span>${e.time}</span><span class="grow"></span><span class="tiny">Check-in</span></span>
                <span class="tl-tile-title">${e.run.name}</span>
                <span class="tl-tile-l3">${e.run.totalPP !== null ? html`${planned(e.run.totalPP, base)} · ${plural(e.run.nights, 'đêm')}` : plural(e.run.nights, 'đêm')}</span></a>`;
            }
            if (e.stay === 'night') {
              return html`<a class="tl-bnight ${dimStays ? 'is-dim' : ''}" href="${stayHref(e.run)}" title="${e.run.name}"><span>${icon('bed')}Đêm ${e.k}/${e.n}</span><span class="ellipsis">${e.run.name}</span>${e.price !== null ? html`<span class="tiny faint">${planned(e.price, base)}</span>` : ''}${e.checkOut ? html`<span class="tiny faint">Check-out ${e.checkOut}</span>` : ''}</a>`;
            }
            const it = e.it;
            const st = m.plan.get(it.id);
            return html`<button type="button" class="tl-tile t-${it.kind} ${visible(it) ? '' : 'is-dim'} ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''}" data-card="${it.id}">
              <span class="tl-tile-l1">${kindIcon(it.kind)}<span>${it.time_start || ''}</span><span class="grow"></span>${st.toDecide ? html`<span class="decide-dot" title="Cần quyết định">${svgIcon('hourglass')}</span>` : ''}</span>
              <span class="tl-tile-title">${itemTitle(it)}</span>
              <span class="tl-tile-l3">${it.price_pp ? planned(it.price_pp, base) : S.incl.has(it.id) ? 'đã gồm' : it.price_pp === 0 ? 'Miễn phí' : ''}</span>
            </button>`;
          }) : html`<span class="tl-bnone" aria-hidden="true"></span>`}</div></div>`;
        })}
      </section>`;
    })}</div>`;
  }

  function agenda() {
    const m = S.model;
    const n = S.days.length;
    const active = filtersActive(S.f);
    return html`<div class="tl-agenda">${S.days.map((d) => {
      const groups = dayGroups(d, { night: true });
      if (active && !groups.some((g) => g.items.some((e) => e.it))) return '';
      return html`<section class="tl-aday" id="day-${d.id}" data-day="${d.id}">
        <header class="tl-ahead"><b>${dayName(d.date)} ${dateShort(d.date)}</b> · Ngày ${d.index + 1}/${n}${d.city ? html` · ${d.flag ? `${d.flag} ` : ''}${d.city}` : ''}
          ${canEdit() ? html`<span class="grow"></span><button type="button" class="icon-btn" data-add-item="${d.id}" aria-label="Thêm mục">${icon('plus')}</button><button type="button" class="icon-btn" data-edit-day="${d.id}" aria-label="Sửa ngày">${icon('edit')}</button>` : ''}</header>
        ${groups.length ? groups.map((g) => html`<p class="tl-apart ${g.part === NIGHT.id ? 'is-night' : ''}">${svgIcon(partInfo(g.part).icon)}${partInfo(g.part).label}</p>
          <ul class="tl-alist">${g.items.map((e) => (e.stay ? astay(e) : html`${arow(e.it, d)}${e.alts.map((a) => arow(a, d, true))}`))}</ul>`)
          : html`<p class="small faint tl-empty-day">Chưa có kế hoạch.</p>`}
      </section>`;
    })}</div>`;
    function astay(e) {
      const r = e.run;
      if (e.stay === 'night') {
        return html`<li class="tl-anight"><a href="${stayHref(r)}">${icon('bed')}<b>Đêm ${e.k}/${e.n}</b><span class="ellipsis">${r.name}</span>${e.price !== null ? html`<span class="tiny faint">${planned(e.price, m.base)} /đêm</span>` : ''}${e.checkOut ? html`<span class="tiny faint tl-night-out">Check-out ${e.checkOut}</span>` : ''}</a></li>`;
      }
      return html`<li class="tl-arow tl-astay ${r.booked ? 'is-booked' : ''}"><a class="tl-arow-link" href="${stayHref(r)}">
        <span class="tl-arow-time"><b>${e.time}</b></span>
        <span class="tl-arow-tile t-hotel">${kindIcon('hotel')}${r.booked ? html`<span class="booked-disc">${icon('check')}</span>` : ''}</span>
        <span class="tl-arow-main"><b class="tl-arow-title">Check-in · ${r.name}</b><span class="tiny muted ellipsis">${[r.city, plural(r.nights, 'đêm'), `check-out ${dateShort(r.checkOut)}`].filter(Boolean).join(' · ')}</span></span>
        <span class="price">${r.totalPP !== null ? html`<b>${planned(r.totalPP, m.base)}</b><span class="pr-local">cho cả kỳ ở</span>` : html`<span class="pr-none">?</span>`}</span>
      </a></li>`;
    }
    function arow(it, d, alt = false) {
      const st = m.plan.get(it.id);
      const img = safeImageUrl(it.image_url);
      const meta = [it.location || it.city, it.duration].filter(Boolean).join(' · ');
      return html`<li class="tl-arow ${alt ? 'is-alt' : ''} ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''} ${st.state === 'removed' || st.state === 'swapped' ? 'is-out' : ''}" data-card="${it.id}" tabindex="0" role="button">
        <span class="tl-arow-time">${it.time_start ? html`<b>${it.time_start}</b>` : ''}</span>
        <span class="tl-arow-tile t-${it.kind}">${kindIcon(it.kind)}${img ? html`<img src="${img}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}${st.booked ? html`<span class="booked-disc">${icon('check')}</span>` : ''}</span>
        <span class="tl-arow-main"><b class="tl-arow-title">${md(itemTitle(it))}</b>
          ${meta ? html`<span class="tiny muted ellipsis">${meta}</span>` : ''}
          ${it.sub ? html`<span class="tiny faint clamp2">${it.sub}</span>` : ''}
          <span class="tl-arow-tags">${it.time_fixed ? html`<span class="chip chip-strict chip-xs">${icon('clock')}Cố định</span>` : ''}${it.is_action ? html`<span class="chip chip-strict chip-xs">${svgIcon('bolt')}Cần làm</span>` : ''}${reviewMarks(m, it)}${chipsFor(m, it)}</span></span>
        ${priceHtml(m, it, { included: S.incl.has(it.id) })}
      </li>`;
    }
  }

  function dayStrip(days) {
    return html`<nav class="tl-daystrip" aria-label="Đến một ngày">${days.map((d) => html`<button type="button" data-jump="${d.id}" title="${dateLong(d.date)}${d.city ? ` · ${d.city}` : ''}"><span class="tiny">${dayShort(d.date)}</span><b>${Number(d.date.slice(8, 10))}</b></button>`)}</nav>`;
  }

  function noDays(trip, editor) {
    if (!editor) return emptyState('Chưa có ngày nào', 'Người lên kế hoạch chưa sắp xếp các ngày của chuyến đi này. Bạn quay lại sau nhé.');
    if (!trip.start_date || !trip.end_date) {
      return emptyState('Chưa có ngày nào', 'Đặt ngày đi và ngày về trong Cài đặt để tạo tất cả các ngày một lần, hoặc tự thêm từng ngày.',
        html`<div class="row gap wrap-row"><a class="btn" href="/app/t/${trip.id}/settings">Đặt ngày chuyến đi</a><button type="button" class="btn btn-primary" data-add-day>${icon('plus')}Thêm ngày</button></div>`);
    }
    return emptyState('Chưa có ngày nào', `Tạo một ngày cho mỗi ngày từ ${dateLong(trip.start_date)} đến ${dateLong(trip.end_date)}, rồi thêm mục cho từng ngày.`,
      html`<div class="row gap wrap-row"><button type="button" class="btn btn-primary" data-generate>${icon('plus')}Tạo các ngày theo ngày chuyến đi</button><button type="button" class="btn" data-add-day>Thêm một ngày</button></div>`);
  }

  // ---- events -------------------------------------------------------------------
  const order = () => [...el.querySelectorAll('[data-card]')].map((c) => c.dataset.card);
  const openItem = (id) => {
    S.modal = openItemModal({ itemId: id, days: S.days, feedback: S.feedback, getOrder: order, onChanged: changed });
  };
  /** After a write: reload this page now, then the header (whose 'changed' event would reload us again — skipped). */
  async function changed() {
    await load();
    draw();
    S.freshAt = Date.now();
    syncNow();
    return { days: S.days, feedback: S.feedback };
  }

  function wire() {
    el.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    wireFilters(el, S.f, () => { saveFilters(); draw(); });
    el.querySelectorAll('[data-show-all]').forEach((b) => b.addEventListener('click', () => { Object.assign(S.f, emptyFilters(), { bd: null }); saveFilters(); draw(); }));
    el.querySelector('[data-clear-bd]')?.addEventListener('click', () => { S.f.bd = null; draw(); });
    el.querySelectorAll('[data-card]').forEach((c) => {
      c.addEventListener('click', (e) => { if (e.target.closest('a')) return; openItem(c.dataset.card); });
      c.addEventListener('keydown', (e) => cardKeys(e, c));
    });
    el.querySelectorAll('[data-add-item]').forEach((b) => b.addEventListener('click', () => openItemEditor({ dayId: b.dataset.addItem, days: S.days, onSaved: changed })));
    el.querySelectorAll('[data-edit-day]').forEach((b) => b.addEventListener('click', () => dayEditor(S.days.find((d) => d.id === b.dataset.editDay))));
    el.querySelectorAll('[data-add-day]').forEach((b) => b.addEventListener('click', () => dayEditor(null)));
    el.querySelector('[data-generate]')?.addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      const r = await attempt(() => api.post(tripPath('/days/generate')));
      if (r) toast(`Đã tạo ${plural(r.created, 'ngày')}`, { kind: 'ok' });
      await changed();
    });
    el.querySelector('[data-keys]')?.addEventListener('click', shortcuts);
    el.querySelector('[data-filters]')?.addEventListener('click', filterSheet);
    el.querySelectorAll('[data-place]').forEach((b) => b.addEventListener('click', () => jump(b.dataset.place, true)));
    el.querySelectorAll('[data-jump]').forEach((b) => b.addEventListener('click', () => jump(b.dataset.jump)));
    el.querySelectorAll('.tl-face img, .tl-arow-tile img').forEach((img) => img.addEventListener('error', () => { img.closest('.has-photo')?.classList.remove('has-photo'); img.remove(); }));
    el.querySelectorAll('[data-strip]').forEach((s) => s.addEventListener('scroll', () => edges(s), { passive: true }));
    if (S.phone) watchDays();
  }

  function setMode(mode) {
    if (S.mode === mode || S.phone) return;
    S.mode = mode;
    savePref('tp-timeline-mode', mode);
    draw();
  }

  function jump(dayId, light = false) {
    const sec = el.querySelector(`[data-day="${CSS.escape(dayId)}"]`);
    if (!sec) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tools = el.querySelector('.tools');
    // sticky chrome above the day: the bar (+ phone place tabs) = --bar-h on .frame, then the page tools
    const frame = document.querySelector('.frame');
    const barH = parseFloat(frame ? getComputedStyle(frame).getPropertyValue('--bar-h') : '') || 52;
    const y = sec.getBoundingClientRect().top + window.scrollY - barH - (tools ? tools.offsetHeight : 0) - 8;
    window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    if (light) { sec.classList.add('is-lit'); setTimeout(() => sec.classList.remove('is-lit'), 1600); }
  }

  function measureStrips() {
    el.querySelectorAll('[data-strip]').forEach((s) => {
      s.parentElement.classList.toggle('overflows', s.scrollWidth > s.clientWidth + 2);
      edges(s);
    });
  }
  function edges(s) {
    const w = s.parentElement;
    w.classList.toggle('at-start', s.scrollLeft <= 2);
    w.classList.toggle('at-end', s.scrollLeft + s.clientWidth >= s.scrollWidth - 2);
  }

  let io = null;
  function watchDays() {
    if (io) io.disconnect();
    if (!('IntersectionObserver' in window)) return;
    io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const id = e.target.dataset.day;
        el.querySelectorAll('[data-jump]').forEach((b) => {
          const on = b.dataset.jump === id;
          if (on) b.setAttribute('aria-current', 'date'); else b.removeAttribute('aria-current');
          if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        });
      }
    }, { rootMargin: '-140px 0px -60% 0px' });
    el.querySelectorAll('.tl-aday').forEach((s) => io.observe(s));
  }

  /** Arrow keys move between cards (2-D), Enter/Space opens. */
  function cardKeys(e, c) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openItem(c.dataset.card); return; }
    const sec = c.closest('[data-day]');
    if (!sec) return;
    const inDay = [...sec.querySelectorAll('[data-card]')];
    const i = inDay.indexOf(c);
    const secs = [...el.querySelectorAll('[data-day]')].filter((s) => s.querySelector('[data-card]'));
    const si = secs.indexOf(sec);
    const horizontal = !S.phone && S.mode === 'explore';
    let target = null;
    const next = horizontal ? 'ArrowRight' : 'ArrowDown';
    const prev = horizontal ? 'ArrowLeft' : 'ArrowUp';
    if (e.key === next) target = inDay[i + 1] || (secs[si + 1] && secs[si + 1].querySelector('[data-card]'));
    else if (e.key === prev) target = inDay[i - 1] || (secs[si - 1] && [...secs[si - 1].querySelectorAll('[data-card]')].pop());
    else if (horizontal && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const s = secs[si + (e.key === 'ArrowDown' ? 1 : -1)];
      if (s) { const cards = [...s.querySelectorAll('[data-card]')]; target = cards[Math.min(i, cards.length - 1)]; }
    }
    if (target) { e.preventDefault(); target.focus(); target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }

  function pageKeys(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (t && t.matches && t.matches('input, textarea, select, [contenteditable="true"]')) return;
    if (document.querySelector('dialog[open]')) return;
    if (['1', '2', '3'].includes(e.key) && !S.phone) { setMode(MODES[Number(e.key) - 1][0]); return; }
    if (e.key === '?') { shortcuts(); return; }
    if (e.key === '[' || e.key === ']') {
      const secs = [...el.querySelectorAll('[data-day]')].filter((s) => s.querySelector('[data-card]'));
      if (!secs.length) return;
      const curSec = document.activeElement && document.activeElement.closest ? document.activeElement.closest('[data-day]') : null;
      let i = secs.indexOf(curSec);
      if (i < 0) i = secs.findIndex((s) => s.getBoundingClientRect().bottom > 120) - (e.key === ']' ? 1 : 0);
      const s = secs[Math.max(0, Math.min(secs.length - 1, i + (e.key === ']' ? 1 : -1)))];
      const c = s && s.querySelector('[data-card]');
      if (c) { c.focus({ preventScroll: true }); jump(s.dataset.day); }
    }
  }

  /** Phone (AC-TL-14): Show / To action / Price live in a sheet behind the filter button; the choice persists. */
  function filterSheet() {
    openModal({
      title: 'Bộ lọc',
      className: 'tl-fsheet',
      body: html`<div class="tl-fsheet-body" data-fsheet></div>`,
      onMount: (dlg) => {
        const box = dlg.querySelector('[data-fsheet]');
        const fill = () => {
          const list = baseList();
          const shownN = list.filter(visible).length;
          render(box, html`<div class="tl-fsheet-groups">${filterBar(S.f, filterCounts(S.model, list, S.f))}</div>
            <div class="tl-fsheet-foot"><span class="small muted">${shownN}/${plural(list.length, 'mục')}</span><span class="grow"></span>
              ${filtersActive(S.f) ? html`<button type="button" class="btn btn-sm" data-fclear>Xem tất cả</button>` : ''}<button type="button" class="btn btn-sm btn-primary" data-close>Xong</button></div>`);
          const changed2 = () => { saveFilters(); draw(); fill(); };
          wireFilters(box, S.f, changed2);
          box.querySelector('[data-fclear]')?.addEventListener('click', () => { Object.assign(S.f, emptyFilters(), { bd: null }); changed2(); });
        };
        fill();
      },
    });
  }

  function shortcuts() {
    openModal({
      title: 'Phím tắt',
      body: html`<dl class="keys">
        <div><dt><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></dt><dd>Gọn · Chi tiết · Toàn cảnh</dd></div>
        <div><dt><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Chuyển giữa các thẻ</dd></div>
        <div><dt><kbd>[</kbd> <kbd>]</kbd></dt><dd>Ngày trước / ngày sau</dd></div>
        <div><dt><kbd>Enter</kbd> <kbd>Space</kbd></dt><dd>Mở thẻ</dd></div>
        <div><dt>Trong thẻ</dt><dd><kbd>←</kbd> <kbd>→</kbd> hoặc <kbd>K</kbd> <kbd>J</kbd> trước / sau · <kbd>Home</kbd> <kbd>End</kbd> đầu / cuối ngày · <kbd>PgUp</kbd> <kbd>PgDn</kbd> ngày trước / ngày sau · <kbd>N</kbd> góp ý · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> lưu · <kbd>Esc</kbd> đóng</dd></div>
      </dl>`,
    });
  }

  // ---- day editor -----------------------------------------------------------------
  function dayEditor(day) {
    const v = day || { date: nextFreeDate() };
    let version = day ? day.version : null;
    const val = (k) => (v[k] === null || v[k] === undefined ? '' : v[k]);
    const nItems = day ? day.items.length : 0;
    openModal({
      title: day ? `Ngày ${day.index + 1} · ${dateLong(day.date)}` : 'Ngày mới',
      body: html`<form class="form" novalidate>
        <div class="grid2">
          ${field('Ngày', html`<input name="date" type="date" required value="${val('date')}">`)}
          ${field('Chênh lệch UTC (giờ)', html`<input name="tz_hours" type="number" step="0.25" min="-12" max="14" value="${v.tz_offset === null || v.tz_offset === undefined ? '' : v.tz_offset / 60}" placeholder="Giờ ở nhà">`, 'Để trống nếu ngày này theo múi giờ ở nhà')}
        </div>
        <div class="grid3">
          ${field('Thành phố', html`<input name="city" maxlength="80" value="${val('city')}">`)}
          ${field('Quốc gia / vùng', html`<input name="place" maxlength="80" value="${val('place')}">`)}
          ${field('Cờ', html`<input name="flag" maxlength="16" value="${val('flag')}" placeholder="🇯🇵">`)}
        </div>
        ${field('Chủ đề trong ngày', html`<input name="title" maxlength="200" value="${val('title')}">`)}
        ${field('Ghi chú', html`<textarea name="note" rows="2" maxlength="4000">${val('note')}</textarea>`)}
        <div class="form-actions">
          ${day ? html`<button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Xóa ngày</button><span class="grow"></span>` : ''}
          <button class="btn" type="button" data-close>Hủy</button><button class="btn btn-primary" type="submit">${day ? 'Lưu' : 'Thêm ngày'}</button></div>
      </form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        form.elements.city.focus();
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await submitForm(form, (d) => {
            const { tz_hours: tz, ...body } = d;
            body.tz_offset = tz === null || tz === undefined || Number.isNaN(Number(tz)) ? null : Math.round(Number(tz) * 60);
            return day ? api.patch(tripPath(`/days/${day.id}`), { ...body, version }) : api.post(tripPath('/days'), body);
          }, { onConflict: (cur) => { version = cur.version; for (const k of ['date', 'city', 'place', 'flag', 'title', 'note']) form.elements[k].value = cur[k] ?? ''; form.elements.tz_hours.value = cur.tz_offset === null ? '' : cur.tz_offset / 60; } });
          if (!r) return;
          close();
          await changed();
        });
        dlg.querySelector('[data-del]')?.addEventListener('click', async () => {
          const ok = await confirmDialog(nItems ? `Xóa ngày ${dateLong(day.date)} và ${plural(nItems, 'mục')} trong ngày? Không thể khôi phục các mục từ đây (nhật ký thay đổi vẫn giữ một bản sao).` : `Xóa ngày ${dateLong(day.date)}?`, { okLabel: 'Xóa ngày', danger: true });
          if (!ok) return;
          await attempt(() => api.del(tripPath(`/days/${day.id}`), { version }), 'Đã xóa ngày');
          close();
          await changed();
        });
      },
    });
  }
  function nextFreeDate() {
    const last = S.days[S.days.length - 1];
    if (!last) return state.trip.start_date || '';
    const x = new Date(last.date + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1);
    return x.toISOString().slice(0, 10);
  }

  // ---- global listeners -------------------------------------------------------------
  const onBreakdown = (e) => {
    const { view, key } = e.detail || {};
    S.f.bd = !key || (S.f.bd && S.f.bd.view === view && S.f.bd.key === key) ? null : { view, key };
    draw();
    el.querySelector('.tl-note')?.scrollIntoView({ block: 'nearest' });
  };
  const mq = window.matchMedia(PHONE);
  const onMq = () => { S.phone = mq.matches; draw(); };
  let resizeT = null;
  const onResize = () => { clearTimeout(resizeT); resizeT = setTimeout(measureStrips, 120); };
  window.addEventListener('tp:breakdown-filter', onBreakdown);
  mq.addEventListener('change', onMq);
  window.addEventListener('resize', onResize);
  document.addEventListener('keydown', pageKeys);

  loadVersions(); // prefetch: "Addressed in <version>" in the modal
  await load();
  // A remembered filter that matches nothing resets to All.
  if (filtersActive(S.f) && !baseList().some(visible)) { Object.assign(S.f, emptyFilters()); saveFilters(); }
  draw();
  const deep = hashItemId();
  if (deep && S.model.byId.has(deep)) {
    el.querySelector(`[data-card="${CSS.escape(deep)}"]`)?.scrollIntoView({ block: 'center', inline: 'center' });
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
      mq.removeEventListener('change', onMq);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('keydown', pageKeys);
      if (io) io.disconnect();
      if (S.modal && S.modal.el && S.modal.el.open) S.modal.close();
    },
  };
}

/** Countries/regions in trip order with day counts (legend). */
function places(days) {
  const out = new Map();
  for (const d of days) {
    const key = d.place || '';
    if (!key) continue;
    if (!out.has(key)) out.set(key, { place: key, flag: d.flag, days: 0, first: d.id });
    out.get(key).days += 1;
  }
  return [...out.values()];
}
