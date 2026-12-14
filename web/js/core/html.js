// Safe templating. html`` escapes every interpolated value unless it is itself an html`` result
// (or raw() — use only for trusted, code-generated markup like icons). Arrays are joined.
// render(el, tpl) is the ONLY place that writes innerHTML (lint rule).

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"'`]/g, (c) => ESC[c]);

class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Safe(String(s));

const part = (v) => {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(part).join('');
  return esc(v);
};

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += part(v) + strings[i + 1]; });
  return new Safe(out);
}

export function render(el, tpl) {
  el.innerHTML = tpl instanceof Safe ? tpl.s : esc(tpl); // lint-allow-innerhtml (sole sink)
  return el;
}

/** Inline mini-markup used in trip text: **bold**, ==highlight==, !!risk!!, ~~optional~~, [[to check]], [label](https://url). Escapes first. */
export function md(text) {
  if (!text) return raw('');
  let s = esc(text);
  s = s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  s = s.replace(/==(.+?)==/g, '<mark>$1</mark>');
  s = s.replace(/!!(.+?)!!/g, '<span class="risk" title="Rủi ro">$1</span>');
  s = s.replace(/~~(.+?)~~/g, '<span class="optional" title="Tùy chọn">$1</span>');
  s = s.replace(/\[\[(.+?)\]\]/g, '<span class="tocheck" title="Chưa kiểm chứng">$1</span>');
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, l, u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${l}</a>`);
  s = s.replace(/\n/g, '<br>');
  return raw(s);
}

/** Only http(s) URLs may become links. */
export const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u.trim()) ? u.trim() : '');

/**
 * Image sources: https:// URLs (the CSP's img-src allows https: and 'self') or a same-origin path under /assets/
 * (the legacy deck's photos). No protocol-relative "//host", no "..", no query or other path. Same rule as
 * isImageUrl() in server/lib/validate.js.
 */
export const isImageUrl = (u) => typeof u === 'string'
  && (/^https:\/\/[^\s/]+[^\s]*$/i.test(u) || (/^\/assets\/[A-Za-z0-9_\-./]+$/.test(u) && !u.includes('//') && !u.includes('..')));
export const safeImageUrl = (u) => (typeof u === 'string' && isImageUrl(u.trim()) ? u.trim() : '');
