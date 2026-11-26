// App entry: theme, router, auth gate, trip frame + page views.
import { html, render } from './core/html.js';
import { state, loadUser, loadTrip, watchTrip, stopWatching, on, syncNow } from './core/store.js';
import { toast, confirmDialog } from './core/ui.js';
import { api, outbox } from './core/api.js';
import { OUTBOX_KEY } from './core/outbox.js';
import { initTheme } from './core/theme.js';
import { mountFrame, PAGES, TODAY_HASH, todayDay } from './frame.js';

initTheme();
const root = document.getElementById('app');
let current = null; // { unmount, refresh }

// Routes (all under /app):  /  /login  /register  /join?code=  /account  /t/:tripId/:page
const ROUTES = [
  [/^\/?$/, () => import('./views/trips.js')],
  [/^\/login$/, () => import('./views/auth.js'), { mode: 'login', public: true }],
  [/^\/register$/, () => import('./views/auth.js'), { mode: 'register', public: true }],
  [/^\/join$/, () => import('./views/join.js')],
  [/^\/account$/, () => import('./views/account.js')],
];

export function navigate(path, { replace = false } = {}) {
  const url = path.startsWith('/app') ? path : '/app' + (path.startsWith('/') ? path : '/' + path);
  if (replace) history.replaceState({}, '', url); else history.pushState({}, '', url);
  route();
}
window.tpNavigate = navigate;

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="/app"]');
  if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  navigate(a.getAttribute('href'));
});
window.addEventListener('popstate', route);
window.addEventListener('tp:signed-out', () => {
  const uid = (state.user && state.user.id) || outbox.user;
  state.user = null;
  outbox.setUser(null);
  navigate('/login?next=' + encodeURIComponent(location.pathname + location.search), { replace: true });
  askAboutPending(uid);
});

// ---- offline write queue (outbox): flush on load, on 'online', after any successful request (api.js) ----
/** The session ended with writes still queued: they can only be sent by the same user. Ask once. */
let askingPending = false;
async function askAboutPending(uid) {
  const n = uid ? outbox.count({ userId: uid }) : 0;
  if (!n || askingPending) return;
  askingPending = true;
  const what = n === 1 ? '1 change made on this device was' : `${n} changes made on this device were`;
  const discard = await confirmDialog(`You were signed out. ${what} not sent yet and will be lost unless you sign in again as the same person. Discard them now?`, { okLabel: 'Discard them', danger: true });
  if (discard) outbox.clear(uid);
  askingPending = false;
}

/** Keep the outbox on the signed-in user; send what waits once the user is known. */
function syncOutboxUser() {
  const id = state.user ? state.user.id : null;
  const changed = outbox.user !== id;
  outbox.setUser(id);
  if (id && (changed || !syncOutboxUser.started)) { syncOutboxUser.started = true; if (outbox.count()) outbox.flush(); }
}

window.addEventListener('online', () => { if (outbox.user && outbox.count()) outbox.flush(); });
window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith(OUTBOX_KEY)) outbox.notify(); });
outbox.on((ev) => {
  if (ev.type === 'dropped') {
    toast(`Not saved: ${ev.message}${ev.entry.label ? ` (${ev.entry.label})` : ''}`, { kind: 'error', timeout: 9000 });
  } else if (ev.type === 'flushed' && (ev.sent || ev.dropped)) {
    if (state.trip && state.user) syncNow().catch(() => { /* next poll retries */ });
    if (ev.sent && !ev.left) toast(ev.sent === 1 ? 'The change made offline was sent' : `${ev.sent} changes made offline were sent`, { kind: 'ok' });
  }
});

on((type) => { if (type === 'changed' && current && current.refresh) current.refresh(); });

async function teardown() {
  if (current && current.unmount) { try { current.unmount(); } catch { /* ignore */ } }
  current = null;
}

async function route() {
  const path = location.pathname.replace(/^\/app/, '') || '/';
  const query = new URLSearchParams(location.search);
  await teardown();
  if (state.user === null && !route.checked) { await loadUser().catch(() => null); route.checked = true; }
  syncOutboxUser();

  const trip = /^\/t\/([A-Za-z0-9_-]+)(?:\/([a-z]+))?\/?$/.exec(path);
  if (trip) {
    if (!state.user) return navigate('/login?next=' + encodeURIComponent(location.pathname), { replace: true });
    const [, tripId, page = 'timeline'] = trip;
    if (!PAGES.some((p) => p.id === page)) return navigate(`/t/${tripId}/timeline`, { replace: true });
    return showTrip(tripId, page, query);
  }
  stopWatching();
  document.body.classList.remove('in-trip');
  for (const [re, load, opts = {}] of ROUTES) {
    if (!re.test(path)) continue;
    if (!opts.public && !state.user) return navigate('/login?next=' + encodeURIComponent(location.pathname + location.search), { replace: true });
    if (opts.public && state.user && !query.get('next')) return navigate('/', { replace: true });
    const mod = await load();
    render(root, html`<div class="page-shell"></div>`);
    current = (await mod.mount(root.firstElementChild, { query, ...opts, navigate })) || null;
    document.title = mod.title ? `${mod.title} · Travel Plan` : 'Travel Plan';
    return;
  }
  render(root, html`<div class="empty center"><h1>Page not found</h1><p><a href="/app/">Back to your trips</a></p></div>`);
}

async function showTrip(tripId, page, query) {
  try {
    if (!state.trip || state.trip.id !== tripId) await loadTrip(tripId);
  } catch (e) {
    if (e.status === 404) { render(root, html`<div class="empty center"><h1>Trip not found</h1><p>It may have been deleted, or you are not a member. <a href="/app/">Your trips</a></p></div>`); return; }
    toast(e.message, { kind: 'error' });
    return;
  }
  document.body.classList.add('in-trip');
  const body = mountFrame(root, page);
  watchTrip(tripId);
  const def = PAGES.find((p) => p.id === page);
  const mod = await def.load();
  current = (await mod.mount(body, { query, navigate, tripId })) || null;
  document.title = `${def.label} · ${state.trip.title}`;
  window.scrollTo(0, 0);
  if (page === 'timeline' && location.hash === TODAY_HASH) scrollToToday(tripId, body);
}

/** Phone "Today" (AC-FR-2): scroll the Timeline to today's day (rule: frame.js todayDay()) under the sticky chrome. */
async function scrollToToday(tripId, body) {
  let days;
  try { days = (await api.get(`/trips/${tripId}/timeline`)).days; } catch { return; }
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const day = todayDay(days, today);
  if (!day) return;
  for (let i = 0; i < 30 && body.isConnected; i++) { // the Timeline may still be drawing
    const sec = body.querySelector(`[data-day="${CSS.escape(day.id)}"]`);
    if (sec) {
      const frame = body.closest('.frame');
      const tools = body.querySelector('.tools');
      const top = (parseFloat(frame ? getComputedStyle(frame).getPropertyValue('--bar-h') : '') || 52) + (tools ? tools.offsetHeight : 0);
      window.scrollTo({ top: Math.max(0, sec.getBoundingClientRect().top + window.scrollY - top - 8) });
      return;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
}

route();
