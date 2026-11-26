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
'use strict';
const { err, readJson, sendJson } = require('../lib/http');
const { clean, expectVersion, ID_RE } = require('../lib/validate');
const { tripAccess } = require('../lib/access');
const { recordChange } = require('../lib/changes');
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
    if (!/^[A-Z]{3}$/.test(u)) throw 'Use a 3-letter currency code like JPY';
    return u;
  });
  for (const k of ['link', 'map_url']) check(k, (u) => { if (!isHttp(u)) throw 'Must start with http:// or https://'; return u; });
  check('photos', (arr) => arr.map((p, i) => {
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw `Photo ${i + 1}: expected { url, credit }`;
    if (!isHttp(p.url) || p.url.length > 1000) throw `Photo ${i + 1}: url must start with http:// or https://`;
    if (p.credit !== undefined && p.credit !== null && (typeof p.credit !== 'string' || p.credit.length > 200)) throw `Photo ${i + 1}: credit must be text (max 200)`;
    return { url: p.url.trim(), credit: p.credit ? p.credit.trim() : null };
  }));
  check('ratings', (arr) => arr.map((r, i) => {
    if (!r || typeof r !== 'object' || Array.isArray(r)) throw `Rating ${i + 1}: expected { source, score, count }`;
    if (!isStr(r.source, 40)) throw `Rating ${i + 1}: source is required (max 40)`;
    const score = Number(r.score);
    if (r.score === null || r.score === '' || !Number.isFinite(score) || score < 0 || score > 100) throw `Rating ${i + 1}: score must be a number 0–100`;
    let count = null;
    if (r.count !== undefined && r.count !== null && r.count !== '') {
      count = Number(r.count);
      if (!Number.isInteger(count) || count < 0) throw `Rating ${i + 1}: count must be a whole number`;
    }
    return { source: r.source.trim(), score, count };
  }));
  for (const k of ['pros', 'cons', 'near']) {
    check(k, (arr) => arr.map((s, i) => {
      if (!isStr(s, 300)) throw `Line ${i + 1} must be text (max 300)`;
      return s.trim();
    }));
  }
  check('walk', (arr) => arr.map((w, i) => {
    if (!w || typeof w !== 'object' || Array.isArray(w)) throw `Walk ${i + 1}: expected { to, min }`;
    if (!isStr(w.to, 80)) throw `Walk ${i + 1}: place is required (max 80)`;
    const min = Number(w.min);
    if (w.min === null || w.min === '' || !Number.isInteger(min) || min < 0 || min > 600) throw `Walk ${i + 1}: minutes must be a whole number 0–600`;
    return { to: w.to.trim(), min };
  }));
  check('amenities', (a) => {
    if (typeof a !== 'object' || Array.isArray(a)) throw 'amenities must be an object';
    const res = {};
    for (const [k, v] of Object.entries(a)) {
      if (!AMENITY_KEYS.includes(k)) throw `Unknown amenity "${String(k).slice(0, 20)}"`;
      if (v === null || v === undefined) continue;
      if (k === 'bed') { if (!BEDS.includes(v)) throw `bed must be one of ${BEDS.join(', ')}`; }
      else if (k === 'breakfast') { if (!(typeof v === 'boolean' || v === 'extra')) throw 'breakfast must be true, false or "extra"'; }
      else if (typeof v !== 'boolean') throw `${k} must be true or false`;
      res[k] = v;
    }
    return res;
  });
  if (Object.keys(errors).length) throw err.badRequest('Validation failed', { fields: errors });
  return out;
}

function checkSectionDates(b, before = {}) {
  const ci = b.check_in !== undefined ? b.check_in : before.check_in;
  const co = b.check_out !== undefined ? b.check_out : before.check_out;
  if (ci && co && co <= ci) throw err.badRequest('Validation failed', { fields: { check_out: 'Check-out must be after check-in' } });
}

function checkNotes(b) {
  if (!b.notes) return b;
  const bad = b.notes.findIndex((s) => !isStr(s, 500));
  if (bad >= 0) throw err.badRequest('Validation failed', { fields: { notes: `Note ${bad + 1} must be text (max 500)` } });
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

function getSection(db, tripId, id) {
  const s = repo.getRow(db, 'stay_sections', tripId, id);
  if (!s) throw err.notFound('Stay section not found');
  return decodeSection(s);
}
function getOption(db, tripId, id) {
  const o = repo.getRow(db, 'stay_options', tripId, id);
  if (!o) throw err.notFound('Stay option not found');
  return decodeOption(o);
}

/** Demote every other chosen option of the section to 'option' (logged, version bumped). Call inside db.tx. */
function demoteOthers(ctx, sectionId, keepId) {
  const { db, trip, user } = ctx;
  const others = db.all("SELECT id FROM stay_options WHERE trip_id = ? AND section_id = ? AND status = 'chosen' AND id <> ?", trip.id, sectionId, keepId || '');
  for (const { id } of others) {
    const before = getOption(db, trip.id, id);
    db.run("UPDATE stay_options SET status = 'option', version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND trip_id = ?", repo.now(), user.id, id, trip.id);
    const after = getOption(db, trip.id, id);
    recordChange(ctx, { entity: 'stay_option', entityId: id, action: 'update', label: after.name, before, after });
  }
  return others.map((o) => o.id);
}

function listStays(db, tripId) {
  const sections = repo.listRows(db, 'stay_sections', tripId, { order: "COALESCE(check_in, '9999'), position, created_at" }).map(decodeSection);
  const options = repo.listRows(db, 'stay_options', tripId, { order: 'position, created_at' }).map(decodeOption);
  const bySection = new Map(sections.map((s) => [s.id, (s.options = [])]));
  for (const o of options) { const list = bySection.get(o.section_id); if (list) list.push(o); }
  return sections;
}

module.exports = function register(router, { db }) {
  router.get('/api/trips/:tripId/stays', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId);
    sendJson(res, 200, { sections: listStays(db, ctx.trip.id) });
  });

  // ---- sections ---------------------------------------------------------
  router.post('/api/trips/:tripId/stays/sections', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId, 'editor');
    const b = checkNotes(clean(await readJson(req), SECTION_FIELDS));
    checkSectionDates(b);
    if (b.position === null || b.position === undefined) b.position = repo.nextPosition(db, 'stay_sections', ctx.trip.id);
    const row = decodeSection(repo.insertRow(ctx, 'stay_sections', b));
    row.options = [];
    sendJson(res, 201, { section: row });
  });

  router.patch('/api/trips/:tripId/stays/sections/:sectionId', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = checkNotes(clean(body, SECTION_FIELDS, { partial: true }));
    const before = getSection(db, ctx.trip.id, req.params.sectionId);
    checkSectionDates(b, before);
    sendJson(res, 200, { section: decodeSection(repo.updateRow(ctx, 'stay_sections', before.id, version, b)) });
  });

  router.delete('/api/trips/:tripId/stays/sections/:sectionId', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId, 'editor');
    const version = expectVersion(await readJson(req));
    sendJson(res, 200, { section: decodeSection(repo.deleteRow(ctx, 'stay_sections', req.params.sectionId, version)) });
  });

  router.post('/api/trips/:tripId/stays/sections/:sectionId/reorder', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId, 'editor');
    const section = getSection(db, ctx.trip.id, req.params.sectionId);
    const { ids } = clean(await readJson(req), { ids: { type: 'json', array: true, required: true, maxItems: 200 } });
    const own = new Set(db.all('SELECT id FROM stay_options WHERE trip_id = ? AND section_id = ?', ctx.trip.id, section.id).map((r) => r.id));
    if (!ids.every((id) => typeof id === 'string' && ID_RE.test(id) && own.has(id)) || new Set(ids).size !== ids.length) {
      throw err.badRequest('Validation failed', { fields: { ids: 'Every id must be an option of this section, once' } });
    }
    repo.reorder(ctx, 'stay_options', ids, 'section_id = ?', [section.id]);
    sendJson(res, 200, { options: repo.listRows(db, 'stay_options', ctx.trip.id, { where: 'section_id = ?', params: [section.id] }).map(decodeOption) });
  });

  // ---- options ----------------------------------------------------------
  router.post('/api/trips/:tripId/stays/sections/:sectionId/options', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId, 'editor');
    const section = getSection(db, ctx.trip.id, req.params.sectionId);
    const b = shapeOption(clean(await readJson(req), OPTION_FIELDS));
    b.section_id = section.id;
    if (!b.status) b.status = 'option';
    if (b.booked === null || b.booked === undefined) b.booked = false;
    if (b.position === null || b.position === undefined) b.position = repo.nextPosition(db, 'stay_options', ctx.trip.id, 'section_id = ?', [section.id]);
    const row = db.tx(() => {
      const inserted = repo.insertRow(ctx, 'stay_options', b);
      if (inserted.status === 'chosen') demoteOthers(ctx, section.id, inserted.id);
      return inserted;
    });
    sendJson(res, 201, { option: decodeOption(row) });
  });

  router.patch('/api/trips/:tripId/stays/options/:optionId', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId, 'editor');
    const body = await readJson(req);
    const version = expectVersion(body);
    const b = shapeOption(clean(body, OPTION_FIELDS, { partial: true }));
    if (b.name === null) throw err.badRequest('Validation failed', { fields: { name: 'name is required' } });
    if (b.status === null) delete b.status;
    if (b.booked === null) b.booked = false;
    const before = getOption(db, ctx.trip.id, req.params.optionId);
    const row = db.tx(() => {
      const after = repo.updateRow(ctx, 'stay_options', before.id, version, b);
      if (after.status === 'chosen' && before.status !== 'chosen') demoteOthers(ctx, after.section_id, after.id);
      return after;
    });
    sendJson(res, 200, { option: decodeOption(row) });
  });

  router.delete('/api/trips/:tripId/stays/options/:optionId', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId, 'editor');
    const version = expectVersion(await readJson(req));
    sendJson(res, 200, { option: decodeOption(repo.deleteRow(ctx, 'stay_options', req.params.optionId, version)) });
  });

  router.post('/api/trips/:tripId/stays/options/:optionId/choose', async (req, res) => {
    const ctx = tripAccess(db, req, req.params.tripId, 'editor');
    const version = expectVersion(await readJson(req));
    const result = db.tx(() => {
      const before = getOption(db, ctx.trip.id, req.params.optionId);
      if (before.version !== version) throw err.conflict('This stay was changed by someone else. Review the latest version and try again.', { current: before });
      const demoted = demoteOthers(ctx, before.section_id, before.id);
      const option = before.status === 'chosen' ? before : repo.updateRow(ctx, 'stay_options', before.id, version, { status: 'chosen' });
      return { option: decodeOption(option), demoted };
    });
    sendJson(res, 200, result);
  });
};
