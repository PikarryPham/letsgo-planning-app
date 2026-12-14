// /api/trips/* — trips, people, members, invites, FX rates. (Feature content lives in its own route modules.)
'use strict';
const crypto = require('node:crypto');
const { err, readJson, sendJson } = require('../lib/http');
const { clean, expectVersion } = require('../lib/validate');
const { newId, sha256 } = require('../lib/security');
const { requireUser, tripAccess } = require('../lib/access');
const repo = require('../lib/repo');
const { recordChange } = require('../lib/changes');
const { runPeopleHooks } = require('../lib/feedback-hooks');

const CURRENCY = { type: 'string', max: 3 };
const TRIP_FIELDS = {
  title: { type: 'string', required: true, max: 120 },
  subtitle: { type: 'string', max: 300 },
  flag: { type: 'string', max: 16 },
  start_date: { type: 'date' },
  end_date: { type: 'date' },
  base_currency: CURRENCY,
  pax: { type: 'int', min: 1, max: 50 },
  notes: { type: 'json', array: true, maxItems: 30, max: 8000 },
};

repo.defineTable('trip_people', { entity: 'person', label: (r) => r.name });

const now = () => new Date().toISOString();
const isCur = (c) => typeof c === 'string' && /^[A-Z]{3}$/.test(c);

async function tripView(db, ctx) {
  const { trip, role, person, user } = ctx;
  const people = await db.all('SELECT id, name, color, user_id, position, version FROM trip_people WHERE trip_id = ? ORDER BY position, created_at', trip.id);
  const members = (await db.all(`SELECT m.user_id, m.role, m.joined_at, u.display_name, u.email, p.id AS person_id
                          FROM trip_members m JOIN users u ON u.id = m.user_id
                          LEFT JOIN trip_people p ON p.trip_id = m.trip_id AND p.user_id = m.user_id
                          WHERE m.trip_id = ? ORDER BY m.joined_at`, trip.id))
    .map((m) => (role === 'owner' || m.user_id === user.id ? m : { ...m, email: undefined }));
  const fx = await db.all('SELECT currency, rate_to_base, as_of, source, version, updated_at FROM fx_rates WHERE trip_id = ? ORDER BY currency', trip.id);
  const latestVersion = await db.get('SELECT label, summary, created_at FROM trip_versions WHERE trip_id = ? ORDER BY created_at DESC LIMIT 1', trip.id) || null;
  return {
    trip: { ...trip, notes: parseJson(trip.notes, []) },
    role, me: person ? { person_id: person.id, name: person.name } : null,
    people, members, fx, latest_version: latestVersion,
  };
}
const parseJson = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };

module.exports = function register(router, { db }) {
  // ---- trips ------------------------------------------------------------
  router.get('/api/trips', async (req, res) => {
    const user = requireUser(req);
    const trips = await db.all(`SELECT t.id, t.title, t.subtitle, t.flag, t.start_date, t.end_date, t.base_currency, t.pax, t.updated_at, t.archived_at, m.role,
                            (SELECT COUNT(*) FROM trip_people p WHERE p.trip_id = t.id) AS people_count,
                            (SELECT COUNT(*) FROM trip_members x WHERE x.trip_id = t.id) AS member_count
                          FROM trips t JOIN trip_members m ON m.trip_id = t.id AND m.user_id = ?
                          ORDER BY t.archived_at IS NOT NULL, COALESCE(t.start_date, '9999'), t.updated_at DESC`, user.id);
    sendJson(res, 200, { trips });
  });

  router.post('/api/trips', async (req, res) => {
    const user = requireUser(req);
    const body = await readJson(req);
    const b = clean(body, { ...TRIP_FIELDS, base_currency: { ...CURRENCY, default: 'VND' } });
    if (b.base_currency && !isCur(b.base_currency)) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { base_currency: 'Dùng mã 3 chữ cái, ví dụ VND' } });
    if (b.start_date && b.end_date && b.end_date < b.start_date) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { end_date: 'Ngày cuối đang trước ngày đầu' } });
    const extra = clean(body, {
      people: { type: 'json', array: true, maxItems: 20, max: 2000 },
      my_name: { type: 'string', max: 40 },
    });
    const myName = extra.my_name || user.display_name;
    const names = [...new Set([myName, ...(extra.people || []).filter((n) => typeof n === 'string').map((n) => n.trim()).filter(Boolean)])].map((n) => n.slice(0, 40));
    const t = now();
    const id = newId(20);
    await db.tx(async () => {
      await db.run(`INSERT INTO trips (id, title, subtitle, flag, start_date, end_date, base_currency, pax, notes, created_by, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id, b.title, b.subtitle, b.flag, b.start_date, b.end_date, b.base_currency || 'VND', b.pax || names.length, JSON.stringify(b.notes || []), user.id, t, t);
      await db.run('INSERT INTO trip_members (trip_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)', id, user.id, 'owner', t);
      for (const [i, n] of names.entries()) {
        await db.run('INSERT INTO trip_people (id, trip_id, name, color, user_id, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          newId(), id, n, (i % 8) + 1, i === 0 ? user.id : null, i + 1, t);
      }
      const ctx = await tripAccess(db, req, id, 'owner');
      await recordChange(ctx, { entity: 'trip', entityId: id, action: 'create', label: b.title, before: null, after: ctx.trip });
    });
    sendJson(res, 201, await tripView(db, await tripAccess(db, req, id)));
  });

  router.get('/api/trips/:tripId', async (req, res) => {
    sendJson(res, 200, await tripView(db, await tripAccess(db, req, req.params.tripId)));
  });

  router.get('/api/trips/:tripId/revision', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    sendJson(res, 200, { revision: ctx.trip.revision });
  });

  router.patch('/api/trips/:tripId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = clean(body, TRIP_FIELDS, { partial: true });
    if (b.base_currency !== undefined && !isCur(b.base_currency)) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { base_currency: 'Dùng mã 3 chữ cái, ví dụ VND' } });
    const start = b.start_date !== undefined ? b.start_date : ctx.trip.start_date;
    const end = b.end_date !== undefined ? b.end_date : ctx.trip.end_date;
    if (start && end && end < start) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { end_date: 'Ngày cuối đang trước ngày đầu' } });
    await db.tx(async () => {
      const before = await db.get('SELECT * FROM trips WHERE id = ?', ctx.trip.id);
      if (before.version !== version) throw err.conflict('Người khác vừa sửa thông tin chuyến đi.', { current: before });
      const data = repo.encode('trips', { ...b, notes: b.notes === undefined ? undefined : JSON.stringify(b.notes) });
      const cols = Object.keys(data).filter((k) => b[k] !== undefined);
      if (cols.length) await db.run(`UPDATE trips SET ${cols.map((c) => `${c} = ?`).join(', ')}, version = version + 1, updated_at = ? WHERE id = ? AND version = ?`, ...cols.map((c) => data[c]), now(), ctx.trip.id, version);
      const after = await db.get('SELECT * FROM trips WHERE id = ?', ctx.trip.id);
      await recordChange(ctx, { entity: 'trip', entityId: ctx.trip.id, action: 'update', label: after.title, before, after });
    });
    sendJson(res, 200, await tripView(db, await tripAccess(db, req, ctx.trip.id)));
  });

  router.delete('/api/trips/:tripId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'owner');
    const body = await readJson(req);
    if (body.confirm_title !== ctx.trip.title) throw err.badRequest('Hãy nhập đúng tên chuyến đi để xác nhận xóa', { fields: { confirm_title: 'Không khớp' } });
    await db.run('DELETE FROM trips WHERE id = ?', ctx.trip.id);
    sendJson(res, 200, { ok: true });
  });

  // ---- people -----------------------------------------------------------
  router.post('/api/trips/:tripId/people', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const b = clean(await readJson(req), { name: { type: 'string', required: true, max: 40 }, color: { type: 'int', min: 1, max: 8 } });
    if (await db.get('SELECT 1 FROM trip_people WHERE trip_id = ? AND name = ?', ctx.trip.id, b.name)) throw err.conflict('Chuyến đi đã có người tên này', { fields: { name: 'Đã được dùng' } });
    const count = (await db.get('SELECT COUNT(*) n FROM trip_people WHERE trip_id = ?', ctx.trip.id)).n;
    const row = await repo.insertRow(ctx, 'trip_people', { name: b.name, color: b.color || (count % 8) + 1, position: await repo.nextPosition(db, 'trip_people', ctx.trip.id) });
    sendJson(res, 201, { person: row });
  });

  router.patch('/api/trips/:tripId/people/:personId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const b = clean(body, { name: { type: 'string', max: 40 }, color: { type: 'int', min: 1, max: 8 } }, { partial: true });
    if (b.name && await db.get('SELECT 1 FROM trip_people WHERE trip_id = ? AND name = ? AND id <> ?', ctx.trip.id, b.name, req.params.personId)) throw err.conflict('Tên đã được dùng', { fields: { name: 'Đã được dùng' } });
    sendJson(res, 200, { person: await repo.updateRow(ctx, 'trip_people', req.params.personId, expectVersion(body), b) });
  });

  router.delete('/api/trips/:tripId/people/:personId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const pid = req.params.personId;
    const used = await db.get(`SELECT (SELECT COUNT(*) FROM expenses WHERE trip_id = ? AND paid_by = ? AND deleted_at IS NULL)
                              + (SELECT COUNT(*) FROM expense_shares s JOIN expenses e ON e.id = s.expense_id WHERE e.trip_id = ? AND s.person_id = ? AND e.deleted_at IS NULL) AS n`,
      ctx.trip.id, pid, ctx.trip.id, pid);
    if (used && used.n > 0) throw err.conflict('Người này có khoản chi. Hãy chuyển hoặc xóa các khoản chi đó trước.');
    const person = await db.tx(async () => { const r = await repo.deleteRow(ctx, 'trip_people', pid, expectVersion(body)); await runPeopleHooks(ctx); return r; });
    sendJson(res, 200, { person });
  });

  /** Claim a person ("You are: …"). Members claim for themselves; the owner may assign anyone. */
  router.post('/api/trips/:tripId/people/:personId/claim', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    const body = await readJson(req);
    const targetUser = body.user_id && ctx.role === 'owner' ? String(body.user_id) : ctx.user.id;
    if (!await db.get('SELECT 1 FROM trip_members WHERE trip_id = ? AND user_id = ?', ctx.trip.id, targetUser)) throw err.badRequest('Người dùng này không phải thành viên');
    await db.tx(async () => {
      const p = await db.get('SELECT * FROM trip_people WHERE trip_id = ? AND id = ?', ctx.trip.id, req.params.personId);
      if (!p) throw err.notFound('Không tìm thấy người đi');
      if (p.user_id && p.user_id !== targetUser && ctx.role !== 'owner') throw err.conflict(`${p.name} đã được thành viên khác nhận`);
      await db.run('UPDATE trip_people SET user_id = NULL WHERE trip_id = ? AND user_id = ?', ctx.trip.id, targetUser);
      await db.run('UPDATE trip_people SET user_id = ?, version = version + 1 WHERE id = ?', targetUser, p.id);
      await runPeopleHooks(ctx);
      await repo.bumpRevision(ctx);
    });
    sendJson(res, 200, await tripView(db, await tripAccess(db, req, ctx.trip.id)));
  });

  // ---- members ----------------------------------------------------------
  router.patch('/api/trips/:tripId/members/:userId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'owner');
    const b = clean(await readJson(req), { role: { type: 'enum', values: ['owner', 'editor', 'viewer'], required: true } });
    await db.tx(async () => {
      const m = await db.get('SELECT * FROM trip_members WHERE trip_id = ? AND user_id = ?', ctx.trip.id, req.params.userId);
      if (!m) throw err.notFound('Không tìm thấy thành viên');
      if (m.role === 'owner' && b.role !== 'owner' && (await db.get("SELECT COUNT(*) n FROM trip_members WHERE trip_id = ? AND role = 'owner'", ctx.trip.id)).n < 2) throw err.conflict('Chuyến đi cần ít nhất một Owner');
      await db.run('UPDATE trip_members SET role = ? WHERE trip_id = ? AND user_id = ?', b.role, ctx.trip.id, req.params.userId);
      await repo.bumpRevision(ctx);
    });
    sendJson(res, 200, await tripView(db, await tripAccess(db, req, ctx.trip.id)));
  });

  /** Owner removes a member, or a member leaves (userId = self). */
  router.delete('/api/trips/:tripId/members/:userId', async (req, res) => {
    const self = req.params.userId === req.user?.id;
    const ctx = await tripAccess(db, req, req.params.tripId, self ? 'viewer' : 'owner');
    await db.tx(async () => {
      const m = await db.get('SELECT * FROM trip_members WHERE trip_id = ? AND user_id = ?', ctx.trip.id, req.params.userId);
      if (!m) throw err.notFound('Không tìm thấy thành viên');
      if (m.role === 'owner' && (await db.get("SELECT COUNT(*) n FROM trip_members WHERE trip_id = ? AND role = 'owner'", ctx.trip.id)).n < 2) throw err.conflict('Hãy chuyển quyền Owner cho người khác trước khi rời chuyến đi');
      await db.run('DELETE FROM trip_members WHERE trip_id = ? AND user_id = ?', ctx.trip.id, req.params.userId);
      await db.run('UPDATE trip_people SET user_id = NULL WHERE trip_id = ? AND user_id = ?', ctx.trip.id, req.params.userId);
      await runPeopleHooks(ctx);
      await repo.bumpRevision(ctx);
    });
    sendJson(res, 200, { ok: true });
  });

  // ---- invites (share) ----------------------------------------------------
  router.get('/api/trips/:tripId/invites', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'owner');
    sendJson(res, 200, { invites: await db.all('SELECT id, role, code_hint, created_at, expires_at, max_uses, uses, revoked_at FROM trip_invites WHERE trip_id = ? ORDER BY created_at DESC', ctx.trip.id) });
  });

  router.post('/api/trips/:tripId/invites', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'owner');
    const b = clean(await readJson(req), {
      role: { type: 'enum', values: ['editor', 'viewer'], required: true },
      expires_days: { type: 'int', min: 1, max: 365 },
      max_uses: { type: 'int', min: 1, max: 100 },
    });
    const code = crypto.randomBytes(12).toString('base64url').replace(/[-_]/g, 'x').slice(0, 12).toUpperCase();
    const t = new Date();
    const id = newId();
    await db.run(`INSERT INTO trip_invites (id, trip_id, code_hash, code_hint, role, created_by, created_at, expires_at, max_uses) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id, ctx.trip.id, sha256(code), code.slice(-4), b.role, ctx.user.id, t.toISOString(),
      b.expires_days ? new Date(t.getTime() + b.expires_days * 864e5).toISOString() : null, b.max_uses ?? null);
    // The raw code is returned exactly once; only its hash is stored.
    sendJson(res, 201, { invite: { id, role: b.role, code, code_hint: code.slice(-4) } });
  });

  router.delete('/api/trips/:tripId/invites/:inviteId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'owner');
    const r = await db.run('UPDATE trip_invites SET revoked_at = ? WHERE id = ? AND trip_id = ? AND revoked_at IS NULL', now(), req.params.inviteId, ctx.trip.id);
    if (!r.changes) throw err.notFound('Không tìm thấy mã mời');
    sendJson(res, 200, { ok: true });
  });

  const findInvite = async (code) => {
    const inv = typeof code === 'string' && code.length <= 64 ? await db.get('SELECT i.*, t.title, t.flag, t.start_date, t.end_date FROM trip_invites i JOIN trips t ON t.id = i.trip_id WHERE i.code_hash = ?', sha256(code.trim().toUpperCase())) : null;
    if (!inv || inv.revoked_at || (inv.expires_at && Date.parse(inv.expires_at) < Date.now()) || (inv.max_uses && inv.uses >= inv.max_uses)) throw err.notFound('Mã mời không hợp lệ hoặc đã hết hạn');
    return inv;
  };

  router.post('/api/invites/preview', async (req, res) => {
    requireUser(req);
    const inv = await findInvite((await readJson(req)).code);
    sendJson(res, 200, { trip: { title: inv.title, flag: inv.flag, start_date: inv.start_date, end_date: inv.end_date }, role: inv.role });
  });

  router.post('/api/invites/accept', async (req, res) => {
    const user = requireUser(req);
    const inv = await findInvite((await readJson(req)).code);
    await db.tx(async () => {
      const existing = await db.get('SELECT role FROM trip_members WHERE trip_id = ? AND user_id = ?', inv.trip_id, user.id);
      if (!existing) {
        await db.run('INSERT INTO trip_members (trip_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)', inv.trip_id, user.id, inv.role, now());
        await db.run('UPDATE trip_invites SET uses = uses + 1 WHERE id = ?', inv.id);
        await db.run('UPDATE trips SET revision = revision + 1 WHERE id = ?', inv.trip_id);
      }
    });
    sendJson(res, 200, { trip_id: inv.trip_id });
  });

  // ---- FX rates -----------------------------------------------------------
  router.put('/api/trips/:tripId/fx/:currency', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const cur = req.params.currency.toUpperCase();
    if (!isCur(cur) || cur === ctx.trip.base_currency) throw err.badRequest('Tiền tệ không hợp lệ');
    const b = clean(await readJson(req), {
      rate_to_base: { type: 'number', required: true, min: 0.000001, max: 1e9 },
      as_of: { type: 'date' }, source: { type: 'string', max: 200 },
    });
    await db.tx(async () => {
      const before = await db.get('SELECT * FROM fx_rates WHERE trip_id = ? AND currency = ?', ctx.trip.id, cur) || null;
      await db.run(`INSERT INTO fx_rates (trip_id, currency, rate_to_base, as_of, source, updated_at) VALUES (?, ?, ?, ?, ?, ?)
              ON CONFLICT (trip_id, currency) DO UPDATE SET rate_to_base = excluded.rate_to_base, as_of = excluded.as_of, source = excluded.source, updated_at = excluded.updated_at, version = fx_rates.version + 1`,
        ctx.trip.id, cur, b.rate_to_base, b.as_of, b.source, now());
      const after = await db.get('SELECT * FROM fx_rates WHERE trip_id = ? AND currency = ?', ctx.trip.id, cur);
      await recordChange(ctx, { entity: 'fx', entityId: cur, action: before ? 'update' : 'create', label: `1 ${cur} = ${b.rate_to_base} ${ctx.trip.base_currency}`, before, after });
    });
    sendJson(res, 200, await tripView(db, await tripAccess(db, req, ctx.trip.id)));
  });

  router.delete('/api/trips/:tripId/fx/:currency', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const cur = req.params.currency.toUpperCase();
    await db.tx(async () => {
      const before = await db.get('SELECT * FROM fx_rates WHERE trip_id = ? AND currency = ?', ctx.trip.id, cur);
      if (!before) throw err.notFound();
      await db.run('DELETE FROM fx_rates WHERE trip_id = ? AND currency = ?', ctx.trip.id, cur);
      await recordChange(ctx, { entity: 'fx', entityId: cur, action: 'delete', label: cur, before, after: null });
    });
    sendJson(res, 200, await tripView(db, await tripAccess(db, req, ctx.trip.id)));
  });
};

module.exports.tripView = tripView;
