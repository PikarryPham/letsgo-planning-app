// Reviews ("Your review": Confirm / Reject + note) on any reviewable target, per person.
//   GET  /api/trips/:tripId/feedback[?type=item]           → { feedback: [...] }
//   PUT  /api/trips/:tripId/feedback/:type/:targetId       { status?: 'confirmed'|'rejected'|null, note?: string|null }
//   POST /api/trips/:tripId/feedback/:id/addressed         { addressed: bool }   (editor: mark a note as handled)
// Whole-trip targets use type 'trip' + a reserved key (TRIP_KEYS, e.g. 'board'): comment only, no Confirm/Reject (AC-BO-17).
'use strict';
const { err, readJson, sendJson } = require('../lib/http');
const { clean } = require('../lib/validate');
const { newId } = require('../lib/security');
const { tripAccess } = require('../lib/access');
const { recordChange } = require('../lib/changes');
const { runFeedbackHooks } = require('../lib/feedback-hooks');

const TARGETS = { item: 'items', stay_option: 'stay_options', checklist: 'checklist_items', purchase: 'purchases' };
const TRIP_KEYS = { board: 'Cả bảng' };
const LABEL = { items: 'title', stay_options: 'name', checklist_items: 'title', purchases: 'title' };

module.exports = function register(router, { db }) {
  router.get('/api/trips/:tripId/feedback', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    const type = req.query.get('type');
    const rows = type
      ? await db.all('SELECT * FROM feedback WHERE trip_id = ? AND target_type = ? ORDER BY updated_at', ctx.trip.id, type)
      : await db.all('SELECT * FROM feedback WHERE trip_id = ? ORDER BY updated_at', ctx.trip.id);
    sendJson(res, 200, { feedback: rows });
  });

  router.put('/api/trips/:tripId/feedback/:type/:targetId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'viewer');
    if (!ctx.person) throw err.conflict('Hãy chọn bạn là ai trong chuyến đi này trước (Cài đặt chuyến đi → "Bạn là").', { code_hint: 'no_person' });
    let target;
    if (req.params.type === 'trip') {
      if (!TRIP_KEYS[req.params.targetId]) throw err.notFound('Không có gì để góp ý ở đây');
      target = { id: req.params.targetId, label: TRIP_KEYS[req.params.targetId] };
    } else {
      const table = TARGETS[req.params.type];
      if (!table) throw err.badRequest('Không rõ đối tượng góp ý');
      // table/column names come from the fixed TARGETS/LABEL maps, never from input.
      target = await db.get(`SELECT id, ${LABEL[table]} AS label FROM ${table} WHERE id = ? AND trip_id = ?`, req.params.targetId, ctx.trip.id); // lint-allow-sql
      if (!target) throw err.notFound('Không có gì để góp ý ở đây');
    }
    const b = clean(await readJson(req), {
      status: { type: 'enum', values: ['confirmed', 'rejected'], nullable: true },
      note: { type: 'string', max: 4000, nullable: true },
    }, { partial: true });
    if (req.params.type === 'trip' && b.status) throw err.badRequest('Góp ý cho cả chuyến đi chỉ là nhận xét', { fields: { status: 'Chỉ nhận xét' } });
    const saved = await db.tx(async () => {
      const before = await db.get('SELECT * FROM feedback WHERE target_type = ? AND target_id = ? AND person_id = ?', req.params.type, target.id, ctx.person.id) || null;
      const next = { status: b.status !== undefined ? b.status : before ? before.status : null, note: b.note !== undefined ? b.note : before ? before.note : null };
      const t = new Date().toISOString();
      if (before && before.status === next.status && (before.note || null) === (next.note || null)) return before; // identical → no-op
      if (before) {
        await db.run('UPDATE feedback SET status = ?, note = ?, addressed_at = NULL, addressed_by = NULL, version = version + 1, updated_at = ? WHERE id = ?', next.status, next.note, t, before.id);
      } else {
        await db.run('INSERT INTO feedback (id, trip_id, target_type, target_id, person_id, status, note, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          newId(), ctx.trip.id, req.params.type, target.id, ctx.person.id, next.status, next.note, t);
      }
      const after = await db.get('SELECT * FROM feedback WHERE target_type = ? AND target_id = ? AND person_id = ?', req.params.type, target.id, ctx.person.id);
      await recordChange(ctx, { entity: 'feedback', entityId: after.id, action: before ? 'update' : 'create', label: `${ctx.person.name} · ${target.label}`, before, after: { ...after, target_label: target.label } });
      await runFeedbackHooks(ctx, { type: req.params.type, targetId: target.id, before, after });
      return after;
    });
    sendJson(res, 200, { feedback: saved });
  });

  router.post('/api/trips/:tripId/feedback/:id/addressed', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const b = clean(await readJson(req), { addressed: { type: 'bool', required: true } });
    const row = await db.tx(async () => {
      const before = await db.get('SELECT * FROM feedback WHERE id = ? AND trip_id = ?', req.params.id, ctx.trip.id);
      if (!before) throw err.notFound();
      await db.run('UPDATE feedback SET addressed_at = ?, addressed_by = ?, version = version + 1 WHERE id = ?', b.addressed ? new Date().toISOString() : null, b.addressed ? ctx.user.id : null, before.id);
      const after = await db.get('SELECT * FROM feedback WHERE id = ?', before.id);
      await recordChange(ctx, { entity: 'feedback', entityId: before.id, action: 'update', label: 'Đã xử lý góp ý', before, after });
      return after;
    });
    sendJson(res, 200, { feedback: row });
  });
};
