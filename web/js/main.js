// App entry: theme, router, auth gate, trip frame + page views.
import { html, render } from './core/html.js';
import { state, loadUser, loadTrip, watchTrip, stopWatching, on } from './core/store.js';
import { toast } from './core/ui.js';
import { initTheme } from './core/theme.js';
import { mountFrame, PAGES } from './frame.js';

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
window.addEventListener('tp:signed-out', () => { state.user = null; navigate('/login?next=' + encodeURIComponent(location.pathname + location.search), { replace: true }); });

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
}

route();
