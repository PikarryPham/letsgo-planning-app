// Today page logic (web/js/views/today.js): trip phase + countdown, which day is today / tomorrow,
// money spent on a date, the clock in a day's time zone. Pure functions, unit-tested in tests/unit/today.test.js.

const parse = (d) => Date.parse(String(d).slice(0, 10) + 'T00:00:00Z');
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const addDays = (d, n) => new Date(parse(d) + n * 864e5).toISOString().slice(0, 10);
const pad = (n) => String(n).padStart(2, '0');

/** YYYY-MM-DD of a Date on this device's clock. */
export const localDate = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

/**
 * Where the trip stands on `today`:
 *   { phase: 'none' }                                 no start date
 *   { phase: 'before', days }                         days until the start (≥ 1)
 *   { phase: 'during', dayNo, total }                 dayNo 1-based (total null without an end date)
 *   { phase: 'after', daysAgo }                       the end date (or start, if no end) is over
 */
export function tripPhase(trip, today) {
  if (!trip || !trip.start_date) return { phase: 'none' };
  const n = daysBetween(today, trip.start_date);
  if (n > 0) return { phase: 'before', days: n };
  const end = trip.end_date || trip.start_date;
  if (today > end) return { phase: 'after', daysAgo: daysBetween(end, today) };
  return { phase: 'during', dayNo: 1 - n, total: trip.end_date ? daysBetween(trip.start_date, trip.end_date) + 1 : null };
}

/**
 * The days Today shows: `current` = the day dated today (null if none); `next` = the day dated tomorrow, or —
 * before the trip — its first day (the preview of what comes); null otherwise. days = [{ id, date, … }] any order.
 */
export function pickDays(days, today) {
  const sorted = [...(days || [])].filter((d) => d && d.date).sort((a, b) => a.date.localeCompare(b.date));
  const current = sorted.find((d) => d.date === today) || null;
  const tomorrow = addDays(today, 1);
  let next = sorted.find((d) => d.date === tomorrow) || null;
  if (!current && !next && sorted.length && sorted[0].date > today) next = sorted[0];
  return { current, next, index: (d) => (d ? sorted.indexOf(d) : -1) };
}

/** Sum of base_amount of the (not deleted) expenses spent on `date`, and how many there are. */
export function spentOn(expenses, date) {
  let total = 0;
  let count = 0;
  for (const e of expenses || []) {
    if (!e || e.deleted_at || e.spent_on !== date) continue;
    const v = Number(e.base_amount);
    if (!Number.isFinite(v)) continue;
    total += v;
    count += 1;
  }
  return { total: Math.round(total * 100) / 100, count };
}

/**
 * "HH:MM" of `now` in a zone `tzOffset` minutes from UTC (days.tz_offset); null/undefined → this device's clock.
 */
export function clockIn(now, tzOffset) {
  if (tzOffset === null || tzOffset === undefined || !Number.isFinite(Number(tzOffset))) return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const t = new Date(now.getTime() + Number(tzOffset) * 60000);
  return `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
}

/** "UTC+9", "UTC−3:30", "UTC" for a minutes offset. */
export function utcText(tzOffset) {
  const m = Number(tzOffset);
  if (!m) return 'UTC';
  const a = Math.abs(m);
  return `UTC${m < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? `:${pad(a % 60)}` : ''}`;
}

/** Top-level items of a day sorted by start time (untimed rows keep their order, after the timed ones). */
export function dayAgenda(day) {
  const items = ((day && day.items) || []).filter((it) => !it.parent_id);
  const timed = items.filter((it) => it.time_start).sort((a, b) => a.time_start.localeCompare(b.time_start) || a.position - b.position);
  const rest = items.filter((it) => !it.time_start).sort((a, b) => a.position - b.position);
  return [...timed, ...rest];
}

/** Paid state of a plan row: 'paid' (paid_amount > 0), 'booked', 'free' (price 0), 'unpaid' (priced) or 'none'. */
export function payState(it) {
  if (it.paid_amount !== null && it.paid_amount !== undefined && Number(it.paid_amount) > 0) return 'paid';
  if (it.booked) return 'booked';
  if (it.price_pp === 0) return 'free';
  if (it.price_pp !== null && it.price_pp !== undefined) return 'unpaid';
  return 'none';
}
