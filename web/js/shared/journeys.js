// Flight journeys for the Board "Flight" column and the flight-journey modal. PURE (no DOM, no store):
// unit-tested in tests/unit/journeys.test.js.
//
// Rule (docs/features/reference/board-changes-routes.md §A4, [V]): consecutive flight legs on the same ticket with no
// stay-night in between form one journey. Its merged Flight cell spans from the FIRST leg row to the LAST leg row
// inclusive (it may cross days, e.g. a city day between two legs of one ticket). Rows outside every journey get a "–"
// cell, merged per day and split around journeys (see `flightKeys`).
//
// Our inferences (the reference marks the rule [I]):
//   * Same ticket = both legs carry the same `ticket` (case-insensitive). When NEITHER leg has a ticket, the legs join
//     only if they connect (previous arrival airport = next departure airport). One ticket + one missing → separate.
//   * Legs more than one night apart never join (a two-night gap cannot be spent "in the air").
//   * A leg = a top-level item of kind 'flight'. Alternatives are never legs.
//
// Leg details live in items.extra: { flight: { code, airline, dep, arr, ticket, bags, aircraft } } (schema comment in
// 002_features.sql). Older rows keep the same keys flat in `extra`; both shapes are read. Missing dep/arr fall back to
// an "AAA → BBB" route in the title.

const str = (v) => (v === null || v === undefined ? '' : String(v).trim());
const code3 = (v) => { const s = str(v).toUpperCase(); return s; };

/** "SGN → KIX" / "SGN-KIX" / "SGN to KIX" anywhere in a title (markup stripped). */
export function routeFromTitle(title) {
  const t = str(title).replace(/\*\*|==|~~|\[\[[^\]]*\]\]/g, '');
  const m = /\b([A-Z]{3})\s*(?:→|->|–|—|-|to)\s*([A-Z]{3})\b/.exec(t);
  return m ? { dep: m[1], arr: m[2] } : { dep: '', arr: '' };
}

/** Flight details of an item, whichever shape `extra` uses. */
export function flightOf(it) {
  const x = it && it.extra && typeof it.extra === 'object' && !Array.isArray(it.extra) ? it.extra : {};
  const f = x.flight && typeof x.flight === 'object' && !Array.isArray(x.flight) ? x.flight : x;
  const route = routeFromTitle((it && (it.title || it.short_title)) || '');
  return {
    code: str(f.code),
    airline: str(f.airline),
    dep: code3(f.dep) || route.dep,
    arr: code3(f.arr) || route.arr,
    ticket: str(f.ticket),
    bags: str(f.bags),
    aircraft: str(f.aircraft),
  };
}

const isBooked = (it) => !!(it.booked || (it.paid_amount !== null && it.paid_amount !== undefined && Number(it.paid_amount) > 0));
const isLeg = (it) => !!it && it.kind === 'flight' && !it.parent_id;

/** Nights between two dates: every d with a ≤ d < b (YYYY-MM-DD). */
export function nightsBetween(a, b) {
  const out = [];
  if (!a || !b || b <= a) return out;
  for (let t = Date.parse(`${a}T00:00:00Z`); t < Date.parse(`${b}T00:00:00Z`) && out.length < 400; t += 864e5) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/** May leg `b` continue the journey that ended with leg `a`? */
export function joins(a, b, stayNight = () => false) {
  const nights = nightsBetween(a.date, b.date);
  if (nights.length > 1) return false;
  if (nights.some((d) => stayNight(d))) return false;
  const ta = a.ticket.toLowerCase();
  const tb = b.ticket.toLowerCase();
  if (ta || tb) return ta === tb;
  return !!a.arr && a.arr === b.dep;
}

/**
 * Build the journeys.
 *   seq        [{ item, date }] — top-level items of the whole trip in page order (day by day, ordered within the day)
 *   stayNight  (date) → true when that night is spent in a stay (chosen stay or hotel row)
 * → [{ id, legs: [leg…], chain: ['SGN','HAN','KIX'], airlines: [...], ticket, total, priced, unpriced, booked, first, last, label }]
 *   leg = { id, item, date, time, duration, code, airline, dep, arr, ticket, bags, aircraft, price, booked }
 */
export function buildJourneys(seq, { stayNight = () => false } = {}) {
  const journeys = [];
  let cur = null;
  for (const { item, date } of seq || []) {
    if (!isLeg(item)) continue;
    const f = flightOf(item);
    const leg = {
      id: item.id, item, date, time: str(item.time_start), duration: str(item.duration),
      ...f, price: item.price_pp === null || item.price_pp === undefined ? null : Number(item.price_pp), booked: isBooked(item),
    };
    const prev = cur && cur.legs[cur.legs.length - 1];
    if (prev && joins(prev, leg, stayNight)) cur.legs.push(leg);
    else { cur = { id: leg.id, legs: [leg] }; journeys.push(cur); }
  }
  return journeys.map(finish);
}

function finish(j) {
  const chain = [];
  for (const l of j.legs) {
    if (l.dep && chain[chain.length - 1] !== l.dep) chain.push(l.dep);
    if (l.arr) chain.push(l.arr);
  }
  const airlines = [...new Set(j.legs.map((l) => l.airline).filter(Boolean))];
  const priced = j.legs.filter((l) => l.price !== null);
  const first = j.legs[0];
  const last = j.legs[j.legs.length - 1];
  return {
    ...j,
    chain,
    airlines,
    ticket: first.ticket,
    total: priced.length ? priced.reduce((a, l) => a + l.price, 0) : null,
    priced: priced.length === j.legs.length,
    unpriced: j.legs.length - priced.length,
    booked: j.legs.every((l) => l.booked),
    first: first.date,
    last: last.date,
    label: [airlines.join(' / '), chain.join(' – ')].filter(Boolean).join(' / ') || first.code || 'Chuyến bay',
  };
}

/**
 * Which journey each row belongs to: walk the page sequence of ids; a journey covers its first leg row through its last
 * leg row (inclusive). Ids outside every journey map to null. Pass synthetic ids (e.g. `day:<id>`) for placeholder rows.
 * `parentOf` (id → parent id) keeps an alternative of the last leg inside the journey (it is drawn under that leg).
 */
export function journeyOfRows(ids, journeys, parentOf = null) {
  const byFirst = new Map((journeys || []).map((j) => [j.id, j]));
  const out = new Map();
  let cur = null;
  let lastId = null;
  let ended = false;
  for (const id of ids || []) {
    if (byFirst.has(id)) {
      cur = byFirst.get(id);
      lastId = cur.legs[cur.legs.length - 1].id;
      ended = false;
    } else if (cur && ended && !(parentOf && parentOf(id) === lastId)) {
      cur = null;
    }
    out.set(id, cur ? cur.id : null);
    if (cur && id === lastId) ended = true;
  }
  return out;
}

/**
 * Merge keys for the Flight column of the rows actually drawn: the journey id for journey rows, else `none:<dayId>:<n>`
 * where n counts the journeys already passed that day, so a "–" cell is merged per day and split around journeys.
 *   rows  [{ id, dayId }] in page order (id = item id, or the `day:<id>` placeholder)
 */
export function flightKeys(rows, jOf) {
  const keys = [];
  let day = null;
  let seg = 0;
  let prevJ = null;
  for (const r of rows || []) {
    const j = (jOf && jOf.get(r.id)) || null;
    if (r.dayId !== day) { day = r.dayId; seg = 0; }
    if (j) keys.push(j);
    else {
      if (prevJ) seg += 1;
      keys.push(`none:${r.dayId}:${seg}`);
    }
    prevJ = j;
  }
  return keys;
}

/**
 * Legs whose price sits on an earlier leg of the same ticket (AC-TL-4): a later leg priced 0 (or unpriced) in a journey
 * whose earlier leg carries the price shows "incl.", never "Free". → Set of item ids.
 */
export function includedLegs(journeys) {
  const out = new Set();
  for (const j of journeys || []) {
    let paidBefore = false;
    for (const l of j.legs) {
      if (paidBefore && !l.price) out.add(l.id);
      if (l.price) paidBefore = true;
    }
  }
  return out;
}
