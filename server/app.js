// Composition root: config → db → routes → request handler (API + new app + legacy static deck).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { Router, HttpError, sendJson } = require('./lib/http');
const { securityHeaders } = require('./lib/security');
const { loadUser } = require('./lib/access');
const idempotency = require('./lib/idempotency');

const ROOT = path.resolve(__dirname, '..');
const WEB = path.join(ROOT, 'web');

// Route modules, in registration order. Each exports register(router, deps).
const MODULES = ['auth', 'trips', 'feedback', 'timeline', 'stays', 'money', 'checklist', 'purchases', 'shopping', 'board', 'changes', 'summary'];

// Legacy static deck (pre-multi-user baseline) — explicit allowlist mirroring .vercelignore.
const LEGACY_FILES = new Set(['/index.html', '/home.html', '/styles.css', '/app.js']);
const LEGACY_DIRS = ['/budget/', '/data/', '/assets/'];
const LEGACY_DENY = new Set(['/data/project_state.js']);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

function defaultConfig(overrides = {}) {
  return {
    port: Number(process.env.PORT) || 3000,
    host: process.env.HOST || '127.0.0.1',
    sessionDays: Number(process.env.SESSION_DAYS) || 30,
    // On Vercel (HTTPS behind a proxy) both default to on; elsewhere opt in with SECURE_COOKIES=1 / TRUST_PROXY=1.
    secureCookies: process.env.SECURE_COOKIES ? process.env.SECURE_COOKIES === '1' : !!process.env.VERCEL,
    trustProxy: process.env.TRUST_PROXY ? process.env.TRUST_PROXY === '1' : !!process.env.VERCEL,
    authRateLimit: Number(process.env.AUTH_RATE_LIMIT) || 30,
    modules: process.env.TP_MODULES ? process.env.TP_MODULES.split(',').map((m) => m.trim()).filter(Boolean) : null,
    ...overrides,
  };
}

function createApp({ db, config }) {
  const router = new Router();
  // config.modules (tests: TP_MODULES=timeline,stays) limits feature modules; core modules always load.
  const CORE = ['auth', 'trips', 'feedback', 'changes', 'summary'];
  const wanted = config.modules ? new Set([...CORE, ...config.modules]) : null;
  for (const name of MODULES) {
    if (wanted && !wanted.has(name)) continue;
    const file = path.join(__dirname, 'routes', `${name}.js`);
    if (fs.existsSync(file)) require(file)(router, { db, config });
  }

  return async function handle(req, res) {
    const url = new URL(req.url, 'http://local');
    const p = url.pathname;
    req.ip = (config.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '';
    req.query = url.searchParams;
    try {
      if (p.startsWith('/api/')) {
        securityHeaders(res, { app: true });
        // CSRF defence in depth (cookies are SameSite=Lax too): unsafe methods need our custom header.
        if (!['GET', 'HEAD'].includes(req.method) && req.headers['x-requested-with'] !== 'travelplan') {
          throw new HttpError(403, 'csrf', 'Thiếu header X-Requested-With');
        }
        req.user = await loadUser(db, config, req);
        const m = router.match(req.method, p);
        if (!m) throw new HttpError(404, 'not_found', 'Không có endpoint này');
        if (m.methodNotAllowed) throw new HttpError(405, 'method_not_allowed', 'Phương thức không được hỗ trợ');
        req.params = m.params;
        // Offline-queue replays (Idempotency-Key): answer a write already done from the stored response.
        if (await idempotency.begin(db, req, res, p)) return;
        for (const h of m.handlers) await h(req, res);
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method_not_allowed', 'Phương thức không được hỗ trợ');
      if (p === '/' ) { res.writeHead(302, { Location: '/app/' }); res.end(); return; }
      if (p === '/healthz') { sendJson(res, 200, { ok: true }); return; }
      if (p === '/app' || p.startsWith('/app/')) {
        securityHeaders(res, { app: true });
        const rel = p.replace(/^\/app\/?/, '');
        const file = safeJoin(WEB, rel);
        if (file && rel && fs.existsSync(file) && fs.statSync(file).isFile()) return serveFile(res, file, req.method);
        if (/\.[a-z0-9]+$/i.test(rel)) throw new HttpError(404, 'not_found', 'Không tìm thấy');
        return serveFile(res, path.join(WEB, 'index.html'), req.method, true); // SPA fallback
      }
      // Legacy deck
      const legacyOk = !LEGACY_DENY.has(p) && (LEGACY_FILES.has(p) || LEGACY_DIRS.some((d) => p.startsWith(d)) || p === '/budget');
      if (legacyOk) {
        securityHeaders(res);
        let file = safeJoin(ROOT, p.slice(1));
        if (file && fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        if (file && fs.existsSync(file)) return serveFile(res, file, req.method);
      }
      throw new HttpError(404, 'not_found', 'Không tìm thấy');
    } catch (e) {
      if (res.headersSent) { res.end(); return; }
      if (e instanceof HttpError) {
        sendJson(res, e.status, { error: { code: e.code, message: e.message, ...(e.extra || {}) } });
      } else {
        console.error('[error]', req.method, p, e);
        sendJson(res, 500, { error: { code: 'internal', message: 'Đã có lỗi xảy ra' } });
      }
    }
  };
}

function safeJoin(base, rel) {
  let decoded;
  try { decoded = decodeURIComponent(rel); } catch { return null; }
  if (decoded.includes('\0')) return null;
  const full = path.resolve(base, decoded);
  return full === base || full.startsWith(base + path.sep) ? full : null;
}

function serveFile(res, file, method, noCache = false) {
  const ext = path.extname(file).toLowerCase();
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
  headers['Cache-Control'] = noCache || ['.html', '.js', '.css'].includes(ext) ? 'no-cache' : 'public, max-age=86400';
  res.writeHead(200, headers);
  if (method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

module.exports = { createApp, defaultConfig, ROOT };
