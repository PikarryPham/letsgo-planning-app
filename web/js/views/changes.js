// Changes: what is decided but not yet published, unreleased changes, and published versions with diffs
// (one row per entity with Before/After lines). Phones get a version list and a bottom sheet per version.
import { html, render, md } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, syncNow, tripPath, personName, personColor } from '../core/store.js';
import { openModal, submitForm, field, icon, emptyState } from '../core/ui.js';
import { money, ago, dateLong, dateShort } from '../core/format.js';
import { computePlan, stateChip } from '../shared/plan.js';

const ENTITY = { trip: 'Chuyến đi', person: 'Người đi', fx: 'Tỷ giá', feedback: 'Góp ý', day: 'Ngày', item: 'Mục kế hoạch', stay_section: 'Thành phố lưu trú', stay_option: 'Phương án chỗ ở', expense: 'Khoản chi', settlement: 'Khoản thanh toán', receipt: 'Hóa đơn', checklist: 'Việc chuẩn bị', packing: 'Đồ mang theo', purchase_group: 'Nhóm mua trước', purchase: 'Mua trước' };
const FIELD = { title: 'Tiêu đề', short_title: 'Tiêu đề thẻ', price_pp: 'Giá mỗi người', price_total: 'Giá (tổng)', time_start: 'Giờ', note: 'Ghi chú', detail: 'Chi tiết', brief: 'Tóm tắt', status: 'Trạng thái', booked: 'Đã đặt', done: 'Xong', amount: 'Số tiền', city: 'Thành phố', date: 'Ngày', name: 'Tên', kind: 'Loại', paid_amount: 'Đã trả', to_decide: 'Cần quyết định', rate_to_base: 'Tỷ giá', start_date: 'Ngày đầu', end_date: 'Ngày cuối', subtitle: 'Tuyến đi', due_date: 'Hạn', charged: 'Đã bị trừ', label: 'Nhãn' };

const STATUS_WORD = { confirmed: 'Đã đồng ý', rejected: 'Không đồng ý' };
const KIND = { added: 'Đã thêm', changed: 'Đã sửa', removed: 'Đã xóa' };
const PHONE = '(max-width: 759px)';
// Fields that make up a row's "line"; any other changed field is listed under "Also changed" (AC-CH-6).
const LINE = new Set(['kind', 'title', 'name', 'label', 'time_start', 'duration', 'price_pp', 'price_total', 'amount', 'currency']);
const PREP = new Set(['checklist', 'packing', 'purchase_group', 'purchase']);
const STAY = new Set(['stay_section', 'stay_option']);
const SECTION = { prep: 'Chuẩn bị', stay: 'Lưu trú', other: 'Chung' };

export async function mount(el) {
  const mq = window.matchMedia(PHONE);
  let openVersion = undefined; // undefined → newest version opens by default (AC-CH-1)
  const showAll = new Set();
  const expanded = new Map(); // version id → changes[]
  let vers = null;
  const load = async (v) => {
    if (!expanded.has(v.id)) expanded.set(v.id, await fetchRange(v.first_change_id - 1, v.last_change_id + 1));
    return expanded.get(v.id);
  };
  // AC-CH-10: #<label> opens and scrolls to that version; on phones it opens the version sheet.
  const goTo = async (label) => {
    const v = vers && vers.versions.find((x) => x.label === label);
    if (!v) return;
    if (mq.matches) { openSheet(v, await load(v), state.trip.base_currency, showAll); return; }
    openVersion = v.id;
    await load(v);
    await draw();
    el.querySelector(`[data-v="${v.id}"]`)?.closest('.ch-version')?.scrollIntoView({ block: 'start' });
  };
  const draw = async () => {
    const [tl, fb] = await Promise.all([
      api.get(tripPath('/timeline')).catch(() => null),
      api.get(tripPath('/feedback')).catch(() => ({ feedback: [] })),
    ]);
    let recent = null;
    let loadError = null;
    try {
      vers = await api.get(tripPath('/versions'));
      recent = await fetchRange(vers.unreleased.since_change_id); // only what is not in a version yet
    } catch (e) { vers = null; loadError = e; }
    const cur = state.trip.base_currency;
    const latest = vers && vers.versions[0];
    const decided = decidedItems(tl, fb.feedback, latest ? latest.created_at : null);
    const decidedPanel = decided.length ? html`<section class="card ch-decided"><div class="eyebrow">Đã quyết định qua góp ý, chưa vào phiên bản nào</div>
        <ul class="ch-list">${decided.map((d) => html`<li><span class="type-tile t-${d.item.kind}">${icon('check')}</span>
          <a href="/app/t/${state.trip.id}/timeline#card=${d.item.id}" class="grow ellipsis">${d.item.title}</a>
          ${d.chip ? html`<span class="chip chip-${d.chip.tone}">${d.chip.text}</span>` : ''}<span class="tiny faint">${ago(d.at)}</span></li>`)}</ul></section>` : '';
    if (loadError) {
      // AC-CH-12: a load failure shows an error but keeps the Decided panel
      render(el, html`<div class="page changes-page">
        <div class="tools"><div class="toolbar"><h2 class="grow">Thay đổi</h2></div></div>
        <div class="card ch-error" role="alert">Không tải được thay đổi (${loadError.message || 'lỗi mạng'})</div>
        ${decidedPanel}</div>`);
      return;
    }
    const unreleased = recent;
    if (openVersion === undefined) {
      openVersion = latest ? latest.id : null;
      if (latest) await load(latest);
    }
    const phone = mq.matches;
    const first = vers.versions[vers.versions.length - 1];
    const empty = !vers.versions.length && !unreleased.length;
    render(el, html`<div class="page changes-page">
      <div class="tools"><div class="toolbar">
        <h2 class="grow">Thay đổi</h2>
        ${canEdit() && vers.unreleased.count ? html`<button type="button" class="btn btn-primary" data-publish>${icon('flag')}Phát hành phiên bản</button>` : ''}
      </div></div>
      <section class="ch-summary">
        <div><span class="num-label-dark">Hiện tại</span><b>${latest ? latest.label : '—'}</b></div>
        <div><span class="num-label-dark">Phiên bản</span><b>${vers.versions.length}</b></div>
        ${phone ? html`<div><span class="num-label-dark">Từ</span><b>${first ? dateShort(localDay(first.created_at)) : '—'}</b></div>` : html`
        <div><span class="num-label-dark">Từ ${latest ? latest.label : 'đầu'}</span><b>${vers.unreleased.count} thay đổi</b></div>
        <div><span class="num-label-dark">Chi phí mỗi người hiện tại</span><b>${money(vers.unreleased.cost_pp, cur, { glance: true })}</b></div>`}
      </section>
      ${decidedPanel}
      ${empty ? emptyState('Chưa có thay đổi nào', 'Phiên bản 1 sẽ là bản kế hoạch đầy đủ đầu tiên.') : phone ? phoneList(vers, unreleased, cur) : html`
      <section class="ch-version ch-unreleased card">
        <div class="ch-vhead"><span class="chip chip-warn">Chưa phát hành</span><b class="grow">Thay đổi chưa phát hành · ${vers.unreleased.rows_changed} mục</b>
          ${costCell(vers.unreleased.cost_delta_pp, cur)}</div>
        ${unreleased.length ? changeBody(unreleased, null, cur, showAll) : html`<p class="small faint">Không có thay đổi nào từ ${latest ? latest.label : 'khi tạo chuyến đi'}.</p>`}
      </section>
      ${vers.versions.length ? vers.versions.map((v) => html`
        <section class="ch-version card" id="${v.label}">
          <button type="button" class="ch-vhead ch-toggle" data-v="${v.id}" aria-expanded="${openVersion === v.id}">
            <span class="chip chip-accent mono">${v.label}</span>
            <span class="grow ch-sum"><b>${md(v.summary)}</b><span class="tiny faint">${v.by_owner ? 'Bởi' : 'Đề xuất bởi'} ${v.by || '—'} · ${when(v.created_at)}${v === latest ? ` · ${ago(v.created_at)}` : ''} · ${v.rows_changed} mục thay đổi${v.reviews ? ` · ${v.reviews} góp ý` : ''}</span></span>
            ${costCell(v.cost_delta_pp, cur)}${icon('chevron')}
          </button>
          ${openVersion === v.id ? (expanded.get(v.id) ? changeBody(expanded.get(v.id), v, cur, showAll) : html`<p class="small faint">Đang tải…</p>`) : ''}
        </section>`) : emptyState('Chưa có phiên bản nào được phát hành', 'Phát hành một phiên bản để đánh dấu mốc mọi người đã thống nhất; các thay đổi kể từ phiên bản trước được gom vào đó.')}`}
    </div>`);

    el.querySelectorAll('[data-showall]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.showall; if (showAll.has(k)) showAll.delete(k); else showAll.add(k); draw(); }));
    el.querySelector('[data-publish]')?.addEventListener('click', () => publish(vers.versions.length + 1, draw));
    el.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', async () => {
      const id = b.dataset.v;
      openVersion = openVersion === id ? null : id;
      if (openVersion && !expanded.has(id)) { draw(); await load(vers.versions.find((x) => x.id === id)); }
      draw();
    }));
    el.querySelectorAll('[data-sheet]').forEach((b) => b.addEventListener('click', async () => {
      const v = vers.versions.find((x) => x.id === b.dataset.sheet);
      if (v) openSheet(v, await load(v), cur, showAll);
      else openSheet(null, unreleased, cur, showAll);
    }));
    const hash = decodeURIComponent(location.hash.slice(1));
    if (hash && !draw.jumped) { draw.jumped = true; goTo(hash); }
  };
  const onHash = () => { if (!el.isConnected) { window.removeEventListener('hashchange', onHash); return; } const h = decodeURIComponent(location.hash.slice(1)); if (h) goTo(h); };
  window.addEventListener('hashchange', onHash);
  const onMq = () => { if (el.isConnected) draw(); else mq.removeEventListener('change', onMq); }; // crossing 760 px re-renders
  mq.addEventListener('change', onMq);
  await draw();
  return { refresh: draw };
}

/** Every change with after < id < before, following `has_more` (the API returns at most 500 per call, newest first). */
async function fetchRange(after, before = Number.MAX_SAFE_INTEGER) {
  const out = [];
  for (let b = before; ;) {
    const r = await api.get(tripPath(`/changes?after=${after}&before=${b}&limit=500`));
    out.push(...r.changes);
    if (!r.has_more || !r.changes.length) return out;
    b = r.changes[r.changes.length - 1].id;
  }
}

const pad = (n) => String(n).padStart(2, '0');
/** The viewer's local calendar day of an ISO timestamp, as YYYY-MM-DD (the time below is local too). */
export const localDay = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const when = (iso) => `${dateLong(localDay(iso))}, ${new Date(iso).toTimeString().slice(0, 5)}`;

/** AC-CH-3: signed cost badge, rounded up to 5,000 on magnitude (VND); "Không đổi" for 0. */
export function costBadge(d, cur) {
  const n = Math.round(+d || 0);
  if (!n) return { text: 'Không đổi', tone: 'flat' };
  const mag = cur === 'VND' ? Math.ceil(Math.abs(n) / 5000) * 5000 : Math.abs(n);
  return { text: money(n < 0 ? -mag : mag, cur, { sign: true }), tone: n > 0 ? 'up' : 'down' };
}
/** A row's own price delta, or "–". */
export const rowDelta = (d, cur) => (Math.round(+d || 0) ? money(Math.round(d), cur, { sign: true }) : '–');

function costCell(d, cur) {
  const b = costBadge(d, cur);
  return html`<span class="ch-cost"><span class="tiny faint">Chi phí mỗi người</span><span class="ch-cost-badge ${b.tone}">${b.text}</span></span>`;
}

/** The row "line": title, time, duration · price. */
export function rowLine(o, cur) {
  if (!o) return '';
  const head = [o.title || o.name || o.label || '', o.time_start, o.duration].filter(Boolean).join(', ');
  const p = o.price_pp ?? o.price_total ?? o.amount;
  return p !== undefined && p !== null && p !== '' ? `${head} · ${money(p, o.currency || cur)}` : head;
}

function diffObj(a, b) {
  const out = [];
  for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
    const x = a ? a[k] : undefined; const y = b ? b[k] : undefined;
    if (JSON.stringify(x) !== JSON.stringify(y)) out.push({ field: k, before: x ?? null, after: y ?? null });
  }
  return out;
}

/**
 * Change-log rows (API order, newest first) → one row per entity (AC-CH-5): kind, net before/after, changed
 * fields, "Also changed", date/section and price delta. A review that moved the cost adds its delta to the
 * reviewed row, so the rows' deltas sum to the version's delta (AC-CH-4).
 */
export function groupChanges(changes) {
  const map = new Map();
  const moves = [];
  for (const c of [...changes].sort((x, y) => x.id - y.id)) {
    if (c.entity === 'feedback') {
      const f = c.after || c.before || {};
      if (c.cost_delta_pp && f.target_type) moves.push({ key: `${f.target_type}:${f.target_id}`, c, f });
      continue;
    }
    const key = `${c.entity}:${c.entity_id}`;
    const g = map.get(key) || { key, entity: c.entity, first: c, delta: 0, date: null };
    Object.assign(g, { last: c, delta: g.delta + (c.cost_delta_pp || 0), date: c.date || g.date, label: c.label || g.label, by: c.by, at: c.at, lastId: c.id });
    map.set(key, g);
  }
  for (const { key, c, f } of moves) {
    const g = map.get(key) || { key, entity: f.target_type, first: null, last: null, delta: 0, date: null, label: f.target_label || '', by: c.by, at: c.at, lastId: c.id };
    g.delta += c.cost_delta_pp;
    map.set(key, g);
  }
  return [...map.values()].map((g) => {
    const { first, last } = g;
    const kind = !first ? 'changed' : last.action === 'delete' ? 'removed' : ['create', 'restore'].includes(first.action) ? 'added' : 'changed';
    const before = !first ? null : ['create', 'restore'].includes(first.action) ? (kind === 'removed' ? last.before : null) : first.before;
    const after = !last || last.action === 'delete' ? null : last.after;
    const fields = kind === 'changed' ? diffObj(before, after) : [];
    const lineSame = kind === 'changed' && !!first && rowLine(before, '') === rowLine(after, '');
    const also = fields.filter((f) => !LINE.has(f.field)).map((f) => FIELD[f.field] || f.field.replace(/_/g, ' '));
    const section = PREP.has(g.entity) ? 'prep' : STAY.has(g.entity) ? 'stay' : g.date ? 'day' : 'other';
    return { key: g.key, entity: g.entity, kind, label: g.label, before, after, fields, also, lineSame, delta: g.delta, date: g.date, section, by: g.by, at: g.at, lastId: g.lastId, viaFeedback: !first };
  }).sort((x, y) => y.lastId - x.lastId);
}

const sectionLabel = (g) => (g.section === 'day' ? dateShort(g.date) : SECTION[g.section]);

/** AC-CH-11: sheet day groups in plan order — Preparation, the days, Stay, then the rest. */
export function sheetGroups(groups) {
  const order = (id) => (id === 'prep' ? '0' : id === 'stay' ? '2' : id === 'other' ? '3' : `1${id}`);
  const by = new Map();
  for (const g of groups) { const id = g.section === 'day' ? g.date : g.section; if (!by.has(id)) by.set(id, []); by.get(id).push(g); }
  return [...by.entries()].sort(([a], [b]) => (order(a) < order(b) ? -1 : 1)).map(([id, rows]) => ({ id, title: SECTION[id] || dateShort(id), rows }));
}

/** Lead/rest split of a version summary (phone list): at the first ": " within 70 chars, else the first top-level "," or ";" after 12 chars. */
export function splitSummary(s) {
  const t = String(s || '');
  const c = t.indexOf(': ');
  if (c > 0 && c <= 70) return { lead: t.slice(0, c), rest: t.slice(c + 2).trim() };
  let depth = 0;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if ('([{'.includes(ch)) depth++;
    else if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
    else if (!depth && i >= 12 && (ch === ',' || ch === ';')) return { lead: t.slice(0, i).trim(), rest: t.slice(i + 1).trim() };
  }
  return { lead: t, rest: '' };
}

function rowDetail(g, cur, showAll, scope = '') {
  const title = rowLine(g.after || g.before, cur) || g.label || '';
  const type = html`<span class="ch-type">${ENTITY[g.entity] || g.entity}</span>`;
  if (g.viaFeedback) return html`<div class="ch-line">${type}<span>${md(g.label)}</span></div><div class="ch-also tiny">Chi phí đổi theo góp ý</div>`;
  if (g.lineSame) {
    return html`<div class="ch-line">${type}<b>${md(title)}</b></div>
      <dl class="ch-fields">${g.fields.map((f) => {
        const k = `${scope}${g.key}:${f.field}`; // per version: the same field open in two versions toggles one
        const long = typeof f.before === 'string' && typeof f.after === 'string' && needsCut(f.before, f.after);
        return html`<dt>${FIELD[f.field] || f.field.replace(/_/g, ' ')}</dt><dd>${fieldDiff(f, !long || showAll.has(k))}${long ? html` <button type="button" class="btn-link tiny" data-showall="${k}">${showAll.has(k) ? 'Thu gọn' : 'Xem tất cả'}</button>` : ''}</dd>`;
      })}</dl>`;
  }
  return html`${g.before ? html`<div class="ch-line"><span class="ch-lab">Trước</span>${type}<del>${md(rowLine(g.before, cur) || g.label)}</del></div>` : ''}
    ${g.after ? html`<div class="ch-line"><span class="ch-lab">Sau</span>${type}<span>${md(rowLine(g.after, cur) || g.label)}</span></div>` : ''}
    ${g.also.length ? html`<div class="ch-also tiny">Cũng đổi: ${g.also.join(', ')}</div>` : ''}`;
}

function changeRow(g, cur, showAll, scope) {
  return html`<li class="ch-row ch-${g.kind}" data-row="${g.key}">
    <span class="ch-kind">${KIND[g.kind]}</span>
    <span class="ch-date small">${sectionLabel(g)}</span>
    <div class="ch-body">${rowDetail(g, cur, showAll, scope)}<div class="tiny faint">${g.by || 'Ai đó'} · ${ago(g.at)}</div></div>
    <span class="ch-pdelta small ${g.delta > 0 ? 'up' : g.delta < 0 ? 'down' : 'faint'}">${rowDelta(g.delta, cur)}</span></li>`;
}

/** AC-CH-8: "the feedback that started it". */
function quotes(v) {
  if (!v || !v.feedback || !v.feedback.length) return '';
  return html`<section class="ch-fb"><div class="eyebrow">Góp ý dẫn tới phiên bản này</div>
    ${v.feedback.map((q) => html`<blockquote class="ch-quote"><p>${q.note ? md(q.note) : STATUS_WORD[q.status] || ''}</p>
      <footer class="tiny faint"><span class="person pc-${personColor(q.person_id)}">${q.by || personName(q.person_id)}</span>, về “${q.target ? md(q.target) : 'cả kế hoạch'}”${q.status ? ` · ${STATUS_WORD[q.status]}` : ''}, ${when(q.at)}</footer></blockquote>`)}</section>`;
}

const scopeOf = (v) => `${v ? v.id : 'unreleased'}|`;

function changeBody(changes, v, cur, showAll) {
  const groups = groupChanges(changes);
  return html`${quotes(v)}<div class="eyebrow">${groups.length} mục thay đổi</div>
    <ol class="ch-list">${groups.map((g) => changeRow(g, cur, showAll, scopeOf(v)))}</ol>`;
}

function savesTag(d, cur) {
  const b = costBadge(d, cur);
  if (b.tone === 'flat') return '';
  const amount = b.text.replace(/^[+−]/, '');
  return html`<span class="chip ${b.tone === 'down' ? 'chip-ok' : 'chip-warn'}">${b.tone === 'down' ? `Tiết kiệm ${amount} mỗi người` : `Thêm ${amount} mỗi người`}</span>`;
}

/** AC-CH-11: phone list of version buttons; each opens the version sheet. */
function phoneList(vers, unreleased, cur) {
  return html`${unreleased.length ? html`<button type="button" class="ch-vbtn card" data-sheet="unreleased"><span class="ch-tile">…</span>
      <span class="grow ch-sum"><b>Thay đổi chưa phát hành</b><span class="tiny faint">${vers.unreleased.rows_changed} mục</span>${savesTag(vers.unreleased.cost_delta_pp, cur)}</span></button>` : ''}
    <div class="eyebrow">Phiên bản · mới nhất trước</div>
    <ul class="ch-vlist">${vers.versions.map((v) => { const s = splitSummary(v.summary); return html`<li><button type="button" class="ch-vbtn card" data-sheet="${v.id}">
      <span class="ch-tile mono">${v.label.replace(/^v/, '')}</span>
      <span class="grow ch-sum"><b>${md(s.lead)}</b>${s.rest ? html`<span class="small muted">${md(s.rest)}</span>` : ''}
        <span class="tiny faint">${dateShort(localDay(v.created_at))} · ${v.by_owner ? 'Bởi' : 'Đề xuất bởi'} ${v.by || '—'} · ${v.rows_changed} mục</span>${savesTag(v.cost_delta_pp, cur)}</span></button></li>`; })}</ul>`;
}

function openSheet(v, changes, cur, showAll) {
  const groups = groupChanges(changes);
  const days = sheetGroups(groups);
  const s = splitSummary(v ? v.summary : 'Thay đổi chưa phát hành');
  if (v) history.replaceState(null, '', `#${encodeURIComponent(v.label)}`);
  openModal({
    title: (v ? `${v.label} · ${s.lead}` : s.lead).replace(/\*\*|==|~~|!!/g, ''), // dialog title is plain text
    className: 'ch-sheet',
    body: html`${v ? html`<p class="tiny faint">${when(v.created_at)} · ${v.by_owner ? 'Bởi' : 'Đề xuất bởi'} ${v.by || '—'} · ${v.rows_changed} mục</p>${savesTag(v.cost_delta_pp, cur)}` : ''}
      ${s.rest ? html`<p class="small">${md(s.rest)}</p>` : ''}${quotes(v)}
      <div class="eyebrow">${groups.length} mục thay đổi</div>
      ${days.map((d) => html`<details class="ch-day" ${days.length === 1 ? 'open' : ''}><summary><b>${d.title}</b> · ${d.rows.length} thay đổi</summary>
        <ul class="ch-list">${d.rows.map((g) => html`<li><details class="ch-item"><summary>${KIND[g.kind]} · ${md(rowLine(g.after || g.before, cur) || g.label)}</summary>
          <div class="ch-body"><div data-g="${groups.indexOf(g)}">${rowDetail(g, cur, showAll, scopeOf(v))}</div><div class="small">Chênh lệch giá: <b>${rowDelta(g.delta, cur)}</b></div></div></details></li>`)}</ul></details>`)}`,
    // The sheet lives on <body>, outside the page's listeners: Show all / Show less re-renders just that row (AC-CH-7).
    onMount: (dlg) => dlg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-showall]');
      const box = b && b.closest('[data-g]');
      if (!box) return;
      const k = b.dataset.showall;
      if (showAll.has(k)) showAll.delete(k); else showAll.add(k);
      render(box, rowDetail(groups[+box.dataset.g], cur, showAll, scopeOf(v)));
      box.querySelector(`[data-showall="${CSS.escape(k)}"]`)?.focus();
    }),
    onClose: () => { if (v && location.hash) history.replaceState(null, '', location.pathname + location.search); },
  });
}

const fmt = (v) => (v === null || v === undefined || v === '' ? 'trống' : typeof v === 'boolean' ? (v ? 'có' : 'không') : typeof v === 'object' ? JSON.stringify(v).slice(0, 80) : String(v));

/** A long text (or a long change) gets the context-cut view with Show all / Show less (AC-CH-7). */
export const needsCut = (a, b) => String(a ?? '').length > 100 || String(b ?? '').length > 100;

/** Word-level diff for text (cut to context unless `full`); "old → new" for everything else. */
export function fieldDiff(f, full = true) {
  const a = f.before; const b = f.after;
  if (typeof a === 'string' && typeof b === 'string' && (a.length > 30 || b.length > 30)) {
    if (a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim()) return html`<span class="faint">Chỉ khác khoảng trắng</span>`;
    const ops = mergeIslands(wordDiff(a, b));
    return html`<span class="ch-wdiff">${(full ? ops : cutDiff(ops)).map(([op, w]) => (op === 0 ? html`<span class="ch-same">${w}</span>` : op === 2 ? ' … ' : op < 0 ? html`<del>${w}</del>` : html`<ins>${w}</ins>`))}</span>`;
  }
  return html`<del>${fmt(a)}</del> → <ins>${fmt(b)}</ins>`;
}

const words = (s) => s.split(/\s+/).filter(Boolean).length;

/** Shared islands of ≤2 words between two changes are folded into them, so a rewrite reads as one change. */
export function mergeIslands(ops) {
  const out = [];
  let del = ''; let ins = '';
  const flush = () => { if (del) out.push([-1, del]); if (ins) out.push([1, ins]); del = ''; ins = ''; };
  ops.forEach(([op, w], i) => {
    if (op < 0) del += w;
    else if (op > 0) ins += w;
    else if (i > 0 && i < ops.length - 1 && words(w) <= 2) { del += w; ins += w; }
    else { flush(); out.push([0, w]); }
  });
  flush();
  return out;
}

/** Cut shared text to `ctx` words around each change; [2, '…'] marks a cut. */
export function cutDiff(ops, ctx = 4) {
  const out = [];
  ops.forEach(([op, w], i) => {
    if (op !== 0) { out.push([op, w]); return; }
    const t = w.split(/(\s+)/);
    const idx = t.map((x, k) => (x && !/^\s+$/.test(x) ? k : -1)).filter((k) => k >= 0); // word positions
    const head = i === 0; const tail = i === ops.length - 1;
    if (head && !tail && idx.length > ctx) out.push([2, '…'], [0, t.slice(idx[idx.length - ctx]).join('')]);
    else if (tail && !head && idx.length > ctx) out.push([0, t.slice(0, idx[ctx - 1] + 1).join('')], [2, '…']);
    else if (!head && !tail && idx.length > 2 * ctx) out.push([0, t.slice(0, idx[ctx - 1] + 1).join('')], [2, '…'], [0, t.slice(idx[idx.length - ctx]).join('')]);
    else out.push([0, w]);
  });
  return out;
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
    title: 'Phát hành phiên bản',
    body: html`<form class="form" novalidate>
      <p class="small muted">Mọi thay đổi kể từ phiên bản trước được gom vào phiên bản này. Mọi người sẽ thấy nhãn phiên bản ở đầu trang.</p>
      ${field('Nhãn', html`<input name="label" maxlength="20" value="v${n}" class="mono">`)}
      ${field('Tóm tắt', html`<textarea name="summary" required maxlength="2000" rows="3" placeholder="Đã thay đổi gì và vì sao"></textarea>`)}
      <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-primary" type="submit">Phát hành</button></div></form>`,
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
