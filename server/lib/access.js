// Sessions (cookie → user) and trip-level authorization (membership → role → person).
'use strict';
const crypto = require('node:crypto');
const { err, parseCookies, serializeCookie } = require('./http');
const { sha256 } = require('./security');

const COOKIE = 'tp_session';
const ROLE_RANK = { viewer: 1, editor: 2, owner: 3 };

async function createSession(db, config, res, user, userAgent) {
  const token = crypto.randomBytes(32).toString('base64url');
  const t = new Date();
  const exp = new Date(t.getTime() + config.sessionDays * 864e5);
  await db.run('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, last_seen, user_agent) VALUES (?, ?, ?, ?, ?, ?)',
    sha256(token), user.id, t.toISOString(), exp.toISOString(), t.toISOString(), (userAgent || '').slice(0, 200));
  res.setHeader('Set-Cookie', serializeCookie(COOKIE, token, { maxAge: config.sessionDays * 86400, secure: config.secureCookies }));
}

async function destroySession(db, config, req, res) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (token) await db.run('DELETE FROM sessions WHERE token_hash = ?', sha256(token));
  res.setHeader('Set-Cookie', serializeCookie(COOKIE, '', { maxAge: 0, secure: config.secureCookies }));
}

/** Resolve req.user from the session cookie (sliding expiry, throttled to one write per hour). */
async function loadUser(db, config, req) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (!token) return null;
  const s = await db.get(`SELECT s.token_hash, s.expires_at, s.last_seen, u.id, u.email, u.display_name
                    FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`, sha256(token));
  if (!s) return null;
  const nowMs = Date.now();
  if (Date.parse(s.expires_at) < nowMs) { await db.run('DELETE FROM sessions WHERE token_hash = ?', s.token_hash); return null; }
  if (nowMs - Date.parse(s.last_seen) > 3600e3) {
    await db.run('UPDATE sessions SET last_seen = ?, expires_at = ? WHERE token_hash = ?',
      new Date(nowMs).toISOString(), new Date(nowMs + config.sessionDays * 864e5).toISOString(), s.token_hash);
  }
  return { id: s.id, email: s.email, display_name: s.display_name };
}

function requireUser(req) {
  if (!req.user) throw err.unauthorized();
  return req.user;
}

/**
 * Trip access guard. Non-members get 404 (not 403) so trip ids cannot be probed.
 * Resolves to ctx = { db, trip, user, role, person } used by repo helpers (async: `await tripAccess(…)`).
 */
async function tripAccess(db, req, tripId, minRole = 'viewer') {
  const user = requireUser(req);
  const row = await db.get(`SELECT t.*, m.role FROM trips t JOIN trip_members m ON m.trip_id = t.id AND m.user_id = ?
                      WHERE t.id = ?`, user.id, tripId);
  if (!row) throw err.notFound('Không tìm thấy chuyến đi');
  const { role, ...trip } = row;
  if (ROLE_RANK[role] < ROLE_RANK[minRole]) throw err.forbidden(`Việc này cần quyền ${minRole}; bạn là ${role}`);
  const person = (await db.get('SELECT * FROM trip_people WHERE trip_id = ? AND user_id = ?', trip.id, user.id)) || null;
  return { db, trip, user, role, person };
}

const can = (role, minRole) => ROLE_RANK[role] >= ROLE_RANK[minRole];

module.exports = { COOKIE, ROLE_RANK, createSession, destroySession, loadUser, requireUser, tripAccess, can };
