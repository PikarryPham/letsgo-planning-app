// /api/auth/* — register, login, logout, current user.
'use strict';
const { err, HttpError, readJson, sendJson } = require('../lib/http');
const { clean } = require('../lib/validate');
const { hashPassword, verifyPassword, DUMMY_HASH, newId, rateLimiter } = require('../lib/security');
const { createSession, destroySession, requireUser } = require('../lib/access');

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

module.exports = function register(router, { db, config }) {
  const limit = rateLimiter({ windowMs: 15 * 60e3, max: config.authRateLimit });
  const guard = (req) => { if (!limit(`${req.ip}|auth`)) throw err.tooMany('Too many attempts. Try again in a few minutes.'); };

  router.post('/api/auth/register', async (req, res) => {
    guard(req);
    const b = clean(await readJson(req), {
      email: { type: 'string', required: true, max: 254 },
      password: { type: 'string', required: true, max: 200, trim: false },
      display_name: { type: 'string', required: true, max: 60 },
    });
    const email = b.email.toLowerCase();
    if (!EMAIL_RE.test(email)) throw err.badRequest('Validation failed', { fields: { email: 'Enter a valid email' } });
    if (b.password.length < 8) throw err.badRequest('Validation failed', { fields: { password: 'Use at least 8 characters' } });
    if (db.get('SELECT 1 FROM users WHERE email = ?', email)) throw err.conflict('An account with this email already exists', { fields: { email: 'Already registered' } });
    const t = new Date().toISOString();
    const user = { id: newId(), email, display_name: b.display_name };
    db.run('INSERT INTO users (id, email, display_name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      user.id, email, b.display_name, hashPassword(b.password), t, t);
    createSession(db, config, res, user, req.headers['user-agent']);
    sendJson(res, 201, { user });
  });

  router.post('/api/auth/login', async (req, res) => {
    guard(req);
    const b = clean(await readJson(req), {
      email: { type: 'string', required: true, max: 254 },
      password: { type: 'string', required: true, max: 200, trim: false },
    });
    const row = db.get('SELECT * FROM users WHERE email = ?', b.email.toLowerCase());
    const ok = verifyPassword(b.password, row ? row.password_hash : DUMMY_HASH) && !!row;
    if (!ok) throw new HttpError(401, 'invalid_credentials', 'Email or password is incorrect');
    const user = { id: row.id, email: row.email, display_name: row.display_name };
    createSession(db, config, res, user, req.headers['user-agent']);
    sendJson(res, 200, { user });
  });

  router.post('/api/auth/logout', async (req, res) => {
    destroySession(db, config, req, res);
    sendJson(res, 200, { ok: true });
  });

  router.get('/api/auth/me', async (req, res) => {
    sendJson(res, 200, { user: req.user || null });
  });

  router.patch('/api/auth/me', async (req, res) => {
    const user = requireUser(req);
    const b = clean(await readJson(req), {
      display_name: { type: 'string', max: 60 },
      current_password: { type: 'string', max: 200, trim: false },
      new_password: { type: 'string', max: 200, trim: false },
    }, { partial: true });
    const t = new Date().toISOString();
    if (b.new_password) {
      const row = db.get('SELECT password_hash FROM users WHERE id = ?', user.id);
      if (!b.current_password || !verifyPassword(b.current_password, row.password_hash)) throw err.badRequest('Validation failed', { fields: { current_password: 'Incorrect password' } });
      if (b.new_password.length < 8) throw err.badRequest('Validation failed', { fields: { new_password: 'Use at least 8 characters' } });
      db.run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', hashPassword(b.new_password), t, user.id);
    }
    if (b.display_name) db.run('UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?', b.display_name, t, user.id);
    sendJson(res, 200, { user: db.get('SELECT id, email, display_name FROM users WHERE id = ?', user.id) });
  });
};
