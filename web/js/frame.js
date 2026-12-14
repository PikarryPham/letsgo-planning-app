// Trip frame: sticky page bar (tabs, "You: …", theme), trip header (title, version, route, dates,
// travellers, total per person + breakdown, days, checklist open, nights by city) and the page body.
// Pages render into the returned <main>. Re-renders itself on store 'trip' events.
// ≥ 760 px (AC-FR-1): once the hero scrolled away, the trip title, version and total slide into the page bar.
// Phone (< 760 px, AC-FR-2): a ~192 px hero (dark bar + compact header) folds into the 52 px page bar on scroll
// (`--p` 0→1 crossfade); sticky place tabs under the bar (Plan: Timeline · Board · Stays · Map,
// Lists: Checklist · Purchases · Shopping); page toolbars (.tools) stick under those; a bottom bar of 5 places:
// Today (the /today page) · Plan · Lists · Money · More.
// Offline queue (AC-FR-19): a pill "n changes wait on this device" with a sheet (Send now / Discard).
// Offline notice (AC-MO-15): while the browser is offline, "Offline, showing the last copy" (bar pill + strip).
import { html, render } from './core/html.js';
import { state, on, isOwner } from './core/store.js';
import { icon, toast, confirmDialog } from './core/ui.js';
import { outbox } from './core/api.js';
import { money, glance, dateLong, dateRange, plural, ago } from './core/format.js';
import { cycleTheme, getTheme } from './core/theme.js';
import { pickScene, sceneHtml } from './components/hero-scene.js';

export const PAGES = [
  { id: 'today', label: 'Hôm nay', icon: 'today', load: () => import('./views/today.js') },
  { id: 'timeline', label: 'Lịch trình', icon: 'list', load: () => import('./views/timeline.js') },
  { id: 'map', label: 'Bản đồ', icon: 'map', load: () => import('./views/map.js') },
  { id: 'stays', label: 'Chỗ ở', icon: 'bed', load: () => import('./views/stays.js') },
  { id: 'money', label: 'Chi tiêu', icon: 'money', load: () => import('./views/money.js') },
  { id: 'board', label: 'Bảng tổng', icon: 'drag', load: () => import('./views/board.js') },
  { id: 'checklist', label: 'Chuẩn bị', icon: 'check', load: () => import('./views/checklist.js') },
  { id: 'purchases', label: 'Mua trước', icon: 'receipt', load: () => import('./views/purchases.js') },
  { id: 'shopping', label: 'Mua sắm', icon: 'checks', load: () => import('./views/shopping.js') },
  { id: 'changes', label: 'Thay đổi', icon: 'undo', load: () => import('./views/changes.js') },
  { id: 'settings', label: 'Cài đặt', icon: 'user', load: () => import('./views/settings.js') },
];

/** Phone places (AC-FR-2). Places with `tabs` get sticky place tabs for their pages; More opens a sheet. */
export const PLACES = [
  { id: 'today', label: 'Hôm nay', icon: 'today', pages: ['today'] },
  { id: 'plan', label: 'Kế hoạch', icon: 'map', pages: ['timeline', 'board', 'stays', 'map'], tabs: true },
  { id: 'lists', label: 'Danh sách', icon: 'checks', pages: ['checklist', 'purchases', 'shopping'], tabs: true },
  { id: 'money', label: 'Chi tiêu', icon: 'money', pages: ['money'] },
  { id: 'more', label: 'Thêm', icon: 'more', pages: ['changes', 'settings'] },
];
/** Old Today links (Timeline at today's day, main.js resolves the day, see todayDay()) still work; Today is now /today. */
export const TODAY_HASH = '#today';

/** Which phone place a page belongs to; the Timeline opened through Today counts as Today. */
export function placeOf(page, hash = '') {
  if (page === 'timeline' && hash === TODAY_HASH) return 'today';
  return (PLACES.find((p) => p.pages.includes(page)) || PLACES[PLACES.length - 1]).id;
}

/**
 * The day Today scrolls to: today's day while the trip runs; before the trip its first day; between days with no row
 * for today, the next upcoming day; after the trip (nothing left) the first day, so a recap reads from the start.
 * `days` = [{ id, date }] (any order); `today` = YYYY-MM-DD on this device.
 */
export function todayDay(days, today) {
  const sorted = [...(days || [])].filter((d) => d && d.date).sort((a, b) => a.date.localeCompare(b.date));
  if (!sorted.length) return null;
  return sorted.find((d) => d.date >= today) || sorted[0];
}

const TYPE_LABEL = { flight: 'Chuyến bay', hotel: 'Khách sạn', transport: 'Di chuyển', tour: 'Tour', activity: 'Hoạt động', resto: 'Ăn uống', other: 'Mua sắm & khác', visa: 'Visa', prep: 'Chuẩn bị' };
const THEME_LABEL = { auto: 'Tự động', light: 'Sáng', dark: 'Tối' };
const VIEW_KEY = 'tp-breakdown-view';
const PHONE_MQ = '(max-width: 759px)';

let unsub = null;
let breakdownOpen = false;
let activeCol = null;      // breakdown column used as a page filter: { view, key }
let ticker = null;         // refreshes relative times every minute
let observer = null;       // slides the trip title into the page bar once the hero scrolled away
let unsubOutbox = null;    // re-draws the "changes wait on this device" pill
let offFrame = null;       // removes the window listeners of the mounted frame (online/offline, scroll fold)

export function mountFrame(root, page) {
  if (unsub) unsub();
  breakdownOpen = false;
  activeCol = null;
  if (ticker) clearInterval(ticker);
  if (observer) observer.disconnect();
  if (unsubOutbox) unsubOutbox();
  if (offFrame) offFrame();
  const place = PLACES.find((p) => p.id === placeOf(page)); // Today (= Timeline at today) keeps the Plan tabs
  const tabs = place && place.tabs ? place.pages : [];
  render(root, html`<div class="frame ${tabs.length ? 'has-places' : ''}"><div class="frame-bar"></div><div class="offline-note" role="status" hidden></div><header class="hero"></header>${tabs.length ? html`<nav class="place-tabs" aria-label="${place.label}"></nav>` : ''}<main id="main" class="frame-main" tabindex="-1"></main><nav class="bottom-nav" aria-label="Các mục của chuyến đi"></nav></div>`);
  const draw = () => drawFrame(root, page);
  draw();
  unsub = on((type) => { if (type === 'trip') draw(); });
  unsubOutbox = outbox.on((ev) => { if (ev.type === 'change' || ev.type === 'flushed') drawOutbox(root); });
  ticker = setInterval(() => root.querySelectorAll('[data-ago]').forEach((e) => { e.textContent = ago(e.dataset.ago); }), 60000);
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([e]) => root.querySelector('.frame-bar')?.classList.toggle('scrolled', !e.isIntersecting), { rootMargin: '-52px 0px 0px 0px' });
    observer.observe(root.querySelector('.hero'));
  }
  // network state → offline notice
  const net = () => drawNet(root);
  window.addEventListener('online', net);
  window.addEventListener('offline', net);
  // phone fold: --p goes 0 → 1 while the hero scrolls under the bar (crossfade of the bar colours)
  const frame = root.querySelector('.frame');
  const mq = window.matchMedia(PHONE_MQ);
  let raf = 0;
  const fold = () => {
    raf = 0;
    if (!mq.matches) { frame.style.removeProperty('--p'); return; }
    const hero = root.querySelector('.hero');
    const h = Math.max(1, hero ? hero.offsetHeight : 1);
    frame.style.setProperty('--p', String(Math.min(1, Math.max(0, window.scrollY / h)).toFixed(3)));
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(fold); };
  window.addEventListener('scroll', onScroll, { passive: true });
  mq.addEventListener('change', onScroll);
  fold();
  offFrame = () => {
    window.removeEventListener('online', net);
    window.removeEventListener('offline', net);
    window.removeEventListener('scroll', onScroll);
    mq.removeEventListener('change', onScroll);
    if (raf) cancelAnimationFrame(raf);
  };
  askWhoYouAre();
  return root.querySelector('.frame-main');
}

const tripHref = (trip, id) => `/app/t/${trip.id}/${id}`;

function drawFrame(root, page) {
  const { trip, me, latest_version: ver, role } = state.view;
  const s = state.summary;
  const cur = trip.base_currency;
  const theme = getTheme();
  const mePerson = me ? state.view.people.find((p) => p.id === me.person_id) || {} : null;
  const place = placeOf(page, location.hash);

  render(root.querySelector('.frame-bar'), html`
    <a class="bar-home icon-btn" href="/app/" title="Tất cả chuyến đi" aria-label="Tất cả chuyến đi">${icon('back')}</a>
    <span class="bar-trip" aria-hidden="true">${trip.flag || ''} <b class="ellipsis">${trip.title}</b>${ver ? html` <span class="ver-pill">${ver.label}</span>` : ''}${s ? html`<span class="bar-total">${money(glance(s.total_pp, cur), cur)}</span>` : ''}</span>
    <nav class="tabs" aria-label="Các trang của chuyến đi">${PAGES.map((p) => html`
      <a class="tab ${p.id === page ? 'active' : ''}" href="/app/t/${trip.id}/${p.id}" ${p.id === page ? html`aria-current="page"` : ''}>${icon(p.icon)}<span>${p.label}</span></a>`)}
    </nav>
    <div class="bar-right">
      <span class="bar-net"></span>
      <span class="bar-outbox"></span>
      <a class="pill bar-you" href="/app/t/${trip.id}/settings#you" title="${me ? `Bạn là ${me.name} trong chuyến đi này` : 'Chọn bạn là ai'}">
        <span class="dot pc-${mePerson ? mePerson.color : 0}"></span>Bạn: <b>${me ? me.name : '—'}</b></a>
      <a class="bar-disc ${mePerson ? `pc-${mePerson.color}` : 'no-me'}" href="/app/t/${trip.id}/settings#you" title="${me ? `Bạn là ${me.name}` : 'Chọn bạn là ai'}" aria-label="${me ? `Bạn là ${me.name}` : 'Chọn bạn là ai'}">${me ? me.name.slice(0, 1).toUpperCase() : '?'}</a>
      <button type="button" class="pill bar-theme" data-theme-btn title="Giao diện: ${THEME_LABEL[theme] || theme} (bấm để đổi)">${icon(theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'auto')}<span>${THEME_LABEL[theme] || theme}</span></button>
    </div>`);

  const days = s ? s.days : 0;
  const route = (trip.subtitle || '').split(' · ').filter(Boolean);
  render(root.querySelector('.hero'), html`
    ${sceneHtml(pickScene(trip))}
    <div class="hero-in">
      <div class="hero-main">
        <div class="hero-title-row">
          <h1 class="hero-title">${trip.flag ? html`<span class="flag">${trip.flag}</span> ` : ''}${trip.title}</h1>
          ${ver ? html`<button type="button" class="ver-pill" data-ver aria-expanded="false">${ver.label}</button><span class="hero-ago" data-ago="${ver.created_at}">${ago(ver.created_at)}</span>`
            : html`<span class="hero-ago">cập nhật <span data-ago="${trip.updated_at}">${ago(trip.updated_at)}</span></span>`}
          <span class="chip chip-soft role-chip">${role}</span>
        </div>
        ${route.length ? html`<p class="hero-route">${route.map((r, i) => html`${i ? html`<span class="sep">·</span>` : ''}<span>${r}</span>`)}</p>` : ''}
        <p class="hero-facts">
          ${trip.start_date ? html`<span>${icon('clock')} ${dateLong(trip.start_date)} → ${dateLong(trip.end_date)}</span>` : html`<span>${icon('clock')} Chưa đặt ngày</span>`}
          <span>${icon('user')} ${plural(trip.pax, 'người đi')}</span>
          <span class="faint-hero">Mọi giá đều tính cho mỗi người</span>
        </p>
        <div class="ver-pop" hidden></div>
      </div>
      <div class="hero-nums">
        <div class="num-block"><span class="num-label">Tổng mỗi người</span>
          <button type="button" class="num-btn" data-breakdown aria-expanded="${breakdownOpen}" aria-controls="breakdown">${s ? money(glance(s.total_pp, cur), cur) : '—'} ${icon('chevron')}</button></div>
        <div class="num-block"><span class="num-label">Số ngày</span><span class="num-val">${days || '—'}</span></div>
        ${s && s.checklist_open ? html`<a class="num-block num-link" href="/app/t/${trip.id}/checklist"><span class="num-label">Chuẩn bị</span><span class="num-val">${s.checklist_open} <small>chưa xong</small></span></a>` : ''}
      </div>
    </div>
    ${s ? nightsStrip(s, trip) : ''}
    <section id="breakdown" class="breakdown" ${breakdownOpen ? '' : 'hidden'}>${s ? breakdown(s, cur) : ''}</section>`);

  const placeTabs = root.querySelector('.place-tabs');
  if (placeTabs) {
    const p = PLACES.find((x) => x.id === placeOf(page)) || PLACES[1];
    render(placeTabs, html`${p.pages.map((id) => { const d = PAGES.find((x) => x.id === id); return html`<a class="place-tab ${id === page ? 'active' : ''}" href="/app/t/${trip.id}/${id}" ${id === page ? html`aria-current="page"` : ''}>${d.label}</a>`; })}`);
  }

  const nav = root.querySelector('.bottom-nav');
  render(nav, html`${PLACES.map((p) => (p.id === 'more'
    ? html`<button type="button" class="bn ${place === 'more' ? 'active' : ''}" data-more aria-haspopup="dialog">${icon(p.icon)}<span>${p.label}</span></button>`
    : html`<a class="bn ${place === p.id ? 'active' : ''}" href="${tripHref(trip, p.id === 'plan' ? 'timeline' : p.id === 'lists' ? 'checklist' : p.id)}" ${place === p.id ? html`aria-current="page"` : ''}>${icon(p.icon)}<span>${p.label}</span></a>`))}`);

  // handlers
  root.querySelector('[data-theme-btn]').onclick = () => { cycleTheme(); drawFrame(root, page); };
  root.querySelector('[data-breakdown]').onclick = () => { breakdownOpen = !breakdownOpen; drawFrame(root, page); };
  const verBtn = root.querySelector('[data-ver]');
  if (verBtn) {
    const pop = root.querySelector('.ver-pop');
    verBtn.onclick = () => {
      const open = pop.hidden;
      pop.hidden = !open;
      verBtn.setAttribute('aria-expanded', String(open));
      if (open) render(pop, html`<div class="small faint">Phát hành ${dateLong(ver.created_at.slice(0, 10))} · ${ago(ver.created_at)}</div>
        <p>${ver.summary || 'Không có tóm tắt.'}</p><a href="/app/t/${trip.id}/changes">${ver.label} · Xem thay đổi →</a>`);
    };
    pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { pop.hidden = true; verBtn.focus(); } });
  }
  root.querySelectorAll('.bd-tabs button').forEach((b) => b.addEventListener('click', () => {
    try { localStorage.setItem(VIEW_KEY, b.dataset.view); } catch { /* ignore */ }
    drawFrame(root, page);
  }));
  root.querySelectorAll('[data-col]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.col || null;
    const same = activeCol && activeCol.view === b.dataset.view && activeCol.key === key;
    activeCol = key && !same ? { view: b.dataset.view, key } : null;   // clicking again or TOTAL clears
    window.dispatchEvent(new CustomEvent('tp:breakdown-filter', { detail: { view: b.dataset.view, key: activeCol ? key : null } }));
    drawFrame(root, page);
  }));
  nav.querySelector('[data-more]').onclick = () => moreSheet(page, () => drawFrame(root, page));
  if (isOwner()) root.classList.add('is-owner');
  drawOutbox(root);
  drawNet(root);
}

// ---- offline notice (AC-MO-15): navigator.onLine false → "Offline, showing the last copy" ----------------------
function drawNet(root) {
  const pill = root.querySelector('.bar-net');
  const note = root.querySelector('.offline-note');
  if (!pill || !note) return;
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const msg = 'Thay đổi của bạn được lưu trên thiết bị này và sẽ gửi khi có kết nối lại.';
  if (!offline) { render(pill, ''); render(note, ''); note.hidden = true; return; }
  render(pill, html`<span class="pill pill-offline" data-offline title="Đang ngoại tuyến, hiển thị bản lưu gần nhất. ${msg}">${icon('offline')}<b>Ngoại tuyến<span class="po-more">, hiển thị bản lưu gần nhất</span></b></span>`);
  render(note, html`${icon('offline')}<span><b>Đang ngoại tuyến, hiển thị bản lưu gần nhất.</b> ${msg}</span>`);
  note.hidden = false;
}

// ---- offline queue indicator -------------------------------------------------------------------
const waitText = (n) => `${n} thay đổi đang chờ gửi trên thiết bị này`;

function drawOutbox(root) {
  const box = root.querySelector('.bar-outbox');
  if (!box || !state.trip) return;
  const n = outbox.count({ tripId: state.trip.id });
  if (!n) { render(box, ''); return; }
  render(box, html`<button type="button" class="pill pill-wait" data-outbox title="${waitText(n)}: sẽ gửi khi có kết nối lại" aria-label="${waitText(n)}">${icon('clock')}<b>${n}</b><span> thay đổi đang chờ gửi trên thiết bị này</span></button>`);
  box.querySelector('[data-outbox]').onclick = () => outboxSheet();
}

function outboxSheet() {
  import('./core/ui.js').then(({ openModal }) => {
    const tripId = state.trip.id;
    const body = () => {
      const list = outbox.list({ tripId });
      return html`<p class="small muted">Đã lưu trên trình duyệt này. Các thay đổi được gửi theo thứ tự ngay khi kết nối được máy chủ: khi bạn quay lại, khi có kết nối lại, hoặc ngay bây giờ.${outbox.degraded ? ' Trình duyệt này chặn bộ nhớ nên chúng sẽ mất nếu bạn đóng tab.' : ''}</p>
        ${list.length ? html`<ol class="ob-list">${list.map((e) => html`<li class="ob-item">
          <span class="ob-main"><b>${e.label || `Thay đổi ${e.method}`}</b><span class="tiny faint">Lưu ${ago(e.createdAt)}${e.attempts ? ` · đã thử ${e.attempts} lần${e.lastError ? `: ${e.lastError}` : ''}` : ''}</span></span>
          <button type="button" class="btn-link small" data-discard="${e.id}">Bỏ</button></li>`)}</ol>`
          : html`<p class="ob-empty">${icon('check')} Đã gửi hết.</p>`}
        <div class="form-actions"><button type="button" class="btn" data-close>Đóng</button>${list.length ? html`<button type="button" class="btn btn-primary" data-send>${icon('share')}Gửi ngay</button>` : ''}</div>`;
    };
    openModal({
      title: 'Đang chờ gửi',
      body: html`<div class="ob-sheet">${body()}</div>`,
      onMount: (dlg) => {
        const wrap = dlg.querySelector('.ob-sheet');
        const redraw = () => { if (dlg.open) render(wrap, body()); };
        const off = outbox.on((ev) => { if (ev.type === 'change' || ev.type === 'flushed') redraw(); });
        dlg.addEventListener('close', off, { once: true });
        wrap.addEventListener('click', async (ev) => {
          const send = ev.target.closest('[data-send]');
          const discard = ev.target.closest('[data-discard]');
          if (send) {
            send.disabled = true;
            const r = await outbox.flush();
            const left = outbox.count({ tripId });
            if (left) toast(r.stopped === 'auth' ? 'Hãy đăng nhập lại để gửi các thay đổi này.' : `Vẫn chưa gửi được: ${waitText(left)}. Hãy kiểm tra kết nối.`, { kind: 'warn' });
            redraw();
          } else if (discard) {
            const e = outbox.list({ tripId }).find((x) => x.id === discard.dataset.discard);
            if (!e || !(await confirmDialog(`Bỏ "${e.label || 'thay đổi này'}"? Thay đổi này chưa được gửi nên không ai khác thấy.`, { okLabel: 'Bỏ', danger: true }))) return;
            outbox.remove(e.id);
            import('./core/store.js').then(({ syncNow }) => syncNow().catch(() => {}));
          }
        });
      },
    });
  });
}

function nightsStrip(s, trip) {
  const n = s.nights;
  if (!n || !n.total) return '';
  const runs = (dates) => compressDates(dates);
  return html`<div class="nights" aria-label="Số đêm theo thành phố">
    <div class="nights-head"><span class="num-label">Số đêm theo thành phố</span><b>${plural(n.total, 'đêm')}</b><span class="small">ở ${plural(n.places, 'nơi')}</span></div>
    ${n.entries.map((e) => html`<a class="night" href="/app/t/${trip.id}/stays#section-${e.section_id}"><span class="night-city">${e.flag ? html`${e.flag} ` : ''}<b>${e.city}</b> ${plural(e.nights, 'đêm')}</span><span class="night-name">${e.name}</span><span class="night-dates">${runs(e.dates)}</span></a>`)}
    ${n.air.length ? html`<div class="night"><span class="night-city">✈ <b>Đang bay</b> ${plural(n.air.length, 'đêm')}</span><span class="night-dates">${runs(n.air)}</span></div>` : ''}
    ${n.none.length ? html`<div class="night night-gap"><span class="night-city"><b>Chưa chọn chỗ ở</b> ${plural(n.none.length, 'đêm')}</span><span class="night-dates">${runs(n.none)}</span></div>` : ''}
  </div>`;
}

/** ["2027-01-01","2027-01-02","2027-01-05"] → "1–2/1/2027, 5/1/2027" */
export function compressDates(dates) {
  if (!dates.length) return '';
  const groups = [];
  for (const d of [...dates].sort()) {
    const last = groups[groups.length - 1];
    if (last && Date.parse(d) - Date.parse(last[last.length - 1]) === 864e5) last.push(d); else groups.push([d]);
  }
  return groups.map((g) => dateRange(g[0], g[g.length - 1])).join(', ');
}

function breakdown(s, cur) {
  let view = 'type';
  try { view = localStorage.getItem(VIEW_KEY) || 'type'; } catch { /* ignore */ }
  const cols = s.breakdown[view] || [];
  const label = (k) => (view === 'type' ? TYPE_LABEL[k] || k : k);
  const max = Math.max(1, ...cols.map((c) => c.planned));
  const heat = (v) => `--heat:${Math.round(4 + 41 * (v / max))}%`;
  const anyPaid = cols.some((c) => c.paid);
  return html`
    <div class="bd-tabs seg" role="group" aria-label="Cách xem chi tiết">${[['type', 'Theo loại'], ['currency', 'Theo tiền tệ'], ['country', 'Theo quốc gia'], ['city', 'Theo thành phố']].map(([v, l]) => html`<button type="button" data-view="${v}" aria-pressed="${view === v}">${l}</button>`)}</div>
    ${cols.length ? html`<div class="bd-scroll"><table class="table bd-table">
      <thead><tr><th></th>${cols.map((c) => html`<th class="num"><button type="button" class="btn-link" data-view="${view}" data-col="${c.key}" aria-pressed="${!!activeCol && activeCol.view === view && activeCol.key === c.key}">${label(c.key)}</button></th>`)}<th class="num"><button type="button" class="btn-link" data-view="${view}" data-col="">Tổng</button></th></tr></thead>
      <tbody>
        <tr><th scope="row">Dự kiến</th>${cols.map((c) => html`<td class="num heat" style="${heat(c.planned)}">${c.planned ? money(glance(c.planned, cur), cur) : '–'}</td>`)}<td class="num"><b>${money(glance(s.total_pp, cur), cur)}</b></td></tr>
        <tr><th scope="row">Đã trả</th>${cols.map((c) => html`<td class="num">${anyPaid && c.paid ? money(c.paid, cur) : '–'}</td>`)}<td class="num">${anyPaid ? money(s.paid_pp, cur) : '–'}</td></tr>
        <tr><th scope="row">Còn lại</th>${cols.map((c) => html`<td class="num">${anyPaid ? money(c.remaining, cur) : '–'}</td>`)}<td class="num">${anyPaid ? money(s.remaining_pp, cur) : '–'}</td></tr>
        ${view === 'currency' ? html`<tr><th scope="row">Nội tệ</th>${cols.map((c) => html`<td class="num faint">${c.key !== cur && c.local ? money(c.local, c.key) : '–'}</td>`)}<td></td></tr>` : ''}
      </tbody></table></div>
      <p class="tiny faint">${s.fx.map((f) => `1 ${f.currency} = ${money(f.rate_to_base, cur)}`).join(' · ')}${s.fx.length ? ' · ' : ''}${plural(s.pax, 'người đi')} · bấm vào một cột để lọc Lịch trình</p>`
    : html`<p class="small">Chưa có giá nào. Hãy thêm giá cho các mục trong lịch trình, chỗ ở, chuẩn bị hoặc mua trước.</p>`}`;
}

/** Phone "More" sheet (AC-FR-2): Changes, Trip settings, who you are, account, theme (3-way), all trips. */
function moreSheet(page, redraw) {
  import('./core/ui.js').then(({ openModal }) => {
    const { trip, me, latest_version: ver } = state.view;
    const THEMES = [['auto', THEME_LABEL.auto, 'auto'], ['light', THEME_LABEL.light, 'sun'], ['dark', THEME_LABEL.dark, 'moon']];
    const themeSeg = () => html`<div class="seg more-theme" role="group" aria-label="Giao diện">${THEMES.map(([v, l, ic]) => html`<button type="button" data-set-theme="${v}" aria-pressed="${getTheme() === v}">${icon(ic)}${l}</button>`)}</div>`;
    const link = (href, ic, label, sub = '', active = false) => html`<a class="more-item ${active ? 'active' : ''}" href="${href}" ${active ? html`aria-current="page"` : ''}>${icon(ic)}<span class="more-label">${label}${sub ? html`<span class="tiny faint">${sub}</span>` : ''}</span>${icon('chevron', 'more-chev')}</a>`;
    openModal({
      title: 'Thêm',
      className: 'more-sheet',
      body: html`<nav class="more-list" aria-label="Thêm">
          ${link(`/app/t/${trip.id}/changes`, 'undo', 'Thay đổi', ver ? `Mới nhất ${ver.label}` : 'Kế hoạch đã thay đổi gì', page === 'changes')}
          ${link(`/app/t/${trip.id}/settings`, 'user', 'Cài đặt chuyến đi', 'Ngày, người đi, lời mời, tỷ giá', page === 'settings')}
          ${link(`/app/t/${trip.id}/settings#you`, 'user', me ? `Bạn là ${me.name}` : 'Chọn bạn là ai', me ? 'Trong chuyến đi này' : 'Cần một tên để ghi góp ý và đánh dấu của bạn')}
          ${link('/app/account', 'logout', 'Tài khoản', state.user ? state.user.email || state.user.name || '' : '')}
          ${link('/app/', 'back', 'Tất cả chuyến đi')}
        </nav>
        <div class="more-row"><span class="small muted">Giao diện</span><span class="more-theme-wrap">${themeSeg()}</span></div>`,
      onMount: (el, close) => {
        el.querySelectorAll('a').forEach((a) => a.addEventListener('click', close));
        el.querySelector('.more-theme-wrap').addEventListener('click', (e) => {
          const b = e.target.closest('[data-set-theme]');
          if (!b) return;
          for (let i = 0; i < 3 && getTheme() !== b.dataset.setTheme; i++) cycleTheme();
          render(el.querySelector('.more-theme-wrap'), themeSeg());
          redraw && redraw();
        });
      },
    });
  });
}

/** First visit of a trip without a claimed person: ask "You are …?" once per session. */
function askWhoYouAre() {
  const v = state.view;
  const free = v.people.filter((p) => !p.user_id);
  const key = 'tp-asked-' + v.trip.id;
  let asked = false;
  try { asked = sessionStorage.getItem(key) === '1'; sessionStorage.setItem(key, '1'); } catch { /* private mode */ }
  if (v.me || !free.length || asked) return;
  Promise.all([import('./core/ui.js'), import('./core/api.js'), import('./core/store.js')]).then(([{ openModal, toast }, { api }, { syncNow }]) => {
    openModal({
      title: 'Bạn là…',
      body: html`<p class="small muted">Chọn tên của bạn trong chuyến đi này. Góp ý, đánh dấu và khoản chi của bạn sẽ được ghi dưới tên này. Bạn có thể đổi sau trong Cài đặt.</p>
        <div class="row gap wrap-row" style="margin-top:12px">${free.map((p) => html`<button type="button" class="btn" data-pick="${p.id}"><span class="dot pc-${p.color}"></span>${p.name}</button>`)}</div>`,
      onMount: (el, close) => el.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', async () => {
        try { await api.post(`/trips/${v.trip.id}/people/${b.dataset.pick}/claim`); close(); await syncNow(); toast('Đã lưu: đây là bạn', { kind: 'ok' }); } catch (e) { toast(e.message, { kind: 'error' }); }
      })),
    });
  });
}
