// Trip frame: sticky page bar (tabs, "You: …", theme), trip header (title, version, route, dates,
// travellers, total per person + breakdown, days, checklist open, nights by city) and the page body.
// Pages render into the returned <main>. Re-renders itself on store 'trip' events.
import { html, render } from './core/html.js';
import { state, on, isOwner } from './core/store.js';
import { icon } from './core/ui.js';
import { money, dateLong, dateRange, plural, ago } from './core/format.js';
import { cycleTheme, getTheme } from './core/theme.js';

export const PAGES = [
  { id: 'timeline', label: 'Timeline', icon: 'list', load: () => import('./views/timeline.js') },
  { id: 'stays', label: 'Stays', icon: 'bed', load: () => import('./views/stays.js') },
  { id: 'money', label: 'Money', icon: 'money', load: () => import('./views/money.js') },
  { id: 'board', label: 'Board', icon: 'drag', load: () => import('./views/board.js') },
  { id: 'checklist', label: 'Checklist', icon: 'check', load: () => import('./views/checklist.js') },
  { id: 'purchases', label: 'Purchases', icon: 'receipt', load: () => import('./views/purchases.js') },
  { id: 'changes', label: 'Changes', icon: 'undo', load: () => import('./views/changes.js') },
  { id: 'settings', label: 'Settings', icon: 'user', load: () => import('./views/settings.js') },
];
const MOBILE_NAV = ['timeline', 'stays', 'money', 'checklist', 'settings'];
const TYPE_LABEL = { flight: 'Flight', hotel: 'Hotel', transport: 'Transport', tour: 'Tour', activity: 'Activity', resto: 'Restaurant', other: 'Shopping & other', visa: 'Visa', prep: 'Preparation' };
const VIEW_KEY = 'tp-breakdown-view';
/** At-a-glance planned figures: VND rounds UP to the next 5,000 (as the reference); exact amounts stay in Money/Paid. */
const glance = (v, cur) => (cur === 'VND' && v > 0 ? Math.ceil(v / 5000) * 5000 : v);

let unsub = null;
let breakdownOpen = false;
let activeCol = null;      // breakdown column used as a page filter: { view, key }
let ticker = null;         // refreshes relative times every minute
let observer = null;       // slides the trip title into the page bar once the hero scrolled away

export function mountFrame(root, page) {
  if (unsub) unsub();
  breakdownOpen = false;
  activeCol = null;
  if (ticker) clearInterval(ticker);
  if (observer) observer.disconnect();
  render(root, html`<div class="frame"><div class="frame-bar"></div><header class="hero"></header><main id="main" class="frame-main" tabindex="-1"></main><nav class="bottom-nav" aria-label="Trip pages"></nav></div>`);
  const draw = () => drawFrame(root, page);
  draw();
  unsub = on((type) => { if (type === 'trip') draw(); });
  ticker = setInterval(() => root.querySelectorAll('[data-ago]').forEach((e) => { e.textContent = ago(e.dataset.ago); }), 60000);
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([e]) => root.querySelector('.frame-bar')?.classList.toggle('scrolled', !e.isIntersecting), { rootMargin: '-50px 0px 0px 0px' });
    observer.observe(root.querySelector('.hero'));
  }
  askWhoYouAre();
  return root.querySelector('.frame-main');
}

function drawFrame(root, page) {
  const { trip, me, latest_version: ver, role } = state.view;
  const s = state.summary;
  const cur = trip.base_currency;
  const theme = getTheme();

  render(root.querySelector('.frame-bar'), html`
    <a class="bar-home icon-btn" href="/app/" title="All trips" aria-label="All trips">${icon('back')}</a>
    <span class="bar-trip" aria-hidden="true">${trip.flag || ''} <b>${trip.title}</b>${ver ? html` <span class="ver-pill">${ver.label}</span>` : ''}</span>
    <nav class="tabs" aria-label="Trip pages">${PAGES.map((p) => html`
      <a class="tab ${p.id === page ? 'active' : ''}" href="/app/t/${trip.id}/${p.id}" ${p.id === page ? html`aria-current="page"` : ''}>${icon(p.icon)}<span>${p.label}</span></a>`)}
    </nav>
    <div class="bar-right">
      <a class="pill" href="/app/t/${trip.id}/settings#you" title="${me ? `You are ${me.name} in this trip` : 'Pick who you are'}">
        <span class="dot pc-${me ? (state.view.people.find((p) => p.id === me.person_id) || {}).color : 0}"></span>You: <b>${me ? me.name : '—'}</b></a>
      <button type="button" class="pill" data-theme-btn title="Theme: ${theme} (click to change)">${icon(theme === 'dark' ? 'moon' : theme === 'light' ? 'sun' : 'auto')}<span>${theme[0].toUpperCase() + theme.slice(1)}</span></button>
    </div>`);

  const days = s ? s.days : 0;
  const route = (trip.subtitle || '').split(' · ').filter(Boolean);
  render(root.querySelector('.hero'), html`
    <div class="hero-in">
      <div class="hero-main">
        <div class="hero-title-row">
          <h1 class="hero-title">${trip.flag ? html`<span class="flag">${trip.flag}</span> ` : ''}${trip.title}</h1>
          ${ver ? html`<button type="button" class="ver-pill" data-ver aria-expanded="false">${ver.label}</button><span class="hero-ago" data-ago="${ver.created_at}">${ago(ver.created_at)}</span>`
            : html`<span class="hero-ago">updated <span data-ago="${trip.updated_at}">${ago(trip.updated_at)}</span></span>`}
          <span class="chip chip-soft role-chip">${role}</span>
        </div>
        ${route.length ? html`<p class="hero-route">${route.map((r, i) => html`${i ? html`<span class="sep">·</span>` : ''}<span>${r}</span>`)}</p>` : ''}
        <p class="hero-facts">
          ${trip.start_date ? html`<span>${icon('clock')} ${dateLong(trip.start_date)} → ${dateLong(trip.end_date)}</span>` : html`<span>${icon('clock')} Dates not set</span>`}
          <span>${icon('user')} ${plural(trip.pax, 'traveller')}</span>
          <span class="faint-hero">Every price is per person</span>
        </p>
        <div class="ver-pop" hidden></div>
      </div>
      <div class="hero-nums">
        <div class="num-block"><span class="num-label">Total per person</span>
          <button type="button" class="num-btn" data-breakdown aria-expanded="${breakdownOpen}" aria-controls="breakdown">${s ? money(glance(s.total_pp, cur), cur) : '—'} ${icon('chevron')}</button></div>
        <div class="num-block"><span class="num-label">Days</span><span class="num-val">${days || '—'}</span></div>
        ${s && s.checklist_open ? html`<a class="num-block num-link" href="/app/t/${trip.id}/checklist"><span class="num-label">Checklist</span><span class="num-val">${s.checklist_open} <small>open</small></span></a>` : ''}
      </div>
    </div>
    ${s ? nightsStrip(s, trip) : ''}
    <section id="breakdown" class="breakdown" ${breakdownOpen ? '' : 'hidden'}>${s ? breakdown(s, cur) : ''}</section>`);

  const nav = root.querySelector('.bottom-nav');
  render(nav, html`${PAGES.filter((p) => MOBILE_NAV.includes(p.id)).map((p) => html`<a class="bn ${p.id === page ? 'active' : ''}" href="/app/t/${trip.id}/${p.id}">${icon(p.icon)}<span>${p.label}</span></a>`)}
    <button type="button" class="bn" data-more>${icon('more')}<span>More</span></button>`);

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
      if (open) render(pop, html`<div class="small faint">Published ${dateLong(ver.created_at.slice(0, 10))} · ${ago(ver.created_at)}</div>
        <p>${ver.summary || 'No summary.'}</p><a href="/app/t/${trip.id}/changes">${ver.label} · What changed →</a>`);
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
  nav.querySelector('[data-more]').onclick = () => moreSheet(page);
  if (isOwner()) root.classList.add('is-owner');
}

function nightsStrip(s, trip) {
  const n = s.nights;
  if (!n || !n.total) return '';
  const runs = (dates) => compressDates(dates);
  return html`<div class="nights" aria-label="Nights by city">
    <div class="nights-head"><span class="num-label">Nights by city</span><b>${plural(n.total, 'night')}</b><span class="small">in ${plural(n.places, 'place')}</span></div>
    ${n.entries.map((e) => html`<a class="night" href="/app/t/${trip.id}/stays#section-${e.section_id}"><span class="night-city">${e.flag ? html`${e.flag} ` : ''}<b>${e.city}</b> ${plural(e.nights, 'night')}</span><span class="night-name">${e.name}</span><span class="night-dates">${runs(e.dates)}</span></a>`)}
    ${n.air.length ? html`<div class="night"><span class="night-city">✈ <b>In the air</b> ${plural(n.air.length, 'night')}</span><span class="night-dates">${runs(n.air)}</span></div>` : ''}
    ${n.none.length ? html`<div class="night night-gap"><span class="night-city"><b>No stay picked</b> ${plural(n.none.length, 'night')}</span><span class="night-dates">${runs(n.none)}</span></div>` : ''}
  </div>`;
}

/** ["2027-01-01","2027-01-02","2027-01-05"] → "1–2, 5 January" */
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
    <div class="bd-tabs seg" role="group" aria-label="Breakdown view">${[['type', 'By type'], ['currency', 'By currency'], ['country', 'By country'], ['city', 'By city']].map(([v, l]) => html`<button type="button" data-view="${v}" aria-pressed="${view === v}">${l}</button>`)}</div>
    ${cols.length ? html`<div class="bd-scroll"><table class="table bd-table">
      <thead><tr><th></th>${cols.map((c) => html`<th class="num"><button type="button" class="btn-link" data-view="${view}" data-col="${c.key}" aria-pressed="${!!activeCol && activeCol.view === view && activeCol.key === c.key}">${label(c.key)}</button></th>`)}<th class="num"><button type="button" class="btn-link" data-view="${view}" data-col="">Total</button></th></tr></thead>
      <tbody>
        <tr><th scope="row">Planned</th>${cols.map((c) => html`<td class="num heat" style="${heat(c.planned)}">${c.planned ? money(glance(c.planned, cur), cur) : '–'}</td>`)}<td class="num"><b>${money(glance(s.total_pp, cur), cur)}</b></td></tr>
        <tr><th scope="row">Paid</th>${cols.map((c) => html`<td class="num">${anyPaid && c.paid ? money(c.paid, cur) : '–'}</td>`)}<td class="num">${anyPaid ? money(s.paid_pp, cur) : '–'}</td></tr>
        <tr><th scope="row">Remaining</th>${cols.map((c) => html`<td class="num">${anyPaid ? money(c.remaining, cur) : '–'}</td>`)}<td class="num">${anyPaid ? money(s.remaining_pp, cur) : '–'}</td></tr>
        ${view === 'currency' ? html`<tr><th scope="row">Local</th>${cols.map((c) => html`<td class="num faint">${c.key !== cur && c.local ? money(c.local, c.key) : '–'}</td>`)}<td></td></tr>` : ''}
      </tbody></table></div>
      <p class="tiny faint">${s.fx.map((f) => `1 ${f.currency} = ${money(f.rate_to_base, cur)}`).join(' · ')}${s.fx.length ? ' · ' : ''}${plural(s.pax, 'traveller')} · click a column to filter the Timeline</p>`
    : html`<p class="small">Nothing priced yet. Add prices to timeline items, stays, checklist or purchases.</p>`}`;
}

function moreSheet(page) {
  import('./core/ui.js').then(({ openModal }) => {
    const { trip } = state.view;
    openModal({
      title: trip.title,
      body: html`<nav class="more-list">${PAGES.filter((p) => !MOBILE_NAV.includes(p.id)).map((p) => html`<a class="btn btn-block" href="/app/t/${trip.id}/${p.id}" data-close>${icon(p.icon)}${p.label}</a>`)}
        <a class="btn btn-block" href="/app/" data-close>${icon('back')}All trips</a></nav>`,
      onMount: (el, close) => el.querySelectorAll('a').forEach((a) => a.addEventListener('click', close)),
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
      title: 'You are…',
      body: html`<p class="small muted">Pick your name in this trip. Your reviews, ticks and expenses are recorded under it. You can change it later in Settings.</p>
        <div class="row gap wrap-row" style="margin-top:12px">${free.map((p) => html`<button type="button" class="btn" data-pick="${p.id}"><span class="dot pc-${p.color}"></span>${p.name}</button>`)}</div>`,
      onMount: (el, close) => el.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', async () => {
        try { await api.post(`/trips/${v.trip.id}/people/${b.dataset.pick}/claim`); close(); await syncNow(); toast('Saved: this is you', { kind: 'ok' }); } catch (e) { toast(e.message, { kind: 'error' }); }
      })),
    });
  });
}
