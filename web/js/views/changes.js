// Changes: what is decided but not yet published, unreleased changes, and published versions with diffs.
import { html, render } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, syncNow, tripPath, personName, personColor } from '../core/store.js';
import { openModal, submitForm, field, icon, emptyState } from '../core/ui.js';
import { money, ago, dateLong } from '../core/format.js';
import { computePlan, stateChip } from '../shared/plan.js';

const ENTITY = { trip: 'Trip', person: 'Traveller', fx: 'Exchange rate', feedback: 'Review', day: 'Day', item: 'Plan item', stay_section: 'Stay city', stay_option: 'Stay option', expense: 'Expense', settlement: 'Settlement', receipt: 'Receipt', checklist: 'Checklist task', packing: 'Packing item', purchase_group: 'Purchase group', purchase: 'Purchase' };
const FIELD = { title: 'Title', short_title: 'Card title', price_pp: 'Price per person', price_total: 'Price (total)', time_start: 'Time', note: 'Note', detail: 'Details', brief: 'Brief', status: 'Status', booked: 'Booked', done: 'Done', amount: 'Amount', city: 'City', date: 'Date', name: 'Name', kind: 'Type', paid_amount: 'Paid', to_decide: 'To decide', rate_to_base: 'Rate', start_date: 'First day', end_date: 'Last day', subtitle: 'Route', due_date: 'Deadline', charged: 'Charged', label: 'Label' };

export async function mount(el) {
  let openVersion = undefined; // undefined → newest version opens by default (AC-CH-1)
  const showAll = new Set();
  const expanded = new Map(); // version id → changes[]
  const draw = async () => {
    const [vers, recent, tl, fb] = await Promise.all([
      api.get(tripPath('/versions')),
      api.get(tripPath('/changes?limit=60')),
      api.get(tripPath('/timeline')).catch(() => null),
      api.get(tripPath('/feedback')).catch(() => ({ feedback: [] })),
    ]);
    const cur = state.trip.base_currency;
    const latest = vers.versions[0];
    const unreleased = recent.changes.filter((c) => c.id > vers.unreleased.since_change_id && c.entity !== 'feedback');
    const decided = decidedItems(tl, fb.feedback, latest ? latest.created_at : null);
    if (openVersion === undefined) {
      openVersion = latest ? latest.id : null;
      if (latest && !expanded.has(latest.id)) expanded.set(latest.id, (await api.get(tripPath(`/changes?after=${latest.first_change_id - 1}&before=${latest.last_change_id + 1}&limit=500`))).changes);
    }
    render(el, html`<div class="page changes-page">
      <div class="tools"><div class="toolbar">
        <h2 class="grow">Changes</h2>
        ${canEdit() && vers.unreleased.count ? html`<button type="button" class="btn btn-primary" data-publish>${icon('flag')}Publish version</button>` : ''}
      </div></div>
      <section class="ch-summary">
        <div><span class="num-label-dark">Now</span><b>${latest ? latest.label : '—'}</b></div>
        <div><span class="num-label-dark">Versions</span><b>${vers.versions.length}</b></div>
        <div><span class="num-label-dark">Since ${latest ? latest.label : 'start'}</span><b>${vers.unreleased.count} changes</b></div>
        <div><span class="num-label-dark">Cost pp now</span><b>${money(vers.unreleased.cost_pp, cur)}</b></div>
      </section>
      ${decided.length ? html`<section class="card ch-decided"><div class="eyebrow">Decided by reviews, not yet in a version</div>
        <ul class="ch-list">${decided.map((d) => html`<li><span class="type-tile t-${d.item.kind}">${icon('check')}</span>
          <a href="/app/t/${state.trip.id}/timeline#card=${d.item.id}" class="grow ellipsis">${d.item.title}</a>
          ${d.chip ? html`<span class="chip chip-${d.chip.tone}">${d.chip.text}</span>` : ''}<span class="tiny faint">${ago(d.at)}</span></li>`)}</ul></section>` : ''}
      <section class="ch-version ch-unreleased card">
        <div class="ch-vhead"><span class="chip chip-warn">Not published</span><b class="grow">Unreleased changes · ${vers.unreleased.count}</b>
          ${vers.unreleased.cost_delta_pp ? delta(vers.unreleased.cost_delta_pp, cur) : ''}</div>
        ${unreleased.length ? changeList(unreleased, cur, showAll) : html`<p class="small faint">Nothing changed since ${latest ? latest.label : 'the trip was created'}.</p>`}
      </section>
      ${vers.versions.length ? vers.versions.map((v) => html`
        <section class="ch-version card" id="${v.label}">
          <button type="button" class="ch-vhead ch-toggle" data-v="${v.id}" aria-expanded="${openVersion === v.id}">
            <span class="chip chip-accent mono">${v.label}</span>
            <span class="grow ch-sum"><b>${v.summary}</b><span class="tiny faint">${v.by_owner ? 'By' : 'Suggested by'} ${v.by || '—'} · ${dateLong(v.created_at.slice(0, 10))}, ${new Date(v.created_at).toTimeString().slice(0, 5)} · ${v.changes} changes${v.reviews ? ` · ${v.reviews} reviews` : ''}</span></span>
            ${delta(v.cost_delta_pp, cur)}${icon('chevron')}
          </button>
          ${openVersion === v.id ? (expanded.get(v.id) ? changeList(expanded.get(v.id), cur, showAll) : html`<p class="small faint">Loading…</p>`) : ''}
        </section>`) : emptyState('No published versions yet', 'Publish a version to mark a milestone everyone agreed on; the changes since the previous version are grouped under it.')}
    </div>`);

    el.querySelectorAll('[data-showall]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.showall; if (showAll.has(k)) showAll.delete(k); else showAll.add(k); draw(); }));
    el.querySelector('[data-publish]')?.addEventListener('click', () => publish(vers.versions.length + 1, draw));
    el.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', async () => {
      const id = b.dataset.v;
      openVersion = openVersion === id ? null : id;
      if (openVersion && !expanded.has(id)) {
        const v = vers.versions.find((x) => x.id === id);
        draw();
        const r = await api.get(tripPath(`/changes?after=${v.first_change_id - 1}&before=${v.last_change_id + 1}&limit=500`));
        expanded.set(id, r.changes);
      }
      draw();
    }));
    const hash = decodeURIComponent(location.hash.slice(1));
    if (hash && !draw.jumped) { draw.jumped = true; const v = vers.versions.find((x) => x.label === hash); if (v) el.querySelector(`[data-v="${v.id}"]`)?.click(); }
  };
  await draw();
  return { refresh: draw };
}

function delta(d, cur) {
  if (!d) return html`<span class="ch-delta faint small">±0</span>`;
  return html`<span class="ch-delta ${d > 0 ? 'up' : 'down'}" title="Planned cost per person">${money(d, cur, { sign: true })} pp</span>`;
}

function changeList(changes, cur, showAll = new Set()) {
  const visible = changes.filter((c) => c.entity !== 'feedback');
  const reviews = changes.filter((c) => c.entity === 'feedback');
  return html`<ul class="ch-list">${visible.map((c) => html`<li class="ch-row ch-${c.action}">
      <span class="ch-badge">${c.action === 'create' ? 'Added' : c.action === 'delete' ? 'Removed' : c.action === 'restore' ? 'Restored' : 'Changed'}</span>
      <div class="grow">
        <div><span class="faint small">${ENTITY[c.entity] || c.entity}</span> <b>${c.label || ''}</b>
          ${c.cost_delta_pp ? html` <span class="ch-delta small ${c.cost_delta_pp > 0 ? 'up' : 'down'}">${money(c.cost_delta_pp, cur, { sign: true })}</span>` : ''}</div>
        ${c.fields.length ? html`<dl class="ch-fields">${c.fields.map((f) => { const k = `${c.id}:${f.field}`; const long = String(f.before ?? '').length + String(f.after ?? '').length > 280; return html`<dt>${FIELD[f.field] || f.field.replace(/_/g, ' ')}</dt><dd><span class="${long && !showAll.has(k) ? 'ch-clamp' : ''}">${fieldDiff(f)}</span>${long ? html` <button type="button" class="btn-link tiny" data-showall="${k}">${showAll.has(k) ? 'Show less' : 'Show all'}</button>` : ''}</dd>`; })}</dl>` : ''}
        ${c.snapshot && c.action !== 'update' ? html`<div class="tiny faint">${Object.entries(c.snapshot).map(([k, v]) => `${FIELD[k] || k}: ${fmt(v)}`).join(' · ')}</div>` : ''}
        <div class="tiny faint">${c.by || 'Someone'} · ${ago(c.at)}</div>
      </div></li>`)}
    ${reviews.length ? html`<li class="ch-row"><span class="ch-badge">Reviews</span><div class="grow small">${reviews.length} review${reviews.length > 1 ? 's' : ''} (confirm / reject / notes)${reviews.slice(0, 8).map((r) => { const st = r.snapshot?.status || (r.fields.find((f) => f.field === 'status') || {}).after; const note = r.snapshot?.note || (r.fields.find((f) => f.field === 'note') || {}).after; return html`<div class="tiny ch-review"><span class="person pc-${personColor(r.by_person_id)}">${personName(r.by_person_id)}</span> · ${r.label}${st ? html` · <b>${st}</b>` : ''}${note ? html`<q>${note}</q>` : ''}</div>`; })}</div></li>` : ''}
  </ul>`;
}

const fmt = (v) => (v === null || v === undefined || v === '' ? 'none' : typeof v === 'boolean' ? (v ? 'yes' : 'no') : typeof v === 'object' ? JSON.stringify(v).slice(0, 80) : String(v));

/** Word-level diff for text; "old → new" for everything else. */
export function fieldDiff(f) {
  const a = f.before; const b = f.after;
  if (typeof a === 'string' && typeof b === 'string' && (a.length > 30 || b.length > 30)) {
    if (a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim()) return html`<span class="faint">Spacing only</span>`;
    return html`${wordDiff(a, b).map(([op, w]) => (op === 0 ? w : op < 0 ? html`<del>${w}</del>` : html`<ins>${w}</ins>`))}`;
  }
  return html`<del>${fmt(a)}</del> → <ins>${fmt(b)}</ins>`;
}

export function wordDiff(a, b) {
  const A = a.split(/(\s+)/); const B = b.split(/(\s+)/);
  if (A.length * B.length > 250000) return [[-1, a], [1, b]];
  const dp = Array.from({ length: A.length + 1 }, () => new Uint16Array(B.length + 1));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0; let j = 0;
  const push = (op, w) => { const last = out[out.length - 1]; if (last && last[0] === op) last[1] += w; else out.push([op, w]); };
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) { push(0, A[i]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) { push(-1, A[i]); i++; } else { push(1, B[j]); j++; }
  }
  while (i < A.length) push(-1, A[i++]);
  while (j < B.length) push(1, B[j++]);
  return out;
}

/** Items whose agreed state was reached by reviews after the last version. */
function decidedItems(tl, feedback, since) {
  if (!tl) return [];
  const items = tl.days.flatMap((d) => d.items);
  const reviewers = state.view.people.filter((p) => p.user_id).map((p) => p.id);
  const plan = computePlan({ items, feedback, reviewers });
  const latestReview = new Map();
  for (const f of feedback) if (f.target_type === 'item' && f.status) latestReview.set(f.target_id, f.updated_at > (latestReview.get(f.target_id) || '') ? f.updated_at : latestReview.get(f.target_id));
  return items.map((it) => ({ item: it, st: plan.get(it.id), at: latestReview.get(it.id) }))
    .filter((d) => d.st && d.at && (!since || d.at > since) && (d.st.agreed || ['hold', 'kept', 'removed', 'swapped', 'picked'].includes(d.st.state)))
    .map((d) => ({ ...d, chip: stateChip(d.st, personName) }))
    .sort((x, y) => (x.at < y.at ? 1 : -1));
}

function publish(n, after) {
  openModal({
    title: 'Publish a version',
    body: html`<form class="form" novalidate>
      <p class="small muted">Everything changed since the last version is grouped under this one. Everyone sees the version pill in the header.</p>
      ${field('Label', html`<input name="label" maxlength="20" value="v${n}" class="mono">`)}
      ${field('Summary', html`<textarea name="summary" required maxlength="2000" rows="3" placeholder="What changed and why"></textarea>`)}
      <div class="form-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary" type="submit">Publish</button></div></form>`,
    onMount: (dlg, close) => {
      const form = dlg.querySelector('form');
      form.elements.summary.focus();
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await submitForm(form, (d) => api.post(tripPath('/versions'), d));
        if (r) { close(); await syncNow(); after(); }
      });
    },
  });
}
