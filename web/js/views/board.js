// Board page: one spreadsheet of every item of every day (merged Date / Stay / City cells, done ticks,
// review state, prices) with Type / Show / To action / Price / Core-and-costed filters and a money footer.
// Phone (< 760 px): money summary card + per-day lists. Rows open the shared item modal (#card=<id>).
import { html, render, md, safeUrl } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, syncNow, tripPath } from '../core/store.js';
import { icon, toast, emptyState } from '../core/ui.js';
import { money, dateLong, dateShort, dayName, plural } from '../core/format.js';
import {
  KINDS, KIND_LABEL, BD_TYPE_LABEL, svgIcon, kindIcon, typeTile, buildModel, matches, filterCounts, filterBar, wireFilters,
  filtersActive, filterSummary, emptyFilters, reviewTally, tallyHtml, reviewMarks, chipsFor, priceHtml, timeHtml, itemTitle,
  bdKey, bdLabel, openItemModal, hashItemId, loadPref, savePref,
} from '../components/item-modal.js';

const PHONE = '(max-width: 759px)';

// ---------------------------------------------------------------- pure helpers (unit-tested)
/** Core = core flag, flight, priced or paid. */
export const isCore = (it) => !!(it.core || it.kind === 'flight' || Number(it.price_pp) > 0 || Number(it.paid_amount) > 0);

/** "Core & costed" keeps top-level core rows that are still in the plan. */
export const inCoreScope = (it, st) => !it.parent_id && isCore(it) && !(st && (st.state === 'hold' || st.state === 'removed'));

/**
 * Money total of the items, using the same rule as server/domain/summary.js: Σ price_pp of counted items
 * (agreed state in / kept / picked alternative). `kinds` limits it to some item kinds (Type filter).
 */
export function itemsTotal(items, plan, kinds = null) {
  let t = 0;
  for (const it of items) {
    if (kinds && !kinds.includes(it.kind)) continue;
    const st = plan.get(it.id);
    const counted = st ? st.counted : !it.parent_id;
    if (counted && it.price_pp !== null && it.price_pp !== undefined) t += Number(it.price_pp) || 0;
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

/** The chosen stay for the night of `date` (check_in ≤ date < check_out), or null. */
export function stayForNight(sections, date) {
  for (const s of sections || []) {
    if (!s.check_in || !s.check_out || !(s.check_in <= date && date < s.check_out)) continue;
    const o = (s.options || []).find((x) => x.status === 'chosen');
    if (o) return { key: o.id, name: o.name, city: s.city, flag: s.flag, section: s.id, booked: !!o.booked };
  }
  return null;
}

// ---------------------------------------------------------------- view
export async function mount(el) {
  const tripId = state.trip.id;
  const FKEY = `tp-board-filters-${tripId}`;
  const S = {
    days: [], feedback: [], sections: null, model: null,
    f: { ...emptyFilters(), ...loadPref(FKEY, {}), bd: null },
    type: '',
    scope: loadPref('tp-board-scope', 'all'),
    phone: window.matchMedia(PHONE).matches,
    modal: null,
  };

  async function load() {
    const [tl, fb, stays] = await Promise.all([
      api.get(tripPath('/timeline')),
      api.get(tripPath('/feedback?type=item')),
      api.get(tripPath('/stays')).catch(() => null), // the Stays module may be absent → hide the column
    ]);
    S.days = tl.days;
    S.feedback = fb.feedback;
    S.sections = stays && Array.isArray(stays.sections) ? stays.sections : null;
    S.model = buildModel(S.days, S.feedback);
  }
  const saveFilters = () => savePref(FKEY, { show: S.f.show, act: S.f.act, tiers: S.f.tiers });

  /** Rows in scope (before Show / To action / Price): type + scope. */
  const scoped = () => {
    const m = S.model;
    return m.items.filter((it) => (!S.type || it.kind === S.type) && (S.scope === 'all' || inCoreScope(it, m.plan.get(it.id))));
  };
  const visible = (it) => matches(S.model, it, S.f);

  function draw() {
    const m = S.model;
    const prevFocus = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.card : null;
    const typeCount = {};
    for (const it of m.items) if (S.scope === 'all' || inCoreScope(it, m.plan.get(it.id))) typeCount[it.kind] = (typeCount[it.kind] || 0) + 1;
    const inScope = scoped();
    const counts = filterCounts(m, inScope, S.f);

    render(el, html`<div class="page bo-page ${S.phone ? 'is-phone' : ''}">
      <div class="tools"><div class="toolbar">
        <label class="tb-group"><span class="toolbar-label">Type</span>
          <select class="bo-type" data-type aria-label="Type">
            <option value="">All types (${m.items.filter((it) => S.scope === 'all' || inCoreScope(it, m.plan.get(it.id))).length})</option>
            ${KINDS.filter((k) => typeCount[k] || S.type === k).map((k) => html`<option value="${k}" ${S.type === k ? 'selected' : ''}>${KIND_LABEL[k]} (${typeCount[k] || 0})</option>`)}
          </select></label>
        <div class="seg" role="group" aria-label="Rows">
          <button type="button" data-scope="core" aria-pressed="${S.scope === 'core'}" title="Priced, paid, flights and core steps; no alternatives, nothing on hold">Core &amp; costed</button>
          <button type="button" data-scope="all" aria-pressed="${S.scope === 'all'}">All rows</button>
        </div>
        ${filterBar(S.f, counts)}
      </div>
      <div class="tl-legend small">${tallyHtml(reviewTally(m))}<span class="legend-item"><span class="chip chip-strict">${icon('clock')}Fixed time</span></span><span class="legend-item"><span class="chip chip-strict">${svgIcon('bolt')}Action</span></span></div>
      </div>
      ${S.f.bd && S.f.bd.key !== null ? html`<p class="tl-note">${icon('info')}Showing <b>${bdLabel(S.f.bd)}</b> only · <button type="button" class="btn-link" data-clear-bd>clear</button></p>` : ''}
      ${!S.days.length ? emptyState('Nothing on the board yet', 'The board lists every item of every day. Create the days on the Timeline first.', html`<a class="btn btn-primary" href="/app/t/${tripId}/timeline">Open the Timeline</a>`)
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
    const dateSpans = mergeRuns(rows.map((r) => r.day.id));
    const stayKeys = rows.map((r) => { const s = showStay ? stayForNight(S.sections, r.day.date) : null; return s ? s.key : `none-${r.day.id === S.days[S.days.length - 1].id ? 'last' : 'gap'}`; });
    const staySpans = mergeRuns(stayKeys);
    const cityOf = (r) => (r.it ? r.it.city || r.day.city || '' : r.day.city || '');
    const citySpans = mergeRuns(rows.map(cityOf));
    const n = S.days.length;
    const shownItems = rows.filter((r) => r.it).length;
    const total = inScope.length;
    const doneN = rows.filter((r) => r.it && r.it.done).length;
    const unpriced = rows.filter((r) => r.it && !r.it.parent_id && r.it.price_pp === null && r.it.paid_amount === null).length;
    const kinds = S.type ? [S.type] : null;
    const money$ = itemsTotal(m.items.filter((it) => !S.f.bd || S.f.bd.view !== 'type' || bdKey(m, it, 'type') === S.f.bd.key), m.plan, kinds);
    const editor = canEdit();
    const base = m.base;
    const s = state.summary;

    if (!rows.length) {
      return emptyState(`No rows for ${[S.type ? KIND_LABEL[S.type] : '', filterSummary(S.f)].filter(Boolean).join(' · ') || 'this view'}`, `${plural(m.items.length, 'row')} under All rows.`, html`<button type="button" class="btn" data-show-all>Show all</button>`);
    }
    return html`<div class="bo-card">
      <div class="bo-scroll" tabindex="-1">
      <table class="bo-sheet">
        <thead><tr>
          <th class="c-date" scope="col">Date</th>
          ${showStay ? html`<th class="c-stay" scope="col">${icon('bed')} Stay</th>` : ''}
          <th class="c-done" scope="col"><span title="Done">✓</span></th>
          <th class="c-time" scope="col">Time</th>
          <th class="c-type" scope="col">Type</th>
          <th class="c-item" scope="col">Item</th>
          <th class="c-city" scope="col">Where</th>
          <th class="c-price num" scope="col">Price</th>
          <th class="c-note" scope="col">Note</th>
          <th class="c-status" scope="col">Status</th>
        </tr></thead>
        <tbody>${rows.map((r, i) => {
          const d = r.day;
          const dateCell = dateSpans[i] ? html`<th class="c-date" scope="rowgroup" rowspan="${dateSpans[i]}"><span class="bo-wd">${dayName(d.date)}</span><b>${dateLong(d.date)}</b><span class="tiny faint">day ${d.index + 1} of ${n}</span></th>` : '';
          const stayCell = showStay && staySpans[i] ? stayCellHtml(stayForNight(S.sections, d.date), staySpans[i], stayKeys[i]) : '';
          const cityCell = citySpans[i] ? html`<td class="c-city" rowspan="${citySpans[i]}">${cityOf(r) ? html`<span class="bo-city">${d.flag ? html`<span class="flag">${d.flag}</span> ` : ''}<b>${cityOf(r)}</b></span>` : ''}</td>` : '';
          if (!r.it) {
            return html`<tr class="bo-row bo-empty" data-dayrow="${d.id}">${dateCell}${stayCell}<td class="c-done"></td><td colspan="3" class="small faint">${r.hidden ? html`${plural(r.hidden, 'row')} hidden · <button type="button" class="btn-link" data-scope="all">All rows</button> shows them` : 'Nothing planned.'}</td>${cityCell}<td></td><td></td><td></td></tr>`;
          }
          const it = r.it;
          const st = m.plan.get(it.id);
          const map = safeUrl(it.map_url);
          const brief = it.brief || (it.note || '').split('\n')[0];
          return html`<tr class="bo-row t-${it.kind} ${it.parent_id ? 'is-alt' : ''} ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''} ${st.state === 'removed' || st.state === 'swapped' ? 'is-out' : ''} ${st.toDecide ? 'is-decide' : ''} ${it.done ? 'is-done' : ''}" data-card="${it.id}" tabindex="0">
            ${dateCell}${stayCell}
            <td class="c-done"><input type="checkbox" data-done="${it.id}" ${it.done ? 'checked' : ''} ${editor ? '' : 'disabled'} aria-label="Done: ${itemTitle(it)}"></td>
            <td class="c-time">${timeHtml(it, d)}${it.duration ? html`<span class="tiny faint">${it.duration}</span>` : ''}</td>
            <td class="c-type"><span class="bo-kind t-${it.kind}">${kindIcon(it.kind)}${KIND_LABEL[it.kind]}</span></td>
            <td class="c-item"><div class="bo-item">${it.parent_id ? html`<span class="bo-alt-mark" aria-label="Alternative">↳</span>` : ''}${reviewMarks(m, it)}
              <b class="bo-title">${md(itemTitle(it))}</b>${it.is_action ? html`<span class="chip chip-strict chip-xs">${svgIcon('bolt')}Action</span>` : ''}${map ? html`<a class="bo-map" href="${map}" target="_blank" rel="noopener noreferrer" title="Open map" aria-label="Open map">↗</a>` : ''}</div>
              ${it.location || it.sub ? html`<div class="tiny muted ellipsis bo-sub">${[it.location, it.sub].filter(Boolean).join(' · ')}</div>` : ''}</td>
            ${cityCell}
            <td class="c-price num">${priceHtml(m, it)}</td>
            <td class="c-note"><span class="ellipsis bo-note" title="${brief}">${st.toDecide ? svgIcon('hourglass') : ''}${brief}</span></td>
            <td class="c-status">${chipsFor(m, it)}</td>
          </tr>`;
        })}</tbody>
      </table>
      </div>
      <div class="bo-foot">
        <span>${shownItems} of ${plural(total, 'row')} shown${freeHidden ? ` (${plural(freeHidden, 'row')} hidden by Core & costed)` : ''} · ${doneN} done · ${unpriced} not yet priced${active ? html` · <button type="button" class="btn-link" data-show-all>Show all</button>` : ''}</span>
        <span class="grow"></span>
        <span class="bo-total"><span class="small muted">${S.type ? `${KIND_LABEL[S.type]} items, whole trip` : S.f.bd && S.f.bd.view === 'type' ? `${BD_TYPE_LABEL[S.f.bd.key] || S.f.bd.key} items, whole trip` : 'Timeline items, whole trip'} · per person</span> <b>${money(money$, base)}</b></span>
        ${!S.type && s ? html`<span class="bo-total small muted">Whole trip incl. stays, checklist &amp; purchases <b>${money(s.total_pp, base)}</b></span>` : ''}
      </div>
    </div>`;
  }

  function stayCellHtml(stay, span, key) {
    if (!stay) return html`<td class="c-stay ${key.endsWith('gap') ? 'no-bed' : ''}" rowspan="${span}">${key.endsWith('gap') ? html`<span class="tiny">No stay picked</span>` : ''}</td>`;
    return html`<td class="c-stay has-stay" rowspan="${span}"><a href="/app/t/${tripId}/stays#section-${stay.section}" class="bo-stay"><b>${stay.name}</b><span class="tiny muted">${stay.flag ? `${stay.flag} ` : ''}${stay.city}</span>${stay.booked ? html`<span class="chip chip-ok chip-xs">Booked</span>` : ''}</a></td>`;
  }

  // ---- phone -------------------------------------------------------------------------
  function phone(inScope) {
    const m = S.model;
    const s = state.summary;
    const base = m.base;
    const inScopeSet = new Set(inScope.map((it) => it.id));
    const cols = s ? s.breakdown.type.filter((c) => c.planned > 0) : [];
    const sum = cols.reduce((a, c) => a + c.planned, 0) || 1;
    return html`
      ${s ? html`<section class="bo-money card">
        <div class="bo-money-top"><div><span class="eyebrow">Planned per person</span><b class="bo-money-big">${money(s.total_pp, base)}</b></div>
          <div class="bo-money-sub"><span><span class="eyebrow">Paid</span><b>${money(s.paid_pp, base)}</b></span><span><span class="eyebrow">Remaining</span><b class="warn">${money(s.remaining_pp, base)}</b></span></div></div>
        ${cols.length ? html`<div class="bo-bar" role="img" aria-label="Planned per person by type">${cols.map((c) => html`<span class="bo-bar-seg bt-${c.key}" style="flex-grow:${Math.max(1, Math.round((c.planned / sum) * 1000))}"></span>`)}</div>
          <ul class="bo-bar-legend">${cols.map((c) => html`<li><span class="bo-sw bt-${c.key}"></span>${BD_TYPE_LABEL[c.key] || c.key}<b>${money(c.planned, base)}</b></li>`)}</ul>` : html`<p class="small muted">Nothing priced yet.</p>`}
      </section>` : ''}
      ${S.days.map((d) => {
        const list = [];
        for (const it of m.ordered.get(d.id)) for (const x of [it, ...(m.altsOf.get(it.id) || [])]) if (inScopeSet.has(x.id) && visible(x)) list.push(x);
        if (!list.length && (filtersActive(S.f) || S.type)) return '';
        const dayTotal = itemsTotal(d.items, m.plan);
        return html`<section class="bo-pday" data-day="${d.id}">
          <header class="bo-phead"><b>${dayName(d.date)} ${dateShort(d.date)}</b>${d.city ? html` · ${d.flag ? `${d.flag} ` : ''}${d.city}` : ''} · ${plural(list.length, 'row')}<span class="grow"></span>${dayTotal ? html`<b>${money(dayTotal, base)}</b>` : ''}</header>
          ${list.length ? html`<ul class="bo-plist">${list.map((it) => {
            const st = m.plan.get(it.id);
            return html`<li class="bo-prow ${it.parent_id ? 'is-alt' : ''} ${st.booked ? 'is-booked' : ''} ${st.onHold ? 'is-hold' : ''}" data-card="${it.id}" tabindex="0" role="button">
              <span class="bo-ptile">${typeTile(it.kind)}${st.booked ? html`<span class="booked-disc">${icon('check')}</span>` : ''}</span>
              <span class="bo-pmain"><b>${it.is_action ? html`<span class="chip chip-strict chip-xs">${svgIcon('bolt')}</span> ` : ''}${md(itemTitle(it))}</b>
                <span class="tiny muted ellipsis">${[it.time_start, it.duration, it.location || it.city].filter(Boolean).join(' · ')}</span>
                <span class="bo-ptags">${it.done ? html`<span class="chip chip-ok chip-xs">Done</span>` : ''}${reviewMarks(m, it)}${chipsFor(m, it)}</span></span>
              ${priceHtml(m, it)}<span class="bo-chev" aria-hidden="true">›</span>
            </li>`;
          })}</ul>` : html`<p class="small faint bo-pnone">Nothing planned.</p>`}
        </section>`;
      })}`;
  }

  // ---- events --------------------------------------------------------------------------
  const order = () => [...el.querySelectorAll('[data-card]')].map((c) => c.dataset.card);
  const openItem = (id) => { S.modal = openItemModal({ itemId: id, days: S.days, feedback: S.feedback, getOrder: order, onChanged: changed }); };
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
    el.querySelectorAll('[data-card]').forEach((row) => {
      row.addEventListener('click', (e) => { if (e.target.closest('a, input, button, label')) return; openItem(row.dataset.card); });
      row.addEventListener('keydown', (e) => rowKeys(e, row));
    });
    el.querySelectorAll('[data-done]').forEach((box) => box.addEventListener('change', () => tick(box)));
  }

  async function tick(box) {
    const id = box.dataset.done;
    const it = S.model.byId.get(id);
    const done = box.checked;
    box.closest('tr')?.classList.toggle('is-done', done); // optimistic
    try {
      const r = await api.post(tripPath(`/items/${id}/done`), { done });
      if (it) Object.assign(it, { done: r.item.done, done_by: r.item.done_by, done_at: r.item.done_at });
      S.freshAt = Date.now();
      syncNow();
      draw();
    } catch (e) {
      box.checked = !done;
      box.closest('tr')?.classList.toggle('is-done', !done);
      toast(`Not saved: ${e.message}`, { kind: 'error' });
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
  mq.addEventListener('change', onMq);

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
      mq.removeEventListener('change', onMq);
      if (S.modal && S.modal.el && S.modal.el.open) S.modal.close();
    },
  };
}
