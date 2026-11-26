// Tiny declarative validator. Every write endpoint whitelists its fields through `clean()`,
// so unknown keys are dropped and types/limits are enforced in one place.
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
    throw `${name} is required`;
  }
  switch (s.type) {
    case 'string': {
      if (typeof v !== 'string') throw `${name} must be text`;
      const t = s.trim === false ? v : v.trim();
      if (s.required && !t) throw `${name} is required`;
      if (t.length > (s.max || 2000)) throw `${name} is too long (max ${s.max || 2000})`;
      return t;
    }
    case 'int': case 'number': {
      const n = typeof v === 'string' ? Number(v) : v;
      if (typeof n !== 'number' || !Number.isFinite(n)) throw `${name} must be a number`;
      if (s.type === 'int' && !Number.isInteger(n)) throw `${name} must be a whole number`;
      if (s.min !== undefined && n < s.min) throw `${name} must be ≥ ${s.min}`;
      if (s.max !== undefined && n > s.max) throw `${name} must be ≤ ${s.max}`;
      return n;
    }
    case 'bool':
      if (typeof v !== 'boolean') throw `${name} must be true/false`;
      return v;
    case 'date':
      if (typeof v !== 'string' || !DATE_RE.test(v) || Number.isNaN(Date.parse(v + 'T00:00:00Z'))) throw `${name} must be YYYY-MM-DD`;
      return v;
    case 'time':
      if (typeof v !== 'string' || !TIME_RE.test(v)) throw `${name} must be HH:MM`;
      return v;
    case 'enum':
      if (!s.values.includes(v)) throw `${name} must be one of ${s.values.join(', ')}`;
      return v;
    case 'id':
      if (typeof v !== 'string' || !ID_RE.test(v)) throw `${name} is not a valid id`;
      return v;
    case 'json': {
      const str = JSON.stringify(v);
      if (str.length > (s.max || 20000)) throw `${name} is too large`;
      if (s.array && !Array.isArray(v)) throw `${name} must be a list`;
      if (s.maxItems && Array.isArray(v) && v.length > s.maxItems) throw `${name} has too many items`;
      return v;
    }
    default:
      throw `${name}: unknown type`;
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
  if (Object.keys(errors).length) throw err.badRequest('Validation failed', { fields: errors });
  return out;
}

/** Optimistic-concurrency token sent by the client on every update/delete. */
function expectVersion(body) {
  const v = body.version;
  if (!Number.isInteger(v) || v < 1) throw err.badRequest('version is required (optimistic concurrency)', { fields: { version: 'required' } });
  return v;
}

module.exports = { clean, expectVersion, DATE_RE, TIME_RE, ID_RE };
