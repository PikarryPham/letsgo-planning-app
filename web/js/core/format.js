// Formatting helpers (money, dates, nights) — Vietnamese UI (docs/features/specifications/vi-glossary.md → Formats).
// Pure functions, no Intl/ICU dependency (same output in every browser and in Node) — unit-tested in
// tests/unit/web-core.test.js.

const ZERO_DECIMALS = new Set(['VND', 'JPY', 'KRW', 'IDR', 'CLP', 'ISK', 'HUF', 'TWD']);
const SYMBOL = { VND: '₫', USD: '$', EUR: '€', JPY: '¥', CNY: '¥', RUB: '₽', GBP: '£', KRW: '₩', THB: '฿' };

/** At-a-glance planned figures: VND rounds UP to the next 5,000 (as the reference); exact amounts stay in Money/Paid. */
// Rounded to cents first so float noise (e.g. 4000000/3*3) never bumps a value to the next step — same as
// ceil5k() in server/domain/summary.js.
export const glance = (v, cur) => (cur === 'VND' && v > 0 ? Math.ceil(Math.round(v * 100) / 100 / 5000) * 5000 : v);

/**
 * vi-VN number: "." groups thousands, "," is the decimal mark. num(22735000) → "22.735.000", num(1.5, 0, 2) → "1,5".
 * minDigits/maxDigits = fraction digits (like toLocaleString's minimum/maximumFractionDigits).
 */
export function num(value, minDigits = 0, maxDigits = 0) {
  const v = Math.abs(+value);
  let [int, frac = ''] = v.toFixed(maxDigits).split('.');
  frac = frac.replace(/0+$/, '');
  while (frac.length < minDigits) frac += '0';
  int = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (+value < 0 ? '-' : '') + int + (frac ? ',' + frac : '');
}

/**
 * money(v, cur, { sign, compact, glance }) → "22.735.000 ₫", "1,4 tr ₫" (compact ≥ 1 000 000), "12,50 $", "1.500 ¥", "90 TRY".
 * glance: true formats a planned figure rounded with glance().
 */
export function money(amount, cur = 'VND', { sign = false, compact = false, glance: g = false } = {}) {
  if (amount === null || amount === undefined || Number.isNaN(+amount)) return '—';
  const n = g ? glance(+amount, cur) : +amount;
  const digits = ZERO_DECIMALS.has(cur) ? 0 : 2;
  let body;
  if (compact && Math.abs(n) >= 1e6) body = num(Math.abs(n) / 1e6, 0, 1) + ' tr';
  else body = num(Math.abs(n), digits === 0 || Number.isInteger(n) ? 0 : 2, digits);
  const s = `${body} ${SYMBOL[cur] || cur}`;
  return (n < 0 ? '−' : sign && n > 0 ? '+' : '') + s;
}

const WD = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const WD_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const parse = (d) => new Date(String(d).slice(0, 10) + 'T00:00:00Z');
const dm = (x) => `${x.getUTCDate()}/${x.getUTCMonth() + 1}`;

/** "Thứ Hai" … "Chủ Nhật" (full weekday). */
export const dayName = (d) => (d ? WD[parse(d).getUTCDay()] : '');
/** "T2" … "T7", "CN" — for narrow chips/axes. */
export const dayShort = (d) => (d ? WD_SHORT[parse(d).getUTCDay()] : '');
/** "31 tháng 12, 2026" (no weekday — callers often put dayName() in front). */
export function dateLong(d) { if (!d) return ''; const x = parse(d); return `${x.getUTCDate()} tháng ${x.getUTCMonth() + 1}, ${x.getUTCFullYear()}`; }
/** "Thứ Năm, 31 tháng 12, 2026" */
export const dateFull = (d) => (d ? `${dayName(d)}, ${dateLong(d)}` : '');
/** "31/12" */
export function dateShort(d) { if (!d) return ''; return dm(parse(d)); }
/** "tháng 12" (month name, e.g. for axis labels). */
export const monthName = (d) => (d ? `tháng ${parse(d).getUTCMonth() + 1}` : '');

/** "1–7/11/2027", "31/10–2/11/2027", "31/12/2026–2/1/2027", one day "1/11/2027". */
export function dateRange(a, b) {
  if (!a) return '';
  const x = parse(a);
  if (!b || a === b) return `${dm(x)}/${x.getUTCFullYear()}`;
  const y = parse(b);
  const yy = y.getUTCFullYear();
  if (x.getUTCFullYear() !== yy) return `${dm(x)}/${x.getUTCFullYear()}–${dm(y)}/${yy}`;
  if (x.getUTCMonth() === y.getUTCMonth()) return `${x.getUTCDate()}–${dm(y)}/${yy}`;
  return `${dm(x)}–${dm(y)}/${yy}`;
}

export const addDays = (d, n) => { const x = parse(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);

// English nouns some callers still pass → Vietnamese, so `plural(3, 'night')` renders "3 đêm" during the migration.
const VI_NOUN = {
  night: 'đêm', day: 'ngày', place: 'nơi', traveller: 'người đi', traveler: 'người đi', person: 'người', people: 'người',
  row: 'dòng', 'free row': 'dòng miễn phí', leg: 'chặng', task: 'việc', item: 'mục', 'optional item': 'mục tùy chọn',
  note: 'ghi chú', alternative: 'phương án khác', change: 'thay đổi', member: 'thành viên', expense: 'khoản chi',
  review: 'góp ý', option: 'phương án', stay: 'chỗ ở', hotel: 'khách sạn', flight: 'chuyến bay', version: 'phiên bản',
  payment: 'khoản thanh toán', use: 'lượt dùng', hour: 'giờ', minute: 'phút', week: 'tuần',
};

/**
 * Count + noun. Vietnamese has no plural form, so this is always "<n> <word>": plural(3, 'đêm') → "3 đêm".
 * Contract: pass the Vietnamese word (the 3rd argument is ignored; kept for old call sites). English nouns listed in
 * VI_NOUN are translated as a fallback (plural(2, 'night') → "2 đêm"); unknown words are printed as given.
 */
export const plural = (n, word) => `${n} ${VI_NOUN[word] || word}`;

/** Relative time: "vừa xong", "5 phút trước", "3 giờ trước", "hôm qua", "2 ngày trước". */
export function ago(iso) {
  if (!iso) return '';
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return 'vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'hôm qua' : `${d} ngày trước`;
}

export const todayISO = () => new Date().toISOString().slice(0, 10);
