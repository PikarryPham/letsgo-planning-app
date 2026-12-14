// Map page: numbered pins of the plan rows that have coordinates (items.lat/lng), one day at a time (‹ › day picker)
// or the whole trip, with the list beside the map. OSM raster tiles drawn as <img> (CSP img-src https:) positioned by
// our own web-mercator math (web/js/shared/geo.js); drag to pan, + / − to zoom; OSM attribution in the corner.
import { html, render, md } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, tripPath } from '../core/store.js';
import { icon, toast, emptyState } from '../core/ui.js';
import { dateShort, dayName, plural } from '../core/format.js';
import { fitView, toScreen, tilesFor, tileUrl, zoomView, pinsOf, ATTRIBUTION, ATTRIBUTION_URL, MAX_ZOOM, MIN_ZOOM } from '../shared/geo.js';
import { localDate } from '../shared/today.js';

export const title = 'Bản đồ';

const ALL = 'all';
const COLORS = 6;

export async function mount(el) {
  const S = { days: [], sel: null, view: null, active: null, loaded: false };

  async function load() {
    try { S.days = [...((await api.get(tripPath('/timeline'))).days || [])].sort((a, b) => a.date.localeCompare(b.date)); } catch (e) { toast(e.message, { kind: 'error' }); }
    S.loaded = true;
    if (S.sel === null || (S.sel !== ALL && !S.days.some((d) => d.id === S.sel))) {
      const today = localDate();
      const withPins = S.days.filter((d) => pinsOf(top(d)).length);
      S.sel = (S.days.find((d) => d.date === today && pinsOf(top(d)).length) || withPins[0] || {}).id || ALL;
    }
  }
  const top = (d) => (d.items || []).filter((it) => !it.parent_id).sort((a, b) => (a.time_start || '99').localeCompare(b.time_start || '99') || a.position - b.position);

  /** [{ day, idx, pins:[{n, item, lat, lng}], missing }] for the selection. */
  const groups = () => S.days.map((d, idx) => ({ d, idx }))
    .filter(({ d }) => S.sel === ALL || d.id === S.sel)
    .map(({ d, idx }) => { const t = top(d); const pins = pinsOf(t); return { d, idx, pins, missing: t.length - pins.length }; });

  const box = () => el.querySelector('[data-mapbox]');
  const size = () => { const b = box(); return b ? { w: b.clientWidth || 600, h: b.clientHeight || 400 } : { w: 600, h: 400 }; };

  function draw() {
    const g = groups();
    const allPins = g.flatMap((x) => x.pins);
    const missing = g.reduce((n, x) => n + x.missing, 0);
    const i = S.days.findIndex((d) => d.id === S.sel);
    const trip = state.trip;
    const label = S.sel === ALL ? 'Cả chuyến đi' : i >= 0 ? `Ngày ${i + 1} · ${dayName(S.days[i].date)} ${dateShort(S.days[i].date)}` : '';

    render(el, html`<div class="page mp-page">
      <div class="tools"><div class="toolbar">
        ${S.days.length ? html`<div class="mp-picker" role="group" aria-label="Chọn ngày">
          <button type="button" class="icon-btn" data-step="-1" aria-label="Ngày trước" ${S.sel === ALL ? 'disabled' : i <= 0 ? 'disabled' : ''}>${icon('back')}</button>
          <label class="mp-select"><span class="sr-only">Ngày</span><select data-day>
            <option value="${ALL}" ${S.sel === ALL ? 'selected' : ''}>Cả chuyến đi</option>
            ${S.days.map((d, k) => html`<option value="${d.id}" ${d.id === S.sel ? 'selected' : ''}>Ngày ${k + 1} · ${dateShort(d.date)}${d.city ? ` · ${d.city}` : ''}</option>`)}
          </select></label>
          <button type="button" class="icon-btn mp-next" data-step="1" aria-label="Ngày sau" ${S.sel === ALL || i >= S.days.length - 1 ? 'disabled' : ''}>${icon('back')}</button>
          <button type="button" class="btn btn-sm" data-all aria-pressed="${S.sel === ALL}">Cả chuyến đi</button>
        </div>` : ''}
        <span class="grow"></span>
        <a class="btn btn-sm" href="/app/t/${trip.id}/timeline">${icon('list')}Lịch trình</a>
      </div></div>
      ${!S.loaded ? '' : !S.days.length ? emptyState('Chưa có ngày nào', 'Thêm các ngày và mục trong Lịch trình trước.', html`<a class="btn" href="/app/t/${trip.id}/timeline">Mở Lịch trình</a>`)
        : !allPins.length ? emptyState(`Chưa có địa điểm nào trên bản đồ${S.sel === ALL ? '' : ' cho ngày này'}`,
          canEdit() ? 'Khi sửa một mục trong Lịch trình, nhập vĩ độ / kinh độ hoặc dán link Google Maps để mục đó hiện trên bản đồ.' : 'Người lên kế hoạch chưa thêm tọa độ cho các mục.',
          html`<div class="row gap wrap-row">${S.sel === ALL ? '' : html`<button type="button" class="btn" data-all>Xem cả chuyến đi</button>`}<a class="btn" href="/app/t/${trip.id}/timeline">Mở Lịch trình</a></div>`)
        : html`<div class="mp-layout">
          <div class="mp-map" data-mapbox role="region" aria-label="Bản đồ ${label}">
            <div class="mp-tiles" data-tiles></div><div class="mp-pins" data-pins></div>
            <div class="mp-zoom"><button type="button" class="icon-btn" data-zoom="1" aria-label="Phóng to">+</button><button type="button" class="icon-btn" data-zoom="-1" aria-label="Thu nhỏ">−</button><button type="button" class="icon-btn" data-fit aria-label="Vừa khung" title="Vừa khung">${icon('pin')}</button></div>
            <p class="mp-attr tiny"><a href="${ATTRIBUTION_URL}" target="_blank" rel="noopener noreferrer">${ATTRIBUTION}</a></p>
          </div>
          <div class="mp-list">
            <h2 class="mp-label">${label}</h2>
            ${g.filter((x) => x.pins.length || S.sel !== ALL).map((x) => html`<section class="mp-group">
              ${S.sel === ALL ? html`<h3 class="mp-dayh"><span class="mp-dot mp-c${x.idx % COLORS}"></span>Ngày ${x.idx + 1} · ${dateShort(x.d.date)}${x.d.city ? ` · ${x.d.city}` : ''}</h3>` : ''}
              <ol class="mp-ol">${x.pins.map((p) => html`<li><button type="button" class="mp-item ${S.active === p.item.id ? 'is-on' : ''}" data-focus="${p.item.id}">
                <span class="mp-num mp-c${x.idx % COLORS}">${p.n}</span>
                <span class="mp-text"><span class="mp-title">${md(p.item.short_title || p.item.title)}</span><span class="tiny faint">${[p.item.time_start, p.item.location || p.item.city].filter(Boolean).join(' · ')}</span></span>
              </button></li>`)}</ol>
            </section>`)}
            ${missing ? html`<p class="small faint">${plural(missing, 'mục')} chưa có tọa độ${canEdit() ? ' — thêm trong Lịch trình (Sửa mục → Liên kết, bản đồ và ảnh)' : ''}.</p>` : ''}
          </div>
        </div>`}
    </div>`);
    wire();
    if (allPins.length) {
      if (!S.view) { const { w, h } = size(); S.view = fitView(allPins, w, h, { pad: 40 }); }
      drawMap();
    }
  }

  /** Tiles + pins only (pan / zoom redraw this layer, not the page). */
  function drawMap() {
    const b = box();
    if (!b || !S.view) return;
    const { w, h } = size();
    const g = groups();
    render(b.querySelector('[data-tiles]'), html`${tilesFor(S.view, w, h).map((t) => html`<img class="mp-tile" src="${tileUrl(t)}" alt="" width="256" height="256" draggable="false" loading="lazy" style="left:${t.left}px;top:${t.top}px">`)}`);
    render(b.querySelector('[data-pins]'), html`${g.flatMap((x) => x.pins.map((p) => {
      const s = toScreen(S.view, p.lat, p.lng, w, h);
      if (s.left < -20 || s.top < -20 || s.left > w + 20 || s.top > h + 40) return '';
      return html`<button type="button" class="mp-pin mp-c${x.idx % COLORS} ${S.active === p.item.id ? 'is-on' : ''}" data-focus="${p.item.id}" style="left:${Math.round(s.left)}px;top:${Math.round(s.top)}px" aria-label="${p.n}. ${p.item.short_title || p.item.title}" title="${p.item.short_title || p.item.title}">${p.n}</button>`;
    }))}`);
    b.querySelectorAll('.mp-pin').forEach((p) => p.addEventListener('click', () => focus(p.dataset.focus)));
    const zIn = b.querySelector('[data-zoom="1"]');
    const zOut = b.querySelector('[data-zoom="-1"]');
    if (zIn) zIn.disabled = S.view.z >= MAX_ZOOM;
    if (zOut) zOut.disabled = S.view.z <= MIN_ZOOM;
  }

  function focus(id) {
    S.active = S.active === id ? null : id;
    const p = groups().flatMap((x) => x.pins).find((x) => x.item.id === id);
    if (p && S.active) { const { w, h } = size(); const s = toScreen(S.view, p.lat, p.lng, w, h); S.view = { ...S.view, cx: S.view.cx + s.left - w / 2, cy: S.view.cy + s.top - h / 2 }; }
    el.querySelectorAll('.mp-item').forEach((b) => b.classList.toggle('is-on', b.dataset.focus === S.active));
    drawMap();
  }

  const select = (id) => { S.sel = id; S.view = null; S.active = null; draw(); };

  function wire() {
    el.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
      const i = S.days.findIndex((d) => d.id === S.sel) + Number(b.dataset.step);
      if (S.days[i]) select(S.days[i].id);
    }));
    el.querySelector('[data-day]')?.addEventListener('change', (e) => select(e.target.value));
    el.querySelectorAll('[data-all]').forEach((b) => b.addEventListener('click', () => select(ALL)));
    el.querySelectorAll('.mp-item').forEach((b) => b.addEventListener('click', () => focus(b.dataset.focus)));
    el.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => { S.view = zoomView(S.view, Number(b.dataset.zoom)); drawMap(); }));
    el.querySelector('[data-fit]')?.addEventListener('click', () => { S.view = null; S.active = null; draw(); });
    const b = box();
    if (!b) return;
    let drag = null;
    b.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a')) return;
      drag = { x: e.clientX, y: e.clientY, cx: S.view.cx, cy: S.view.cy };
      b.setPointerCapture(e.pointerId);
      b.classList.add('is-drag');
    });
    b.addEventListener('pointermove', (e) => {
      if (!drag) return;
      S.view = { ...S.view, cx: drag.cx - (e.clientX - drag.x), cy: drag.cy - (e.clientY - drag.y) };
      drawMap();
    });
    const end = () => { drag = null; b.classList.remove('is-drag'); };
    b.addEventListener('pointerup', end);
    b.addEventListener('pointercancel', end);
    b.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-64, 0], ArrowRight: [64, 0], ArrowUp: [0, -64], ArrowDown: [0, 64] }[e.key];
      if (step && e.target === b) { e.preventDefault(); S.view = { ...S.view, cx: S.view.cx + step[0], cy: S.view.cy + step[1] }; drawMap(); }
    });
    b.tabIndex = 0;
  }

  const onResize = () => { if (S.view) drawMap(); };
  window.addEventListener('resize', onResize);

  await load();
  draw();
  return {
    refresh: async () => { await load(); draw(); },
    unmount: () => window.removeEventListener('resize', onResize),
  };
}
