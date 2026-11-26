// Timeline page: every day of the trip with its items (cards), in three view modes
// (Explore = cards grouped into Morning / Afternoon / Evening, Compact = dense rows, Bird's-eye = whole-trip grid),
// Show / To action / Price filters, breakdown-column filter, item modal with #card= deep link, phone agenda.
import { html, render, md, safeUrl } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, syncNow, tripPath } from '../core/store.js';
import { openModal, confirmDialog, submitForm, field, icon, toast, attempt, emptyState } from '../core/ui.js';
import { money, dateLong, dateShort, dayName, plural } from '../core/format.js';
import {
  KIND_LABEL, PARTS, svgIcon, kindIcon, typeTile, buildModel, matches, filterCounts, filterBar, wireFilters, filtersActive,
  filterSummary, emptyFilters, reviewTally, tallyHtml, reviewMarks, chipsFor, priceHtml, timeHtml, itemTitle, bdLabel,
  tierText, openItemModal, openItemEditor, hashItemId, loadPref, savePref, utcLabel,
} from '../components/item-modal.js';

const MODES = [['compact', 'Compact'], ['explore', 'Explore'], ['birds', "Bird's-eye"]];
const PHONE = '(max-width: 759px)';

export async function mount(el) {
  const tripId = state.trip.id;
  const FKEY = `tp-timeline-filters-${tripId}`;
  const S = {
    days: [], feedback: [], model: null,
    mode: loadPref('tp-timeline-mode', 'explore'),
    f: { ...emptyFilters(), ...loadPref(FKEY, {}), bd: null },
    phone: window.matchMedia(PHONE).matches,
    modal: null,
  };
  if (!MODES.some(([m]) => m === S.mode)) S.mode = 'explore';

  async function load() {
    const [tl, fb] = await Promise.all([api.get(tripPath('/timeline')), api.get(tripPath('/feedback?type=item'))]);
    S.days = tl.days;
    S.feedback = fb.feedback;
    S.model = buildModel(S.days, S.feedback);
  }
  const saveFilters = () => savePref(FKEY, { show: S.f.show, act: S.f.act, tiers: S.f.tiers });

  // ---- what is visible --------------------------------------------------------
  const baseList = () => {
    const m = S.model;
    if (S.mode === 'compact' || S.mode === 'birds') return m.items.filter((it) => !it.parent_id);
    return m.items;
  };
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
      <div class="tools tl-tools"><div class="toolbar">
        ${S.phone ? '' : html`<div class="seg tl-modes" role="group" aria-label="View">${MODES.map(([v, l], i) => html`<button type="button" data-mode="${v}" aria-pressed="${S.mode === v}" title="${l} (key ${i + 1})">${l}</button>`)}</div>`}
        ${m.items.length ? filterBar(S.f, counts) : ''}
        <span class="grow"></span>
        ${editor && S.days.length ? html`<button type="button" class="btn btn-sm" data-add-day>${icon('plus')}Day</button>` : ''}
        ${S.phone ? '' : html`<button type="button" class="icon-btn" data-keys aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">?</button>`}
      </div>
      ${S.days.length ? html`<div class="tl-legend small">
        ${places(S.days).map((p) => html`<button type="button" class="legend-item legend-place" data-place="${p.first}" title="Jump to the first day">${p.flag ? html`<span>${p.flag}</span>` : ''}${p.place} · ${plural(p.days, 'day')}</button>`)}
        <span class="legend-item"><span class="chip chip-strict">${icon('clock')}Fixed time</span></span>
        <span class="legend-item"><span class="chip chip-strict">${svgIcon('bolt')}Action</span></span>
        ${tallyHtml(reviewTally(m))}
      </div>` : ''}
      ${S.phone && S.days.length ? dayStrip(S.days) : ''}
      </div>
      ${S.f.bd && S.f.bd.key !== null ? html`<p class="tl-note">${icon('info')}Showing <b>${bdLabel(S.f.bd)}</b> only · <button type="button" class="btn-link" data-clear-bd>clear</button></p>` : ''}
      ${active && filterSummary(S.f) ? html`<p class="tl-note">${icon('info')}Showing ${filterSummary(S.f)} · ${shown} of ${list.length} ${S.mode === 'birds' ? 'items highlighted' : 'items'} · <button type="button" class="btn-link" data-show-all>Show all</button></p>` : ''}
      ${!S.days.length ? noDays(trip, editor)
        : active && !shown && S.mode !== 'birds' ? emptyState('Nothing matches these filters', `${plural(list.length, 'item')} in the trip.`, html`<button type="button" class="btn" data-show-all>Show all</button>`)
        : S.phone ? agenda() : S.mode === 'birds' ? birds() : S.mode === 'compact' ? compact() : explore()}
    </div>`);

    // restore scroll + focus
    el.querySelectorAll('[data-strip]').forEach((s) => { if (scroll[s.dataset.strip]) s.scrollLeft = scroll[s.dataset.strip]; });
    if (prevFocus) el.querySelector(`[data-card="${CSS.escape(prevFocus)}"]`)?.focus({ preventScroll: true });
    wire();
    measureStrips();
  }

  // ---- renderers ----------------------------------------------------------------
  const dayHead = (d, n) => {
    const cnt = d.items.filter((it) => !it.parent_id).length;
    return html`<div class="tl-date">
      <span class="tl-daynum" aria-hidden="true">${d.index + 1}</span>
      <div class="tl-date-main"><b>${dayName(d.date)} ${dateShort(d.date)}</b><span class="tiny faint">${dateLong(d.date)}</span></div>
      <div class="tl-date-place">${d.flag ? html`<span class="flag">${d.flag}</span> ` : ''}${d.city || d.place || html`<span class="faint">No city</span>`}${d.tz_offset !== null && d.tz_offset !== undefined ? html` <span class="tiny faint">${utcLabel(d.tz_offset)}</span>` : ''}</div>
      ${d.title ? html`<div class="small tl-date-title">${md(d.title)}</div>` : ''}
      <div class="tiny faint">Day ${d.index + 1} of ${n} · ${plural(cnt, 'item')}</div>
      ${canEdit() ? html`<div class="tl-date-tools"><button type="button" class="btn btn-sm" data-add-item="${d.id}">${icon('plus')}Item</button><button type="button" class="icon-btn" data-edit-day="${d.id}" aria-label="Edit day ${d.index + 1}" title="Edit day">${icon('edit')}</button></div>` : ''}
    </div>`;
  };

  /** [{part, items:[{it, alts:[…]}]}] for a day, filtered. */
  function dayGroups(d, { alts = true, keepHidden = false } = {}) {
    const m = S.model;
    const groups = [];
    for (const it of m.ordered.get(d.id)) {
      const altList = alts ? (m.altsOf.get(it.id) || []).filter((a) => keepHidden || visible(a)) : [];
      if (!keepHidden && !visible(it) && !altList.length) continue;
      const part = m.parts.get(it.id) || 0;
      let g = groups[groups.length - 1];
      if (!g || g.part !== part) { g = { part, items: [] }; groups.push(g); }
      g.items.push({ it, alts: altList });
    }
    return groups;
  }

  function card(it, d, { alt = false } = {}) {
    const m = S.model;
    const st = m.plan.get(it.id);
    const img = safeUrl(it.image_url);
    const tier = m.facets.get(it.id).tier;
    const hidden = !visible(it);
    return html`<article class="tl-card t-${it.kind} ${alt ? 'is-alt' : ''} ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''} ${st.state === 'removed' || st.state === 'swapped' ? 'is-out' : ''} ${hidden ? 'is-dim' : ''}"
        data-card="${it.id}" tabindex="0" role="button" aria-label="${KIND_LABEL[it.kind]}: ${itemTitle(it)}${it.time_start ? `, ${it.time_start}` : ''}">
      <div class="tl-face ${img ? 'has-photo' : ''}">
        <span class="tl-face-icon">${kindIcon(it.kind)}</span>
        ${img ? html`<img src="${img}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
        <div class="tl-face-top">${tier ? html`<span class="tier-tag">${tierText(tier)}</span>` : ''}${st.booked ? html`<span class="booked-disc" title="Booked">${icon('check')}</span>` : ''}${reviewMarks(m, it)}<span class="grow"></span>${st.toDecide ? html`<span class="decide-tag">To decide</span>` : ''}</div>
        ${img && it.image_credit ? html`<span class="tl-credit">${it.image_credit}</span>` : ''}
      </div>
      <div class="tl-body">
        <h3 class="tl-title">${md(itemTitle(it))}</h3>
        ${it.location || it.city ? html`<p class="tl-place ellipsis">${it.location || it.city}</p>` : ''}
        ${it.sub ? html`<p class="tl-sub clamp2">${md(it.sub)}</p>` : ''}
      </div>
      <div class="tl-foot">
        <div class="tl-when">${typeTile(it.kind, 'xs')}<div><div class="tl-time">${timeHtml(it, d)}${it.is_action ? html`<span class="chip chip-strict chip-xs" title="Needs an action">${svgIcon('bolt')}Action</span>` : ''}</div>${it.duration ? html`<div class="tiny faint">${it.duration}</div>` : ''}</div></div>
        ${priceHtml(m, it)}
      </div>
      ${chipsFor(m, it).length ? html`<div class="tl-chips">${chipsFor(m, it)}</div>` : ''}
    </article>`;
  }

  function explore() {
    const n = S.days.length;
    const active = filtersActive(S.f);
    return html`<div class="tl-days">${S.days.map((d) => {
      const groups = dayGroups(d);
      if (active && !groups.length) return '';
      return html`<section class="tl-day" id="day-${d.id}" data-day="${d.id}">
        ${dayHead(d, n)}
        <div class="tl-strip-wrap">
          <div class="tl-strip" data-strip="${d.id}">
            ${groups.length ? groups.map((g) => html`<div class="tl-part" aria-label="${PARTS[g.part].label}"><span>${svgIcon(PARTS[g.part].icon)}${PARTS[g.part].label}</span></div>
              ${g.items.map(({ it, alts }) => html`${card(it, d)}${alts.map((a) => card(a, d, { alt: true }))}`)}`)
              : html`<div class="tl-empty-day small faint">Nothing planned yet.${canEdit() ? html` <button type="button" class="btn-link" data-add-item="${d.id}">Add an item</button>` : ''}</div>`}
          </div>
          <span class="tl-hint tiny" aria-hidden="true">scroll sideways →</span>
        </div>
      </section>`;
    })}</div>`;
  }

  function compact() {
    const m = S.model;
    const n = S.days.length;
    const active = filtersActive(S.f);
    return html`<div class="tl-compact">${S.days.map((d) => {
      const rows = m.ordered.get(d.id).filter(visible);
      if (active && !rows.length) return '';
      return html`<section class="tl-cday" id="day-${d.id}" data-day="${d.id}">
        <header class="tl-chead"><span class="tl-daynum sm">${d.index + 1}</span><b>${dayName(d.date)} ${dateShort(d.date)}</b>
          <span class="muted">${d.flag ? `${d.flag} ` : ''}${d.city || ''}</span><span class="tiny faint">Day ${d.index + 1} of ${n} · ${plural(rows.length, 'item')}</span>
          ${canEdit() ? html`<span class="grow"></span><button type="button" class="btn-link small" data-add-item="${d.id}">${icon('plus')} Item</button><button type="button" class="icon-btn" data-edit-day="${d.id}" aria-label="Edit day">${icon('edit')}</button>` : ''}</header>
        ${rows.length ? html`<ul class="tl-rows">${rows.map((it) => {
          const st = m.plan.get(it.id);
          const nAlt = (m.altsOf.get(it.id) || []).length;
          return html`<li class="tl-row ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''} ${st.state === 'removed' || st.state === 'swapped' ? 'is-out' : ''}" data-card="${it.id}" tabindex="0" role="button">
            <span class="tl-row-time">${timeHtml(it, d, { home: false }) || html`<span class="faint">—</span>`}</span>
            ${typeTile(it.kind, 'xs')}
            <span class="tl-row-title ellipsis"><b>${md(itemTitle(it))}</b>${it.sub ? html` <span class="muted">· ${it.sub}</span>` : ''}</span>
            <span class="tl-row-meta">${it.is_action ? html`<span class="chip chip-strict chip-xs">${svgIcon('bolt')}Action</span>` : ''}${reviewMarks(m, it)}${chipsFor(m, it)}${nAlt ? html`<span class="chip chip-soft">+${plural(nAlt, 'alternative')}</span>` : ''}</span>
            ${priceHtml(m, it)}
          </li>`;
        })}</ul>` : html`<p class="small faint tl-empty-day">Nothing planned yet.</p>`}
      </section>`;
    })}</div>`;
  }

  function birds() {
    const m = S.model;
    return html`<div class="tl-birds">${S.days.map((d) => {
      const all = m.ordered.get(d.id);
      return html`<section class="tl-bday" id="day-${d.id}" data-day="${d.id}">
        <header class="tl-bhead"><span class="tl-daynum sm">${d.index + 1}</span><b>${dayName(d.date)} ${dateShort(d.date)}</b><span class="small muted ellipsis">${d.flag ? `${d.flag} ` : ''}${d.city || ''}</span></header>
        ${PARTS.map((p) => {
          const items = all.filter((it) => (m.parts.get(it.id) || 0) === p.id);
          return html`<div class="tl-bpart"><span class="tl-blabel" title="${p.label}">${svgIcon(p.icon)}</span><div class="tl-btiles">${items.length ? items.map((it) => {
            const st = m.plan.get(it.id);
            return html`<button type="button" class="tl-tile t-${it.kind} ${visible(it) ? '' : 'is-dim'} ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''}" data-card="${it.id}">
              <span class="tl-tile-l1">${kindIcon(it.kind)}<span>${it.time_start || ''}</span><span class="grow"></span>${st.toDecide ? html`<span class="decide-dot" title="To decide">${svgIcon('hourglass')}</span>` : ''}</span>
              <span class="tl-tile-title">${itemTitle(it)}</span>
              <span class="tl-tile-l3">${it.price_pp ? money(it.price_pp, m.base) : it.price_pp === 0 ? 'Free' : ''}</span>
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
      const groups = dayGroups(d);
      if (active && !groups.length) return '';
      return html`<section class="tl-aday" id="day-${d.id}" data-day="${d.id}">
        <header class="tl-ahead"><b>${dayName(d.date)} ${dateShort(d.date)}</b> · Day ${d.index + 1} of ${n}${d.city ? html` · ${d.flag ? `${d.flag} ` : ''}${d.city}` : ''}
          ${canEdit() ? html`<span class="grow"></span><button type="button" class="icon-btn" data-add-item="${d.id}" aria-label="Add an item">${icon('plus')}</button><button type="button" class="icon-btn" data-edit-day="${d.id}" aria-label="Edit day">${icon('edit')}</button>` : ''}</header>
        ${groups.length ? groups.map((g) => html`<p class="tl-apart">${svgIcon(PARTS[g.part].icon)}${PARTS[g.part].label}</p>
          <ul class="tl-alist">${g.items.map(({ it, alts }) => html`${arow(it, d)}${alts.map((a) => arow(a, d, true))}`)}</ul>`)
          : html`<p class="small faint tl-empty-day">Nothing planned yet.</p>`}
      </section>`;
    })}</div>`;
    function arow(it, d, alt = false) {
      const st = m.plan.get(it.id);
      const img = safeUrl(it.image_url);
      const meta = [it.location || it.city, it.duration].filter(Boolean).join(' · ');
      return html`<li class="tl-arow ${alt ? 'is-alt' : ''} ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''} ${st.state === 'removed' || st.state === 'swapped' ? 'is-out' : ''}" data-card="${it.id}" tabindex="0" role="button">
        <span class="tl-arow-time">${it.time_start ? html`<b>${it.time_start}</b>` : ''}</span>
        <span class="tl-arow-tile t-${it.kind}">${kindIcon(it.kind)}${img ? html`<img src="${img}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}${st.booked ? html`<span class="booked-disc">${icon('check')}</span>` : ''}</span>
        <span class="tl-arow-main"><b class="tl-arow-title">${md(itemTitle(it))}</b>
          ${meta ? html`<span class="tiny muted ellipsis">${meta}</span>` : ''}
          ${it.sub ? html`<span class="tiny faint clamp2">${it.sub}</span>` : ''}
          <span class="tl-arow-tags">${it.time_fixed ? html`<span class="chip chip-strict chip-xs">${icon('clock')}Fixed</span>` : ''}${it.is_action ? html`<span class="chip chip-strict chip-xs">${svgIcon('bolt')}Action</span>` : ''}${reviewMarks(m, it)}${chipsFor(m, it)}</span></span>
        ${priceHtml(m, it)}
      </li>`;
    }
  }

  function dayStrip(days) {
    return html`<nav class="tl-daystrip" aria-label="Jump to a day">${days.map((d) => html`<button type="button" data-jump="${d.id}" title="${dateLong(d.date)}${d.city ? ` · ${d.city}` : ''}"><span class="tiny">${dayName(d.date).slice(0, 2)}</span><b>${Number(d.date.slice(8, 10))}</b></button>`)}</nav>`;
  }

  function noDays(trip, editor) {
    if (!editor) return emptyState('No days yet', 'The planners have not laid out the days of this trip yet. Check back soon.');
    if (!trip.start_date || !trip.end_date) {
      return emptyState('No days yet', 'Set the trip dates in Settings to create the days in one go, or add a day by hand.',
        html`<div class="row gap wrap-row"><a class="btn" href="/app/t/${trip.id}/settings">Set trip dates</a><button type="button" class="btn btn-primary" data-add-day>${icon('plus')}Add a day</button></div>`);
    }
    return emptyState('No days yet', `Create one day for each date from ${dateLong(trip.start_date)} to ${dateLong(trip.end_date)}, then add items to each day.`,
      html`<div class="row gap wrap-row"><button type="button" class="btn btn-primary" data-generate>${icon('plus')}Create days from trip dates</button><button type="button" class="btn" data-add-day>Add one day</button></div>`);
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
      if (r) toast(`${plural(r.created, 'day')} created`, { kind: 'ok' });
      await changed();
    });
    el.querySelector('[data-keys]')?.addEventListener('click', shortcuts);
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
    const y = sec.getBoundingClientRect().top + window.scrollY - (tools ? tools.offsetHeight : 0) - 60;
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

  function shortcuts() {
    openModal({
      title: 'Keyboard shortcuts',
      body: html`<dl class="keys">
        <div><dt><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></dt><dd>Compact · Explore · Bird's-eye</dd></div>
        <div><dt><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Move between cards</dd></div>
        <div><dt><kbd>[</kbd> <kbd>]</kbd></dt><dd>Previous / next day</dd></div>
        <div><dt><kbd>Enter</kbd> <kbd>Space</kbd></dt><dd>Open the card</dd></div>
        <div><dt>In a card</dt><dd><kbd>←</kbd> <kbd>→</kbd> or <kbd>K</kbd> <kbd>J</kbd> previous / next · <kbd>Home</kbd> <kbd>End</kbd> first / last of the day · <kbd>PgUp</kbd> <kbd>PgDn</kbd> previous / next day · <kbd>N</kbd> comment · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> save · <kbd>Esc</kbd> close</dd></div>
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
      title: day ? `Day ${day.index + 1} · ${dateLong(day.date)}` : 'New day',
      body: html`<form class="form" novalidate>
        <div class="grid2">
          ${field('Date', html`<input name="date" type="date" required value="${val('date')}">`)}
          ${field('UTC offset (hours)', html`<input name="tz_hours" type="number" step="0.25" min="-12" max="14" value="${v.tz_offset === null || v.tz_offset === undefined ? '' : v.tz_offset / 60}" placeholder="Home time">`, 'Leave empty when the day is in your home time zone')}
        </div>
        <div class="grid3">
          ${field('City', html`<input name="city" maxlength="80" value="${val('city')}">`)}
          ${field('Country / region', html`<input name="place" maxlength="80" value="${val('place')}">`)}
          ${field('Flag', html`<input name="flag" maxlength="16" value="${val('flag')}" placeholder="🇯🇵">`)}
        </div>
        ${field('Theme of the day', html`<input name="title" maxlength="200" value="${val('title')}">`)}
        ${field('Note', html`<textarea name="note" rows="2" maxlength="4000">${val('note')}</textarea>`)}
        <div class="form-actions">
          ${day ? html`<button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Delete day</button><span class="grow"></span>` : ''}
          <button class="btn" type="button" data-close>Cancel</button><button class="btn btn-primary" type="submit">${day ? 'Save' : 'Add day'}</button></div>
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
          const ok = await confirmDialog(nItems ? `Delete ${dateLong(day.date)} and its ${plural(nItems, 'item')}? Items cannot be restored from here (the change log keeps a copy).` : `Delete ${dateLong(day.date)}?`, { okLabel: 'Delete day', danger: true });
          if (!ok) return;
          await attempt(() => api.del(tripPath(`/days/${day.id}`), { version }), 'Day deleted');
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
