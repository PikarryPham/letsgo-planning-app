// Stays page: nights bar (one cell per trip night, a segment per run at the chosen stay), bookings list,
// per-city sections with a strip of option cards (aligned slots), detail modal, compare modal, editor forms.
// Pure helpers (score, money, night runs) are exported for tests.
import { html, render, md, safeUrl } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, syncNow, tripPath } from '../core/store.js';
import { openModal, confirmDialog, submitForm, field, icon, toast, attempt, emptyState } from '../core/ui.js';
import { money, dateShort, dayName, plural, addDays, daysBetween } from '../core/format.js';
import { mountReview, reviewsFor } from '../components/review.js';

export const title = 'Stays';

// ---------------------------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------------------------
const ZERO_DEC = new Set(['VND', 'JPY', 'KRW', 'IDR']);
const STEP = { VND: 5000 };

/** Round up to the currency's display step (VND: 5,000). */
export function roundUp(n, cur = 'VND') {
  if (n === null || n === undefined || !Number.isFinite(+n)) return null;
  const step = STEP[cur];
  if (step) return Math.ceil(+n / step) * step;
  return ZERO_DEC.has(cur) ? Math.ceil(+n) : Math.round(+n * 100) / 100;
}

/** "1.49M ₫", "850k ₫" for large-unit currencies; money() otherwise. */
export function shortMoney(n, cur = 'VND') {
  if (n === null || n === undefined || !Number.isFinite(+n)) return '—';
  const v = Math.abs(+n);
  const neg = +n < 0 ? '−' : '';
  if (cur === 'VND' && v >= 1000) {
    const body = v >= 1e6 ? `${String(+(v / 1e6).toFixed(2))}M` : `${Math.round(v / 1000)}k`;
    return `${neg}${body} ₫`;
  }
  return neg + money(v, cur);
}

/** Signed difference label; "±0" when under the rounding step. */
export function diffLabel(n, cur = 'VND') {
  if (n === null || n === undefined || !Number.isFinite(+n)) return '';
  const step = STEP[cur] || (ZERO_DEC.has(cur) ? 1 : 0.5);
  if (Math.abs(n) < step) return '±0';
  const r = roundUp(Math.abs(n), cur);
  return (n > 0 ? '+' : '−') + shortMoney(r, cur);
}

export const sectionNights = (s) => (s && s.check_in && s.check_out ? Math.max(0, daysBetween(s.check_in, s.check_out)) : null);
export const nightsOf = (o, s) => o.nights || sectionNights(s) || null;

/** Price per person per night (base currency), or null. */
export function perNight(o, s, pax = 1) {
  const nights = nightsOf(o, s);
  if (o.price_total === null || o.price_total === undefined || !nights) return null;
  return o.price_total / nights / Math.max(1, pax);
}

export const SCORE_WEIGHTS = { price: 30, location: 20, amenities: 30, cancel: 20 };
const PART_LABEL = { price: 'Price', location: 'Location', amenities: 'Amenities', cancel: 'Free cancellation' };

/** Amenities with fallbacks from the free-text room/breakfast fields (structured values win). */
export function amenitiesOf(o) {
  const a = { ...(o.amenities || {}) };
  const room = String(o.room || '');
  if (a.bed === undefined || a.bed === null) {
    if (/\b(king|queen|double)\b/i.test(room)) a.bed = 'double';
    else if (/\btwin\b/i.test(room)) a.bed = 'twin';
  }
  if (a.bath === undefined || a.bath === null) {
    if (/private\s+(bath|bathroom|shower)/i.test(room)) a.bath = true;
    else if (/shared\s+(bath|bathroom|shower)/i.test(room)) a.bath = false;
  }
  if (a.breakfast === undefined || a.breakfast === null) {
    const b = String(o.breakfast || '');
    if (/^(no|none|not included)\b/i.test(b)) a.breakfast = false;
    else if (/extra|paid|charge|surcharge/i.test(b)) a.breakfast = 'extra';
    else if (/included|free|yes/i.test(b)) a.breakfast = true;
  }
  return a;
}

const listed = (v) => v !== undefined && v !== null;

function amenityScore(o) {
  const a = amenitiesOf(o);
  let got = 0; let max = 0;
  const add = (v, pts, val) => { if (!listed(v)) return; max += pts; got += val; };
  add(a.bath, 40, a.bath ? 40 : 0);
  add(a.bed, 20, ['double', 'king', 'queen'].includes(a.bed) ? 20 : a.bed === 'twin' ? 10 : 0);
  add(a.breakfast, 15, a.breakfast === true ? 15 : a.breakfast === 'extra' ? 7.5 : 0);
  add(a.lift, 10, a.lift ? 10 : 0);
  if (listed(a.ac) || listed(a.quiet)) { max += 10; got += a.ac || a.quiet ? 10 : 0; }
  add(a.kitchen, 5, a.kitchen ? 5 : 0);
  return max ? (got / max) * 100 : null;
}

function cancelScore(o, s) {
  if (/non[-\s]?refundable|no\s+refund/i.test(String(o.cancel_policy || ''))) return 0;
  if (!o.cancel_by || !s || !s.check_in) return null;
  const d = daysBetween(o.cancel_by, s.check_in); // days before the first night
  if (d < 0) return 100; // free cancellation even after check-in day starts
  if (d <= 1) return 100;
  if (d >= 7) return 80;
  return 100 - ((d - 1) * 20) / 6;
}

/** Stay score /100: weighted mean of 4 parts; parts without data get no weight (spread over the others). */
export function stayScore(o, s, options = [], weights = SCORE_WEIGHTS) {
  const pax = 1;
  const prices = options.filter((x) => x.status !== 'rejected').map((x) => perNight(x, s, pax)).filter((v) => v !== null && v > 0);
  const cheapest = prices.length ? Math.min(...prices) : null;
  const mine = perNight(o, s, pax);
  let price = null;
  if (mine !== null && cheapest) price = Math.max(0, Math.min(100, 100 - ((mine - cheapest) / cheapest) * 100));
  else if (mine === 0) price = 100;
  const walks = (o.walk || []).map((w) => +w.min).filter(Number.isFinite);
  let location = null;
  if (walks.length) {
    const mean = walks.reduce((x, y) => x + y, 0) / walks.length;
    location = mean <= 5 ? 100 : mean >= 30 ? 0 : 100 - ((mean - 5) / 25) * 100;
  }
  const values = { price, location, amenities: amenityScore(o), cancel: cancelScore(o, s) };
  const parts = Object.keys(weights).map((k) => ({ key: k, label: PART_LABEL[k], weight: weights[k], value: values[k] === null ? null : Math.round(values[k]) }));
  const used = parts.filter((p) => p.value !== null);
  const wsum = used.reduce((x, p) => x + p.weight, 0);
  const total = wsum ? Math.round(used.reduce((x, p) => x + p.value * p.weight, 0) / wsum) : null;
  return { total, parts };
}

/**
 * Runs of consecutive nights for the nights bar: each night d (start ≤ d < end) → the chosen option of the first
 * section covering it, else "air" (from the header summary), else "none". Same rule as the header's nights by city.
 */
export function nightRuns(trip, sections, air = []) {
  if (!trip || !trip.start_date || !trip.end_date || trip.end_date <= trip.start_date) return [];
  const airSet = new Set(air);
  const n = daysBetween(trip.start_date, trip.end_date);
  const runs = [];
  for (let i = 0; i < n; i += 1) {
    const d = addDays(trip.start_date, i);
    let run = { kind: 'none', key: 'none' };
    const sec = sections.find((s) => s.check_in && s.check_out && s.check_in <= d && d < s.check_out && (s.options || []).some((o) => o.status === 'chosen'));
    if (sec) {
      const o = sec.options.find((x) => x.status === 'chosen');
      run = { kind: 'stay', key: o.id, section: sec, option: o };
    } else if (airSet.has(d)) run = { kind: 'air', key: 'air' };
    const last = runs[runs.length - 1];
    if (last && last.key === run.key) { last.nights += 1; last.dates.push(d); last.end = addDays(d, 1); } else runs.push({ ...run, start: d, end: addDays(d, 1), nights: 1, dates: [d], col: i });
  }
  return runs;
}

// ---------------------------------------------------------------------------------------------
// View
// ---------------------------------------------------------------------------------------------
const STATUS_LABEL = { chosen: 'Chosen', option: 'Option', rejected: 'Rejected' };
const STATUS_CHIP = { chosen: 'chip-ok', option: 'chip-soft', rejected: 'chip-bad' };
const AMENITIES = [
  ['bath', 'Private bath'], ['bed', 'Bed'], ['breakfast', 'Breakfast'], ['lift', 'Lift'], ['ac', 'Air con'],
  ['quiet', 'Quiet'], ['kitchen', 'Kitchen'], ['wifi', 'Wi-Fi'], ['washer', 'Washer'], ['parking', 'Parking'],
];
const BED_LABEL = { double: 'Double bed', king: 'King bed', queen: 'Queen bed', twin: 'Twin beds', single: 'Single bed', bunk: 'Bunk bed', sofa: 'Sofa bed' };
const SLOTS = 11;

const dayLabel = (d) => (d ? `${dayName(d)} ${dateShort(d)}` : '');
const stayDates = (a, b) => (a && b ? `${dayLabel(a)} → ${dayLabel(b)}` : a ? `from ${dayLabel(a)}` : 'Dates not set');
const scClass = (idx) => `sc-${(idx % 8) + 1}`;
const pax = () => Math.max(1, (state.trip && state.trip.pax) || 1);
const cur = () => (state.trip && state.trip.base_currency) || 'VND';

function amenityText(key, v) {
  if (!listed(v)) return 'Not listed';
  if (key === 'bed') return BED_LABEL[v] || v;
  if (key === 'breakfast') return v === 'extra' ? 'Extra charge' : v ? 'Included' : 'Not included';
  return v ? 'Yes' : 'No';
}
const amenityGood = (key, v) => (key === 'bed' ? ['double', 'king', 'queen'].includes(v) ? 1 : v === 'twin' ? 0.5 : 0 : key === 'breakfast' ? (v === true ? 1 : v === 'extra' ? 0.5 : 0) : v ? 1 : 0);

function ratingText(r) {
  const scale = r.score <= 5 ? 5 : r.score <= 10 ? 10 : 100;
  return `${r.score}/${scale} ${r.source}${r.count ? ` (${Number(r.count).toLocaleString('en-US')})` : ''}`;
}
const ratingPct = (r) => (r.score <= 5 ? r.score / 5 : r.score <= 10 ? r.score / 10 : r.score / 100);

/** Display order in a strip: chosen first, then options, then rejected; by position inside each group. */
const ORDER = { chosen: 0, option: 1, rejected: 2 };
const sortedOptions = (s) => [...(s.options || [])].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.position - b.position);

export async function mount(el, ctx) {
  let sections = [];
  let feedback = [];
  let loadError = null;
  let alive = true;

  async function load() {
    try {
      const [s, f] = await Promise.all([
        api.get(tripPath('/stays')),
        api.get(tripPath('/feedback?type=stay_option')).catch(() => ({ feedback: [] })),
      ]);
      sections = s.sections || [];
      feedback = f.feedback || [];
      loadError = null;
    } catch (e) {
      loadError = e;
    }
  }

  const findOption = (id) => {
    for (const s of sections) for (const o of s.options || []) if (o.id === id) return { section: s, option: o };
    return null;
  };

  // ---- drawing ------------------------------------------------------------------------------
  function draw() {
    if (!alive) return;
    if (loadError) {
      render(el, html`<div class="page">${emptyState('Stays are not available', loadError.status === 404 ? 'This part of the app is not installed on this server.' : loadError.message)}</div>`);
      return;
    }
    const edit = canEdit();
    render(el, html`<div class="page stays-page">
      <div class="tools"><div class="toolbar">
        ${chipsRow()}
        <span class="grow"></span>
        ${edit ? html`<button type="button" class="btn btn-sm btn-primary" data-add-section>${icon('plus')}Add a city</button>` : ''}
      </div></div>
      ${sections.length ? html`${nightsPanel()}${sections.map((s, i) => sectionCard(s, i))}`
        : emptyState('No stays yet', edit ? 'Add a city for each place you sleep, then the options you are considering. Choose one per city to fill the nights.' : 'Nobody has added stays to this trip yet.',
          edit ? html`<button type="button" class="btn btn-primary" data-add-section>${icon('plus')}Add a city</button>` : '')}
    </div>`);
    wire();
  }

  function chipsRow() {
    const sources = new Set();
    for (const s of sections) for (const o of s.options || []) {
      if (o.channel) sources.add(o.channel);
      for (const r of o.ratings || []) sources.add(r.source);
    }
    const fx = (state.view && state.view.fx) || [];
    const used = new Set(sections.flatMap((s) => (s.options || []).map((o) => o.price_currency).filter(Boolean)));
    return html`<div class="st-chips" aria-label="What prices mean">
      <span class="chip chip-accent">Prices per person per night</span>
      <span class="chip">Totals in ${cur()} · ${plural(pax(), 'traveller')}</span>
      ${fx.filter((f) => used.has(f.currency)).map((f) => html`<span class="chip">1 ${f.currency} = ${money(f.rate_to_base, cur())}</span>`)}
      ${sources.size ? html`<span class="chip">Sources: ${[...sources].slice(0, 6).join(', ')}</span>` : ''}
    </div>`;
  }

  function nightsPanel() {
    const trip = state.trip;
    if (!trip.start_date || !trip.end_date || trip.end_date <= trip.start_date) {
      return html`<section class="card st-nights"><div class="notice">${icon('info')}<span>Set the trip dates in <a href="/app/t/${trip.id}/settings">Settings</a> to see the nights bar.</span></div></section>`;
    }
    const air = (state.summary && state.summary.nights && state.summary.nights.air) || [];
    const runs = nightRuns(trip, sections, air);
    const total = daysBetween(trip.start_date, trip.end_date);
    const bed = runs.filter((r) => r.kind === 'stay').reduce((a, r) => a + r.nights, 0);
    const inAir = runs.filter((r) => r.kind === 'air').reduce((a, r) => a + r.nights, 0);
    const none = total - bed - inAir;
    const secIdx = new Map(sections.map((s, i) => [s.id, i]));
    const hotelsPp = sections.reduce((a, s) => {
      const o = (s.options || []).find((x) => x.status === 'chosen');
      return a + (o && o.price_total ? o.price_total / pax() : 0);
    }, 0);
    const nights = [];
    for (let i = 0; i < total; i += 1) nights.push(addDays(trip.start_date, i));
    return html`<section class="card st-nights" aria-label="Nights">
      <div class="st-nights-head">
        <h2>Nights</h2>
        <span class="muted">${dayLabel(trip.start_date)} → ${dayLabel(trip.end_date)} · <b>${plural(total, 'night')}</b> · ${bed} with a bed${inAir ? `, ${inAir} in the air` : ''}${none ? html`, <span class="st-bad-text">${none} no stay picked</span>` : ''}</span>
        <span class="grow"></span>
        <span class="st-stat"><span class="tiny faint">Hotels per person</span><b>${money(roundUp(hotelsPp, cur()), cur())}</b></span>
      </div>
      <div class="st-bar-scroll">
        <div class="st-bar" style="--n:${total}">
          ${runs.map((r) => {
            const span = `grid-column:${r.col + 1} / span ${r.nights}`;
            const label = r.kind === 'stay' ? r.option.name : r.kind === 'air' ? 'Night in the air' : 'No stay picked';
            const tip = `${label} · ${stayDates(r.start, r.end)} · ${plural(r.nights, 'night')}`;
            if (r.kind === 'stay') {
              return html`<a class="st-seg st-seg-stay ${scClass(secIdx.get(r.section.id))} ${r.option.booked ? 'is-booked' : ''}" style="${span}" href="#section-${r.section.id}" data-goto="${r.section.id}" data-option="${r.option.id}" title="${tip}"><span class="ellipsis">${r.option.name}</span></a>`;
            }
            return html`<div class="st-seg st-seg-${r.kind}" style="${span}" title="${tip}"><span class="ellipsis">${label}</span></div>`;
          })}
          ${nights.map((d, i) => html`<div class="st-axis" style="grid-column:${i + 1}"><b>${+d.slice(8)}</b><span>${i === 0 || d.slice(8) === '01' ? dateShort(d).split(' ')[1] : dayName(d)}</span></div>`)}
        </div>
      </div>
      <ul class="st-runs" aria-label="Bookings">
        ${runs.map((r) => html`<li>
          ${r.kind === 'stay'
            ? html`<a class="st-run" href="#section-${r.section.id}" data-goto="${r.section.id}" data-option="${r.option.id}">
                <span class="st-swatch ${scClass(secIdx.get(r.section.id))}"></span>
                <span class="st-run-name ellipsis">${r.option.name}</span>
                <span class="st-run-dates">${stayDates(r.start, r.end)}</span>
                <span class="st-run-n">${plural(r.nights, 'night')}</span>
                <span class="st-run-city ellipsis">${r.section.flag ? `${r.section.flag} ` : ''}${r.section.city}</span>
                ${r.option.booked ? html`<span class="chip chip-ok">Booked</span>` : html`<span class="chip chip-accent">Chosen</span>`}
              </a>`
            : html`<div class="st-run ${r.kind === 'none' ? 'st-run-gap' : ''}">
                <span class="st-swatch st-swatch-${r.kind}"></span>
                <span class="st-run-name">${r.kind === 'air' ? 'Night in the air' : 'No stay picked'}</span>
                <span class="st-run-dates">${stayDates(r.start, r.end)}</span>
                <span class="st-run-n">${plural(r.nights, 'night')}</span>
                <span class="st-run-city"></span>
                ${r.kind === 'air' ? html`<span class="chip">Flight</span>` : html`<span class="chip chip-bad">Gap</span>`}
              </div>`}
        </li>`)}
      </ul>
    </section>`;
  }

  function sectionCard(s, idx) {
    const edit = canEdit();
    const n = sectionNights(s);
    const opts = sortedOptions(s);
    const chosen = opts.find((o) => o.status === 'chosen');
    return html`<section class="st-section ${scClass(idx)}" id="section-${s.id}" aria-labelledby="sh-${s.id}">
      <header class="st-sec-head">
        <span class="st-swatch"></span>
        <div class="grow">
          <h2 id="sh-${s.id}">${s.flag ? html`<span class="flag">${s.flag}</span> ` : ''}${s.city}</h2>
          <p class="small muted">${stayDates(s.check_in, s.check_out)}${n ? ` · ${plural(n, 'night')}` : ''}${chosen ? html` · <b>${chosen.name}</b>` : opts.length ? html` · <span class="st-bad-text">No stay picked</span>` : ''}</p>
        </div>
        <div class="row gap wrap-row st-sec-actions">
          ${opts.length >= 2 ? html`<button type="button" class="btn btn-sm" data-compare="${s.id}">Compare</button>` : ''}
          ${edit ? html`<button type="button" class="btn btn-sm" data-add-option="${s.id}">${icon('plus')}Add option</button>
            <button type="button" class="icon-btn" data-edit-section="${s.id}" aria-label="Edit ${s.city}" title="Edit city">${icon('edit')}</button>` : ''}
        </div>
      </header>
      ${s.notes && s.notes.length ? html`<div class="st-notes notice">${icon('info')}<ul>${s.notes.map((t) => html`<li>${md(t)}</li>`)}</ul></div>` : ''}
      ${opts.length ? html`<div class="st-strip" style="--slots:${SLOTS}">${opts.map((o) => optionCard(s, o, opts, chosen))}</div>`
        : html`<p class="small faint st-empty-strip">No options yet.${edit ? ' Add the places you are considering.' : ''}</p>`}
    </section>`;
  }

  function optionCard(s, o, opts, chosen) {
    const p = pax();
    const c = cur();
    const ppn = perNight(o, s, p);
    const nights = nightsOf(o, s);
    const sc = stayScore(o, s, opts);
    const photo = (o.photos || []).map((x) => safeUrl(x.url)).find(Boolean);
    const diff = chosen && o.id !== chosen.id && ppn !== null ? ppn - perNight(chosen, s, p) : null;
    const am = amenitiesOf(o);
    const rv = reviewsFor(feedback, 'stay_option', o.id);
    const ok = rv.filter((r) => r.status === 'confirmed').length;
    const no = rv.filter((r) => r.status === 'rejected').length;
    const amen = AMENITIES.filter(([k]) => listed(am[k]));
    const edit = canEdit();
    return html`<article class="st-card is-${o.status} ${o.booked ? 'is-booked' : ''}" id="option-${o.id}" data-open="${o.id}" tabindex="0" aria-label="${o.name}, ${STATUS_LABEL[o.status]}">
      <div class="st-photo">
        ${photo ? html`<img src="${photo}" alt="" loading="lazy" referrerpolicy="no-referrer">` : html`<span class="st-photo-ph type-tile t-hotel">${icon('bed')}</span>`}
        <span class="chip ${STATUS_CHIP[o.status]} st-photo-chip">${STATUS_LABEL[o.status]}</span>
        ${o.booked ? html`<span class="st-disc" title="Booked">${icon('check')}</span>` : ''}
        ${(o.photos || []).length > 1 ? html`<span class="st-photo-n">${icon('copy')} ${o.photos.length}</span>` : ''}
      </div>
      <div class="st-slot st-name"><h3 class="clamp2">${o.name}</h3>${o.channel || o.room ? html`<p class="tiny faint ellipsis">${[o.channel, o.room].filter(Boolean).join(' · ')}</p>` : ''}</div>
      <div class="st-slot st-chiprow">
        ${o.booked ? html`<span class="chip chip-ok">Booked</span>` : ''}
        ${nights ? html`<span class="chip chip-soft">${plural(nights, 'night')}</span>` : ''}
        ${o.cancel_by ? html`<span class="chip ${o.cancel_by < new Date().toISOString().slice(0, 10) ? 'chip-bad' : 'chip-warn'}" title="Free cancellation until">Cancel by ${dateShort(o.cancel_by)}</span>` : ''}
      </div>
      <div class="st-slot st-price">
        ${ppn !== null ? html`<p><b class="st-big">${shortMoney(roundUp(ppn, c), c)}</b> <span class="small muted">/pax/night</span></p>
          <p class="small muted">${shortMoney(roundUp(o.price_total / p, c), c)} /pax · ${plural(nights, 'night')}</p>`
          : html`<p class="small faint">No price yet</p>`}
      </div>
      <div class="st-slot st-diff">
        ${o.id === (chosen && chosen.id) ? html`<span class="small st-ok-text">${icon('check')} The picked stay</span>`
          : diff !== null ? html`<span class="chip ${diff > 2500 ? 'chip-warn' : diff < -2500 ? 'chip-ok' : 'chip-soft'}">${diffLabel(diff, c)} /night vs picked</span>` : ''}
      </div>
      <div class="st-slot st-score" title="${sc.parts.map((x) => `${x.label} ${x.value === null ? '–' : x.value} (×${x.weight})`).join(' · ')}">
        ${sc.total !== null ? html`<span class="small muted">Score</span> <b>${sc.total}</b><span class="small faint">/100</span><span class="st-meter" aria-hidden="true"><i style="width:${sc.total}%"></i></span>` : html`<span class="small faint">Score –</span>`}
      </div>
      <div class="st-slot st-pc">
        ${(o.pros || []).slice(0, 2).map((t) => html`<p class="small st-pro">${t}</p>`)}
        ${(o.cons || []).slice(0, 2).map((t) => html`<p class="small st-con">${t}</p>`)}
      </div>
      <div class="st-slot st-ratings">${(o.ratings || []).slice(0, 3).map((r) => html`<span class="chip">${ratingText(r)}</span>`)}</div>
      <div class="st-slot st-walk">${(o.walk || []).length ? html`<p class="small">${icon('pin')} ${o.walk.slice(0, 3).map((w) => `${w.to} ${w.min} min`).join(' · ')}</p>` : ''}</div>
      <div class="st-slot st-amen">${amen.map(([k, label]) => html`<span class="st-am ${amenityGood(k, am[k]) ? 'yes' : 'no'}" title="${label}: ${amenityText(k, am[k])}">${amenityGood(k, am[k]) ? '✓' : '✗'} ${k === 'bed' ? BED_LABEL[am.bed] || 'Bed' : label}</span>`)}</div>
      <div class="st-slot st-foot">
        <span class="btn-link small">Details ›</span>
        ${ok || no ? html`<span class="tiny faint">${ok ? `✓${ok}` : ''} ${no ? `✕${no}` : ''}</span>` : ''}
        <span class="grow"></span>
        ${edit && (s.options || []).length > 1 ? html`<button type="button" class="icon-btn st-move" data-move="-1" data-id="${o.id}" aria-label="Move left" title="Move earlier">‹</button><button type="button" class="icon-btn st-move" data-move="1" data-id="${o.id}" aria-label="Move right" title="Move later">›</button>` : ''}
      </div>
    </article>`;
  }

  // ---- events -------------------------------------------------------------------------------
  function wire() {
    el.querySelectorAll('[data-add-section]').forEach((b) => b.addEventListener('click', () => sectionForm(null)));
    el.querySelectorAll('[data-edit-section]').forEach((b) => b.addEventListener('click', () => sectionForm(sections.find((s) => s.id === b.dataset.editSection))));
    el.querySelectorAll('[data-add-option]').forEach((b) => b.addEventListener('click', () => optionForm(sections.find((s) => s.id === b.dataset.addOption), null)));
    el.querySelectorAll('[data-compare]').forEach((b) => b.addEventListener('click', () => compareModal(sections.find((s) => s.id === b.dataset.compare))));
    el.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      goTo(a.dataset.goto, a.dataset.option);
    }));
    el.querySelectorAll('.st-card').forEach((card) => {
      card.addEventListener('click', (e) => { if (e.target.closest('button')) return; openDetail(card.dataset.open); });
      card.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === card) { e.preventDefault(); openDetail(card.dataset.open); } });
    });
    el.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); move(b.dataset.id, +b.dataset.move); }));
  }

  function goTo(sectionId, optionId) {
    const sec = el.querySelector(`#section-${CSS.escape(sectionId)}`);
    if (!sec) return;
    try { history.replaceState(history.state, '', `#section-${sectionId}`); } catch { /* ignore */ }
    const s = sections.find((x) => x.id === sectionId);
    const target = optionId || (s && (s.options || []).find((o) => o.status === 'chosen') || {}).id;
    const card = target ? sec.querySelector(`#option-${CSS.escape(target)}`) : null;
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    sec.scrollIntoView({ behavior: smooth, block: 'start' });
    if (card) {
      const strip = card.parentElement;
      if (strip && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: card.offsetLeft - strip.offsetLeft - 8, behavior: smooth });
      el.querySelectorAll('.st-card.ring').forEach((c) => c.classList.remove('ring'));
      card.classList.add('ring');
      setTimeout(() => card.classList.remove('ring'), 2600);
    } else {
      sec.classList.add('ring');
      setTimeout(() => sec.classList.remove('ring'), 2600);
    }
  }

  async function move(optionId, dir) {
    const f = findOption(optionId);
    if (!f) return;
    const ids = [...f.section.options].sort((a, b) => a.position - b.position).map((o) => o.id);
    // move within the displayed order (chosen first) so the arrows do what the eye expects
    const shown = sortedOptions(f.section).map((o) => o.id);
    const i = shown.indexOf(optionId);
    const j = i + dir;
    if (j < 0 || j >= shown.length) return;
    [shown[i], shown[j]] = [shown[j], shown[i]];
    if (shown.join() === ids.join()) return;
    const ok = await attempt(() => api.post(tripPath(`/stays/sections/${f.section.id}/reorder`), { ids: shown }));
    if (ok) await syncNow();
  }

  // ---- detail modal -------------------------------------------------------------------------
  function openDetail(optionId) {
    const f = findOption(optionId);
    if (!f) return;
    const { section: s, option: o } = f;
    const p = pax();
    const c = cur();
    const opts = sortedOptions(s);
    const chosen = opts.find((x) => x.status === 'chosen');
    const nights = nightsOf(o, s);
    const ppn = perNight(o, s, p);
    const sc = stayScore(o, s, opts);
    const am = amenitiesOf(o);
    const photos = (o.photos || []).filter((x) => safeUrl(x.url));
    const idx = sections.indexOf(s);
    const diff = chosen && chosen.id !== o.id && ppn !== null && perNight(chosen, s, p) !== null ? ppn - perNight(chosen, s, p) : null;
    const edit = canEdit();
    const fact = (label, value) => (value ? html`<div><dt>${label}</dt><dd>${value}</dd></div>` : '');
    const mapUrl = safeUrl(o.map_url) || (o.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address)}` : '');
    const list = (heading, items, cls = '') => (items && items.length ? html`<div><h3 class="eyebrow">${heading}</h3><ul class="st-list ${cls}">${items.map((t) => html`<li>${t}</li>`)}</ul></div>` : '');

    openModal({
      title: o.name,
      wide: true,
      className: 'st-modal',
      body: html`
        ${photos.length ? html`<div class="st-gallery">
            <div class="st-gal-track" tabindex="0" aria-label="Photos">${photos.map((ph, i) => html`<figure><img src="${safeUrl(ph.url)}" alt="${o.name} photo ${i + 1}" loading="lazy" referrerpolicy="no-referrer">${ph.credit ? html`<figcaption>Photo: ${ph.credit}</figcaption>` : ''}</figure>`)}</div>
            ${photos.length > 1 ? html`<button type="button" class="st-gal-btn prev" data-gal="-1" aria-label="Previous photo">‹</button><button type="button" class="st-gal-btn next" data-gal="1" aria-label="Next photo">›</button>` : ''}
            <span class="st-gal-n" aria-live="polite">1/${photos.length}</span>
          </div>` : ''}
        <div class="st-eyebrow ${scClass(idx)}">
          <span class="st-swatch"></span><span class="eyebrow">${s.flag ? `${s.flag} ` : ''}${s.city}</span>
          <span class="chip ${STATUS_CHIP[o.status]}">${STATUS_LABEL[o.status]}</span>
          ${o.booked ? html`<span class="chip chip-ok">${icon('check')}Booked</span>` : ''}
          ${o.channel ? html`<span class="chip">${o.channel}</span>` : ''}
        </div>
        ${o.booked ? html`<div class="st-done">${icon('check')}<span><b>Booked.</b> ${[o.pay_note, o.cancel_by ? `Free cancellation until ${dateShort(o.cancel_by)}` : ''].filter(Boolean).map((t) => `${t.replace(/\.$/, '')}.`).join(' ')}</span></div>` : ''}
        <div class="st-pricebox">
          <div class="st-pb-main"><span class="eyebrow">Total for the stay</span>
            <p>${o.price_total !== null && o.price_total !== undefined ? html`<b class="st-big">${money(roundUp(o.price_total, c), c)}</b>` : html`<span class="faint">No price yet</span>`}
              <span class="small muted">${nights ? ` · ${plural(nights, 'night')}` : ''} · whole party</span></p>
            ${o.price_local ? html`<p class="small muted">${money(o.price_local, o.price_currency || c)} in ${o.price_currency || c}</p>` : ''}
          </div>
          ${ppn !== null ? html`<dl class="st-pb-grid">
            <div><dt>Per room per night</dt><dd>${money(roundUp(o.price_total / nights, c), c)}</dd></div>
            <div><dt>Per person per night</dt><dd><b>${money(roundUp(ppn, c), c)}</b></dd></div>
            <div><dt>Per person for the stay</dt><dd>${money(roundUp(o.price_total / p, c), c)}</dd></div>
            ${diff !== null ? html`<div><dt>Vs picked (${chosen.name})</dt><dd>${diffLabel(diff, c)} /night · ${diffLabel(diff * nights, c)} /pax for the stay</dd></div>` : ''}
          </dl>` : ''}
        </div>
        <dl class="facts">
          ${fact('Nights', s.check_in ? `${stayDates(s.check_in, s.check_out)}${nights ? ` · ${plural(nights, 'night')}` : ''}` : nights ? plural(nights, 'night') : '')}
          ${fact('Room', o.room)}
          ${fact('Breakfast', o.breakfast || (listed(am.breakfast) ? amenityText('breakfast', am.breakfast) : ''))}
          ${fact('Check-in', o.check_in_time ? `from ${o.check_in_time}` : '')}
          ${fact('Check-out', o.check_out_time ? `until ${o.check_out_time}` : '')}
          ${fact('Cancellation', o.cancel_policy)}
          ${fact('Cancel by', o.cancel_by ? dateShort(o.cancel_by) + ' ' + o.cancel_by.slice(0, 4) : '')}
          ${fact('Payment', o.pay_note)}
          ${fact('Where to book', o.channel)}
          ${fact('Foreigner registration', o.registration)}
          ${fact('Address', o.address ? html`${o.address}${mapUrl ? html` · <a href="${mapUrl}" target="_blank" rel="noopener noreferrer">Map ${icon('external')}</a>` : ''}` : mapUrl ? html`<a href="${mapUrl}" target="_blank" rel="noopener noreferrer">Open map ${icon('external')}</a>` : '')}
          ${fact('Listing', safeUrl(o.link) ? html`<a href="${safeUrl(o.link)}" target="_blank" rel="noopener noreferrer">Open listing ${icon('external')}</a>` : '')}
        </dl>
        <div class="st-detail-grid">
          <div>
            <h3 class="eyebrow">Score</h3>
            <p class="st-score-big">${sc.total !== null ? html`<b>${sc.total}</b><span class="faint">/100</span>` : html`<span class="faint">Not enough data</span>`}</p>
            <table class="table st-parts"><tbody>${sc.parts.map((x) => html`<tr><th scope="row">${x.label}</th><td class="num faint">×${x.weight}</td><td class="num"><b>${x.value === null ? '–' : x.value}</b></td></tr>`)}</tbody></table>
            <p class="tiny faint">Weighted 30/20/30/20; a part without data is left out and its weight spread over the others.</p>
          </div>
          <div>
            <h3 class="eyebrow">Rating</h3>
            ${(o.ratings || []).length ? html`<ul class="st-list">${o.ratings.map((r) => html`<li>${ratingText(r)}</li>`)}</ul>` : html`<p class="small faint">No ratings yet</p>`}
            <h3 class="eyebrow st-mt">Amenities</h3>
            <ul class="st-amen-list">${AMENITIES.map(([k, label]) => html`<li class="${listed(am[k]) ? (amenityGood(k, am[k]) ? 'yes' : 'no') : 'unk'}"><span>${label}</span><b>${amenityText(k, am[k])}</b></li>`)}</ul>
          </div>
        </div>
        <div class="st-detail-grid">
          ${list('Why (pros)', o.pros, 'st-pros')}
          ${list('Watch out (cons)', o.cons, 'st-cons')}
          ${list('Nearby', o.near)}
          ${list('Walking', (o.walk || []).map((w) => `${w.to} · ${w.min} min`))}
        </div>
        ${o.note ? html`<div class="notice st-mt">${icon('info')}<div><b>Planner's note</b><div>${md(o.note)}</div></div></div>` : ''}
        <div data-review></div>
        ${edit ? html`<div class="form-actions st-mt">
          <button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Delete</button>
          <span class="grow"></span>
          <button type="button" class="btn" data-edit>${icon('edit')}Edit</button>
          ${o.status !== 'chosen' ? html`<button type="button" class="btn btn-primary" data-choose>${icon('check')}Choose this stay</button>` : ''}
        </div>` : ''}`,
      onMount: (dlg, close) => {
        try { history.replaceState(history.state, '', `#option-${o.id}`); } catch { /* ignore */ }
        mountReview(dlg.querySelector('[data-review]'), { targetType: 'stay_option', targetId: o.id, feedback, onSaved: () => syncNow() });
        const track = dlg.querySelector('.st-gal-track');
        if (track) {
          const counter = dlg.querySelector('.st-gal-n');
          const at = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
          track.addEventListener('scroll', () => { counter.textContent = `${at() + 1}/${photos.length}`; }, { passive: true });
          const go = (d) => track.scrollTo({ left: Math.max(0, Math.min(photos.length - 1, at() + d)) * track.clientWidth, behavior: 'smooth' });
          dlg.querySelectorAll('[data-gal]').forEach((b) => b.addEventListener('click', () => go(+b.dataset.gal)));
          track.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } });
        }
        const ch = dlg.querySelector('[data-choose]');
        if (ch) ch.addEventListener('click', async () => { close(); await choose(o); });
        const ed = dlg.querySelector('[data-edit]');
        if (ed) ed.addEventListener('click', () => { close(); optionForm(s, o); });
        const del = dlg.querySelector('[data-del]');
        if (del) del.addEventListener('click', async () => { close(); await deleteOption(o); });
      },
      onClose: () => { if (location.hash === `#option-${o.id}`) { try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* ignore */ } } },
    });
  }

  async function choose(o) {
    const r = await attempt(() => api.post(tripPath(`/stays/options/${o.id}/choose`), { version: o.version }), `${o.name} is now the chosen stay`);
    await syncNow();
    return r;
  }

  async function deleteOption(o) {
    if (!(await confirmDialog(`Delete “${o.name}”? Its reviews stay in the change log.`, { okLabel: 'Delete', danger: true }))) return;
    await attempt(() => api.del(tripPath(`/stays/options/${o.id}`), { version: o.version }), 'Option deleted');
    await syncNow();
  }

  // ---- compare modal ------------------------------------------------------------------------
  function compareModal(s) {
    if (!s) return;
    const opts = sortedOptions(s);
    const pick = new Set(opts.filter((o) => o.status !== 'rejected').slice(0, 4).map((o) => o.id));
    if (pick.size < 2) opts.slice(0, 2).forEach((o) => pick.add(o.id));
    openModal({
      title: `Compare stays · ${s.city}`,
      wide: true,
      className: 'st-modal st-compare',
      body: html`<fieldset class="st-cmp-pick"><legend>Pick 2–4 options</legend>
          ${opts.map((o) => html`<label class="check"><input type="checkbox" value="${o.id}" ${pick.has(o.id) ? 'checked' : ''}> ${o.name} <span class="chip ${STATUS_CHIP[o.status]}">${STATUS_LABEL[o.status]}</span></label>`)}
        </fieldset>
        <p class="tiny faint" data-hint></p>
        <div class="st-cmp-scroll" data-table></div>`,
      onMount: (dlg, close) => {
        const drawTable = () => {
          const sel = opts.filter((o) => pick.has(o.id));
          dlg.querySelector('[data-hint]').textContent = sel.length < 2 ? 'Pick at least 2 options.' : 'The better value in each row is tinted green.';
          render(dlg.querySelector('[data-table]'), sel.length >= 2 ? compareTable(s, sel, opts) : html``);
          dlg.querySelectorAll('[data-cmp-choose]').forEach((b) => b.addEventListener('click', async () => {
            const f = findOption(b.dataset.cmpChoose);
            close();
            if (f) await choose(f.option);
          }));
          dlg.querySelectorAll('[data-cmp-open]').forEach((b) => b.addEventListener('click', () => { close(); openDetail(b.dataset.cmpOpen); }));
        };
        dlg.querySelectorAll('.st-cmp-pick input').forEach((cb) => cb.addEventListener('change', () => {
          if (cb.checked && pick.size >= 4) { cb.checked = false; toast('Compare up to 4 options at a time.'); return; }
          if (cb.checked) pick.add(cb.value); else pick.delete(cb.value);
          drawTable();
        }));
        drawTable();
      },
    });
  }

  function compareTable(s, sel, all) {
    const p = pax();
    const c = cur();
    const chosen = all.find((o) => o.status === 'chosen');
    const scores = new Map(sel.map((o) => [o.id, stayScore(o, s, all)]));
    const ams = new Map(sel.map((o) => [o.id, amenitiesOf(o)]));
    const rows = [];
    const row = (label, cell, value, better) => rows.push({ label, cell, value, better });
    row('Photo', (o) => { const u = (o.photos || []).map((x) => safeUrl(x.url)).find(Boolean); return u ? html`<img class="st-cmp-img" src="${u}" alt="" loading="lazy" referrerpolicy="no-referrer">` : html`<span class="type-tile t-hotel">${icon('bed')}</span>`; });
    row('Per person per night', (o) => { const v = perNight(o, s, p); return v === null ? '–' : html`<b>${money(roundUp(v, c), c)}</b>`; }, (o) => perNight(o, s, p), 'low');
    row('Per person for the stay', (o) => (o.price_total === null || o.price_total === undefined ? '–' : `${money(roundUp(o.price_total / p, c), c)} · ${plural(nightsOf(o, s) || 0, 'night')}`), (o) => (o.price_total === null || o.price_total === undefined ? null : o.price_total / p), 'low');
    if (chosen) row('Difference vs picked', (o) => { if (o.id === chosen.id) return 'Picked'; const a = perNight(o, s, p); const b = perNight(chosen, s, p); return a === null || b === null ? '–' : `${diffLabel(a - b, c)} /night`; });
    row('Score /100', (o) => { const t = scores.get(o.id).total; return t === null ? '–' : html`<b>${t}</b>`; }, (o) => scores.get(o.id).total, 'high');
    for (const key of Object.keys(SCORE_WEIGHTS)) {
      row(html`<span class="st-sub">${PART_LABEL[key]} (×${SCORE_WEIGHTS[key]})</span>`, (o) => { const v = scores.get(o.id).parts.find((x) => x.key === key).value; return v === null ? '–' : String(v); },
        (o) => scores.get(o.id).parts.find((x) => x.key === key).value, 'high');
    }
    const sources = [...new Set(sel.flatMap((o) => (o.ratings || []).map((r) => r.source)))];
    for (const src of sources) {
      const get = (o) => (o.ratings || []).find((r) => r.source === src);
      row(`Rating · ${src}`, (o) => (get(o) ? ratingText(get(o)) : '–'), (o) => (get(o) ? ratingPct(get(o)) : null), 'high');
    }
    const places = [...new Set(sel.flatMap((o) => (o.walk || []).map((w) => w.to)))];
    for (const to of places) {
      const get = (o) => (o.walk || []).find((w) => w.to === to);
      row(`Walk to ${to}`, (o) => (get(o) ? `${get(o).min} min` : '–'), (o) => (get(o) ? get(o).min : null), 'low');
    }
    for (const [k, label] of AMENITIES) {
      if (!sel.some((o) => listed(ams.get(o.id)[k]))) continue;
      row(label, (o) => { const v = ams.get(o.id)[k]; return listed(v) ? html`<span class="st-am ${amenityGood(k, v) ? 'yes' : 'no'}">${amenityGood(k, v) ? '✓' : '✗'} ${amenityText(k, v)}</span>` : html`<span class="faint">–</span>`; },
        (o) => (listed(ams.get(o.id)[k]) ? amenityGood(k, ams.get(o.id)[k]) : null), 'high');
    }
    row('Room', (o) => o.room || '–');
    row('Cancellation', (o) => [o.cancel_policy, o.cancel_by ? `by ${dateShort(o.cancel_by)}` : ''].filter(Boolean).join(' · ') || '–', (o) => scores.get(o.id).parts.find((x) => x.key === 'cancel').value, 'high');
    row('Payment', (o) => o.pay_note || '–');
    row('Check-in / out', (o) => (o.check_in_time || o.check_out_time ? `${o.check_in_time || '–'} / ${o.check_out_time || '–'}` : '–'));
    row('Listing', (o) => html`${safeUrl(o.link) ? html`<a href="${safeUrl(o.link)}" target="_blank" rel="noopener noreferrer">Open listing ↗</a>` : '–'}${safeUrl(o.map_url) ? html` · <a href="${safeUrl(o.map_url)}" target="_blank" rel="noopener noreferrer">Map ↗</a>` : ''}`);

    const best = (r) => {
      if (!r.better) return null;
      const vals = sel.map((o) => r.value(o)).filter((v) => v !== null && v !== undefined && Number.isFinite(v));
      if (vals.length < 2) return null;
      const b = r.better === 'low' ? Math.min(...vals) : Math.max(...vals);
      if (vals.every((v) => v === b)) return null;
      return b;
    };
    const edit = canEdit();
    return html`<table class="table st-cmp">
      <thead><tr><th scope="col"><span class="sr-only">Field</span></th>${sel.map((o) => html`<th scope="col">
        <span class="chip ${STATUS_CHIP[o.status]}">${STATUS_LABEL[o.status]}</span>
        <button type="button" class="btn-link st-cmp-name" data-cmp-open="${o.id}">${o.name}</button>
        ${edit && o.status !== 'chosen' ? html`<button type="button" class="btn btn-sm" data-cmp-choose="${o.id}">Choose this</button>` : ''}
      </th>`)}</tr></thead>
      <tbody>${rows.map((r) => {
        const b = best(r);
        return html`<tr><th scope="row">${r.label}</th>${sel.map((o) => {
          const v = r.value ? r.value(o) : null;
          return html`<td class="${b !== null && v === b ? 'st-best' : ''}">${r.cell(o)}</td>`;
        })}</tr>`;
      })}</tbody>
    </table>`;
  }

  // ---- forms --------------------------------------------------------------------------------
  function sectionForm(s) {
    const trip = state.trip;
    const last = sections.filter((x) => x.check_out).map((x) => x.check_out).sort().pop();
    let version = s ? s.version : null;
    const fill = (v) => html`
      <div class="grid2">
        ${field('City', html`<input name="city" required maxlength="80" value="${v.city || ''}" autocomplete="off">`)}
        ${field('Flag', html`<input name="flag" maxlength="16" value="${v.flag || ''}" placeholder="🇯🇵">`, 'Optional emoji')}
      </div>
      <div class="grid2">
        ${field('Check-in (first night)', html`<input type="date" name="check_in" value="${v.check_in || ''}">`)}
        ${field('Check-out (morning you leave)', html`<input type="date" name="check_out" value="${v.check_out || ''}">`)}
      </div>
      ${field('Notes', html`<textarea name="notes" data-type="lines" rows="4" placeholder="One note per line">${(v.notes || []).join('\n')}</textarea>`, 'One per line, up to 20. **bold**, ==highlight== and [label](https://…) work.')}
      <div class="form-actions">
        ${s ? html`<button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Delete city</button><span class="grow"></span>` : ''}
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${s ? 'Save' : 'Add city'}</button>
      </div>`;
    openModal({
      title: s ? `Edit ${s.city}` : 'Add a city',
      body: html`<form class="form" novalidate></form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        render(form, fill(s || { check_in: last || trip.start_date || '', notes: [] }));
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await submitForm(form, (d) => {
            const body = { ...d, notes: d.notes || [] };
            return s ? api.patch(tripPath(`/stays/sections/${s.id}`), { ...body, version }) : api.post(tripPath('/stays/sections'), body);
          }, { onConflict: (current) => { version = current.version; render(form, fill({ ...current, notes: Array.isArray(current.notes) ? current.notes : [] })); wireDel(); } });
          if (r) { close(); toast(s ? 'City saved' : 'City added', { kind: 'ok' }); await syncNow(); }
        });
        const wireDel = () => {
          const del = form.querySelector('[data-del]');
          if (!del) return;
          del.addEventListener('click', async () => {
            close();
            if (!(await confirmDialog(`Delete ${s.city} and its ${plural((s.options || []).length, 'option')}?`, { okLabel: 'Delete', danger: true }))) return;
            await attempt(() => api.del(tripPath(`/stays/sections/${s.id}`), { version }), 'City deleted');
            await syncNow();
          });
        };
        wireDel();
        form.querySelector('[name=city]').focus();
      },
    });
  }

  function optionForm(s, o) {
    if (!s) return;
    let version = o ? o.version : null;
    const c = cur();
    const lines = {
      photos: (v) => (v || []).map((x) => (x.credit ? `${x.url} | ${x.credit}` : x.url)).join('\n'),
      ratings: (v) => (v || []).map((x) => [x.source, x.score, x.count].filter((y) => y !== null && y !== undefined && y !== '').join(' | ')).join('\n'),
      walk: (v) => (v || []).map((x) => `${x.to} | ${x.min}`).join('\n'),
      text: (v) => (v || []).join('\n'),
    };
    const amSel = (key, label, choices, v) => field(label, html`<select name="am_${key}">${choices.map(([val, l]) => html`<option value="${val}" ${String(listed(v) ? v : '') === val ? 'selected' : ''}>${l}</option>`)}</select>`);
    const YN = [['', 'Not listed'], ['true', 'Yes'], ['false', 'No']];
    const fill = (v) => {
      const a = v.amenities || {};
      return html`
      <fieldset><legend>Basics</legend><div class="form">
        ${field('Name', html`<input name="name" required maxlength="160" value="${v.name || ''}" autocomplete="off">`)}
        <div class="grid3">
          ${field('Status', html`<select name="status">${Object.entries(STATUS_LABEL).map(([k, l]) => html`<option value="${k}" ${(v.status || 'option') === k ? 'selected' : ''}>${l}</option>`)}</select>`)}
          ${field('Where to book', html`<input name="channel" maxlength="80" value="${v.channel || ''}" placeholder="Booking, Agoda, direct…">`)}
          <label class="check st-booked"><input type="checkbox" name="booked" ${v.booked ? 'checked' : ''}> Booked</label>
        </div>
        ${field('Room', html`<input name="room" maxlength="300" value="${v.room || ''}" placeholder="Double room, private bath">`)}
      </div></fieldset>
      <fieldset><legend>Price</legend><div class="form">
        <div class="grid2">
          ${field(`Total for the stay (${c}, whole party)`, html`<input name="price_total" type="number" min="0" step="any" data-type="number" value="${v.price_total ?? ''}">`)}
          ${field('Nights', html`<input name="nights" type="number" min="1" max="366" step="1" data-type="int" value="${v.nights ?? ''}" placeholder="${sectionNights(s) || ''}">`, 'Empty = the city’s nights')}
        </div>
        <div class="grid2">
          ${field('Local price', html`<input name="price_local" type="number" min="0" step="any" data-type="number" value="${v.price_local ?? ''}">`)}
          ${field('Local currency', html`<input name="price_currency" maxlength="3" value="${v.price_currency || ''}" placeholder="JPY">`)}
        </div>
        ${field('Payment', html`<input name="pay_note" maxlength="500" value="${v.pay_note || ''}" placeholder="Pay at the hotel, card">`)}
      </div></fieldset>
      <fieldset><legend>Booking terms</legend><div class="form">
        <div class="grid2">
          ${field('Cancellation', html`<input name="cancel_policy" maxlength="500" value="${v.cancel_policy || ''}" placeholder="Free cancellation / Non-refundable">`)}
          ${field('Cancel by', html`<input type="date" name="cancel_by" value="${v.cancel_by || ''}">`)}
        </div>
        <div class="grid3">
          ${field('Check-in from', html`<input type="time" name="check_in_time" value="${v.check_in_time || ''}">`)}
          ${field('Check-out until', html`<input type="time" name="check_out_time" value="${v.check_out_time || ''}">`)}
          ${field('Breakfast', html`<input name="breakfast" maxlength="200" value="${v.breakfast || ''}" placeholder="Included / extra / none">`)}
        </div>
        ${field('Foreigner registration', html`<input name="registration" maxlength="300" value="${v.registration || ''}">`)}
      </div></fieldset>
      <fieldset><legend>Place</legend><div class="form">
        ${field('Address', html`<input name="address" maxlength="300" value="${v.address || ''}">`)}
        <div class="grid2">
          ${field('Map link', html`<input name="map_url" type="url" maxlength="1000" value="${v.map_url || ''}" placeholder="https://maps…">`)}
          ${field('Listing link', html`<input name="link" type="url" maxlength="1000" value="${v.link || ''}" placeholder="https://…">`)}
        </div>
      </div></fieldset>
      <fieldset><legend>Details</legend><div class="form">
        ${field('Photos', html`<textarea name="photos" rows="3" placeholder="https://…/photo.jpg | Credit">${lines.photos(v.photos)}</textarea>`, 'One per line: url | credit (up to 12)')}
        <div class="grid2">
          ${field('Ratings', html`<textarea name="ratings" rows="3" placeholder="Booking | 9.1 | 1200">${lines.ratings(v.ratings)}</textarea>`, 'source | score | count (up to 6)')}
          ${field('Walking times', html`<textarea name="walk" rows="3" placeholder="Station | 4">${lines.walk(v.walk)}</textarea>`, 'place | minutes (up to 8)')}
        </div>
        <div class="grid3">
          ${field('Pros', html`<textarea name="pros" data-type="lines" rows="3">${lines.text(v.pros)}</textarea>`, 'One per line')}
          ${field('Cons', html`<textarea name="cons" data-type="lines" rows="3">${lines.text(v.cons)}</textarea>`, 'One per line')}
          ${field('Nearby', html`<textarea name="near" data-type="lines" rows="3">${lines.text(v.near)}</textarea>`, 'One per line')}
        </div>
      </div></fieldset>
      <fieldset><legend>Amenities</legend>
        <div class="grid3">
          ${amSel('bath', 'Private bath', YN, a.bath)}
          ${amSel('bed', 'Bed', [['', 'Not listed'], ...Object.entries(BED_LABEL)], a.bed)}
          ${amSel('breakfast', 'Breakfast', [['', 'Not listed'], ['true', 'Included'], ['extra', 'Extra charge'], ['false', 'None']], a.breakfast)}
          ${amSel('lift', 'Lift', YN, a.lift)}
          ${amSel('ac', 'Air con', YN, a.ac)}
          ${amSel('quiet', 'Quiet', YN, a.quiet)}
          ${amSel('kitchen', 'Kitchen', YN, a.kitchen)}
          ${amSel('wifi', 'Wi-Fi', YN, a.wifi)}
          ${amSel('washer', 'Washer', YN, a.washer)}
        </div>
      </fieldset>
      ${field('Note', html`<textarea name="note" rows="3" maxlength="4000">${v.note || ''}</textarea>`)}
      <div class="form-actions">
        <button type="button" class="btn" data-close>Cancel</button>
        <button type="submit" class="btn btn-primary">${o ? 'Save' : 'Add option'}</button>
      </div>`;
    };
    openModal({
      title: o ? `Edit ${o.name}` : `Add an option · ${s.city}`,
      wide: true,
      body: html`<form class="form st-opt-form" novalidate></form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        render(form, fill(o || { status: (s.options || []).some((x) => x.status === 'chosen') ? 'option' : 'chosen' }));
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await submitForm(form, (d) => {
            const body = toOptionBody(d);
            return o ? api.patch(tripPath(`/stays/options/${o.id}`), { ...body, version }) : api.post(tripPath(`/stays/sections/${s.id}/options`), body);
          }, { onConflict: (current) => { version = current.version; render(form, fill(current)); } });
          if (r) { close(); toast(o ? 'Option saved' : 'Option added', { kind: 'ok' }); await syncNow(); }
        });
        form.querySelector('[name=name]').focus();
      },
    });
  }

  // ---- hash: #section-<id> scrolls + rings, #option-<id> opens the detail -------------------
  function followHash() {
    const h = decodeURIComponent(location.hash || '');
    let m = /^#section-([A-Za-z0-9_-]+)$/.exec(h);
    if (m) { goTo(m[1]); return; }
    m = /^#(?:option-|card=stays\|)([A-Za-z0-9_-]+)$/.exec(h);
    if (m && findOption(m[1])) openDetail(m[1]);
  }

  await load();
  draw();
  const hashTimer = setTimeout(followHash, 120); // after the router's scrollTo(0, 0)

  return {
    refresh: async () => { await load(); draw(); },
    unmount() { alive = false; clearTimeout(hashTimer); },
  };
}

/** Form data → option payload (parses "a | b" lines and amenity selects). */
function toOptionBody(d) {
  const split = (t) => String(t || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const parts = (l) => l.split('|').map((x) => x.trim());
  const num = (x) => (x === undefined || x === '' ? null : Number.isFinite(Number(x)) ? Number(x) : x);
  const body = {};
  const amenities = {};
  for (const [k, v] of Object.entries(d)) {
    if (k.startsWith('am_')) {
      if (v === null || v === '') continue;
      amenities[k.slice(3)] = v === 'true' ? true : v === 'false' ? false : v;
    } else body[k] = v;
  }
  body.amenities = amenities;
  body.photos = split(d.photos).map((l) => { const [url, ...credit] = parts(l); return { url, credit: credit.join(' | ') || null }; });
  body.ratings = split(d.ratings).map((l) => { const [source, score, count] = parts(l); return { source, score: num(score), count: num(count) }; });
  body.walk = split(d.walk).map((l) => {
    const p = parts(l);
    if (p.length === 1) { const m = /^(.*?)\s+(\d+)\s*(?:min)?$/i.exec(p[0]); if (m) return { to: m[1], min: Number(m[2]) }; }
    return { to: p[0], min: num((p[1] || '').replace(/\s*min$/i, '')) };
  });
  for (const k of ['pros', 'cons', 'near']) body[k] = body[k] || [];
  if (body.price_currency) body.price_currency = body.price_currency.toUpperCase();
  return body;
}
