// Vercel entry point (ADR-0007): one Node function serves the API and the app shell (/api/*, /app, /app/*, /healthz),
// rewritten here by vercel.json with ?__path=<original path>. The legacy deck is static (public/, built by
// scripts/build-vercel.js). The DB (Neon via DATABASE_URL) is opened once per function instance and reused; migrations
// run at build time, never here.
'use strict';
const { open } = require('../server/db');
const { createApp, defaultConfig } = require('../server/app');

const BODY_LIMIT = 5 * 1024 * 1024; // Vercel caps request bodies at 4.5 MB anyway
let appPromise = null;

function getApp() {
  if (!appPromise) {
    appPromise = open().then((db) => createApp({ db, config: defaultConfig() }));
    appPromise.catch(() => { appPromise = null; }); // retry on the next request (e.g. Neon was waking up)
  }
  return appPromise;
}

/** Read the body once, whether or not the platform already consumed the stream (Vercel request helpers). */
function rawBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return Promise.resolve(Buffer.alloc(0));
  if (req.readableEnded) {
    const b = req.body;
    if (b === undefined || b === null) return Promise.resolve(Buffer.alloc(0));
    return Promise.resolve(Buffer.isBuffer(b) ? b : Buffer.from(typeof b === 'string' ? b : JSON.stringify(b)));
  }
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size <= BODY_LIMIT) chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  const u = new URL(req.url, 'http://local');
  const orig = u.searchParams.get('__path');
  if (orig) {
    u.searchParams.delete('__path');
    const qs = u.searchParams.toString();
    req.url = (orig.startsWith('/') ? orig : `/${orig}`) + (qs ? `?${qs}` : '');
  }
  // the app sets its own req.query / reads its own body: drop platform helpers if present
  try { Object.defineProperty(req, 'query', { value: undefined, writable: true, configurable: true }); } catch { /* not defined */ }
  try {
    req.rawBody = await rawBody(req);
    const handle = await getApp();
    await handle(req, res);
  } catch (e) {
    console.error('[api] request failed before routing:', e && e.message);
    if (res.headersSent) { res.end(); return; }
    const missingDb = /DATABASE_URL/.test(String(e && e.message));
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: { code: 'unavailable', message: missingDb ? e.message : 'Máy chủ chưa kết nối được cơ sở dữ liệu. Thử lại sau ít phút.' } }));
  }
};
