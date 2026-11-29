// Stays: pure helpers for "Pick this instead" (AC-ST-11), compare winners (AC-ST-10), booked/paid (AC-ST-12) and
// the #card=stays|<name> deep link (AC-ST-14). No DOM, no imports — shared by the view and the Node tests.

/** The section's chosen option (first by position), or null. */
export const chosenOf = (s) => ((s && s.options) || []).find((o) => o.status === 'chosen') || null;

/** A city whose chosen stay is booked is closed: no Compare, no picks, no reviews on its alternatives. */
export const isClosed = (s) => { const c = chosenOf(s); return !!(c && c.booked); };

/** Travellers whose agreement is needed: people linked to an account (user_id set). */
export const linkedIds = (people) => (people || []).filter((p) => p.user_id).map((p) => p.id);

/**
 * Who picked what in a section: { byOption: Map(optionId → [personId…]), mine: optionId|null, needed: [personId…] }.
 * `needed` = linked travellers; consensus = every one of them in byOption.get(x).
 */
export function pickSummary(s, people, meId) {
  const byOption = new Map();
  for (const p of (s && s.picks) || []) {
    if (!byOption.has(p.option_id)) byOption.set(p.option_id, []);
    byOption.get(p.option_id).push(p.person_id);
  }
  const mine = meId ? ((s && s.picks) || []).find((p) => p.person_id === meId) : null;
  return { byOption, mine: mine ? mine.option_id : null, needed: linkedIds(people) };
}

/** Linked travellers who still have to pick `optionId` for it to replace the chosen stay. */
export function stillToPick(summary, optionId) {
  const got = new Set(summary.byOption.get(optionId) || []);
  return summary.needed.filter((id) => !got.has(id));
}

/** Default note for a pick (the person can edit it before saving). */
export const pickNote = (chosen) => (chosen ? `Chọn phương án này thay cho ${chosen.name}` : 'Chọn phương án này');

/** Paid amount for the whole party: linked expenses (paid_total) when present, else the price of a booked stay. */
export function paidTotal(o) {
  if (!o || !o.booked) return null;
  if (o.paid_total !== null && o.paid_total !== undefined) return +o.paid_total;
  return o.price_total === null || o.price_total === undefined ? null : +o.price_total;
}

/** 1 = pay at the hotel / on arrival (better: no money up front), 0 = prepaid, null = not stated. */
export function payLater(o) {
  const t = String((o && o.pay_note) || '');
  if (!t.trim()) return null;
  // English and Vietnamese phrasings (the UI is Vietnamese; older data may be English)
  if (/at (the )?(hotel|property)|on arrival|pay later|at check-?in|no prepayment/i.test(t)) return 1;
  if (/tại (khách sạn|chỗ ở|nơi ở)|khi (nhận phòng|đến|check-?in)|trả sau|thanh toán sau|không (cần )?trả trước/i.test(t)) return 1;
  return 0;
}

/**
 * Winner of a comparison row: the best finite value (dir 'low' or 'high') or null when fewer than two values are
 * known or every known value ties. Cells whose value equals the result get the green tint.
 */
export function bestValue(values, dir) {
  const vals = values.filter((v) => v !== null && v !== undefined && Number.isFinite(v));
  if (vals.length < 2) return null;
  const b = dir === 'low' ? Math.min(...vals) : Math.max(...vals);
  return vals.every((v) => v === b) ? null : b;
}

/** Deep-link key of an option (reference: `stays|<option name>`). */
export const cardKey = (o) => `stays|${o.name}`;

/**
 * Resolve `#card=stays|<name>` (or a legacy option id) → { section, option } | null.
 * Exact name first, then case/space-insensitive, then id.
 */
export function findByCardKey(sections, key) {
  const k = String(key || '').replace(/^stays\|/, '');
  if (!k) return null;
  const all = [];
  for (const s of sections || []) for (const o of s.options || []) all.push({ section: s, option: o });
  const norm = (x) => String(x || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return all.find((x) => x.option.name === k) || all.find((x) => norm(x.option.name) === norm(k)) || all.find((x) => x.option.id === k) || null;
}

/** Parse a location.hash into { kind: 'section'|'card', key } or null. */
export function parseStaysHash(hash) {
  let h = String(hash || '');
  try { h = decodeURIComponent(h); } catch { /* keep raw */ }
  let m = /^#section-([A-Za-z0-9_-]+)$/.exec(h);
  if (m) return { kind: 'section', key: m[1] };
  m = /^#card=stays\|(.+)$/.exec(h) || /^#option-([A-Za-z0-9_-]+)$/.exec(h);
  if (m) return { kind: 'card', key: m[1] };
  return null;
}
