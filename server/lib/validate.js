// Tiny declarative validator. Every write endpoint whitelists its fields through `clean()`,
// so unknown keys are dropped and types/limits are enforced in one place.
//
// Messages are user-facing (Vietnamese UI, docs/features/specifications/vi-glossary.md) and shown next to the field,
// so they do not repeat the (English) field key.
//
// spec = { field: { type: 'string'|'int'|'number'|'bool'|'date'|'time'|'json'|'enum'|'id',
//                   required?, nullable?, max?, min?, values? (enum), maxItems? (json arrays) } }
'use strict';
const { err } = require('./http');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

function coerce(name, v, s) {
  if (v === null || v === undefined || v === '') {
    if (s.nullable || !s.required) return null;
    throw 'Bắt buộc';
  }
  switch (s.type) {
    case 'string': {
      if (typeof v !== 'string') throw 'Phải là chữ';
      const t = s.trim === false ? v : v.trim();
      if (s.required && !t) throw 'Bắt buộc';
      if (t.length > (s.max || 2000)) throw `Quá dài (tối đa ${s.max || 2000} ký tự)`;
      return t;
    }
    case 'int': case 'number': {
      const n = typeof v === 'string' ? Number(v) : v;
      if (typeof n !== 'number' || !Number.isFinite(n)) throw 'Phải là số';
      if (s.type === 'int' && !Number.isInteger(n)) throw 'Phải là số nguyên';
      if (s.min !== undefined && n < s.min) throw `Phải ≥ ${s.min}`;
      if (s.max !== undefined && n > s.max) throw `Phải ≤ ${s.max}`;
      return n;
    }
    case 'bool':
      if (typeof v !== 'boolean') throw 'Phải là có/không (true/false)';
      return v;
    case 'date':
      if (typeof v !== 'string' || !DATE_RE.test(v) || Number.isNaN(Date.parse(v + 'T00:00:00Z'))) throw 'Phải có dạng YYYY-MM-DD';
      return v;
    case 'time':
      if (typeof v !== 'string' || !TIME_RE.test(v)) throw 'Phải có dạng HH:MM';
      return v;
    case 'enum':
      if (!s.values.includes(v)) throw `Phải là một trong: ${s.values.join(', ')}`;
      return v;
    case 'id':
      if (typeof v !== 'string' || !ID_RE.test(v)) throw 'Mã không hợp lệ';
      return v;
    case 'json': {
      const str = JSON.stringify(v);
      if (str.length > (s.max || 20000)) throw 'Quá lớn';
      if (s.array && !Array.isArray(v)) throw 'Phải là danh sách';
      if (s.maxItems && Array.isArray(v) && v.length > s.maxItems) throw 'Quá nhiều mục';
      return v;
    }
    default:
      throw `${name}: kiểu không xác định`;
  }
}

/** Validate `body` against `spec`. partial=true → only present keys are validated (PATCH). */
function clean(body, spec, { partial = false } = {}) {
  const out = {};
  const errors = {};
  for (const [name, s] of Object.entries(spec)) {
    const present = Object.prototype.hasOwnProperty.call(body, name);
    if (partial && !present) continue;
    if (!present && !s.required) { if (s.default !== undefined) out[name] = s.default; continue; }
    try { out[name] = coerce(name, body[name], s); } catch (e) { errors[name] = String(e); }
  }
  if (Object.keys(errors).length) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: errors });
  return out;
}

/** Optimistic-concurrency token sent by the client on every update/delete. */
function expectVersion(body) {
  const v = body.version;
  if (!Number.isInteger(v) || v < 1) throw err.badRequest('Thiếu version (kiểm soát sửa đồng thời)', { fields: { version: 'Bắt buộc' } });
  return v;
}

/**
 * Image URL rule (same as safeImageUrl() in web/js/core/html.js): https:// (the CSP's img-src allows https: and 'self')
 * or a same-origin path under /assets/ (the legacy deck's photos) — never "//host", "..", a query or another path.
 */
function isImageUrl(u) {
  return typeof u === 'string'
    && (/^https:\/\/[^\s/]+[^\s]*$/i.test(u) || (/^\/assets\/[A-Za-z0-9_\-./]+$/.test(u) && !u.includes('//') && !u.includes('..')));
}

module.exports = { clean, expectVersion, isImageUrl, DATE_RE, TIME_RE, ID_RE };
