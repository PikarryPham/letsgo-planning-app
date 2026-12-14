// Stays: per-city sections, each with candidate options (one chosen at most).
//   GET    /api/trips/:tripId/stays                                   → { sections: [{ …, notes[], options: [...] }] }
//   POST   /api/trips/:tripId/stays/sections                          { city, flag?, check_in?, check_out?, notes? }
//   PATCH  /api/trips/:tripId/stays/sections/:sectionId               { version, … }
//   DELETE /api/trips/:tripId/stays/sections/:sectionId               { version }   (options cascade)
//   POST   /api/trips/:tripId/stays/sections/:sectionId/options       { name, … }
//   POST   /api/trips/:tripId/stays/sections/:sectionId/reorder       { ids: [optionId…] }
//   PATCH  /api/trips/:tripId/stays/options/:optionId                 { version, … }
//   DELETE /api/trips/:tripId/stays/options/:optionId                 { version }
//   POST   /api/trips/:tripId/stays/options/:optionId/choose          { version }   (demotes the previous chosen)
//   POST   /api/trips/:tripId/stays/options/:optionId/pick            { note? }     "Pick this instead" (viewer+, AC-ST-11)
//   DELETE /api/trips/:tripId/stays/options/:optionId/pick                          "Undo pick": restores the previous review
//
// Pick this instead (AC-ST-11): a pick = a 'confirmed' review of the option with an explanatory note, plus a row in
// stay_picks (004_stays.sql) remembering the person's previous review of that option. One active pick per person per
// section (picking another alternative undoes the first). When every traveller linked to an account
// (trip_people.user_id NOT NULL) has an active pick on the same option, it becomes the chosen stay — same effect as
// /choose (demote, log, revision bump) — unless the section's chosen stay is booked. Travellers without an account
// are ignored; with nobody linked consensus never triggers. An ordinary review through PUT /feedback that turns a
// picked option into anything but Confirm cancels the pick (the new review stays). Consensus is re-checked after a
// pick, after any stay_option review (feedback hook) and when travellers are linked/unlinked/deleted (onPeopleChanged).
'use strict';
const { err, readJson, sendJson } = require('../lib/http');
const { clean, expectVersion, ID_RE } = require('../lib/validate');
const { tripAccess } = require('../lib/access');
const { recordChange } = require('../lib/changes');
const { newId } = require('../lib/security');
const { onFeedbackSaved, onPeopleChanged } = require('../lib/feedback-hooks');
const repo = require('../lib/repo');

const OPTION_JSON = ['photos', 'ratings', 'pros', 'cons', 'near', 'walk', 'amenities'];
repo.defineTable('stay_sections', { entity: 'stay_section', json: ['notes'], label: (r) => r.city });
repo.defineTable('stay_options', { entity: 'stay_option', json: OPTION_JSON, label: (r) => r.name });

const SECTION_FIELDS = {
  city: { type: 'string', required: true, max: 80 },
  flag: { type: 'string', max: 16 },
  check_in: { type: 'date' },
  check_out: { type: 'date' },
  notes: { type: 'json', array: true, maxItems: 20, max: 12000 },
  position: { type: 'number' },
};

const OPTION_FIELDS = {
  name: { type: 'string', required: true, max: 160 },
  status: { type: 'enum', values: ['chosen', 'option', 'rejected'] },
  price_total: { type: 'number', min: 0, max: 1e12 },
  price_local: { type: 'number', min: 0, max: 1e12 },
  price_currency: { type: 'string', max: 3 },
  nights: { type: 'int', min: 1, max: 366 },
  room: { type: 'string', max: 300 },
  booked: { type: 'bool' },
  pay_note: { type: 'string', max: 500 },
  cancel_policy: { type: 'string', max: 500 },
  cancel_by: { type: 'date' },
  channel: { type: 'string', max: 80 },
  link: { type: 'string', max: 1000 },
  map_url: { type: 'string', max: 1000 },
  address: { type: 'string', max: 300 },
  breakfast: { type: 'string', max: 200 },
  check_in_time: { type: 'time' },
  check_out_time: { type: 'time' },
  registration: { type: 'string', max: 300 },
  photos: { type: 'json', array: true, maxItems: 12, max: 16000 },
  ratings: { type: 'json', array: true, maxItems: 6, max: 2000 },
  pros: { type: 'json', array: true, maxItems: 12, max: 6000 },
  cons: { type: 'json', array: true, maxItems: 12, max: 6000 },
  near: { type: 'json', array: true, maxItems: 12, max: 6000 },
  walk: { type: 'json', array: true, maxItems: 8, max: 2000 },
  amenities: { type: 'json', max: 1000 },
  note: { type: 'string', max: 4000 },
  position: { type: 'number' },
};

// Amenity keys and the values each accepts (null = not listed).
const BEDS = ['double', 'king', 'queen', 'twin', 'single', 'bunk', 'sofa'];
const AMENITY_KEYS = ['kitchen', 'lift', 'bed', 'bath', 'ac', 'quiet', 'breakfast', 'wifi', 'washer', 'parking'];

const isHttp = (u) => typeof u === 'string' && /^https?:\/\/[^\s]+$/i.test(u);
const isStr = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;

/** Deep-validate the JSON-shaped option fields. Returns normalised values; throws 400 with per-field messages. */
function shapeOption(b) {
  const errors = {};
  const out = { ...b };
  const check = (name, fn) => {
    if (out[name] === undefined || out[name] === null) return;
    try { out[name] = fn(out[name]); } catch (e) { errors[name] = String(e); }
  };
  check('price_currency', (c) => {
    const u = c.toUpperCase();
    if (!/^[A-Z]{3}$/.test(u)) throw 'Dùng mã tiền tệ 3 chữ cái, ví dụ JPY';
    return u;
  });
  for (const k of ['link', 'map_url']) check(k, (u) => { if (!isHttp(u)) throw 'Phải bắt đầu bằng http:// hoặc https://'; return u; });
  check('photos', (arr) => arr.map((p, i) => {
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw `Ảnh ${i + 1}: cần có dạng { url, credit }`;
    if (!isHttp(p.url) || p.url.length > 1000) throw `Ảnh ${i + 1}: url phải bắt đầu bằng http:// hoặc https://`;
    if (p.credit !== undefined && p.credit !== null && (typeof p.credit !== 'string' || p.credit.length > 200)) throw `Ảnh ${i + 1}: nguồn ảnh phải là chữ (tối đa 200 ký tự)`;
    return { url: p.url.trim(), credit: p.credit ? p.credit.trim() : null };
  }));
  check('ratings', (arr) => arr.map((r, i) => {
    if (!r || typeof r !== 'object' || Array.isArray(r)) throw `Đánh giá ${i + 1}: cần có dạng { source, score, count }`;
    if (!isStr(r.source, 40)) throw `Đánh giá ${i + 1}: cần có nguồn (tối đa 40 ký tự)`;
    const score = Number(r.score);
    if (r.score === null || r.score === '' || !Number.isFinite(score) || score < 0 || score > 100) throw `Đánh giá ${i + 1}: điểm phải là số từ 0 đến 100`;
    let count = null;
    if (r.count !== undefined && r.count !== null && r.count !== '') {
      count = Number(r.count);
      if (!Number.isInteger(count) || count < 0) throw `Đánh giá ${i + 1}: số lượt phải là số nguyên`;
    }
    return { source: r.source.trim(), score, count };
  }));
  for (const k of ['pros', 'cons', 'near']) {
    check(k, (arr) => arr.map((s, i) => {
      if (!isStr(s, 300)) throw `Dòng ${i + 1} phải là chữ (tối đa 300 ký tự)`;
      return s.trim();
    }));
  }
  check('walk', (arr) => arr.map((w, i) => {
    if (!w || typeof w !== 'object' || Array.isArray(w)) throw `Đi bộ ${i + 1}: cần có dạng { to, min }`;
    if (!isStr(w.to, 80)) throw `Đi bộ ${i + 1}: cần có địa điểm (tối đa 80 ký tự)`;
    const min = Number(w.min);
    if (w.min === null || w.min === '' || !Number.isInteger(min) || min < 0 || min > 600) throw `Đi bộ ${i + 1}: số phút phải là số nguyên từ 0 đến 600`;
    return { to: w.to.trim(), min };
  }));
  check('amenities', (a) => {
    if (typeof a !== 'object' || Array.isArray(a)) throw 'Tiện nghi phải là một object';
    const res = {};
    for (const [k, v] of Object.entries(a)) {
      if (!AMENITY_KEYS.includes(k)) throw `Tiện nghi không xác định "${String(k).slice(0, 20)}"`;
      if (v === null || v === undefined) continue;
      if (k === 'bed') { if (!BEDS.includes(v)) throw `Giường phải là một trong: ${BEDS.join(', ')}`; }
      else if (k === 'breakfast') { if (!(typeof v === 'boolean' || v === 'extra')) throw 'Bữa sáng phải là true, false hoặc "extra"'; }
      else if (typeof v !== 'boolean') throw `${k} phải là true hoặc false`;
      res[k] = v;
    }
    return res;
  });
  if (Object.keys(errors).length) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: errors });
  return out;
}

function checkSectionDates(b, before = {}) {
  const ci = b.check_in !== undefined ? b.check_in : before.check_in;
  const co = b.check_out !== undefined ? b.check_out : before.check_out;
  if (ci && co && co <= ci) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { check_out: 'Ngày check-out phải sau ngày check-in' } });
}

function checkNotes(b) {
  if (!b.notes) return b;
  const bad = b.notes.findIndex((s) => !isStr(s, 500));
  if (bad >= 0) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { notes: `Ghi chú ${bad + 1} phải là chữ (tối đa 500 ký tự)` } });
  return { ...b, notes: b.notes.map((s) => s.trim()) };
}

const decodeOption = (o) => {
  if (!o) return o;
  o.booked = !!o.booked;
  for (const k of ['photos', 'ratings', 'pros', 'cons', 'near', 'walk']) if (!Array.isArray(o[k])) o[k] = [];
  if (!o.amenities || typeof o.amenities !== 'object' || Array.isArray(o.amenities)) o.amenities = {};
  return o;
};
const decodeSection = (s) => {
  if (s && !Array.isArray(s.notes)) s.notes = [];
  return s;
};

async function getSection(db, tripId, id) {
  const s = await repo.getRow(db, 'stay_sections', tripId, id);
  if (!s) throw err.notFound('Không tìm thấy thành phố này');
  return decodeSection(s);
}
async function getOption(db, tripId, id) {
  const o = await repo.getRow(db, 'stay_options', tripId, id);
  if (!o) throw err.notFound('Không tìm thấy phương án chỗ ở này');
  return decodeOption(o);
}

/** Demote every other chosen option of the section to 'option' (logged, version bumped). Call inside db.tx. */
async function demoteOthers(ctx, sectionId, keepId) {
  const { db, trip, user } = ctx;
  const others = await db.all("SELECT id FROM stay_options WHERE trip_id = ? AND section_id = ? AND status = 'chosen' AND id <> ?", trip.id, sectionId, keepId || '');
  for (const { id } of others) {
    const before = await getOption(db, trip.id, id);
    await db.run("UPDATE stay_options SET status = 'option', version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND trip_id = ?", repo.now(), user.id, id, trip.id);
    const after = await getOption(db, trip.id, id);
    await recordChange(ctx, { entity: 'stay_option', entityId: id, action: 'update', label: after.name, before, after });
  }
  return others.map((o) => o.id);
}

async function listStays(db, tripId) {
  const sections = (await repo.listRows(db, 'stay_sections', tripId, { order: "COALESCE(check_in, '9999'), position, created_at" })).map(decodeSection);
  const options = (await repo.listRows(db, 'stay_options', tripId, { order: 'position, created_at' })).map(decodeOption);
  // Paid = expenses linked to the option (Money module, AC-MO-17), same source as the header's Paid figure.
  const paid = new Map((await db.all("SELECT link_id, SUM(base_amount) AS paid FROM expenses WHERE trip_id = ? AND deleted_at IS NULL AND link_type = 'stay_option' GROUP BY link_id", tripId))
    .map((r) => [r.link_id, r.paid]));
  const picks = await db.all('SELECT section_id, option_id, person_id, instead_of, created_at FROM stay_picks WHERE trip_id = ? ORDER BY created_at, id', tripId);
  const bySection = new Map(sections.map((s) => [s.id, (s.options = [])]));
  const picksBySection = new Map(sections.map((s) => [s.id, (s.picks = [])]));
  for (const o of options) {
    o.paid_total = paid.has(o.id) ? paid.get(o.id) : null;
    const list = bySection.get(o.section_id);
    if (list) list.push(o);
  }
  for (const p of picks) {
    const list = picksBySection.get(p.section_id);
    if (list) list.push({ option_id: p.option_id, person_id: p.person_id, instead_of: p.instead_of, created_at: p.created_at });
  }
  return sections;
}

// ---- picks (AC-ST-11) -----------------------------------------------------
const PICK_LABEL = 'Chọn phương án này';
const linkedPeople = async (db, tripId) => await db.all('SELECT id, name FROM trip_people WHERE trip_id = ? AND user_id IS NOT NULL ORDER BY position, created_at', tripId);
const reviewOf = async (db, tripId, optionId, personId) => await db.get("SELECT * FROM feedback WHERE trip_id = ? AND target_type = 'stay_option' AND target_id = ? AND person_id = ?", tripId, optionId, personId) || null;
const personNameOf = async (db, tripId, personId) => (await db.get('SELECT name FROM trip_people WHERE id = ? AND trip_id = ?', personId, tripId) || {}).name || 'Ai đó';

/** Write (insert/update/delete) one person's review of a stay option, logged like PUT /feedback. Call inside db.tx. */
async function setReview(ctx, option, personId, status, note) {
  const { db, trip } = ctx;
  const before = await reviewOf(db, trip.id, option.id, personId);
  const label = `${await personNameOf(db, trip.id, personId)} · ${option.name}`;
  const t = repo.now();
  if (status === undefined) { // delete: there was no review before the pick
    if (!before) return null;
    await db.run('DELETE FROM feedback WHERE id = ? AND trip_id = ?', before.id, trip.id);
    await recordChange(ctx, { entity: 'feedback', entityId: before.id, action: 'delete', label, before, after: null });
    return null;
  }
  if (before && before.status === status && (before.note || null) === (note || null)) return before;
  if (before) {
    await db.run('UPDATE feedback SET status = ?, note = ?, addressed_at = NULL, addressed_by = NULL, version = version + 1, updated_at = ? WHERE id = ? AND trip_id = ?', status, note, t, before.id, trip.id);
  } else {
    await db.run("INSERT INTO feedback (id, trip_id, target_type, target_id, person_id, status, note, updated_at) VALUES (?, ?, 'stay_option', ?, ?, ?, ?, ?)", newId(), trip.id, option.id, personId, status, note, t);
  }
  const after = await reviewOf(db, trip.id, option.id, personId);
  await recordChange(ctx, { entity: 'feedback', entityId: after.id, action: before ? 'update' : 'create', label, before, after: { ...after, target_label: option.name } });
  return after;
}

/** Undo one pick: restore the review as it was before the pick and drop the pick row. Call inside db.tx. */
async function undoPick(ctx, pick) {
  const { db, trip } = ctx;
  const option = await repo.getRow(db, 'stay_options', trip.id, pick.option_id);
  await db.run('DELETE FROM stay_picks WHERE id = ? AND trip_id = ?', pick.id, trip.id);
  if (!option) return null;
  return pick.had_review ? await setReview(ctx, option, pick.person_id, pick.prev_status || null, pick.prev_note || null) : await setReview(ctx, option, pick.person_id, undefined);
}

const clearPicksOn = async (db, tripId, optionId) => await db.run('DELETE FROM stay_picks WHERE trip_id = ? AND option_id = ?', tripId, optionId);

/**
 * Consensus for one section: every linked traveller has an active pick on the same option → it becomes the chosen
 * stay (demote others, log, bump revision). Never replaces a booked chosen stay. Returns { option, demoted, replaced } or null.
 */
async function settleSection(ctx, sectionId) {
  const { db, trip, user } = ctx;
  const linked = await linkedPeople(db, trip.id);
  if (!linked.length) return null;
  const picks = new Map((await db.all('SELECT person_id, option_id FROM stay_picks WHERE trip_id = ? AND section_id = ?', trip.id, sectionId)).map((p) => [p.person_id, p.option_id]));
  const target = picks.get(linked[0].id);
  if (!target || !linked.every((p) => picks.get(p.id) === target)) return null;
  const before = await getOption(db, trip.id, target);
  if (before.status === 'chosen') { await clearPicksOn(db, trip.id, target); return null; }
  const current = await db.get("SELECT id, name, booked FROM stay_options WHERE trip_id = ? AND section_id = ? AND status = 'chosen' ORDER BY position LIMIT 1", trip.id, sectionId);
  if (current && current.booked) return null;
  const demoted = await demoteOthers(ctx, sectionId, target);
  await db.run("UPDATE stay_options SET status = 'chosen', version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND trip_id = ?", repo.now(), user.id, target, trip.id);
  const after = await getOption(db, trip.id, target);
  await recordChange(ctx, { entity: 'stay_option', entityId: target, action: 'update', label: `${after.name} · mọi người đã chọn`, before, after });
  await clearPicksOn(db, trip.id, target);
  return { option: after, demoted, replaced: current ? { id: current.id, name: current.name } : null };
}

/** Re-check every section that has picks (people may have been unlinked since). Call inside db.tx. */
async function settleTrip(ctx) {
  const ids = (await ctx.db.all('SELECT DISTINCT section_id FROM stay_picks WHERE trip_id = ?', ctx.trip.id)).map((r) => r.section_id);
  const settled = [];
  for (const id of ids) { // sequential: runs inside the caller's transaction
    const s = await settleSection(ctx, id);
    if (s) settled.push(s);
  }
  return settled;
}

// A review saved through PUT /feedback: anything but Confirm on a picked option cancels the pick (the new review
// stays as written); then consensus is re-checked. Registered once per process (Set), uses the request's ctx.db.
async function onStayReview(ctx, { type, targetId, after }) {
  if (type !== 'stay_option' || !after) return;
  const { db, trip } = ctx;
  if (after.status !== 'confirmed') await db.run('DELETE FROM stay_picks WHERE trip_id = ? AND option_id = ? AND person_id = ?', trip.id, targetId, after.person_id);
  await settleTrip(ctx);
}
onFeedbackSaved(onStayReview);
onPeopleChanged(async (ctx) => { await settleTrip(ctx); });

module.exports = function register(router, { db }) {
  router.get('/api/trips/:tripId/stays', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId);
    sendJson(res, 200, { sections: await listStays(db, ctx.trip.id) });
  });

  // ---- sections ---------------------------------------------------------
  router.post('/api/trips/:tripId/stays/sections', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const b = checkNotes(clean(await readJson(req), SECTION_FIELDS));
    checkSectionDates(b);
    if (b.position === null || b.position === undefined) b.position = await repo.nextPosition(db, 'stay_sections', ctx.trip.id);
    const row = decodeSection(await repo.insertRow(ctx, 'stay_sections', b));
    row.options = [];
    sendJson(res, 201, { section: row });
  });

  router.patch('/api/trips/:tripId/stays/sections/:sectionId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = checkNotes(clean(body, SECTION_FIELDS, { partial: true }));
    const before = await getSection(db, ctx.trip.id, req.params.sectionId);
    checkSectionDates(b, before);
    sendJson(res, 200, { section: decodeSection(await repo.updateRow(ctx, 'stay_sections', before.id, version, b)) });
  });

  router.delete('/api/trips/:tripId/stays/sections/:sectionId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const version = expectVersion(await readJson(req));
    sendJson(res, 200, { section: decodeSection(await repo.deleteRow(ctx, 'stay_sections', req.params.sectionId, version)) });
  });

  router.post('/api/trips/:tripId/stays/sections/:sectionId/reorder', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const section = await getSection(db, ctx.trip.id, req.params.sectionId);
    const { ids } = clean(await readJson(req), { ids: { type: 'json', array: true, required: true, maxItems: 200 } });
    const own = new Set((await db.all('SELECT id FROM stay_options WHERE trip_id = ? AND section_id = ?', ctx.trip.id, section.id)).map((r) => r.id));
    if (!ids.every((id) => typeof id === 'string' && ID_RE.test(id) && own.has(id)) || new Set(ids).size !== ids.length) {
      throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { ids: 'Mỗi id phải là một phương án của thành phố này và chỉ xuất hiện một lần' } });
    }
    await repo.reorder(ctx, 'stay_options', ids, 'section_id = ?', [section.id]);
    sendJson(res, 200, { options: (await repo.listRows(db, 'stay_options', ctx.trip.id, { where: 'section_id = ?', params: [section.id] })).map(decodeOption) });
  });

  // ---- options ----------------------------------------------------------
  router.post('/api/trips/:tripId/stays/sections/:sectionId/options', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const section = await getSection(db, ctx.trip.id, req.params.sectionId);
    const b = shapeOption(clean(await readJson(req), OPTION_FIELDS));
    b.section_id = section.id;
    if (!b.status) b.status = 'option';
    if (b.booked === null || b.booked === undefined) b.booked = false;
    if (b.position === null || b.position === undefined) b.position = await repo.nextPosition(db, 'stay_options', ctx.trip.id, 'section_id = ?', [section.id]);
    const row = await db.tx(async () => {
      const inserted = await repo.insertRow(ctx, 'stay_options', b);
      if (inserted.status === 'chosen') await demoteOthers(ctx, section.id, inserted.id);
      return inserted;
    });
    sendJson(res, 201, { option: decodeOption(row) });
  });

  router.patch('/api/trips/:tripId/stays/options/:optionId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = shapeOption(clean(body, OPTION_FIELDS, { partial: true }));
    if (b.name === null) throw err.badRequest('Dữ liệu chưa hợp lệ', { fields: { name: 'Cần nhập tên' } });
    if (b.status === null) delete b.status;
    if (b.booked === null) b.booked = false;
    const before = await getOption(db, ctx.trip.id, req.params.optionId);
    const row = await db.tx(async () => {
      const after = await repo.updateRow(ctx, 'stay_options', before.id, version, b);
      if (after.status === 'chosen' && before.status !== 'chosen') { await demoteOthers(ctx, after.section_id, after.id); await clearPicksOn(db, ctx.trip.id, after.id); }
      return after;
    });
    sendJson(res, 200, { option: decodeOption(row) });
  });

  router.delete('/api/trips/:tripId/stays/options/:optionId', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const version = expectVersion(await readJson(req));
    sendJson(res, 200, { option: decodeOption(await repo.deleteRow(ctx, 'stay_options', req.params.optionId, version)) });
  });

  router.post('/api/trips/:tripId/stays/options/:optionId/choose', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'editor');
    const version = expectVersion(await readJson(req));
    const result = await db.tx(async () => {
      const before = await getOption(db, ctx.trip.id, req.params.optionId);
      if (before.version !== version) throw err.conflict('Người khác vừa sửa chỗ ở này. Hãy xem bản mới nhất rồi thử lại.', { current: before });
      const demoted = await demoteOthers(ctx, before.section_id, before.id);
      const option = before.status === 'chosen' ? before : await repo.updateRow(ctx, 'stay_options', before.id, version, { status: 'chosen' });
      await clearPicksOn(db, ctx.trip.id, before.id);
      return { option: decodeOption(option), demoted };
    });
    sendJson(res, 200, result);
  });

  // ---- Pick this instead / Undo pick (AC-ST-11) -------------------------
  const needPerson = (ctx) => {
    if (!ctx.person) throw err.conflict('Hãy cho biết bạn là ai trong chuyến đi trước (Cài đặt chuyến đi → "Bạn là").', { code_hint: 'no_person' });
  };

  router.post('/api/trips/:tripId/stays/options/:optionId/pick', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'viewer');
    needPerson(ctx);
    const b = clean(await readJson(req), { note: { type: 'string', max: 4000, nullable: true } });
    const result = await db.tx(async () => {
      const option = await getOption(db, ctx.trip.id, req.params.optionId);
      const chosen = await db.get("SELECT id, name, booked FROM stay_options WHERE trip_id = ? AND section_id = ? AND status = 'chosen' ORDER BY position LIMIT 1", ctx.trip.id, option.section_id);
      if (option.status === 'chosen') throw err.conflict('Đây đã là chỗ ở được chọn.');
      if (option.booked || (chosen && chosen.booked)) throw err.conflict('Thành phố này đã đặt chỗ nên các phương án khác đã đóng.');
      let pick = await db.get('SELECT * FROM stay_picks WHERE trip_id = ? AND section_id = ? AND person_id = ?', ctx.trip.id, option.section_id, ctx.person.id);
      let undone = null;
      if (pick && pick.option_id !== option.id) { undone = pick.option_id; await undoPick(ctx, pick); pick = null; }
      if (!pick) {
        const prev = await reviewOf(db, ctx.trip.id, option.id, ctx.person.id);
        await db.run(`INSERT INTO stay_picks (id, trip_id, section_id, option_id, person_id, instead_of, had_review, prev_status, prev_note, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, newId(), ctx.trip.id, option.section_id, option.id, ctx.person.id,
        chosen ? chosen.id : null, prev ? 1 : 0, prev ? prev.status : null, prev ? prev.note : null, repo.now());
      }
      const note = b.note || (chosen ? `${PICK_LABEL} thay cho ${chosen.name}` : `${PICK_LABEL}`);
      const feedback = await setReview(ctx, option, ctx.person.id, 'confirmed', note);
      const settled = await settleSection(ctx, option.section_id);
      const linked = await linkedPeople(db, ctx.trip.id);
      const pickedBy = (await db.all('SELECT person_id FROM stay_picks WHERE trip_id = ? AND option_id = ?', ctx.trip.id, option.id)).map((r) => r.person_id);
      return {
        feedback,
        option: settled ? decodeOption(settled.option) : await getOption(db, ctx.trip.id, option.id),
        chosen: !!settled,
        replaced: settled ? settled.replaced : null,
        demoted: settled ? settled.demoted : [],
        undone,
        picked_by: settled ? linked.map((p) => p.id) : pickedBy,
        needed: linked.map((p) => p.id),
      };
    });
    sendJson(res, 200, result);
  });

  router.delete('/api/trips/:tripId/stays/options/:optionId/pick', async (req, res) => {
    const ctx = await tripAccess(db, req, req.params.tripId, 'viewer');
    needPerson(ctx);
    const result = await db.tx(async () => {
      const option = await getOption(db, ctx.trip.id, req.params.optionId);
      const pick = await db.get('SELECT * FROM stay_picks WHERE trip_id = ? AND option_id = ? AND person_id = ?', ctx.trip.id, option.id, ctx.person.id);
      if (!pick) throw err.notFound('Bạn chưa chọn chỗ ở này.');
      return { feedback: await undoPick(ctx, pick), option };
    });
    sendJson(res, 200, result);
  });
};

// Core runs settleTrip through onPeopleChanged (server/lib/feedback-hooks.js) when travellers are linked,
// unlinked or deleted, so a pick that just became unanimous is applied in the same transaction.
module.exports.settleTrip = settleTrip;
