// Formatting helpers (money, dates, nights). Pure functions — unit-tested in tests/unit/format.test.js.

const ZERO_DECIMALS = new Set(['VND', 'JPY', 'KRW', 'IDR', 'CLP', 'ISK', 'HUF', 'TWD']);
const SYMBOL = { VND: '₫', USD: '$', EUR: '€', JPY: '¥', CNY: '¥', RUB: '₽', GBP: '£', KRW: '₩', THB: '฿' };

/** At-a-glance planned figures: VND rounds UP to the next 5,000 (as the reference); exact amounts stay in Money/Paid. */
// Rounded to cents first so float noise (e.g. 4000000/3*3) never bumps a value to the next step — same as
// ceil5k() in server/domain/summary.js.
export const glance = (v, cur) => (cur === 'VND' && v > 0 ? Math.ceil(Math.round(v * 100) / 100 / 5000) * 5000 : v);

/** money(v, cur, { glance: true }) formats a planned figure rounded with glance(). */
export function money(amount, cur = 'VND', { sign = false, compact = false, glance: g = false } = {}) {
  if (amount === null || amount === undefined || Number.isNaN(+amount)) return '—';
  const n = g ? glance(+amount, cur) : +amount;
  const digits = ZERO_DECIMALS.has(cur) ? 0 : 2;
  let body;
  if (compact && Math.abs(n) >= 1e6) body = (Math.abs(n) / 1e6).toLocaleString('en-US', { maximumFractionDigits: 1 }) + 'M';
  else body = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits === 0 ? 0 : (Number.isInteger(n) ? 0 : 2), maximumFractionDigits: digits });
  const sym = SYMBOL[cur];
  const s = cur === 'VND' ? `${body} ₫` : sym ? `${sym}${body}` : `${body} ${cur}`;
  return (n < 0 ? '−' : sign && n > 0 ? '+' : '') + s;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const parse = (d) => new Date(d + 'T00:00:00Z');

export const dayName = (d) => (d ? WD[parse(d).getUTCDay()] : '');
export function dateLong(d) { if (!d) return ''; const x = parse(d); return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`; }
export function dateShort(d) { if (!d) return ''; const x = parse(d); return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()].slice(0, 3)}`; }

/** "1–4 January", "31 December – 2 January" */
export function dateRange(a, b) {
  if (!a) return '';
  if (!b || a === b) return `${parse(a).getUTCDate()} ${MONTHS[parse(a).getUTCMonth()]}`;
  const x = parse(a); const y = parse(b);
  if (x.getUTCMonth() === y.getUTCMonth() && x.getUTCFullYear() === y.getUTCFullYear()) return `${x.getUTCDate()}–${y.getUTCDate()} ${MONTHS[y.getUTCMonth()]}`;
  return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]} – ${y.getUTCDate()} ${MONTHS[y.getUTCMonth()]}`;
}

export const addDays = (d, n) => { const x = parse(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function ago(iso) {
  if (!iso) return '';
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export const todayISO = () => new Date().toISOString().slice(0, 10);
