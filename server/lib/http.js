// Minimal HTTP toolkit on node:http — router with :params, JSON body, cookies, errors.
// Zero runtime dependencies on purpose (ADR-0001).
'use strict';

class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const err = {
  badRequest: (msg, extra) => new HttpError(400, 'bad_request', msg, extra),
  unauthorized: (msg = 'Bạn cần đăng nhập') => new HttpError(401, 'unauthorized', msg),
  forbidden: (msg = 'Bạn không có quyền làm việc này') => new HttpError(403, 'forbidden', msg),
  notFound: (msg = 'Không tìm thấy') => new HttpError(404, 'not_found', msg),
  conflict: (msg, extra) => new HttpError(409, 'conflict', msg, extra),
  tooMany: (msg = 'Quá nhiều yêu cầu') => new HttpError(429, 'rate_limited', msg),
};

class Router {
  constructor() { this.routes = []; }
  add(method, pattern, ...handlers) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/\/:([a-zA-Z_]+)/g, (_, k) => { keys.push(k); return '/([^/]+)'; }) + '/?$');
    this.routes.push({ method, re, keys, handlers });
    return this;
  }
  get(p, ...h) { return this.add('GET', p, ...h); }
  post(p, ...h) { return this.add('POST', p, ...h); }
  patch(p, ...h) { return this.add('PATCH', p, ...h); }
  put(p, ...h) { return this.add('PUT', p, ...h); }
  delete(p, ...h) { return this.add('DELETE', p, ...h); }
  match(method, path) {
    let pathMatched = false;
    for (const r of this.routes) {
      const m = r.re.exec(path);
      if (!m) continue;
      pathMatched = true;
      if (r.method !== method) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      return { handlers: r.handlers, params };
    }
    return pathMatched ? { methodNotAllowed: true } : null;
  }
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (k) out[k] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function serializeCookie(name, value, opts = {}) {
  let s = `${name}=${encodeURIComponent(value)}; Path=${opts.path || '/'}`;
  if (opts.maxAge !== undefined) s += `; Max-Age=${Math.floor(opts.maxAge)}`;
  if (opts.httpOnly !== false) s += '; HttpOnly';
  s += `; SameSite=${opts.sameSite || 'Lax'}`;
  if (opts.secure) s += '; Secure';
  return s;
}

function readBody(req, limit) {
  // api/index.js (Vercel) has already read the body into req.rawBody
  if (Buffer.isBuffer(req.rawBody)) {
    return req.rawBody.length > limit ? Promise.reject(new HttpError(413, 'payload_too_large', 'Dữ liệu gửi lên quá lớn')) : Promise.resolve(req.rawBody);
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, 'payload_too_large', 'Dữ liệu gửi lên quá lớn')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req, limit = 256 * 1024) {
  const ct = req.headers['content-type'] || '';
  const buf = await readBody(req, limit);
  if (!buf.length) return {};
  if (!ct.includes('application/json')) throw err.badRequest('Content-Type phải là application/json');
  try {
    const v = JSON.parse(buf.toString('utf8'));
    if (v === null || typeof v !== 'object') throw new Error('not an object');
    return v;
  } catch {
    throw err.badRequest('Dữ liệu JSON không hợp lệ');
  }
}

function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

module.exports = { HttpError, err, Router, parseCookies, serializeCookie, readBody, readJson, sendJson };
