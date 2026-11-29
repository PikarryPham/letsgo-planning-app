// Agreed state: lay everyone's reviews over the plan. PURE — used by the browser (Timeline, Board,
// Stays, Changes) and by the server (summary totals, cost per person). Node can require() this ESM file.
//
// Inputs
//   items     [{ id, parent_id, kind, booked, paid_amount, to_decide, price_pp, … }]  (alternatives have parent_id)
//   feedback  [{ target_type, target_id, person_id, status: 'confirmed'|'rejected'|null, note, addressed_at }]
//   reviewers [person_id]  — people whose agreement counts (claimed by a member)
// Output: Map(id → state) — see describe() for fields.

export const FIXED_KINDS = new Set(['flight', 'transport', 'visa']);

/** Reviews per target, minus addressed ones (a confirm survives being addressed: agreements outlive replans). */
export function reviewsByTarget(feedback, targetType = 'item') {
  const m = new Map();
  for (const f of feedback || []) {
    if (f.target_type !== targetType) continue;
    if (f.addressed_at && f.status !== 'confirmed') continue;
    if (!m.has(f.target_id)) m.set(f.target_id, []);
    m.get(f.target_id).push(f);
  }
  return m;
}

const isBooked = (it) => !!(it.booked || (it.paid_amount !== null && it.paid_amount !== undefined && it.paid_amount > 0));

/**
 * Compute the state of every item.
 * state: 'in' | 'hold' | 'kept' | 'removed' | 'swapped' (original replaced) | 'alt' | 'picked' (alternative in use) | 'picked-by-one' | 'alt-rejected'
 * counted: true when the item counts in totals/nights (in, kept, picked)
 */
export function computePlan({ items, feedback, reviewers }) {
  const rv = reviewsByTarget(feedback, 'item');
  const who = new Set(reviewers || []);
  const out = new Map();
  const statusOf = (id) => {
    const list = (rv.get(id) || []).filter((f) => who.size === 0 || who.has(f.person_id));
    const confirmed = list.filter((f) => f.status === 'confirmed').map((f) => f.person_id);
    const rejected = list.filter((f) => f.status === 'rejected').map((f) => f.person_id);
    const reviewed = new Set(list.filter((f) => f.status).map((f) => f.person_id));
    const notes = list.filter((f) => f.note);
    return { confirmed, rejected, reviewed, notes, list };
  };
  const everyone = (ids) => who.size > 0 && [...who].every((p) => ids.includes(p));
  const waitingFor = (reviewed) => [...who].filter((p) => !reviewed.has(p));

  const byParent = new Map();
  for (const it of items) if (it.parent_id) { if (!byParent.has(it.parent_id)) byParent.set(it.parent_id, []); byParent.get(it.parent_id).push(it); }

  for (const it of items) {
    if (it.parent_id) continue;
    const s = statusOf(it.id);
    const booked = isBooked(it);
    const fixed = FIXED_KINDS.has(it.kind) || booked;
    let state = 'in';
    if (!fixed) {
      if (s.rejected.length && everyone(s.rejected)) state = 'removed';
      else if (s.rejected.length && s.confirmed.length) state = 'kept';
      else if (s.rejected.length) state = 'hold';
    }
    // alternatives
    let pickedAlt = null;
    for (const alt of byParent.get(it.id) || []) {
      const a = statusOf(alt.id);
      let astate = 'alt';
      if (!booked && everyone(a.confirmed)) { astate = 'picked'; if (!pickedAlt) pickedAlt = alt; else astate = 'picked-by-one'; }
      else if (a.confirmed.length) astate = 'picked-by-one';
      else if (a.rejected.length) astate = 'alt-rejected';
      out.set(alt.id, describe(alt, astate, a, { fixed: false, booked: false, waiting: waitingFor(a.reviewed), parent: it }));
    }
    if (pickedAlt && !fixed) state = 'swapped';
    out.set(it.id, describe(it, state, s, { fixed, booked, waiting: fixed ? [] : waitingFor(s.reviewed), agreed: !fixed && everyone(s.confirmed), pickedAlt }));
  }
  return out;
}

function describe(it, state, s, { fixed, booked, waiting, agreed = false, pickedAlt = null, parent = null }) {
  const counted = state === 'in' || state === 'kept' || state === 'picked';
  const anyReview = s.reviewed.size > 0;
  return {
    id: it.id,
    state,
    counted,
    fixed,
    booked,
    agreed: agreed && state === 'in',
    confirmed: s.confirmed,
    rejected: s.rejected,
    waiting,                                 // reviewers who have not reviewed yet
    notes: s.notes.length,
    toDecide: !!it.to_decide && !booked && (fixed || !anyReview),
    onHold: state === 'hold' || state === 'removed',
    pickedAlt: pickedAlt ? pickedAlt.id : null,
    parentId: parent ? parent.id : null,
    saving: parent && parent.price_pp != null && it.price_pp != null ? parent.price_pp - it.price_pp : null,
  };
}

/** Effective price per person of an item for totals (paid wins when fully paid). */
export const effectivePrice = (it) => (it.price_pp === null || it.price_pp === undefined ? 0 : Number(it.price_pp));

/** Price tier for filters: 0 free/unpriced, 1 $, 2 $$, 3 $$$, 4 $$$$ — thresholds in base currency per person. */
export function priceTier(pricePP, thresholds = [300000, 1000000, 3000000]) {
  const p = Number(pricePP) || 0;
  if (p <= 0) return 0;
  if (p < thresholds[0]) return 1;
  if (p < thresholds[1]) return 2;
  if (p < thresholds[2]) return 3;
  return 4;
}

/** Tier thresholds scaled from VND to another base currency using a rough per-currency factor. */
export function tierThresholds(baseCurrency) {
  const VND = [300000, 1000000, 3000000];
  const factor = { VND: 1, JPY: 1 / 170, USD: 1 / 26000, EUR: 1 / 28000, KRW: 1 / 19, CNY: 1 / 3650, THB: 1 / 750, RUB: 1 / 320, GBP: 1 / 33000 }[baseCurrency] || 1 / 26000;
  return VND.map((v) => Math.round(v * factor));
}

/** Human chip for a state, given a name lookup. */
export function stateChip(st, nameOf) {
  const names = (ids) => ids.map(nameOf).join(' và ');
  switch (st.state) {
    case 'hold': return { text: `Tạm hoãn · ${names(st.rejected)} không đồng ý${st.waiting.length ? ` · Đến lượt ${names(st.waiting)}` : ''}`, tone: 'warn' };
    case 'kept': return { text: `${names(st.confirmed)} giữ lại · ${names(st.rejected)} không đồng ý`, tone: 'accent' };
    case 'removed': return { text: 'Mọi người đã bỏ', tone: 'bad' };
    case 'swapped': return { text: 'Đã thay bằng phương án khác', tone: 'soft' };
    case 'picked': return { text: 'Được chọn thay cho mục gốc', tone: 'ok' };
    case 'picked-by-one': return { text: `${names(st.confirmed)} đã chọn`, tone: 'accent' };
    case 'alt-rejected': return { text: 'Phương án khác · không đồng ý', tone: 'soft' };
    case 'alt': return { text: 'Phương án khác', tone: 'soft' };
    default:
      if (st.booked) return { text: 'Đã đặt', tone: 'ok' };
      if (st.agreed) return { text: '✓ Mọi người đã đồng ý', tone: 'ok' };
      if (st.toDecide) return { text: 'Cần quyết định', tone: 'warn' };
      if (!st.fixed && st.confirmed.length && st.waiting.length) return { text: `→ Đến lượt ${names(st.waiting)}`, tone: 'accent' };
      return null;
  }
}
