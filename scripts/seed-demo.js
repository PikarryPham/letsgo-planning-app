// Demo data, created through the public API (so validation, roles and the change log all apply).
// Builds "Japan autumn 2027" from the legacy deck's verified dataset (data/locations.js): one day per
// region, featured places as plan items. Prices are placeholders (est_placeholder) — replace with real quotes.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function client(base) {
  let cookie = '';
  const call = async (method, p, body) => {
    const res = await fetch(base + '/api' + p, {
      method,
      headers: { 'X-Requested-With': 'travelplan', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`${method} ${p} → ${res.status} ${JSON.stringify(data && data.error)}`);
    return data;
  };
  return { get: (p) => call('GET', p), post: (p, b = {}) => call('POST', p, b), patch: (p, b) => call('PATCH', p, b), put: (p, b) => call('PUT', p, b) };
}

function legacyLocations() {
  const file = path.join(__dirname, '..', 'data', 'locations.js');
  if (!fs.existsSync(file)) return [];
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { timeout: 2000 });
  return sandbox.window.locationsData || [];
}

const KIND = (cat = '') => (/temple|shrine|garden|park|castle|museum|view|street|ward|falls|bridge|lake|road|hill/i.test(cat) ? 'sight' : /restaurant|cafe|food|market/i.test(cat) ? 'resto' : /shop|store|mall/i.test(cat) ? 'shopping' : 'activity');

async function optional(fn, label) {
  try { return await fn(); } catch (e) { console.warn(`[seed] skipped ${label}: ${e.message}`); return null; }
}

async function run(base, password) {
  const an = client(base);
  const binh = client(base);
  const stamp = Date.now().toString(36);
  const emailA = `an.${stamp}@demo.test`;
  const emailB = `binh.${stamp}@demo.test`;
  await an.post('/auth/register', { email: emailA, password, display_name: 'An' });
  await binh.post('/auth/register', { email: emailB, password, display_name: 'Bình' });

  const { trip, people } = await an.post('/trips', {
    title: 'Japan in autumn', flag: '🇯🇵', subtitle: '🍁 Osaka · 🦌 Nara · ⛩️ Kyoto · 🏯 Kanazawa',
    start_date: '2027-11-01', end_date: '2027-11-07', base_currency: 'VND', pax: 2, people: ['Bình'], my_name: 'An',
    notes: ['Demo trip seeded from the Japan deck dataset. Prices are placeholders.'],
  });
  const T = `/trips/${trip.id}`;
  await an.put(`${T}/fx/JPY`, { rate_to_base: 170, as_of: '2026-11-25', source: 'placeholder' });
  const inv = await an.post(`${T}/invites`, { role: 'editor', max_uses: 1 });
  await binh.post('/invites/accept', { code: inv.invite.code });
  await binh.post(`${T}/people/${people.find((p) => p.name === 'Bình').id}/claim`);

  const locs = legacyLocations();
  const plan = [
    { date: '2027-11-01', city: 'Osaka', section: 'osaka' },
    { date: '2027-11-02', city: 'Nara', section: 'nara' },
    { date: '2027-11-03', city: 'Kyoto', section: 'kyoto' },
    { date: '2027-11-04', city: 'Kyoto', section: 'kyoto', offset: 3 },
    { date: '2027-11-05', city: 'Kanazawa', section: 'kanazawa' },
    { date: '2027-11-06', city: 'Kanazawa', section: 'ishikawa' },
    { date: '2027-11-07', city: 'Osaka', section: null },
  ];
  const tl = await optional(async () => {
    await an.post(`${T}/days/generate`);
    return an.get(`${T}/timeline`);
  }, 'timeline');
  if (tl) {
    for (const p of plan) {
      const day = tl.days.find((d) => d.date === p.date);
      if (!day) continue;
      await an.patch(`${T}/days/${day.id}`, { city: p.city, place: 'Japan', flag: '🇯🇵', tz_offset: 540, version: day.version });
      const picks = locs.filter((l) => l.section === p.section && l.verification_status !== 'Needs Verification').slice(p.offset || 0, (p.offset || 0) + 3);
      const times = ['09:30', '13:30', '17:00'];
      for (const [i, l] of picks.entries()) {
        await an.post(`${T}/items`, {
          day_id: day.id, kind: KIND(l.category), title: `**${l.name_en}**`, short_title: l.name_en, sub: [l.name_ja, l.area].filter(Boolean).join(' · '),
          time_start: times[i], duration: l.visit_duration || '~1.5 h', price_pp: i === 2 ? null : 0 + (i + 1) * 150000,
          est_amount: (i + 1) * 900, est_currency: 'JPY', est_placeholder: true, city: l.city || p.city, location: l.area || null,
          map_url: l.google_maps_url || null, detail: l.description || null, note: l.user_notes || null, lat: l.latitude, lng: l.longitude,
          to_decide: i === 2,
        });
      }
    }
    const d1 = tl.days.find((d) => d.date === '2027-11-01');
    const d7 = tl.days.find((d) => d.date === '2027-11-07');
    if (d1) await an.post(`${T}/items`, { day_id: d1.id, kind: 'flight', title: 'SGN → KIX', short_title: 'SGN → KIX', time_start: '00:30', duration: '5 h 30', price_pp: 6500000, booked: true, extra: { code: 'VN320', airline: 'Vietnam Airlines' } });
    if (d7) await an.post(`${T}/items`, { day_id: d7.id, kind: 'flight', title: 'KIX → SGN', short_title: 'KIX → SGN', time_start: '10:15', duration: '6 h', price_pp: 6500000, extra: { code: 'VN321', airline: 'Vietnam Airlines' } });
  }
  await optional(async () => {
    const stays = [['Osaka', '2027-11-01', '2027-11-03', 'Namba business hotel', 4200000], ['Kyoto', '2027-11-03', '2027-11-05', 'Machiya guesthouse', 6400000], ['Kanazawa', '2027-11-05', '2027-11-07', 'Station hotel', 3900000]];
    for (const [city, ci, co, name, price] of stays) {
      const { section } = await an.post(`${T}/stays/sections`, { city, flag: '🇯🇵', check_in: ci, check_out: co, notes: ['Placeholder price — check live rates'] });
      const { option } = await an.post(`${T}/stays/sections/${section.id}/options`, { name, status: 'option', price_total: price, nights: 2, room: 'Twin room', breakfast: 'extra', pros: ['Near the station'], cons: ['Small rooms'] });
      await an.post(`${T}/stays/options/${option.id}/choose`, { version: option.version });
      await an.post(`${T}/stays/sections/${section.id}/options`, { name: `${city} alternative`, status: 'option', price_total: Math.round(price * 1.3), nights: 2, room: 'Double room', breakfast: 'included' });
    }
  }, 'stays');
  await optional(async () => {
    const me = people.find((p) => p.name === 'An').id;
    await an.post(`${T}/checklist`, { title: 'Apply for the Japan visa', kind: 'visa', owner_mode: 'both', due_date: '2027-09-15', price: 1200000 });
    await an.post(`${T}/checklist`, { title: 'Buy travel insurance', kind: 'document', owner_mode: 'person', owner_person_id: me, due_date: '2027-10-20', price: 450000 });
    await an.post(`${T}/packing`, { label: 'Rain jacket', category: 'Clothes', qty: 2 });
  }, 'checklist');
  await optional(async () => {
    const { group } = await an.post(`${T}/purchase-groups`, { label: 'Klook · tickets', via: 'online' });
    await an.post(`${T}/purchases`, { group_id: group.id, title: 'ICOCA + Haruka', kind: 'train', amount: 1100000, pax: 2, country: 'Japan', buy_by: '2027-10-25', in_total: true });
  }, 'purchases');
  await optional(async () => {
    const pA = people.find((p) => p.name === 'An').id;
    await an.post(`${T}/expenses`, { title: 'Visa fees', amount: 2400000, currency: 'VND', paid_by: pA, split_method: 'equal', spent_on: '2026-11-20', spent_at: '10:00', category: 'other' });
  }, 'money');
  await an.post(`${T}/versions`, { summary: 'First draft from the Japan deck: 7 days, 3 cities.' });

  console.log('\n[seed] demo trip created');
  console.log(`  ${emailA}  (owner)`);
  console.log(`  ${emailB}  (editor)`);
  console.log(`  password: ${password}   ← shown once; set SEED_PASSWORD to choose it`);
}

module.exports = { run };
