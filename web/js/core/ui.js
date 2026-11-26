// Shared UI primitives: toast, modal dialog, confirm, form helpers, conflict handling, icons.
import { html, render, raw } from './html.js';

// ---- icons (inline SVG, stroke = currentColor) ----------------------------------------
const P = {
  plus: 'M8 3v10M3 8h10', x: 'M4 4l8 8M12 4l-8 8', check: 'M3.5 8.4l3 3 6-6.6', edit: 'M10.5 3.5l2 2L6 12H4v-2z',
  trash: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 8.5h5.6l.7-8.5', chevron: 'M4.5 6.5L8 10l3.5-3.5', back: 'M10 3L5 8l5 5',
  share: 'M8 10V2M5.2 4.6L8 2l2.8 2.6M5.5 7H4v7h8V7h-1.5', moon: 'M12.5 9.5A5 5 0 016.5 3.5a5 5 0 106 6z',
  sun: 'M8 5.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1',
  auto: 'M8 2a6 6 0 100 12V2z', info: 'M8 7.5v3.5M8 5h.01M8 14.5a6.5 6.5 0 100-13 6.5 6.5 0 000 13z',
  link: 'M6.5 9.5l3-3M7 4.5l1-1a2.5 2.5 0 013.5 3.5l-1 1M9 11.5l-1 1A2.5 2.5 0 014.5 9l1-1',
  pin: 'M8 14s4.5-4.2 4.5-7.5a4.5 4.5 0 10-9 0C3.5 9.8 8 14 8 14zM8 8a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
  clock: 'M8 4.5V8l2.5 1.5M8 14.5a6.5 6.5 0 100-13 6.5 6.5 0 000 13z', user: 'M8 8a2.8 2.8 0 100-5.6A2.8 2.8 0 008 8zM2.8 14a5.2 5.2 0 0110.4 0',
  bed: 'M2 12V4M2 9h12v3M14 9V7.5A1.5 1.5 0 0012.5 6H7v3M4.5 7.5h.01', more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  flag: 'M3.5 14V2.5M3.5 3h8l-1.5 3 1.5 3h-8', warn: 'M8 2.5l6 10.5H2zM8 6.5v3M8 11.5h.01', drag: 'M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01',
  money: 'M2 4.5h12v7H2zM8 9.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z', list: 'M5.5 4.5h8M5.5 8h8M5.5 11.5h8M2.5 4.5h.01M2.5 8h.01M2.5 11.5h.01',
  undo: 'M5 4L2.5 6.5 5 9M2.5 6.5h7a3.5 3.5 0 010 7H7', copy: 'M5.5 5.5h7v7h-7zM3.5 10.5v-7h7', external: 'M9 2.5h4.5V7M13.5 2.5L7.5 8.5M11.5 9.5v4h-9v-9h4',
  receipt: 'M4 1.5h8v13l-2-1.2-2 1.2-2-1.2-2 1.2zM6 5h4M6 8h4',
  today: 'M2.5 4h11v9.5h-11zM2.5 7h11M5.5 2.5v3M10.5 2.5v3M8 9.5v1.5', map: 'M2 4l4-1.5 4 1.5 4-1.5v9.5l-4 1.5-4-1.5-4 1.5zM6 2.5v9.5M10 4v9.5',
  checks: 'M2 4.5l1.3 1.3L5.5 3.5M2 10.5l1.3 1.3 2.2-2.3M7.5 4.8h6.5M7.5 10.8h6.5', offline: 'M2 2l12 12M5.2 8.6a4 4 0 014.3-.9M2.5 6a7.5 7.5 0 013.3-1.8M13.5 6a7.5 7.5 0 00-4.6-2M8 12.5h.01', search: 'M7 12a5 5 0 100-10 5 5 0 000 10zM14 14l-3.5-3.5', logout: 'M6 2.5H3v11h3M10.5 5L13.5 8l-3 3M13.5 8H6',
};
export const icon = (name, cls = '') => raw(`<i class="ic ${cls}" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="${P[name] || P.info}"/></svg></i>`);

// ---- toast ----------------------------------------------------------------------------
let toastBox;
export function toast(message, { kind = 'info', action, timeout = 4200 } = {}) {
  if (!toastBox) { toastBox = document.createElement('div'); toastBox.className = 'toasts'; toastBox.setAttribute('role', 'status'); toastBox.setAttribute('aria-live', 'polite'); document.body.append(toastBox); }
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  render(el, html`<span>${message}</span>${action ? html`<button type="button" class="btn-link">${action.label}</button>` : ''}`);
  if (action) el.querySelector('button').onclick = () => { action.run(); el.remove(); };
  toastBox.append(el);
  setTimeout(() => el.remove(), timeout);
}

// ---- modal dialog ---------------------------------------------------------------------
/**
 * openModal({ title, body: html``, wide, onMount(el, close) }) → { el, close }.
 * Uses <dialog> (focus trap + Esc for free). Closing restores focus.
 */
export function openModal({ title, body, wide = false, className = '', onMount, onClose }) {
  const dlg = document.createElement('dialog');
  dlg.className = `modal ${wide ? 'modal-wide' : ''} ${className}`;
  dlg.setAttribute('aria-label', title || 'Dialog');
  render(dlg, html`<div class="modal-head"><h2 class="modal-title">${title}</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div><div class="modal-body">${body}</div>`);
  const prev = document.activeElement;
  document.body.append(dlg);
  const close = () => { if (!dlg.open) return; dlg.close(); };
  dlg.addEventListener('close', () => { dlg.remove(); onClose && onClose(); prev && prev.focus && prev.focus(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) close(); });
  dlg.showModal();
  onMount && onMount(dlg, close);
  return { el: dlg, close };
}

export function confirmDialog(message, { okLabel = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    let result = false;
    openModal({
      title: 'Please confirm',
      body: html`<p>${message}</p><div class="form-actions"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${okLabel}</button></div>`,
      onMount: (el, close) => { const ok = el.querySelector('[data-ok]'); ok.focus(); ok.onclick = () => { result = true; close(); }; },
      onClose: () => resolve(result),
    });
  });
}

// ---- forms ----------------------------------------------------------------------------
/** Read a <form> into an object. data-type="number|int|bool|json-lines" on inputs controls coercion. Empty → null. */
export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    const t = el.dataset.type;
    if (el.type === 'checkbox') { out[el.name] = el.checked; continue; }
    if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; continue; }
    let v = el.value.trim();
    if (v === '') { out[el.name] = null; continue; }
    if (t === 'number' || t === 'int') v = Number(v);
    else if (t === 'lines') v = v.split('\n').map((s) => s.trim()).filter(Boolean);
    out[el.name] = v;
  }
  return out;
}

/** Show server validation errors next to fields; returns true if handled. */
export function showFieldErrors(form, error) {
  form.querySelectorAll('.field-error').forEach((e) => e.remove());
  form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
  const fields = (error && error.fields) || {};
  let any = false;
  for (const [name, msg] of Object.entries(fields)) {
    const input = form.elements[name];
    if (!input || !input.closest) continue;
    any = true;
    input.setAttribute('aria-invalid', 'true');
    const p = document.createElement('p');
    p.className = 'field-error';
    p.textContent = msg;
    (input.closest('.field') || input.parentElement).append(p);
  }
  if (!any && error) {
    let box = form.querySelector('.form-error');
    if (!box) { box = document.createElement('p'); box.className = 'form-error'; form.prepend(box); }
    box.textContent = error.message;
  }
  return any;
}

/**
 * Standard submit handler: disables the button, calls save(data), handles 400 (field errors)
 * and 409 (conflict → offer reload). Returns the saved result or undefined.
 */
export async function submitForm(form, save, { onConflict } = {}) {
  const btn = form.querySelector('[type=submit]');
  if (btn) btn.disabled = true;
  try {
    const r = await save(formData(form));
    return r;
  } catch (e) {
    if (e.status === 409 && e.current && onConflict) { onConflict(e.current); toast('Someone else changed this while you were editing. The form now shows their version — re-apply your change.', { kind: 'warn', timeout: 7000 }); }
    else if (e.status === 409) toast(e.message, { kind: 'warn' });
    else showFieldErrors(form, e);
    return undefined;
  } finally {
    if (btn) btn.disabled = false;
  }
}

/** Run an async action with error toast (for one-click actions). */
export async function attempt(fn, okMessage) {
  try { const r = await fn(); if (okMessage) toast(okMessage, { kind: 'ok' }); return r; }
  catch (e) { toast(e.status === 409 ? 'This was changed by someone else — reloaded the latest version.' : e.message, { kind: e.status === 409 ? 'warn' : 'error' }); return undefined; }
}

export const field = (label, control, hint = '') => html`<label class="field"><span class="field-label">${label}</span>${control}${hint ? html`<span class="field-hint">${hint}</span>` : ''}</label>`;
export const emptyState = (title, text, action = '') => html`<div class="empty"><h3>${title}</h3><p>${text}</p>${action}</div>`;
