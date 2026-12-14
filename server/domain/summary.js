// Trip summary — ONE rule for the planned total per person, used by the header, the breakdown,
// the Board footer and the Changes cost deltas (the reference app had two different totals; we don't).
//
// total_pp = Σ counted timeline items price_pp            (agreed state: in / kept / picked alternative)
//          + Σ chosen stay options  price_total / pax
//          + Σ checklist items      price (in_total)      (preparation, per person)
//          + Σ purchases            amount / pax          (in_total && !optional)
// Paid     = items paid_amount (or price when booked) + booked chosen stays + checklist done&priced + purchases charged/pax (done)
//
// AC-FR-5 / AC-FR-24 per-row rounding: when the base currency is VND, every counted row's planned per-person amount is
// rounded UP to 5,000 *before* summing (Σ ceil5000(p), not ceil5000(Σ p)), exactly as the reference does. So the header
// total, the breakdown columns and their TOTAL all add up to the figures a person sees on each row. Paid stays exact
// (amounts really charged); Remaining = Planned (rounded rows) − Paid (exact). Other base currencies are not rounded.
'use strict';
const { computePlan } = require('../../web/js/shared/plan.js');

const KIND_COL = { flight: 'flight', transport: 'transport', hotel: 'hotel', resto: 'resto', sight: 'activity', activity: 'activity', tour: 'tour', shopping: 'other', visa: 'visa', rest: 'other', other: 'other' };
const PURCHASE_COL = { hotel: 'hotel', flight: 'flight', train: 'transport', tour: 'tour', ticket: 'activity', insurance: 'prep', esim: 'prep', cash: 'other', gear: 'other', other: 'other' };
const TYPE_COLUMNS = ['flight', 'hotel', 'transport', 'tour', 'activity', 'resto', 'other', 'visa', 'prep'];

async function loadAll(db, tripId) {
  const trip = await db.get('SELECT * FROM trips WHERE id = ?', tripId);
  const days = await db.all('SELECT * FROM days WHERE trip_id = ? ORDER BY date', tripId);
  const items = await db.all('SELECT * FROM items WHERE trip_id = ? ORDER BY position', tripId);
  const sections = await db.all('SELECT * FROM stay_sections WHERE trip_id = ? ORDER BY COALESCE(check_in, \'9999\'), position', tripId);
  const options = await db.all("SELECT * FROM stay_options WHERE trip_id = ? AND status = 'chosen' ORDER BY position", tripId);
  const checklist = await db.all('SELECT * FROM checklist_items WHERE trip_id = ?', tripId);
  const purchases = await db.all('SELECT * FROM purchases WHERE trip_id = ?', tripId);
  const feedback = await db.all('SELECT target_type, target_id, person_id, status, note, addressed_at FROM feedback WHERE trip_id = ?', tripId);
  const reviewers = (await db.all('SELECT id FROM trip_people WHERE trip_id = ? AND user_id IS NOT NULL', tripId)).map((r) => r.id);
  const fx = await db.all('SELECT currency, rate_to_base FROM fx_rates WHERE trip_id = ?', tripId);
  // Expenses linked to a plan row pay for it: they replace that row's "paid" figure (AC-MO-17).
  const linked = await db.all('SELECT link_type, link_id, SUM(base_amount) AS paid FROM expenses WHERE trip_id = ? AND deleted_at IS NULL AND link_id IS NOT NULL GROUP BY link_type, link_id', tripId);
  return { trip, days, items, sections, options, checklist, purchases, feedback, reviewers, fx, linked };
}

const n = (v) => (v === null || v === undefined || Number.isNaN(+v) ? 0 : +v);
/** Same rule as glance() in web/js/core/format.js: VND rounds UP to the next 5,000; other currencies unchanged. */
const ceil5k = (v, cur) => (cur === 'VND' && v > 0 ? Math.ceil(Math.round(v * 100) / 100 / 5000) * 5000 : v);

function compute(data) {
  const { trip, days, items, sections, options, checklist, purchases, feedback, reviewers, fx } = data;
  const pax = Math.max(1, trip.pax || 1);
  const glance = (v) => ceil5k(v, trip.base_currency);
  const linkedPaid = new Map((data.linked || []).map((l) => [`${l.link_type}|${l.link_id}`, n(l.paid) / pax]));
  const paidOr = (type, id, fallback) => (linkedPaid.has(`${type}|${id}`) ? linkedPaid.get(`${type}|${id}`) : fallback);
  const plan = computePlan({ items, feedback, reviewers });
  const dayById = new Map(days.map((d) => [d.id, d]));
  const home = { country: 'Ở nhà', city: 'Ở nhà' }; // breakdown column label (shown in the header)

  // Each line: { type, currency, country, city, planned, paid, local }
  const lines = [];
  for (const it of items) {
    const st = plan.get(it.id);
    const d = dayById.get(it.day_id) || {};
    const counted = st ? st.counted : !it.parent_id;
    const planned = counted ? glance(n(it.price_pp)) : 0;
    const booked = !!it.booked;
    const paid = paidOr('item', it.id, it.paid_amount !== null && it.paid_amount !== undefined ? n(it.paid_amount) : booked && counted ? n(it.price_pp) : 0);
    if (!planned && !paid) continue;
    lines.push({ type: KIND_COL[it.kind] || 'other', currency: it.est_currency || trip.base_currency, local: n(it.est_amount), country: d.place || '—', city: it.city || d.city || '—', planned, paid });
  }
  const sectionById = new Map(sections.map((s) => [s.id, s]));
  for (const o of options) {
    const s = sectionById.get(o.section_id) || {};
    const pp = n(o.price_total) / pax;
    lines.push({ type: 'hotel', currency: o.price_currency || trip.base_currency, local: n(o.price_local) / pax, country: s.flag || '—', city: s.city || '—', planned: glance(pp), paid: paidOr('stay_option', o.id, o.booked ? pp : 0) });
  }
  for (const c of checklist) {
    if (!c.in_total || c.price === null || c.price === undefined) continue;
    lines.push({ type: 'prep', currency: c.est_currency || trip.base_currency, local: n(c.est_amount), country: home.country, city: home.city, planned: glance(n(c.price)), paid: paidOr('checklist', c.id, c.done ? n(c.price) : 0) });
  }
  for (const p of purchases) {
    if (!p.in_total || p.optional || !(n(p.amount) > 0)) continue;
    const pp = n(p.amount) / Math.max(1, p.pax || 1);
    lines.push({ type: PURCHASE_COL[p.kind] || 'other', currency: trip.base_currency, local: 0, country: p.country || '—', city: '—', planned: glance(pp), paid: paidOr('purchase', p.id, p.done ? (n(p.charged) || n(p.amount)) / Math.max(1, p.pax || 1) : 0) });
  }

  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  const group = (key, order) => {
    const cols = new Map();
    for (const l of lines) {
      const k = l[key];
      if (!cols.has(k)) cols.set(k, { key: k, planned: 0, paid: 0, local: 0 });
      const c = cols.get(k);
      c.planned += l.planned; c.paid += l.paid; c.local += l.local;
    }
    let out = [...cols.values()];
    if (order) out.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    return out.map((c) => ({ ...c, planned: Math.round(c.planned), paid: Math.round(c.paid), remaining: Math.round(c.planned - c.paid), local: Math.round(c.local * 100) / 100 }));
  };
  const totalPlanned = Math.round(sum(lines, (l) => l.planned));
  const totalPaid = Math.round(sum(lines, (l) => l.paid));

  return {
    base_currency: trip.base_currency,
    pax,
    total_pp: totalPlanned,
    paid_pp: totalPaid,
    remaining_pp: totalPlanned - totalPaid,
    days: trip.start_date && trip.end_date ? Math.round((Date.parse(trip.end_date) - Date.parse(trip.start_date)) / 864e5) + 1 : days.length,
    breakdown: {
      type: group('type', TYPE_COLUMNS),
      currency: group('currency'),
      country: group('country'),
      city: group('city'),
    },
    nights: nights({ trip, days, items, sections, options, plan }),
    checklist_open: checklist.filter((c) => !c.done).length,
    fx,
  };
}

/** Nights by city: each night d (start ≤ d < end) → chosen stay covering it, else "in the air" (flight that day
 *  or a flight before 06:00 next day), else "no stay picked". Entries merge by stay name|city with date runs. */
function nights({ trip, days, items, sections, options, plan }) {
  if (!trip.start_date || !trip.end_date || trip.end_date <= trip.start_date) return { total: 0, places: 0, entries: [], air: [], none: [] };
  const flightsByDate = new Map();
  const dayDate = new Map(days.map((d) => [d.id, d.date]));
  for (const it of items) {
    if (it.kind !== 'flight' || it.parent_id) continue;
    const st = plan.get(it.id);
    if (st && !st.counted) continue;
    const date = dayDate.get(it.day_id);
    if (!date) continue;
    if (!flightsByDate.has(date)) flightsByDate.set(date, []);
    flightsByDate.get(date).push(it.time_start || '12:00');
  }
  const chosen = new Map();
  for (const o of options) if (!chosen.has(o.section_id)) chosen.set(o.section_id, o);
  const entries = new Map();
  const air = [];
  const none = [];
  for (let t = Date.parse(trip.start_date); t < Date.parse(trip.end_date); t += 864e5) {
    const d = new Date(t).toISOString().slice(0, 10);
    const next = new Date(t + 864e5).toISOString().slice(0, 10);
    const sec = sections.find((s) => s.check_in && s.check_out && s.check_in <= d && d < s.check_out && chosen.has(s.id));
    if (sec) {
      const o = chosen.get(sec.id);
      const key = `${o.name}|${sec.city}`;
      if (!entries.has(key)) entries.set(key, { name: o.name, city: sec.city, flag: sec.flag, section_id: sec.id, dates: [] });
      entries.get(key).dates.push(d);
    } else if (flightsByDate.has(d) || (flightsByDate.get(next) || []).some((tm) => tm < '06:00')) air.push(d);
    else none.push(d);
  }
  const list = [...entries.values()].map((e) => ({ ...e, nights: e.dates.length }));
  return { total: list.reduce((a, e) => a + e.nights, 0) + air.length + none.length, places: list.length, entries: list, air, none };
}

async function summarize(db, tripId) { return await compute(await loadAll(db, tripId)); }
async function totalPerPerson(db, tripId) {
  try { return (await compute(await loadAll(db, tripId))).total_pp; } catch { return 0; }
}

module.exports = { summarize, compute, totalPerPerson, ceil5k, TYPE_COLUMNS };
