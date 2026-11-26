// Checklist page: preparation tasks (Prep) + the shared packing list (Packing).
// Spec: docs/features/reference/money-purchases-checklist.md §3 (AC-CL-1…14).
//   Prep    — owner/status filters, countdown + stats, month groups (laptop) / weekly groups (phone),
//             done ticks (editor), item modal with facts + review block, task CRUD (editor).
//   Packing — progress per person, add row, category sections, ticks by person, filters, edit/delete (any member).
// Past trips (end_date < today) are read-only.
// Offline (AC-CL-13): done ticks, packing ticks, packing adds and reviews go through the outbox when the network fails:
// shown at once with a "Waiting to send" chip, sent in order later; a server rejection reverts with a toast.
import { html, render, md, safeUrl } from '../core/html.js';
import { api, outbox, isQueued } from '../core/api.js';
import { state, canEdit, syncNow, tripPath, personName, personColor } from '../core/store.js';
import { openModal, confirmDialog, submitForm, field, icon, toast, emptyState } from '../core/ui.js';
import { money, dateLong, dayName, plural, addDays, daysBetween } from '../core/format.js';
import { mountReview, reviewsFor } from '../components/review.js';

export const title = 'Checklist';

const KINDS = { visa: 'Visa', tour: 'Tour', flight: 'Flight', hotel: 'Hotel', transport: 'Transport', activity: 'Activity', resto: 'Restaurant', document: 'Document', money: 'Money', health: 'Health', other: 'Other' };
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const K = { seg: 'tp-checklist-seg', owner: 'tp-checklist-owner', status: 'tp-checklist-status', phone: 'tp-checklist-phone', pack: 'tp-checklist-packfilter' };
const load = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

/** Local calendar date (the travellers' clock), not UTC. */
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const shortDate = (d) => `${dayName(d)} ${Number(d.slice(8, 10))} ${MONTH[Number(d.slice(5, 7)) - 1].slice(0, 3)}`;
const initial = (id) => (personName(id) || '?').trim().charAt(0).toUpperCase();
const noLinks = (t) => String(t || '').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1');
const bullets = (t) => String(t || '').split(/\s+·\s+|\n/).map((s) => s.trim()).filter(Boolean);

export async function mount(el, ctx) {
  const ui = {
    seg: ctx.query?.get('list') === 'packing' ? 'packing' : load(K.seg, 'prep'),
    owner: load(K.owner, 'all'),
    status: load(K.status, 'all'),
    phone: load(K.phone, 'open'),
    pack: load(K.pack, 'all'),
  };
  let data = { items: [], packing: [] };
  let feedback = [];
  let missing = false;
  let loaded = false;
  const mq = window.matchMedia('(max-width: 759px)');

  const fetchAll = async () => {
    try {
      const [d, f] = await Promise.all([api.get(tripPath('/checklist')), api.get(tripPath('/feedback?type=checklist')).catch(() => ({ feedback: [] }))]);
      data = d; feedback = f.feedback || []; missing = false;
      overlay();
    } catch (e) {
      if (e.status === 404) missing = true; else toast(e.message, { kind: 'error' });
    }
    loaded = true;
  };

  // ---- offline queue overlay ---------------------------------------------------------
  const pend = (kind) => (state.trip ? outbox.pending(state.trip.id, kind) : []);
  const isPend = (kind, id) => pend(kind).some((e) => e.meta.id === id);
  /** Lay the writes still waiting on this device over the server lists (in queue order). */
  const overlay = () => {
    for (const e of pend('checklist-done')) { const it = data.items.find((x) => x.id === e.meta.id); if (it) { it.done = e.meta.done; it.done_by = e.meta.done ? me() : null; } }
    for (const e of pend('packing-tick')) { const p = data.packing.find((x) => x.id === e.meta.id); if (p) p.packed_by = e.meta.packed ? e.meta.by : null; }
    for (const e of pend('packing-create')) if (!data.packing.some((x) => x.id === 'pending-' + e.id)) data.packing.push({ ...e.body, id: 'pending-' + e.id, qty: e.body.qty || 1, packed_by: null, pending: true });
  };
  const waitChip = html`<span class="chip chip-wait cl-wait">${icon('clock')}Waiting to send</span>`;
  const pendingCount = () => ['checklist-done', 'packing-tick', 'packing-create'].reduce((n, k) => n + pend(k).length, 0) + pend('review').filter((e) => e.meta.targetType === 'checklist').length;

  // ---- derived -------------------------------------------------------------------
  const today = () => localToday();
  const trip = () => state.trip;
  const past = () => !!(trip().end_date && trip().end_date < today());
  const me = () => state.view.me?.person_id || null;
  const eve = () => (trip().start_date ? addDays(trip().start_date, -1) : null);
  const dueOf = (it) => it.due_date || eve();
  const ddOf = (it) => { const d = dueOf(it); return d ? daysBetween(today(), d) : null; };
  const ownedBy = (it, pid) => it.owner_mode === 'either' || it.owner_mode === 'both' || (it.owner_mode === 'person' && it.owner_person_id === pid);
  const inOwner = (it) => ui.owner === 'all' || ownedBy(it, ui.owner);
  const confirmedByReview = (it) => reviewsFor(feedback, 'checklist', it.id).some((r) => r.status === 'confirmed');
  const statusOf = (it) => (it.done ? 'done' : it.status === 'waiting' ? 'waiting' : confirmedByReview(it) ? 'confirmed' : it.to_decide ? 'decide' : 'todo');
  const STATUS_LABEL = { done: 'Done', waiting: 'Waiting', confirmed: 'Confirmed by a review', decide: 'To decide', todo: 'To do' };
  const sortTasks = (list) => [...list].sort((a, b) => (dueOf(a) || '9999').localeCompare(dueOf(b) || '9999') || a.position - b.position);

  // ---- small renderers -----------------------------------------------------------
  const ownerBox = (it) => {
    if (it.owner_mode === 'person' && it.owner_person_id) return html`<span class="cl-owner person pc-${personColor(it.owner_person_id)}" title="${personName(it.owner_person_id)}">${personName(it.owner_person_id)}</span>`;
    if (it.owner_mode === 'either' || it.owner_mode === 'both') {
      const ppl = state.view.people.slice(0, 3);
      const label = it.owner_mode === 'either' ? 'Either' : ppl.length > 2 ? 'Everyone' : 'Both';
      return html`<span class="cl-owner cl-owner-multi" title="${label}">${ppl.map((p) => html`<span class="cl-ini pc-${p.color}">${p.name.charAt(0).toUpperCase()}</span>`)}<span class="sr-only">${label}</span></span>`;
    }
    return html`<span class="cl-owner cl-owner-none" aria-hidden="true"></span>`;
  };
  const ownerText = (it) => (it.owner_mode === 'person' && it.owner_person_id ? personName(it.owner_person_id) : it.owner_mode === 'either' ? 'Either' : it.owner_mode === 'both' ? (state.view.people.length > 2 ? 'Everyone' : 'Both') : '');
  const dateChip = (it) => {
    const d = dueOf(it);
    if (!d) return html`<span class="cl-date cl-date-none" aria-label="No deadline"><span class="m">—</span><span class="d">–</span></span>`;
    const dd = ddOf(it);
    const cls = it.done ? 'is-done' : dd < 0 ? 'late' : dd <= 6 ? 'soon' : '';
    return html`<span class="cl-date ${cls} ${it.due_date ? '' : 'eve'}" title="${it.due_date ? `Due ${dateLong(d)}` : `Before the flight (${dateLong(d)})`}"><span class="m">${MON[Number(d.slice(5, 7)) - 1]}</span><span class="d">${Number(d.slice(8, 10))}</span></span>`;
  };
  const daysBox = (it) => {
    const dd = ddOf(it);
    if (it.done || dd === null) return html`<span class="cl-days">–</span>`;
    if (dd < 0) return html`<span class="cl-days late">${-dd}d late</span>`;
    if (dd === 0) return html`<span class="cl-days soon">Today</span>`;
    return html`<span class="cl-days ${dd <= 6 ? 'soon' : ''}">${dd}d</span>`;
  };
  const daysLong = (dd) => (dd < 0 ? `${plural(-dd, 'day')} late` : dd === 0 ? 'Due today' : `${plural(dd, 'day')} remaining`);
  const statusGlyph = (st) => ({ done: icon('check'), waiting: icon('clock'), confirmed: icon('check'), decide: html`<span aria-hidden="true">?</span>`, todo: '' }[st]);
  const tickable = () => canEdit() && !past();
  const statusBox = (it, round = false) => {
    const st = statusOf(it);
    const label = `Done: ${noLinks(it.title)} (${STATUS_LABEL[st]})`;
    return tickable()
      ? html`<button type="button" class="cl-status st-${st} ${round ? 'round' : ''}" data-act="done" data-id="${it.id}" aria-pressed="${!!it.done}" aria-label="${label}" title="${STATUS_LABEL[st]}">${statusGlyph(st)}</button>`
      : html`<span class="cl-status st-${st} ${round ? 'round' : ''} ro" role="img" aria-label="${STATUS_LABEL[st]}" title="${STATUS_LABEL[st]}">${statusGlyph(st)}</span>`;
  };
  const reviewIcons = (it) => reviewsFor(feedback, 'checklist', it.id).filter((r) => r.status || r.note).map((r) => html`
    <span class="cl-rv pc-${personColor(r.person_id)}" title="${personName(r.person_id)}: ${r.status || 'note'}">${r.status === 'confirmed' ? icon('check') : r.status === 'rejected' ? icon('x') : ''}${r.note ? html`<span class="cl-rv-note"></span>` : ''}</span>`);

  const row = (it) => html`
    <li class="cl-row ${it.done ? 'is-done' : ''}" data-row="${it.id}">
      ${dateChip(it)}${ownerBox(it)}${statusBox(it)}${daysBox(it)}
      <button type="button" class="cl-main" data-act="open" data-id="${it.id}">
        <span class="cl-title"><span>${md(noLinks(it.title))}</span>${reviewIcons(it)}${isPend('checklist-done', it.id) ? waitChip : ''}</span>
        ${it.brief ? html`<span class="cl-brief">${md(noLinks(it.brief))}</span>` : ''}
      </button>
      <span class="cl-chev" aria-hidden="true">${icon('chevron')}</span>
    </li>`;

  const phoneRow = (it) => {
    const dd = ddOf(it);
    const d = dueOf(it);
    const who = ownerText(it);
    return html`<li class="cl-prow ${it.done ? 'is-done' : ''}" data-row="${it.id}">
      ${statusBox(it, true)}
      <button type="button" class="cl-main" data-act="open" data-id="${it.id}">
        <span class="cl-title"><span>${md(noLinks(it.title))}</span>${reviewIcons(it)}${isPend('checklist-done', it.id) ? waitChip : ''}</span>
        <span class="cl-meta">${who ? html`<span class="${it.owner_mode === 'person' ? `person pc-${personColor(it.owner_person_id)}` : ''}">${who}</span> · ` : ''}${d ? html`by ${shortDate(d)}` : 'No deadline'}${!it.done && dd !== null && (dd < 0 || dd <= 6) ? html` · <b class="${dd < 0 ? 'late' : 'soon'}">${daysLong(dd)}</b>` : ''}</span>
      </button>
    </li>`;
  };

  // ---- countdown -----------------------------------------------------------------
  const countdown = () => {
    const t = trip();
    if (!t.start_date) return null;
    const n = daysBetween(today(), t.start_date);
    const total = t.end_date ? daysBetween(t.start_date, t.end_date) + 1 : null;
    if (t.end_date && today() > t.end_date) return null;
    if (n > 0) return { big: String(n), text: `${n === 1 ? 'day' : 'days'} to departure`, date: t.start_date };
    if (n === 0) return { big: 'Today', text: 'departure day', date: t.start_date };
    return { big: `Day ${1 - n}`, text: total ? `of ${total}` : 'of the trip', date: t.start_date };
  };

  // ---- PREP (desktop) ------------------------------------------------------------
  const prepDesktop = () => {
    const scoped = data.items.filter(inOwner);
    const open = scoped.filter((i) => !i.done);
    const done = scoped.filter((i) => i.done);
    const week = open.filter((i) => { const dd = ddOf(i); return dd !== null && dd >= 0 && dd <= 6; }).length;
    const over = open.filter((i) => { const dd = ddOf(i); return dd !== null && dd < 0; }).length;
    const cd = countdown();
    const showOpen = ui.status !== 'done';
    const showDone = ui.status !== 'open';
    const groups = new Map();
    for (const it of sortTasks(open)) {
      const d = dueOf(it);
      const key = d ? d.slice(0, 7) : 'none';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(it);
    }
    const head = (key, list) => (key === 'none' ? 'No deadline' : `${MONTH[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`) + ` · ${list.length} open`;
    return html`
      <div class="cl-top">
        ${cd ? html`<div class="cl-count"><span class="cl-count-big">${cd.big}</span><span>${cd.text}</span><span class="cl-count-date">${icon('clock')} ${dateLong(cd.date)}</span></div>` : ''}
        <div class="cl-stat"><span class="eyebrow">Due this week</span><b class="${week ? 'soon' : ''}">${week}</b><span class="small faint">within 7 days</span></div>
        <div class="cl-stat"><span class="eyebrow">Overdue</span><b class="${over ? 'late' : ''}">${over}</b><span class="small faint">${over ? 'past the deadline' : 'nothing late'}</span></div>
        <div class="cl-stat"><span class="eyebrow">Open</span><b>${open.length}</b><span class="small faint">of ${plural(scoped.length, 'task')}</span></div>
      </div>
      ${!scoped.length ? emptyState(data.items.length ? 'Nothing for this person' : 'No preparation tasks yet', data.items.length ? 'Pick another owner to see their tasks.' : 'Visas, insurance, bookings to make before you leave — add them here so nobody forgets.', addBtn())
        : html`
        ${showOpen ? (open.length ? [...groups.entries()].map(([k, list]) => html`
          <section class="cl-group"><h3 class="cl-group-h">${head(k, list)}</h3><ul class="cl-list list-card">${list.map(row)}</ul></section>`)
          : html`<p class="cl-allset">${icon('check')} Everything is done${ui.owner === 'all' ? '' : ' for this person'}.</p>`) : ''}
        ${showDone && done.length ? html`<section class="cl-group"><h3 class="cl-group-h">Done · ${done.length}</h3><ul class="cl-list list-card">${sortTasks(done).map(row)}</ul></section>` : ''}
        ${showDone && !showOpen && !done.length ? html`<p class="cl-allset faint">Nothing is done yet.</p>` : ''}`}`;
  };

  // ---- PREP (phone) --------------------------------------------------------------
  const sundayOf = (d) => { const dow = new Date(d + 'T00:00:00Z').getUTCDay(); return addDays(d, (7 - dow) % 7); };
  const prepPhone = () => {
    const mine = (i) => me() && ownedBy(i, me());
    const scoped = data.items.filter((i) => (ui.phone === 'mine' ? mine(i) : true));
    const open = scoped.filter((i) => !i.done);
    const done = scoped.filter((i) => i.done);
    const cd = countdown();
    const next = sortTasks(open).map(dueOf).find((d) => d && d >= today());
    const over = open.filter((i) => { const dd = ddOf(i); return dd !== null && dd < 0; });
    const groups = new Map();
    const eveDay = eve();
    const eveSun = eveDay ? sundayOf(eveDay) : null;
    for (const it of sortTasks(open)) {
      const d = dueOf(it);
      const dd = ddOf(it);
      let key; let label;
      if (!d) { key = 'z'; label = 'No deadline'; } else if (dd < 0) { key = '0'; label = 'Overdue'; } else if (eveSun && sundayOf(d) === eveSun && d <= eveDay) { key = `1${eveSun}b`; label = 'Before the flight'; } else { const s = sundayOf(d); key = `1${s}`; label = `Due by ${shortDate(s)}`; }
      if (!groups.has(key)) groups.set(key, { label, list: [] });
      groups.get(key).list.push(it);
    }
    const ordered = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([, g]) => g);
    return html`
      <div class="cl-sum card">
        ${cd ? html`<div class="cl-count cl-count-band"><span class="cl-count-big">${cd.big}</span><span>${cd.text} · ${dateLong(cd.date)}</span></div>` : ''}
        <div class="cl-sum-figs">
          <div><span class="eyebrow">Open</span><b>${open.length}</b><span class="small faint">of ${scoped.length}</span></div>
          <div><span class="eyebrow">Next due</span><b class="small-b">${next ? shortDate(next) : '—'}</b></div>
          <div><span class="eyebrow">Overdue</span><b class="${over.length ? 'late' : ''}">${over.length}</b></div>
        </div>
      </div>
      ${!data.items.length ? emptyState('No preparation tasks yet', 'Add visas, insurance and bookings to make before you leave.', addBtn())
        : html`
        ${ordered.map((g) => html`<section class="cl-group"><h3 class="cl-group-h">${g.label} · ${g.list.length} open</h3><ul class="cl-plist list-card">${g.list.map(phoneRow)}</ul></section>`)}
        ${!open.length ? html`<p class="cl-allset">${icon('check')} ${ui.phone === 'mine' && !me() ? 'Pick who you are in Settings to see your tasks.' : 'Nothing open here.'}</p>` : ''}
        ${done.length ? html`<details class="cl-fold" ${ui.phone === 'all' ? 'open' : ''}><summary>Done · ${done.length}</summary><ul class="cl-plist list-card">${sortTasks(done).map(phoneRow)}</ul></details>` : ''}`}
`;
  };

  const addBtn = () => (tickable() ? html`<button type="button" class="btn btn-primary" data-act="add-task">${icon('plus')}Add task</button>` : '');

  // ---- PACKING -------------------------------------------------------------------
  const packCounts = () => {
    const all = data.packing;
    const by = new Map();
    for (const p of all) if (p.packed_by) by.set(p.packed_by, (by.get(p.packed_by) || 0) + 1);
    return {
      all: all.length,
      mine: me() ? all.filter((p) => !p.owner_person_id || p.owner_person_id === me()).length : 0,
      shared: all.filter((p) => !p.owner_person_id).length,
      left: all.filter((p) => !p.packed_by).length,
      packed: all.filter((p) => p.packed_by).length,
      by,
    };
  };
  const packFilter = (p) => (ui.pack === 'mine' ? !p.owner_person_id || p.owner_person_id === me() : ui.pack === 'shared' ? !p.owner_person_id : ui.pack === 'left' ? !p.packed_by : true);
  const packWritable = () => !past();
  const categories = () => [...new Set(data.packing.map((p) => (p.category || '').trim()).filter(Boolean))];

  const packing = () => {
    const c = packCounts();
    const list = data.packing.filter(packFilter);
    const cats = new Map();
    for (const p of list) {
      const k = (p.category || '').trim() || 'Other';
      if (!cats.has(k)) cats.set(k, []);
      cats.get(k).push(p);
    }
    const people = state.view.people;
    const addRow = packWritable() ? html`
      <form class="pk-add" data-form="pack-add" novalidate>
        <label class="pk-add-label"><span class="sr-only">Add an item</span><input name="label" maxlength="200" required placeholder="Add an item" autocomplete="off"></label>
        <label><span class="sr-only">Category</span><input name="category" maxlength="60" list="pk-cats" placeholder="Category" autocomplete="off"></label>
        <label class="pk-qty"><span class="sr-only">Quantity</span><input name="qty" type="number" min="1" max="99" step="1" value="1" data-type="int"></label>
        <label><span class="sr-only">Who packs it</span><select name="owner_person_id"><option value="">Shared</option>${people.map((p) => html`<option value="${p.id}" ${p.id === me() ? 'selected' : ''}>${p.name}</option>`)}</select></label>
        <button type="submit" class="btn btn-primary">${icon('plus')}Add</button>
        <datalist id="pk-cats">${categories().map((k) => html`<option value="${k}"></option>`)}</datalist>
      </form>` : '';
    return html`
      <div class="pk-head card">
        <div class="pk-head-row">
          <b>${c.packed} of ${c.all} packed</b><span class="faint">· ${c.left} left</span>
          <span class="pk-people">${people.map((p) => html`<span class="pk-person pc-${p.color}"><span class="dot"></span>${p.name} <b>${c.by.get(p.id) || 0}</b></span>`)}</span>
        </div>
        <div class="pk-meter" role="img" aria-label="${c.packed} of ${c.all} packed">${people.map((p) => (c.by.get(p.id) ? html`<span class="pc-${p.color}" style="width:${((c.by.get(p.id) / Math.max(1, c.all)) * 100).toFixed(2)}%"></span>` : ''))}</div>
      </div>
      ${mq.matches ? '' : addRow}
      ${!c.all ? emptyState('Nothing to pack yet', packWritable() ? 'Add what to bring — everyone in the trip can add, tick and edit items.' : 'This trip is over.')
        : !list.length ? html`<p class="cl-allset">${ui.pack === 'left' ? html`${icon('check')} Everything is packed.` : 'Nothing here with this filter.'}</p>`
        : [...cats.entries()].map(([k, items]) => html`
          <section class="cl-group pk-cat"><h3 class="cl-group-h">${k} <span class="faint">${items.filter((p) => p.packed_by).length} of ${items.length}</span></h3>
            <ul class="list-card pk-list">${items.map(packRow)}</ul></section>`)}
      ${mq.matches ? addRow : ''}`;
  };
  const packRow = (p) => {
    const packedBy = p.packed_by;
    const label = `Packed: ${p.label}`;
    const tick = packWritable() && !p.pending
      ? html`<button type="button" class="pk-tick ${mq.matches ? 'round' : ''} ${packedBy ? `on pc-${personColor(packedBy)}` : ''}" data-act="tick" data-id="${p.id}" aria-pressed="${!!packedBy}" aria-label="${label}" title="${packedBy ? `Packed by ${personName(packedBy)}` : 'Not packed'}">${packedBy ? initial(packedBy) : ''}</button>`
      : html`<span class="pk-tick ro ${packedBy ? `on pc-${personColor(packedBy)}` : ''}" role="img" aria-label="${packedBy ? `Packed by ${personName(packedBy)}` : 'Not packed'}">${packedBy ? initial(packedBy) : ''}</span>`;
    return html`<li class="pk-row ${packedBy ? 'is-packed' : ''}">
      ${tick}
      <span class="pk-label">${p.label}${p.qty > 1 ? html` <span class="faint">×${p.qty}</span>` : ''}${p.pending || isPend('packing-tick', p.id) ? html` ${waitChip}` : ''}</span>
      ${p.owner_person_id ? html`<span class="chip person pc-${personColor(p.owner_person_id)}">${personName(p.owner_person_id)}</span>` : html`<span class="chip chip-soft">Shared</span>`}
      ${packWritable() && !p.pending ? html`<button type="button" class="icon-btn" data-act="edit-pack" data-id="${p.id}" aria-label="Edit ${p.label}">${icon('edit')}</button>` : ''}
    </li>`;
  };

  // ---- toolbar + page ------------------------------------------------------------
  const seg = (name, value, options) => html`<div class="seg" role="group" aria-label="${name}">${options.map(([v, label, n, cls]) => html`<button type="button" data-seg="${name}" data-v="${v}" aria-pressed="${value === v}">${cls ? html`<span class="dot ${cls}"></span> ` : ''}${label}${n !== undefined ? html`<span class="n">${n}</span>` : ''}</button>`)}</div>`;

  const toolbar = () => {
    const phone = mq.matches;
    // Phone: Checklist | Purchases are the frame's sticky place tabs (AC-FR-2); the page keeps Prep | Packing.
    const listTabs = seg('seg', ui.seg, [['prep', 'Prep'], ['packing', 'Packing']]);
    if (ui.seg === 'packing') {
      const c = packCounts();
      const opts = phone ? [['left', 'Left', c.left], ...(me() ? [['mine', 'Mine', c.mine]] : []), ['all', 'All', c.all]]
        : [['all', 'All', c.all], ...(me() ? [['mine', 'Mine', c.mine]] : []), ['shared', 'Shared', c.shared], ['left', 'Left', c.left]];
      if (!opts.some((o) => o[0] === ui.pack)) ui.pack = opts[0][0];
      return html`${listTabs}${seg('pack', ui.pack, opts)}<span class="grow"></span>${phone ? '' : html`<span class="small muted">${c.packed} of ${c.all} packed</span>`}`;
    }
    if (phone) {
      const mineN = me() ? data.items.filter((i) => ownedBy(i, me()) && !i.done).length : 0;
      const opts = [['open', 'Open', data.items.filter((i) => !i.done).length], ...(me() ? [['mine', 'Mine', mineN]] : []), ['all', 'All', data.items.length]];
      if (!opts.some((o) => o[0] === ui.phone)) ui.phone = 'open';
      return html`${listTabs}${seg('phone', ui.phone, opts)}<span class="grow"></span>${tickable() ? html`<button type="button" class="btn btn-sm btn-primary" data-act="add-task" aria-label="Add task">${icon('plus')}</button>` : ''}`;
    }
    const people = state.view.people;
    if (ui.owner !== 'all' && !people.some((p) => p.id === ui.owner)) ui.owner = 'all';
    const scoped = data.items.filter(inOwner);
    return html`${listTabs}
      <span class="toolbar-label">Owner</span>${seg('owner', ui.owner, [['all', 'All'], ...people.map((p) => [p.id, p.name, undefined, `pc-${p.color}`])])}
      <span class="toolbar-label">Status</span>${seg('status', ui.status, [['all', 'All'], ['open', 'Open'], ['done', 'Done']])}
      <span class="grow"></span><span class="small muted" aria-live="polite">${scoped.filter((i) => i.done).length} of ${scoped.length} done</span>
      ${tickable() ? html`<button type="button" class="btn btn-sm btn-primary" data-act="add-task">${icon('plus')}Add task</button>` : ''}`;
  };

  const draw = () => {
    if (!loaded) { render(el, html`<div class="page"><p class="faint" style="padding:24px 0">Loading…</p></div>`); return; }
    if (missing) { render(el, html`<div class="page">${emptyState('Checklist unavailable', 'This part of the app is not available right now.')}</div>`); return; }
    const focusId = document.activeElement?.closest?.('[data-id]')?.dataset.id;
    const focusAct = document.activeElement?.dataset?.act;
    render(el, html`<div class="page cl-page ${mq.matches ? 'is-phone' : ''}">
      <div class="tools"><div class="toolbar">${toolbar()}</div></div>
      ${past() ? html`<p class="notice cl-past">${icon('info')}<span>This trip is over — the checklist is read-only.</span></p>` : ''}
      ${!past() && ui.seg === 'packing' && !me() ? html`<p class="notice cl-past">${icon('info')}<span>To tick items as packed, pick who you are: <a href="/app/t/${trip().id}/settings#you">Trip settings → You are</a>.</span></p>` : ''}
      ${pendingCount() ? html`<p class="notice notice-warn cl-pending">${icon('clock')}<span>${pendingCount() === 1 ? '1 change waits on this device: it is sent' : `${pendingCount()} changes wait on this device: they are sent`} in order when the connection is back.</span></p>` : ''}
      <div class="cl-body">${ui.seg === 'packing' ? packing() : mq.matches ? prepPhone() : prepDesktop()}</div>
    </div>`);
    if (focusId && focusAct) el.querySelector(`[data-act="${focusAct}"][data-id="${CSS.escape(focusId)}"]`)?.focus();
  };

  // ---- actions -------------------------------------------------------------------
  const toggleDone = async (id) => {
    const it = data.items.find((x) => x.id === id);
    if (!it || !tickable()) return;
    const next = !it.done;
    const rows = [...el.querySelectorAll('[data-act="done"]')].map((b) => b.dataset.id);
    const neighbour = rows[rows.indexOf(id) + 1] || rows[rows.indexOf(id) - 1];
    it.done = next; it.done_by = next ? me() : null;
    draw();
    el.querySelector(`[data-act="done"][data-id="${CSS.escape(neighbour || id)}"]`)?.focus();
    try {
      const r = await api.post(tripPath(`/checklist/${id}/done`), { done: next }, { queue: { label: `${next ? 'Done' : 'Not done'}: ${noLinks(it.title)}`, meta: { kind: 'checklist-done', id, done: next } } });
      if (isQueued(r)) { draw(); return; }
      Object.assign(it, r.item);
      syncNow();
    } catch (e) {
      it.done = !next;
      draw();
      toast(`Not saved: ${e.message}`, { kind: 'error' });
    }
  };

  const toggleTick = async (id) => {
    const p = data.packing.find((x) => x.id === id);
    if (!p || past() || p.pending) return;
    if (!me()) { toast('Pick who you are in this trip first (Settings → You are).', { kind: 'warn' }); return; }
    const prev = p.packed_by;
    p.packed_by = prev ? null : me();
    draw();
    try {
      const r = await api.post(tripPath(`/packing/${id}/tick`), { packed: !prev }, { queue: { label: `${prev ? 'Unpacked' : 'Packed'}: ${p.label}`, meta: { kind: 'packing-tick', id, packed: !prev, by: me() } } });
      if (isQueued(r)) { draw(); return; }
      Object.assign(p, r.item);
      syncNow();
    } catch (e) {
      p.packed_by = prev;
      draw();
      toast(`Not saved: ${e.message}`, { kind: 'error' });
    }
  };

  const addPack = async (form) => {
    const r = await submitForm(form, (d) => {
      const body = { label: d.label, category: d.category, qty: d.qty || 1, owner_person_id: d.owner_person_id };
      return api.post(tripPath('/packing'), body, { queue: { label: `Add to packing: ${d.label}`, meta: { kind: 'packing-create' } } });
    });
    if (!r) return;
    if (isQueued(r)) data.packing.push({ ...r.entry.body, id: 'pending-' + r.entry.id, qty: r.entry.body.qty || 1, packed_by: null, pending: true });
    else data.packing.push(r.item);
    const owner = form.elements.owner_person_id.value;
    const cat = form.elements.category.value;
    draw();
    const f = el.querySelector('[data-form="pack-add"]');
    if (f) { f.elements.owner_person_id.value = owner; f.elements.category.value = cat; f.elements.label.focus(); }
    if (!isQueued(r)) syncNow();
  };

  const editPack = (id) => {
    const p = data.packing.find((x) => x.id === id);
    if (!p || p.pending) return;
    const people = state.view.people;
    openModal({
      title: 'Edit packing item',
      body: html`<form class="form" novalidate>
        ${field('Item', html`<input name="label" required maxlength="200" value="${p.label}">`)}
        <div class="grid2">
          ${field('Category', html`<input name="category" maxlength="60" list="pk-cats-edit" value="${p.category || ''}"><datalist id="pk-cats-edit">${categories().map((k) => html`<option value="${k}"></option>`)}</datalist>`)}
          ${field('Quantity', html`<input name="qty" type="number" min="1" max="99" step="1" data-type="int" value="${p.qty}">`)}
        </div>
        <fieldset><legend>Who packs it</legend><div class="seg pk-who">
          <label class="pk-radio"><input type="radio" name="owner" value="" ${p.owner_person_id ? '' : 'checked'}><span>Shared</span></label>
          ${people.map((x) => html`<label class="pk-radio"><input type="radio" name="owner" value="${x.id}" ${p.owner_person_id === x.id ? 'checked' : ''}><span class="person pc-${x.color}">${x.name}</span></label>`)}
        </div></fieldset>
        <div class="pk-confirm" hidden><p>Delete “${p.label}” from the list for everyone?</p><div class="row gap"><button type="button" class="btn btn-danger btn-sm" data-yes>Delete</button><button type="button" class="btn btn-sm" data-no>Keep it</button></div></div>
        <div class="form-actions"><button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Delete</button><span class="grow"></span><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn btn-primary">Save</button></div>
      </form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        let version = p.version;
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await submitForm(form, (d) => api.patch(tripPath(`/packing/${p.id}`), { version, label: d.label, category: d.category, qty: d.qty || 1, owner_person_id: d.owner || null }), {
            onConflict: (cur) => { version = cur.version; form.elements.label.value = cur.label; form.elements.category.value = cur.category || ''; form.elements.qty.value = cur.qty; },
          });
          if (r) { Object.assign(p, r.item); close(); draw(); syncNow(); }
        });
        const confirm = dlg.querySelector('.pk-confirm');
        dlg.querySelector('[data-del]').onclick = () => { confirm.hidden = false; confirm.querySelector('[data-no]').focus(); };
        confirm.querySelector('[data-no]').onclick = () => { confirm.hidden = true; };
        confirm.querySelector('[data-yes]').onclick = async () => {
          try {
            await api.del(tripPath(`/packing/${p.id}`), { version });
            data.packing = data.packing.filter((x) => x.id !== p.id);
            close(); draw(); syncNow();
          } catch (e) {
            if (e.status === 404) { data.packing = data.packing.filter((x) => x.id !== p.id); close(); draw(); return; }
            toast(`Not deleted: ${e.message}`, { kind: e.status === 409 ? 'warn' : 'error' });
          }
        };
      },
    });
  };

  // ---- task modal + form ---------------------------------------------------------
  const priceText = (it) => {
    const cur = trip().base_currency;
    if (it.price === null || it.price === undefined) return html`<span class="faint">not yet priced</span>`;
    if (Number(it.price) === 0) return 'no cost';
    return html`${it.est_amount ? html`${money(it.est_amount, it.est_currency || cur)} · ` : ''}<b>${money(it.price, cur)}</b> per person${it.est_placeholder ? html` <span class="chip chip-warn">estimate</span>` : ''}${it.in_total ? '' : html` <span class="chip chip-soft">not in the trip total</span>`}`;
  };

  const openTask = (id) => {
    const it = data.items.find((x) => x.id === id);
    if (!it) return;
    const dd = ddOf(it);
    const d = dueOf(it);
    const over = !it.done && dd !== null && dd < 0;
    const det = bullets(it.detail);
    openModal({
      title: 'Preparation task',
      wide: true,
      body: html`
        <div class="row gap wrap-row cl-chips"><span class="chip chip-accent">Preparation</span>${it.to_decide ? html`<span class="chip chip-warn">To decide</span>` : ''}${it.status === 'waiting' && !it.done ? html`<span class="chip">${icon('clock')}Waiting</span>` : ''}${over ? html`<span class="chip chip-bad">Overdue</span>` : ''}${it.done ? html`<span class="chip chip-ok">${icon('check')}Done</span>` : ''}</div>
        <h3 class="cl-modal-title">${md(it.title)}</h3>
        <dl class="facts cl-facts">
          <div><dt>Date</dt><dd>Preparation, before departure</dd></div>
          <div><dt>Who</dt><dd>${ownerText(it) ? html`<span class="${it.owner_mode === 'person' ? `person pc-${personColor(it.owner_person_id)}` : ''}">${ownerText(it)}</span>` : html`<span class="faint">No owner</span>`}</dd></div>
          <div><dt>Deadline</dt><dd>${d ? html`${it.due_date ? dateLong(d) : html`Before the flight · ${dateLong(d)}`}${!it.done && dd !== null ? html` · <span class="${dd < 0 ? 'late' : dd <= 6 ? 'soon' : ''}">${dd < 0 ? 'overdue' : daysLong(dd).toLowerCase()}</span>` : ''}` : html`<span class="faint">No deadline</span>`}</dd></div>
          <div><dt>Type</dt><dd>${KINDS[it.kind] || it.kind}</dd></div>
          <div><dt>Price</dt><dd>${priceText(it)}</dd></div>
          <div><dt>To decide</dt><dd>${it.to_decide ? 'Yes' : 'No'}</dd></div>
          <div><dt>Done</dt><dd>${it.done ? html`Yes${it.done_by ? html` · <span class="person pc-${personColor(it.done_by)}">${personName(it.done_by)}</span>` : ''}${it.done_at ? html` · ${dateLong(it.done_at.slice(0, 10))}` : ''}` : 'No'}</dd></div>
          ${safeUrl(it.map_url) ? html`<div><dt>Map</dt><dd><a href="${safeUrl(it.map_url)}" target="_blank" rel="noopener noreferrer">${icon('pin')} Open map</a></dd></div>` : ''}
        </dl>
        ${it.brief ? html`<p class="muted">${md(it.brief)}</p>` : ''}
        ${det.length ? html`<div class="cl-sec"><span class="eyebrow">Details</span><ul class="cl-bullets">${det.map((b) => html`<li>${md(b)}</li>`)}</ul></div>` : ''}
        ${it.note ? html`<div class="cl-sec"><span class="eyebrow">Note</span><p>${md(it.note)}</p></div>` : ''}
        ${it.done ? html`<div class="cl-donebox">${icon('check')}<span>Done${it.done_by ? html` by <b>${personName(it.done_by)}</b>` : ''}${it.done_at ? html` on ${dateLong(it.done_at.slice(0, 10))}` : ''}${it.price ? html` · ${money(it.price, trip().base_currency)} per person` : ''}</span></div>` : ''}
        <div class="cl-review"></div>
        ${tickable() ? html`<div class="form-actions cl-modal-actions">
          <button type="button" class="btn btn-danger-ghost" data-m="delete">${icon('trash')}Delete</button><span class="grow"></span>
          <button type="button" class="btn" data-m="edit">${icon('edit')}Edit</button>
          <button type="button" class="btn btn-primary" data-m="done">${icon('check')}${it.done ? 'Mark as not done' : 'Mark done'}</button></div>` : ''}`,
      onMount: (dlg, close) => {
        if (!past()) mountReview(dlg.querySelector('.cl-review'), { targetType: 'checklist', targetId: it.id, feedback, label: noLinks(it.title), onSaved: () => syncNow() });
        else render(dlg.querySelector('.cl-review'), html`<p class="small faint">Reviews are closed: this trip is over.</p>`);
        dlg.querySelector('[data-m="edit"]')?.addEventListener('click', () => { close(); taskForm(it); });
        dlg.querySelector('[data-m="done"]')?.addEventListener('click', () => { close(); toggleDone(it.id); });
        dlg.querySelector('[data-m="delete"]')?.addEventListener('click', async () => {
          close();
          if (!(await confirmDialog(`Delete the task “${noLinks(it.title)}” for everyone?`, { okLabel: 'Delete', danger: true }))) return;
          try { await api.del(tripPath(`/checklist/${it.id}`), { version: it.version }); data.items = data.items.filter((x) => x.id !== it.id); draw(); syncNow(); toast('Task deleted', { kind: 'ok' }); }
          catch (e) { toast(`Not deleted: ${e.message}`, { kind: e.status === 409 ? 'warn' : 'error' }); syncNow(); }
        });
      },
    });
  };

  const taskForm = (it = null) => {
    const v = it || { kind: 'other', owner_mode: 'none', status: 'todo', in_total: true };
    const cur = trip().base_currency;
    const ownerVal = v.owner_mode === 'person' ? v.owner_person_id : v.owner_mode === 'none' ? '' : v.owner_mode;
    openModal({
      title: it ? 'Edit task' : 'New preparation task',
      wide: true,
      body: html`<form class="form" novalidate>
        ${field('Task', html`<input name="title" required maxlength="300" value="${v.title || ''}" placeholder="Apply for the e-visa">`, 'Supports **bold**, ==highlight== and [[to check]]')}
        <div class="grid3">
          ${field('Type', html`<select name="kind">${Object.entries(KINDS).map(([k, l]) => html`<option value="${k}" ${v.kind === k ? 'selected' : ''}>${l}</option>`)}</select>`)}
          ${field('Who', html`<select name="owner_person_id"><option value="">No owner</option>${state.view.people.map((p) => html`<option value="${p.id}" ${ownerVal === p.id ? 'selected' : ''}>${p.name}</option>`)}<option value="either" ${ownerVal === 'either' ? 'selected' : ''}>Either of us</option><option value="both" ${ownerVal === 'both' ? 'selected' : ''}>${state.view.people.length > 2 ? 'Everyone' : 'Both'}</option></select>`)}
          ${field('Deadline', html`<input name="due_date" type="date" value="${v.due_date || ''}">`, trip().start_date ? `Empty = before the flight (${dateLong(eve())})` : 'Empty = no deadline')}
        </div>
        <div class="grid3">
          ${field('Status', html`<select name="status"><option value="todo" ${v.status === 'todo' ? 'selected' : ''}>To do</option><option value="waiting" ${v.status === 'waiting' ? 'selected' : ''}>Waiting (on someone else)</option></select>`)}
          ${field(`Price per person (${cur})`, html`<input name="price" type="number" min="0" step="any" data-type="number" value="${v.price ?? ''}">`, 'Empty = not priced · 0 = no cost')}
          ${field('Local price', html`<div class="row gap"><input name="est_amount" type="number" min="0" step="any" data-type="number" value="${v.est_amount ?? ''}" aria-label="Local amount"><input name="est_currency" maxlength="3" value="${v.est_currency || ''}" placeholder="JPY" aria-label="Local currency" class="cl-cur"></div>`)}
        </div>
        <div class="row gap wrap-row">
          <label class="check"><input type="checkbox" name="to_decide" ${v.to_decide ? 'checked' : ''}>To decide</label>
          <label class="check"><input type="checkbox" name="in_total" ${v.in_total !== false ? 'checked' : ''}>Count in the trip total</label>
          <label class="check"><input type="checkbox" name="est_placeholder" ${v.est_placeholder ? 'checked' : ''}>Price is an estimate</label>
        </div>
        ${field('Brief', html`<input name="brief" maxlength="500" value="${v.brief || ''}" placeholder="One line shown under the title">`)}
        ${field('Details', html`<textarea name="detail" maxlength="4000" rows="3" placeholder="One bullet per line (or separated by ·)">${v.detail || ''}</textarea>`)}
        ${field('Note', html`<textarea name="note" maxlength="2000" rows="2">${v.note || ''}</textarea>`)}
        ${field('Map link', html`<input name="map_url" type="url" maxlength="1000" value="${v.map_url || ''}" placeholder="https://maps.google.com/…">`)}
        <div class="form-actions"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn btn-primary">${it ? 'Save' : 'Add task'}</button></div>
      </form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        let version = it?.version;
        form.elements.title.focus();
        const payload = (d) => {
          const o = d.owner_person_id;
          const body = { ...d, owner_mode: !o ? 'none' : o === 'either' || o === 'both' ? o : 'person', owner_person_id: o && o !== 'either' && o !== 'both' ? o : null };
          if (body.est_currency) body.est_currency = body.est_currency.toUpperCase();
          return body;
        };
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await submitForm(form, (d) => (it ? api.patch(tripPath(`/checklist/${it.id}`), { ...payload(d), version }) : api.post(tripPath('/checklist'), payload(d))), {
            onConflict: (current) => {
              version = current.version;
              for (const k of ['title', 'due_date', 'brief', 'detail', 'note', 'map_url', 'price', 'est_amount', 'est_currency', 'kind', 'status']) if (form.elements[k]) form.elements[k].value = current[k] ?? '';
              form.elements.owner_person_id.value = current.owner_mode === 'person' ? current.owner_person_id : current.owner_mode === 'none' ? '' : current.owner_mode;
              for (const k of ['to_decide', 'in_total', 'est_placeholder']) form.elements[k].checked = !!current[k];
            },
          });
          if (!r) return;
          close();
          toast(it ? 'Task saved' : 'Task added', { kind: 'ok' });
          syncNow();
        });
      },
    });
  };

  // ---- events --------------------------------------------------------------------
  const onClick = (e) => {
    const s = e.target.closest('[data-seg]');
    if (s) {
      const name = s.dataset.seg;
      ui[name] = s.dataset.v;
      keep(K[name], s.dataset.v);
      draw();
      el.querySelector(`[data-seg="${name}"][data-v="${CSS.escape(s.dataset.v)}"]`)?.focus();
      return;
    }
    const a = e.target.closest('[data-act]');
    if (!a) return;
    const id = a.dataset.id;
    if (a.dataset.act === 'done') toggleDone(id);
    else if (a.dataset.act === 'open') openTask(id);
    else if (a.dataset.act === 'add-task') taskForm();
    else if (a.dataset.act === 'tick') toggleTick(id);
    else if (a.dataset.act === 'edit-pack') editPack(id);
  };
  const onSubmit = (e) => {
    const f = e.target.closest('[data-form="pack-add"]');
    if (!f) return;
    e.preventDefault();
    if (!f.elements.label.value.trim()) { f.elements.label.focus(); f.elements.label.setAttribute('aria-invalid', 'true'); return; }
    addPack(f);
  };
  el.addEventListener('click', onClick);
  el.addEventListener('submit', onSubmit);
  const onMq = () => draw();
  mq.addEventListener('change', onMq);

  const refresh = async () => { await fetchAll(); draw(); };
  draw();
  await refresh();

  return {
    refresh,
    unmount() { el.removeEventListener('click', onClick); el.removeEventListener('submit', onSubmit); mq.removeEventListener('change', onMq); },
  };
}
