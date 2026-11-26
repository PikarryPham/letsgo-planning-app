// Theme: auto (system) → light → dark, persisted per browser.
const KEY = 'tp-theme';
const ORDER = ['auto', 'light', 'dark'];

export function getTheme() { try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; } }
function apply(t) {
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
}
export function initTheme() { apply(getTheme()); }
export function cycleTheme() {
  const next = ORDER[(ORDER.indexOf(getTheme()) + 1) % ORDER.length];
  try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
  apply(next);
  return next;
}
