// Shopping page (Lists → Mua sắm): things to buy on the trip, grouped by shop with subtotals per currency,
// who / status filters, a "bought" tick stamped with the person who ticked it, item CRUD (editor, version → 409).
// API: server/routes/shopping.js.
import { html, render, safeUrl } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, syncNow, tripPath, personName, personColor } from '../core/store.js';
import { openModal, confirmDialog, submitForm, field, icon, toast, attempt, emptyState } from '../core/ui.js';
import { money, plural } from '../core/format.js';

export const title = 'Mua sắm';

const K = { who: 'tp-shopping-who', status: 'tp-shopping-status' };
const load = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const NO_SHOP = 'Chưa có cửa hàng';
const EVERYONE = 'shared';

/** { currency → sum of qty × price } of rows with a price. */
export function subtotals(rows, base) {
  const out = {};
  for (const r of rows) {
    if (r.price === null || r.price === undefined) continue;
    const c = r.currency || base;
    out[c] = (out[c] || 0) + Number(r.price) * (Number(r.qty) || 1);
  }
  return out;
}

export async function mount(el) {
  const ui = { who: load(K.who, 'all'), status: load(K.status, 'all') };
  let items = [];
  let loaded = false;

  async function fetchAll() {
    try { items = (await api.get(tripPath('/shopping'))).items || []; } catch (e) { toast(e.message, { kind: 'error' }); }
    loaded = true;
  }

  const base = () => state.trip.base_currency;
  const sums = (rows) => Object.entries(subtotals(rows, base())).map(([c, v]) => money(v, c)).join(' + ') || '—';
  const whoOk = (it) => ui.who === 'all' || (ui.who === EVERYONE ? !it.for_person_id : it.for_person_id === ui.who);
  const statusOk = (it) => ui.status === 'all' || (ui.status === 'bought' ? !!it.bought_by : !it.bought_by);

  const tick = (it) => {
    const by = it.bought_by;
    const label = `${by ? 'Bỏ đánh dấu đã mua' : 'Đánh dấu đã mua'}: ${it.label}`;
    const inner = by ? html`<span class="sh-ini pc-${personColor(by)}">${personName(by).charAt(0).toUpperCase()}</span>` : '';
    return canEdit()
      ? html`<button type="button" class="sh-tick ${by ? 'is-on' : ''}" data-tick="${it.id}" aria-pressed="${!!by}" aria-label="${label}" title="${by ? `Đã mua bởi ${personName(by)}` : 'Chưa mua'}">${inner}</button>`
      : html`<span class="sh-tick ro ${by ? 'is-on' : ''}" role="img" aria-label="${by ? `Đã mua bởi ${personName(by)}` : 'Chưa mua'}">${inner}</span>`;
  };

  const row = (it) => html`<li class="sh-row ${it.bought_by ? 'is-done' : ''}">
    ${tick(it)}
    <span class="sh-main">
      <span class="sh-label">${it.label}${it.qty > 1 ? html` <span class="faint">× ${it.qty}</span>` : ''}</span>
      <span class="tiny faint">${[it.for_person_id ? `cho ${personName(it.for_person_id)}` : 'cho mọi người', it.city, it.note].filter(Boolean).join(' · ')}${safeUrl(it.link) ? html` · <a href="${safeUrl(it.link)}" target="_blank" rel="noopener noreferrer">Liên kết</a>` : ''}</span>
    </span>
    <span class="sh-price">${it.price === null || it.price === undefined ? '' : money(Number(it.price) * (it.qty || 1), it.currency || base())}</span>
    ${canEdit() ? html`<button type="button" class="icon-btn" data-edit="${it.id}" aria-label="Sửa ${it.label}" title="Sửa">${icon('edit')}</button>` : ''}
  </li>`;

  function draw() {
    const shown = items.filter((it) => whoOk(it) && statusOk(it));
    const groups = new Map();
    for (const it of shown) {
      const k = (it.shop || '').trim() || NO_SHOP;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(it);
    }
    const bought = items.filter((i) => i.bought_by).length;
    const seg = (key, opts, aria) => html`<div class="seg" role="group" aria-label="${aria}">${opts.map(([v, l]) => html`<button type="button" data-${key}="${v}" aria-pressed="${ui[key] === v}">${l}</button>`)}</div>`;
    const whoOpts = [['all', 'Tất cả'], [EVERYONE, 'Mọi người'], ...state.view.people.map((p) => [p.id, p.name])];

    render(el, html`<div class="page sh-page">
      <div class="tools"><div class="toolbar">
        <label class="sh-who"><span class="small muted">Cho ai</span><select data-who-select aria-label="Lọc theo người">${whoOpts.map(([v, l]) => html`<option value="${v}" ${ui.who === v ? 'selected' : ''}>${l}</option>`)}</select></label>
        ${seg('status', [['all', 'Tất cả'], ['open', 'Chưa mua'], ['bought', 'Đã mua']], 'Trạng thái')}
        <span class="grow"></span>
        ${canEdit() ? html`<button type="button" class="btn btn-primary btn-sm" data-add>${icon('plus')}Thêm món</button>` : ''}
      </div></div>
      ${items.length ? html`<div class="sh-top small">
        <span><b>${bought}</b>/${plural(items.length, 'món')} đã mua</span>
        <span>Tổng dự kiến: <b>${sums(items)}</b></span>
        ${shown.length !== items.length ? html`<span class="faint">Đang lọc: ${shown.length} món · <button type="button" class="btn-link" data-clear>Xem tất cả</button></span>` : ''}
      </div>` : ''}
      ${!loaded ? '' : !items.length ? emptyState('Chưa có món nào cần mua', 'Quà, đặc sản, đồ dùng: ghi lại để mua đúng chỗ, đúng người.', canEdit() ? html`<button type="button" class="btn btn-primary" data-add>${icon('plus')}Thêm món</button>` : '')
        : !shown.length ? emptyState('Không có món nào khớp bộ lọc', `Danh sách có ${plural(items.length, 'món')}.`, html`<button type="button" class="btn" data-clear>Xem tất cả</button>`)
        : [...groups.entries()].map(([shop, rows]) => html`<section class="sh-group">
          <h3 class="sh-group-h"><span>${shop}</span><span class="small faint">${plural(rows.length, 'món')} · ${sums(rows)}</span></h3>
          <ul class="sh-list list-card">${rows.map(row)}</ul>
        </section>`)}
    </div>`);
    wire();
  }

  function wire() {
    el.querySelector('[data-who-select]')?.addEventListener('change', (e) => { ui.who = e.target.value; keep(K.who, ui.who); draw(); });
    el.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => { ui.status = b.dataset.status; keep(K.status, ui.status); draw(); }));
    el.querySelectorAll('[data-clear]').forEach((b) => b.addEventListener('click', () => { ui.who = 'all'; ui.status = 'all'; keep(K.who, 'all'); keep(K.status, 'all'); draw(); }));
    el.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => editor(null)));
    el.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => editor(items.find((x) => x.id === b.dataset.edit))));
    el.querySelectorAll('[data-tick]').forEach((b) => b.addEventListener('click', async () => {
      const it = items.find((x) => x.id === b.dataset.tick);
      if (!it) return;
      b.disabled = true;
      try {
        const r = await api.post(tripPath(`/shopping/${it.id}/bought`), { bought: !it.bought_by });
        Object.assign(it, r.item);
        draw();
        syncNow();
      } catch (e) {
        toast(e.message, { kind: e.status === 409 ? 'warn' : 'error' });
        b.disabled = false;
      }
    }));
  }

  function editor(item) {
    const v = item || { qty: 1, currency: base(), shop: ui.lastShop || '' };
    let version = item ? item.version : null;
    const val = (k) => (v[k] === null || v[k] === undefined ? '' : v[k]);
    const shops = [...new Set(items.map((i) => (i.shop || '').trim()).filter(Boolean))];
    openModal({
      title: item ? 'Sửa món' : 'Thêm món',
      body: html`<form class="form" novalidate>
        ${field('Món', html`<input name="label" required maxlength="200" value="${val('label')}">`)}
        <div class="grid2">
          ${field('Cửa hàng', html`<input name="shop" maxlength="120" list="sh-shops" value="${val('shop')}"><datalist id="sh-shops">${shops.map((s) => html`<option value="${s}">`)}</datalist>`)}
          ${field('Thành phố', html`<input name="city" maxlength="80" value="${val('city')}">`)}
        </div>
        <div class="grid3">
          ${field('Số lượng', html`<input name="qty" type="number" data-type="int" min="1" max="999" value="${val('qty')}">`)}
          ${field('Đơn giá', html`<input name="price" type="number" data-type="number" min="0" step="any" value="${val('price')}">`)}
          ${field('Tiền tệ', html`<input name="currency" maxlength="3" value="${val('currency')}" placeholder="${base()}">`)}
        </div>
        ${field('Cho ai', html`<select name="for_person_id"><option value="">Mọi người</option>${state.view.people.map((p) => html`<option value="${p.id}" ${v.for_person_id === p.id ? 'selected' : ''}>${p.name}</option>`)}</select>`)}
        ${field('Liên kết', html`<input name="link" type="url" maxlength="2000" value="${val('link')}" placeholder="https://…">`)}
        ${field('Ghi chú', html`<textarea name="note" rows="2" maxlength="2000">${val('note')}</textarea>`)}
        <div class="form-actions">
          ${item ? html`<button type="button" class="btn btn-danger-ghost" data-del>${icon('trash')}Xóa</button><span class="grow"></span>` : ''}
          <button class="btn" type="button" data-close>Hủy</button><button class="btn btn-primary" type="submit">${item ? 'Lưu' : 'Thêm'}</button>
        </div>
      </form>`,
      onMount: (dlg, close) => {
        const form = dlg.querySelector('form');
        form.elements.label.focus();
        const fill = (cur) => {
          version = cur.version;
          for (const k of ['label', 'shop', 'city', 'qty', 'price', 'currency', 'link', 'note', 'for_person_id']) if (form.elements[k]) form.elements[k].value = cur[k] === null || cur[k] === undefined ? '' : cur[k];
        };
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const r = await submitForm(form, (d) => {
            if (d.qty === null) d.qty = 1;
            return item ? api.patch(tripPath(`/shopping/${item.id}`), { ...d, version }) : api.post(tripPath('/shopping'), d);
          }, { onConflict: fill });
          if (!r) return;
          ui.lastShop = r.item.shop || '';
          close();
          toast(item ? 'Đã lưu' : 'Đã thêm', { kind: 'ok' });
          await changed();
        });
        dlg.querySelector('[data-del]')?.addEventListener('click', async () => {
          if (!(await confirmDialog(`Xóa "${item.label}" khỏi danh sách mua sắm?`, { okLabel: 'Xóa', danger: true }))) return;
          const r = await attempt(() => api.del(tripPath(`/shopping/${item.id}`), { version }), 'Đã xóa');
          if (r) { close(); await changed(); } else await changed();
        });
      },
    });
  }

  async function changed() { await fetchAll(); draw(); syncNow(); }

  await fetchAll();
  draw();
  return { refresh: async () => { await fetchAll(); draw(); } };
}
