// Idempotent writes for the client offline queue (web/js/core/outbox.js).
// A non-GET request with an `Idempotency-Key` header (8–100 chars of [A-Za-z0-9_-]) is remembered per user:
//   - first time: a row (status 0 = in progress) is written, the handler runs, a 2xx answer is stored with it;
//     any other answer (4xx/5xx/aborted) deletes the row, so a later retry runs the write again;
//   - replay of a stored key: the stored status + JSON body is sent again (header `Idempotent-Replayed: true`);
//   - replay while the first request still runs: 503 (the client keeps it queued and retries later);
//     an in-progress row older than STALE_MS is treated as abandoned;
//   - the same key on another method/path: 400.
// Rows older than TTL_DAYS are purged (at most once per PURGE_EVERY_MS). Keys are scoped by user, never shared.
'use strict';
const { HttpError } = require('./http');

const KEY_RE = /^[A-Za-z0-9_-]{8,100}$/;
const TTL_DAYS = 7;
const STALE_MS = 60 * 1000;
const PURGE_EVERY_MS = 10 * 60 * 1000;
let lastPurge = 0;

async function purge(db, now = Date.now()) {
  const cutoff = new Date(now - TTL_DAYS * 864e5).toISOString();
  return (await db.run('DELETE FROM idempotency_keys WHERE created_at < ?', cutoff)).changes;
}

async function maybePurge(db, now) {
  if (now - lastPurge < PURGE_EVERY_MS) return;
  lastPurge = now;
  try { await purge(db, now); } catch { /* best effort */ }
}

/**
 * Call after the route matched and req.user is loaded, before the handlers.
 * Resolves { replayed: true } when the stored answer was sent (skip the handlers), else null.
 * The answer is stored BEFORE the response is sent (res.end waits for the write): on serverless hosts the process
 * may be frozen as soon as the response is finished, so nothing may run after it.
 */
async function begin(db, req, res, path) {
  const key = req.headers['idempotency-key'];
  if (!key || req.method === 'GET' || req.method === 'HEAD' || !req.user) return null;
  if (typeof key !== 'string' || !KEY_RE.test(key)) throw new HttpError(400, 'bad_request', 'Header Idempotency-Key không hợp lệ');
  const now = Date.now();
  await maybePurge(db, now);
  const userId = req.user.id;
  const row = await db.get('SELECT method, path, status, body, created_at FROM idempotency_keys WHERE user_id = ? AND idem_key = ?', userId, key);
  if (row) {
    if (row.method !== req.method || row.path !== path) throw new HttpError(400, 'idempotency_mismatch', 'Idempotency-Key này đã được dùng cho một yêu cầu khác');
    if (row.status >= 200) {
      res.writeHead(row.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Idempotent-Replayed': 'true' });
      res.end(row.body || '');
      return { replayed: true };
    }
    if (now - Date.parse(row.created_at) < STALE_MS) throw new HttpError(503, 'in_progress', 'Thay đổi này vẫn đang được lưu. Hệ thống sẽ thử lại.');
    await db.run('DELETE FROM idempotency_keys WHERE user_id = ? AND idem_key = ?', userId, key);
  }
  await db.run('INSERT INTO idempotency_keys (user_id, idem_key, method, path, status, body, created_at) VALUES (?, ?, ?, ?, 0, NULL, ?)',
    userId, key, req.method, path, new Date(now).toISOString());

  let settled = false;
  const settle = async (status, chunk) => {
    if (settled) return;
    settled = true;
    try {
      if (status >= 200 && status < 300) {
        const body = chunk === undefined || chunk === null ? '' : Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
        await db.run('UPDATE idempotency_keys SET status = ?, body = ? WHERE user_id = ? AND idem_key = ?', status, body, userId, key);
      } else {
        await db.run('DELETE FROM idempotency_keys WHERE user_id = ? AND idem_key = ?', userId, key);
      }
    } catch { /* never break the response */ }
  };
  const end = res.end;
  res.end = function patchedEnd(chunk, ...rest) {
    // store first, then finish the response (see begin() doc)
    settle(res.statusCode, typeof chunk === 'function' ? undefined : chunk).finally(() => end.call(this, chunk, ...rest));
    return this;
  };
  res.on('close', () => { settle(0); });
  return null;
}

module.exports = { begin, purge, KEY_RE, TTL_DAYS, STALE_MS };
