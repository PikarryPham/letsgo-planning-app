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

/** A legacy deck data file (data/<name>.js sets window.<key>); `fallback` when it is missing. */
function legacyData(name, key, fallback) {
  const file = path.join(__dirname, '..', 'data', `${name}.js`);
  if (!fs.existsSync(file)) return fallback;
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { timeout: 2000 });
  return sandbox.window[key] || fallback;
}
const legacyLocations = () => legacyData('locations', 'locationsData', []);

/**
 * Timeline card photo of a legacy place: its deck photo (assets/photos/<id>.jpg, free licence, Wikimedia Commons),
 * served same-origin under /assets/ → { image_url, image_credit }, or {} when the deck has no photo of that place.
 */
function legacyPhoto(images, id) {
  const img = images && id ? images[id] : null;
  if (!img || typeof img.file !== 'string' || !/^assets\/photos\/[A-Za-z0-9_-]+\.jpg$/.test(img.file)) return {};
  const credit = [img.author, img.license, img.source].filter(Boolean).join(' · ').slice(0, 300);
  return { image_url: `/${img.file}`, image_credit: credit || null };
}

const KIND = (cat = '') => (/temple|shrine|garden|park|castle|museum|view|street|ward|falls|bridge|lake|road|hill/i.test(cat) ? 'sight' : /restaurant|cafe|food|market/i.test(cat) ? 'resto' : /shop|store|mall/i.test(cat) ? 'shopping' : 'activity');

async function optional(fn, label) {
  try { return await fn(); } catch (e) { console.warn(`[seed] skipped ${label}: ${e.message}`); return null; }
}

async function run(base, password) {
  const an = client(base);
  const binh = client(base);
  const stamp = Date.now().toString(36);
  const emailA = `vinh.${stamp}@demo.test`;
  const emailB = `binh.${stamp}@demo.test`;
  await an.post('/auth/register', { email: emailA, password, display_name: 'Vinh' });
  await binh.post('/auth/register', { email: emailB, password, display_name: 'Bình' });

  const { trip, people } = await an.post('/trips', {
    title: 'Nhật Bản mùa thu', flag: '🇯🇵', subtitle: '🍁 Osaka · 🦌 Nara · ⛩️ Kyoto · 🏯 Kanazawa',
    start_date: '2027-11-01', end_date: '2027-11-07', base_currency: 'VND', pax: 3, people: ['Bình', 'Chi'], my_name: 'Vinh', // Chi has no account
    notes: ['Chuyến đi demo tạo từ bộ dữ liệu của deck Nhật Bản. Giá chỉ là tạm tính.'],
  });
  const T = `/trips/${trip.id}`;
  await an.put(`${T}/fx/JPY`, { rate_to_base: 170, as_of: '2026-11-25', source: 'tạm tính' });
  const inv = await an.post(`${T}/invites`, { role: 'editor', max_uses: 1 });
  await binh.post('/invites/accept', { code: inv.invite.code });
  await binh.post(`${T}/people/${people.find((p) => p.name === 'Bình').id}/claim`);

  const locs = legacyLocations();
  const photos = legacyData('images', 'locationImagesData', {});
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
        const { item } = await an.post(`${T}/items`, {
          day_id: day.id, kind: KIND(l.category), title: `**${l.name_en}**`, short_title: l.name_en, sub: [l.name_ja, l.area].filter(Boolean).join(' · '),
          time_start: times[i], duration: l.visit_duration || '~1.5 h', price_pp: i === 2 ? null : 0 + (i + 1) * 150000,
          est_amount: (i + 1) * 900, est_currency: 'JPY', est_placeholder: true, city: l.city || p.city, location: l.area || null,
          map_url: l.google_maps_url || null, detail: l.description || null, note: l.user_notes || null, lat: l.latitude, lng: l.longitude,
          to_decide: i === 2,
          ...legacyPhoto(photos, l.id),
          core: i === 0, // Timeline Compact shows core rows only
          // one booked (pre-paid) row: counts as done on the Board until someone unticks it
          ...(p.date === '2027-11-03' && i === 0 ? { booked: true, paid_amount: 150000, brief: 'Vé vào cửa theo khung giờ, đã mua online' } : {}),
        });
        // a review by Bình so the Board hover card / modal show everyone's review
        if (i === 1 && p.date === '2027-11-02') await binh.put(`${T}/feedback/item/${item.id}`, { status: 'confirmed', note: 'Đồng ý — nên đi sớm, trước khi xe tour tới.' });
      }
    }
    const d1 = tl.days.find((d) => d.date === '2027-11-01');
    const d7 = tl.days.find((d) => d.date === '2027-11-07');
    // Outbound = one journey of two legs on the same ticket (Board Flight column: "Vietnam Airlines / SGN – HAN – KIX").
    // Flight details live in extra.flight (schema comment in 002_features.sql).
    const leg = (code, dep, arr, more = {}) => ({ code, airline: 'Vietnam Airlines', dep, arr, bags: '23 kg ký gửi', ...more });
    if (d1) {
      await an.post(`${T}/items`, { day_id: d1.id, kind: 'flight', title: 'SGN → HAN', short_title: 'SGN → HAN', time_start: '06:00', time_fixed: true, duration: '2 h 10', price_pp: 6500000, booked: true, brief: 'Giá cả vé tính ở chặng đầu', extra: { flight: leg('VN 214', 'SGN', 'HAN', { ticket: '738-2201', aircraft: 'A321' }) } });
      await an.post(`${T}/items`, { day_id: d1.id, kind: 'flight', title: 'HAN → KIX', short_title: 'HAN → KIX', time_start: '10:35', time_fixed: true, duration: '4 h 25', price_pp: 0, booked: true, brief: 'Cùng vé — hành lý chuyển thẳng', extra: { flight: leg('VN 330', 'HAN', 'KIX', { ticket: '738-2201', aircraft: 'A350' }) } });
    }
    if (d7) await an.post(`${T}/items`, { day_id: d7.id, kind: 'flight', title: 'KIX → SGN', short_title: 'KIX → SGN', time_start: '10:15', time_fixed: true, duration: '6 h', price_pp: 6500000, extra: { flight: leg('VN 321', 'KIX', 'SGN', { ticket: '738-2290' }) } });
  }
  await optional(() => binh.put(`${T}/feedback/trip/board`, { note: 'Ngày 4 hơi dày — Kanazawa thêm một đêm được không?' }), 'board feedback');
  await optional(async () => {
    // Ratings / walks are illustrative demo values (no hotel photos bundled: cards use placeholders).
    const opt = (section, o) => an.post(`${T}/stays/sections/${section.id}/options`, { status: 'option', nights: 2, ...o }).then((r) => r.option);
    const sec = (city, ci, co) => an.post(`${T}/stays/sections`, { city, flag: '🇯🇵', check_in: ci, check_out: co, notes: ['Giá tạm tính — hãy kiểm tra giá thực tế'] }).then((r) => r.section);
    const walk = (a, b) => [{ to: 'Dotonbori', min: a }, { to: 'Ga Namba', min: b }];
    // Osaka: chosen but not booked, two alternatives, Bình has picked one (consensus needs Vinh too).
    const osaka = await sec('Osaka', '2027-11-01', '2027-11-03');
    const chosen = await opt(osaka, { name: 'Namba business hotel', price_total: 4200000, room: 'Phòng hai giường đơn, phòng tắm riêng', breakfast: 'extra', pros: ['Gần ga'], cons: ['Phòng nhỏ'],
      ratings: [{ source: 'Điểm demo', score: 8.1, count: 1200 }], walk: walk(6, 3), amenities: { lift: true, ac: true } });
    await an.post(`${T}/stays/options/${chosen.id}/choose`, { version: chosen.version });
    const alt1 = await opt(osaka, { name: 'Shinsaibashi design hotel', price_total: 5100000, room: 'Phòng giường đôi, phòng tắm riêng', breakfast: 'included', pay_note: 'Trả tiền tại khách sạn', cancel_policy: 'Hủy miễn phí', cancel_by: '2027-10-25',
      pros: ['Phố yên tĩnh', 'Có bữa sáng'], cons: ['Xa ga thêm 10 phút'], ratings: [{ source: 'Điểm demo', score: 8.8, count: 640 }], walk: walk(4, 9), amenities: { lift: true, ac: true, quiet: true } });
    await opt(osaka, { name: 'Tennoji capsule + private room', price_total: 2900000, room: 'Phòng hai giường đơn, phòng tắm chung', breakfast: 'no', cons: ['Phòng tắm chung'],
      ratings: [{ source: 'Điểm demo', score: 7.4, count: 2100 }], walk: walk(18, 12), amenities: { lift: true } });
    await optional(() => binh.post(`${T}/stays/options/${alt1.id}/pick`, { note: 'Chọn phương án này thay cho Namba business hotel: có bữa sáng và yên tĩnh hơn.' }), 'stay pick');
    // Kyoto: chosen and booked (paid through Money), one alternative.
    const kyoto = await sec('Kyoto', '2027-11-03', '2027-11-05');
    const machiya = await opt(kyoto, { name: 'Machiya guesthouse', price_total: 6400000, room: 'Phòng kiểu Nhật cho 3 người, phòng tắm riêng', breakfast: 'included', booked: true, check_in_time: '15:00', check_out_time: '11:00', pros: ['Thuê nguyên căn'], amenities: { ac: true, kitchen: true } });
    await an.post(`${T}/stays/options/${machiya.id}/choose`, { version: machiya.version });
    await opt(kyoto, { name: 'Kyoto station hotel', price_total: 5600000, room: 'Phòng ba người', breakfast: 'extra' });
    await optional(() => an.post(`${T}/expenses`, { title: 'Machiya guesthouse (đặt cọc + phần còn lại)', amount: 6150000, currency: 'VND', paid_by: people.find((p) => p.name === 'Vinh').id, split_method: 'equal',
      spent_on: '2026-11-22', spent_at: '09:30', category: 'lodging', link_type: 'stay_option', link_id: machiya.id }), 'stay expense');
    // Kanazawa: chosen + one alternative.
    const kanazawa = await sec('Kanazawa', '2027-11-05', '2027-11-07');
    const station = await opt(kanazawa, { name: 'Station hotel', price_total: 3900000, room: 'Phòng hai giường đơn', breakfast: 'extra' });
    await an.post(`${T}/stays/options/${station.id}/choose`, { version: station.version });
    await opt(kanazawa, { name: 'Kanazawa alternative', price_total: 5070000, room: 'Phòng giường đôi', breakfast: 'included' });
  }, 'stays');
  await optional(async () => {
    const me = people.find((p) => p.name === 'Vinh').id;
    await an.post(`${T}/checklist`, { title: 'Xin visa Nhật Bản', kind: 'visa', owner_mode: 'both', due_date: '2027-09-15', price: 1200000 });
    await an.post(`${T}/checklist`, { title: 'Mua bảo hiểm du lịch', kind: 'document', owner_mode: 'person', owner_person_id: me, due_date: '2027-10-20', price: 450000 });
    await an.post(`${T}/packing`, { label: 'Áo mưa', category: 'Quần áo', qty: 2 });
  }, 'checklist');
  await optional(async () => {
    const { group } = await an.post(`${T}/purchase-groups`, { label: 'Klook · vé', via: 'online' });
    await an.post(`${T}/purchases`, { group_id: group.id, title: 'ICOCA + Haruka', kind: 'train', amount: 1100000, pax: 2, country: 'Japan', buy_by: '2027-10-25', in_total: true });
    // Bình books the Kyoto room for two (Purchases tile 2: Vinh's half). Not in the total: Stays already counts it.
    const binhId = people.find((p) => p.name === 'Bình').id;
    const { group: bg } = await an.post(`${T}/purchase-groups`, { label: 'Booking.com · Bình', via: 'online', buyer_person_id: binhId });
    await an.post(`${T}/purchases`, { group_id: bg.id, title: 'Machiya guesthouse Kyoto (2 đêm)', kind: 'hotel', amount: 6150000, pax: 2, who: [binhId], country: 'Japan', buy_by: '2027-09-30', in_total: false });
  }, 'purchases');
  await optional(async () => {
    const pA = people.find((p) => p.name === 'Vinh').id;
    await an.post(`${T}/expenses`, { title: 'Phí visa', amount: 2400000, currency: 'VND', paid_by: pA, split_method: 'equal', spent_on: '2026-11-20', spent_at: '10:00', category: 'other' });
  }, 'money');
  await optional(async () => {
    const pid = (n) => people.find((p) => p.name === n).id;
    const S = (b) => an.post(`${T}/shopping`, b);
    await S({ label: 'Trà matcha Uji', shop: 'Nakamura Tokichi', city: 'Kyoto', qty: 2, price: 1800, currency: 'JPY', note: 'Hộp 100 g' });
    await S({ label: 'Bánh Yatsuhashi', shop: 'Nishiki Market', city: 'Kyoto', qty: 3, price: 900, currency: 'JPY', for_person_id: pid('Bình') });
    await S({ label: 'Dao bếp Sakai', shop: 'Kuromon Market', city: 'Osaka', qty: 1, price: 12000, currency: 'JPY', for_person_id: pid('Vinh'), note: 'Miễn thuế khi mua trên 5.000 ¥' });
    await S({ label: 'Thuốc + mỹ phẩm', shop: 'Don Quijote Dotonbori', city: 'Osaka', qty: 1, price: 8000, currency: 'JPY' });
    await S({ label: 'Lá vàng Kanazawa', shop: 'Hakuichi', city: 'Kanazawa', qty: 1, price: 1500, currency: 'JPY', for_person_id: pid('Chi') });
  }, 'shopping');
  await an.post(`${T}/versions`, { summary: 'Bản nháp đầu tiên từ deck Nhật Bản: 7 ngày, 3 thành phố.' });

  console.log('\n[seed] demo trip created');
  console.log(`  ${emailA}  (owner)`);
  console.log(`  ${emailB}  (editor)`);
  console.log('  Chi has no account (does not count for stay consensus)');
  console.log(`  password: ${password}   ← shown once; set SEED_PASSWORD to choose it`);
}

module.exports = { run, legacyPhoto, legacyData };
