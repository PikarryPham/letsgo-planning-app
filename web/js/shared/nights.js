// Stay nights for the Board Stay column and the Timeline check-in card / "Night k of n" markers. PURE: unit-tested in
// tests/unit/board.test.js. Input = the Stays read API shape (GET /stays → sections[].options[], status 'chosen').
//
// A run = one chosen stay option over its section's nights (check_in ≤ night < check_out). Money follows the summary
// rule (server/domain/summary.js): per person = price_total / pax. The stay total sits on the check-in card; a night
// marker carries no price on check-in day and the per-night share on later nights (reference §2.4).

import { glance } from '../core/format.js';

const DAY = 864e5;
const nightsCount = (a, b) => Math.max(0, Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY));

/** The chosen stay for the night of `date` (check_in ≤ date < check_out), or null. */
export function stayForNight(sections, date) {
  for (const s of sections || []) {
    if (!s.check_in || !s.check_out || !(s.check_in <= date && date < s.check_out)) continue;
    const o = (s.options || []).find((x) => x.status === 'chosen');
    if (o) return { key: o.id, name: o.name, city: s.city, flag: s.flag, section: s.id, booked: !!o.booked, option: o, sectionRow: s };
  }
  return null;
}

/** Every chosen stay as a run of nights, in check-in order. */
export function stayRuns(sections, pax = 1) {
  const out = [];
  const p = Math.max(1, Number(pax) || 1);
  for (const s of sections || []) {
    if (!s.check_in || !s.check_out || s.check_out <= s.check_in) continue;
    const o = (s.options || []).find((x) => x.status === 'chosen');
    if (!o) continue;
    const n = nightsCount(s.check_in, s.check_out);
    const total = o.price_total === null || o.price_total === undefined ? null : Number(o.price_total) / p;
    out.push({
      key: o.id, section: s.id, name: o.name, city: s.city, flag: s.flag, checkIn: s.check_in, checkOut: s.check_out,
      nights: n, totalPP: total, nightPP: total === null || !n ? null : total / n, booked: !!o.booked,
      checkInTime: o.check_in_time || '', checkOutTime: o.check_out_time || '', option: o,
    });
  }
  return out.sort((a, b) => (a.checkIn < b.checkIn ? -1 : a.checkIn > b.checkIn ? 1 : 0));
}

/**
 * What the Timeline shows for a date:
 *   checkIn → the run checking in that day (the card carrying the stay total), or null
 *   night   → { run, k, n, price, checkOut } for the night of that date; price is null on check-in day; on the last
 *             night (k = n) `checkOut` is the option's check-out time (default 12:00), else null
 */
export function stayMarkers(runs, date) {
  const checkIn = (runs || []).find((r) => r.checkIn === date) || null;
  const run = (runs || []).find((r) => r.checkIn <= date && date < r.checkOut) || null;
  if (!run) return { checkIn, night: null };
  const k = nightsCount(run.checkIn, date) + 1;
  return { checkIn, night: { run, k, n: run.nights, price: k === 1 ? null : run.nightPP, checkOut: k === run.nights ? run.checkOutTime || '12:00' : null } };
}

/**
 * Σ price_total / pax of every chosen stay, dated or not — the summary's stay rule (Board Type total = that type + stays).
 * With `cur` = 'VND' each stay is rounded up to 5,000 first (the reference sums ceil5000 per row, like the header).
 */
export function staysTotal(sections, pax = 1, cur = null) {
  const p = Math.max(1, Number(pax) || 1);
  let t = 0;
  for (const s of sections || []) for (const o of s.options || []) if (o.status === 'chosen') t += glance(Math.round(((Number(o.price_total) || 0) / p) * 100) / 100, cur); // cents first, as the server
  return t;
}
