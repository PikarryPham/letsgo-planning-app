// Iteration 2 E2E checks (called from run.js): Board flight journeys / hover card / whole-board feedback / booked rows,
// Timeline check-in card + night markers, Stays pick-by-consensus + compare + booked + phone, offline write queue,
// phone frame fold (AC-FR-2). Uses the trip, users and in-page API helpers created by run.js.
'use strict';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// CSP forbids eval, so page.waitForFunction is unusable: poll with evaluate.
async function until(page, fn, arg, ms = 10000) {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await page.evaluate(fn, arg).catch(() => false)) return true; await sleep(200); }
  return false;
}
const pill = async (page) => ((await page.$('[data-outbox]')) ? (await page.textContent('[data-outbox] b')).trim() : '0');

async function iteration2({ a, b, ctxA, BASE, tripId, api, apiB, check, people }) {
  const T = `/trips/${tripId}`;
  const url = (p) => `${BASE}/app/t/${tripId}/${p}`;
  const days = (await api('GET', `${T}/timeline`)).body.days;
  const [d1, d2] = days;

  // ---------- data (as A through the API)
  const leg = (code, dep, arr) => ({ flight: { code, airline: 'Demo Air', dep, arr, ticket: 'TK-1' } });
  await api('POST', `${T}/items`, { day_id: d1.id, kind: 'flight', title: 'SGN → HAN', time_start: '06:00', duration: '2 h', price_pp: 3000000, booked: true, extra: leg('DA 1', 'SGN', 'HAN') });
  await api('POST', `${T}/items`, { day_id: d1.id, kind: 'flight', title: 'HAN → KIX', time_start: '10:00', duration: '4 h', price_pp: 0, booked: true, extra: leg('DA 2', 'HAN', 'KIX') });
  const sec = async (city, ci, co) => (await api('POST', `${T}/stays/sections`, { city, check_in: ci, check_out: co })).body.section;
  const opt = async (s, o) => (await api('POST', `${T}/stays/sections/${s.id}/options`, { status: 'option', nights: 2, ...o })).body.option;
  const osaka = await sec('Osaka', '2027-11-01', '2027-11-03');
  const hA = await opt(osaka, { name: 'Hotel Alpha', price_total: 4000000, breakfast: 'extra' });
  await api('POST', `${T}/stays/options/${hA.id}/choose`, { version: hA.version });
  const hB = await opt(osaka, { name: 'Hotel Beta', price_total: 4600000, breakfast: 'included' });
  await opt(osaka, { name: 'Hotel Gamma', price_total: 3100000, breakfast: 'no' });
  const kyoto = await sec('Kyoto', '2027-11-03', '2027-11-04');
  const mk = await opt(kyoto, { name: 'Machiya booked', price_total: 2500000, nights: 1, booked: true });
  await api('POST', `${T}/stays/options/${mk.id}/choose`, { version: mk.version });
  const task = (await api('POST', `${T}/checklist`, { title: 'Buy insurance', kind: 'document', owner_mode: 'both', due_date: '2027-10-01' })).body;
  const taskId = (task.item || task.task || task).id;
  const grp = (await api('POST', `${T}/purchase-groups`, { label: 'Tickets', via: 'online' })).body.group;
  const pu = (await api('POST', `${T}/purchases`, { group_id: grp.id, title: 'Museum pass', kind: 'ticket', amount: 300000, pax: 2 })).body;
  const puId = (pu.item || pu.purchase || pu).id;
  check('iteration 2 data created through the API', !!(d1 && d2 && hB && mk && taskId && puId));

  // ---------- Board (AC-BO-9/12/13/17)
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.goto(url('board'));
  await a.waitForSelector('tr.bo-row');
  check('Board: Flight and Stay columns start collapsed', !!(await a.$('td.c-flight.is-collapsed')) && !!(await a.$('td.c-stay.is-collapsed')));
  await a.click('.bo-display [data-col="flight"]');
  check('Board: Flight column expands from the display options', !!(await a.$('td.c-flight:not(.is-collapsed)')));
  await a.reload(); await a.waitForSelector('tr.bo-row');
  check('Board: column toggle is not persisted (collapsed after reload)', !!(await a.$('td.c-flight.is-collapsed')));
  await a.click('[data-journey]');
  const jm = await a.waitForSelector('dialog.bo-jmodal', { timeout: 5000 }).catch(() => null);
  const jText = jm ? await jm.textContent() : '';
  check('Board: flight-journey modal lists legs and "Price, whole journey"', /Giá cả hành trình/.test(jText) && /SGN/.test(jText) && /KIX/.test(jText));
  await a.keyboard.press('Escape');
  const booked = await a.$$eval('tr.bo-row', (rows) => rows.filter((r) => /SGN → HAN/.test(r.textContent)).map((r) => { const i = r.querySelector('input[data-done]'); return i ? i.checked : null; }));
  check('Board: a booked row counts as done (ticked) on load', booked.length > 0 && booked[0] === true, JSON.stringify(booked));
  await a.hover('tr.bo-row >> nth=0'); await sleep(700);
  const hover = await a.$('.bo-hover:not([hidden])');
  check('Board: hover card shows "Click for details"', !!hover && /Bấm để xem chi tiết/.test(await hover.textContent()));
  await a.mouse.move(5, 5);
  // whole-board feedback by B (comment only), seen by A
  await b.setViewportSize({ width: 1440, height: 900 });
  await b.goto(url('board'));
  await b.waitForSelector('[data-board-fb]');
  await b.click('[data-board-fb] >> nth=0');
  await b.waitForSelector('dialog .bo-fb-form textarea');
  check('Board feedback: comment only (no Confirm/Reject)', !(await b.$('dialog.bo-fb-modal .review-btn')));
  await b.fill('dialog .bo-fb-form textarea', 'Day 2 is too packed');
  await b.click('dialog .bo-fb-form button[type=submit]');
  await sleep(800);
  await b.keyboard.press('Escape');
  const fb = await api('GET', `${T}/feedback?type=trip`);
  check('Board feedback saved under the reserved trip/board key', fb.body.feedback.some((f) => f.target_id === 'board' && /too packed/.test(f.note) && !f.status));
  await a.reload(); await a.waitForSelector('[data-board-fb]');
  await a.click('[data-board-fb] >> nth=0');
  check('Board feedback: the other person sees the comment', await until(a, () => /too packed/.test((document.querySelector('.bo-fb-list') || {}).textContent || '')));
  await a.keyboard.press('Escape');

  // ---------- Timeline (AC-TL-7)
  await a.goto(url('timeline'));
  await a.waitForSelector('.tl-stay', { timeout: 8000 }).catch(() => {});
  const tl = await a.evaluate(() => ({ stays: document.querySelectorAll('.tl-stay').length, nights: [...document.querySelectorAll('.tl-night')].map((n) => n.title) }));
  check('Timeline: check-in card per chosen stay', tl.stays >= 2, JSON.stringify(tl));
  check('Timeline: "Night k of n" markers', tl.nights.some((t) => /đêm 1\/2/i.test(t)) && tl.nights.some((t) => /đêm 2\/2/i.test(t)), tl.nights.join(' | '));

  // ---------- Stays (AC-ST-10/11/12)
  await a.goto(url('stays'));
  await a.waitForSelector(`[data-compare="${osaka.id}"]`);
  await a.click(`[data-compare="${osaka.id}"] >> nth=0`);
  await a.waitForSelector('.st-cmp2');
  const alt1 = await a.$eval('[data-cmp-pick]', (e) => e.dataset.cmpPick).catch(() => null);
  await a.keyboard.press('ArrowRight'); await sleep(300);
  const alt2 = await a.$eval('[data-cmp-pick]', (e) => e.dataset.cmpPick).catch(() => null);
  check('Stays compare: ← → switches the alternative', !!alt1 && !!alt2 && alt1 !== alt2);
  check('Stays compare: better value per row is highlighted', !!(await a.$('.st-cmp2 .st-best')));
  // A picks Hotel Beta through the UI
  const shown = () => a.$eval('[data-cmp-pick]', (el) => el.dataset.cmpPick).catch(() => null);
  for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowRight']) { if ((await shown()) === hB.id) break; await a.keyboard.press(key); await sleep(250); }
  await a.click(`[data-cmp-pick="${hB.id}"]`);
  await a.waitForSelector('[data-pick-form] textarea');
  check('Stays pick: note prefilled "Pick this instead of …"', /Chọn phương án này thay cho/.test(await a.inputValue('[data-pick-form] textarea')));
  await a.click('[data-pick-form] button[type=submit]');
  await sleep(800);
  let st = (await api('GET', `${T}/stays`)).body.sections.find((s) => s.id === osaka.id);
  const statusOf = (s, id) => s.options.find((o) => o.id === id).status;
  check('Stays pick: one linked traveller picking is not enough', statusOf(st, hB.id) === 'option');
  await a.keyboard.press('Escape');
  // B (the other linked traveller) picks the same → consensus → chosen; Hotel Alpha demoted; nights follow
  const pb = await apiB('POST', `${T}/stays/options/${hB.id}/pick`, {});
  st = (await api('GET', `${T}/stays`)).body.sections.find((s) => s.id === osaka.id);
  const sum = (await api('GET', `${T}/summary`)).body;
  check('Stays consensus: everyone linked picked → it becomes the chosen stay', pb.status === 200 && statusOf(st, hB.id) === 'chosen' && statusOf(st, hA.id) !== 'chosen', `pick=${pb.status}`);
  check('Stays consensus: header nights follow the new stay', JSON.stringify(sum.nights).includes('Hotel Beta'));
  // booked city: no review / pick / compare
  await a.reload();
  await a.waitForSelector('.st-card');
  await a.click('.st-card:has-text("Machiya booked")');
  const bm = await a.waitForSelector('dialog', { timeout: 5000 }).catch(() => null);
  const bmText = bm ? await bm.textContent() : '';
  check('Stays booked: "Booked and paid", no review or pick', /Đã đặt và trả tiền/.test(bmText) && !(await a.$('dialog [data-review], dialog [data-start-pick]')));
  await a.keyboard.press('Escape');
  check('Stays booked: no Compare on the booked city', !(await a.$(`[data-compare="${kyoto.id}"]`)));
  // deep link
  await a.goto(`${url('stays')}#card=stays%7C${encodeURIComponent('Hotel Gamma')}`);
  check('Stays deep link #card=stays|<name> opens the detail', !!(await a.waitForSelector('dialog:has-text("Hotel Gamma")', { timeout: 5000 }).catch(() => null)));
  await a.keyboard.press('Escape');

  // ---------- Offline write queue (AC-FR-19 / CL-13 / PU-11)
  await a.goto(url('checklist'));
  await a.waitForSelector(`[data-act="done"][data-id="${taskId}"]`);
  await ctxA.setOffline(true);
  await a.click(`[data-act="done"][data-id="${taskId}"]`);
  await a.waitForSelector('.cl-wait', { timeout: 5000 }).catch(() => {});
  check('Offline: checklist tick shows "Waiting to send" + "1 change waits"', !!(await a.$('.cl-wait')) && (await pill(a)) === '1', `pill=${await pill(a)}`);
  await ctxA.setOffline(false);
  await a.evaluate(() => window.dispatchEvent(new Event('online')));
  check('Offline: back online → queue sent (pill gone)', await until(a, () => !document.querySelector('[data-outbox]')));
  const cl = (await api('GET', `${T}/checklist`)).body;
  check('Offline: the queued tick reached the server', (cl.items || []).find((x) => x.id === taskId)?.done === true);
  // rejection: tick a purchase offline, B deletes it meanwhile → "Not saved: …" once, dropped
  await a.goto(url('purchases'));
  await a.waitForSelector(`[data-act="tick"][data-id="${puId}"]`);
  await ctxA.setOffline(true);
  await a.click(`[data-act="tick"][data-id="${puId}"]`);
  await until(a, () => !!document.querySelector('[data-outbox]'));
  const del = await apiB('DELETE', `${T}/purchases/${puId}`, { version: 1 });
  await ctxA.setOffline(false);
  await a.evaluate(() => window.dispatchEvent(new Event('online')));
  await until(a, () => !document.querySelector('[data-outbox]'));
  const toasts = await a.$$eval('.toast', (els) => els.map((e) => e.textContent.trim()));
  check('Offline: a write rejected by the server shows "Not saved: …" once and is dropped', del.status === 200 && toasts.filter((t) => /^Chưa lưu:/.test(t)).length === 1 && (await pill(a)) === '0', `${del.status} ${toasts.join(' | ')}`);

  // ---------- Phone (AC-FR-2, AC-ST-13)
  await a.setViewportSize({ width: 390, height: 844 });
  await a.goto(url('checklist'));
  await a.waitForSelector('.tools');
  // a short test page cannot scroll far enough: lengthen it so the hero scrolls away
  await a.evaluate(() => { document.querySelector('.tools').parentElement.style.minHeight = '3000px'; window.scrollTo(0, 900); }); await sleep(500);
  const ph = await a.evaluate(() => ({
    bar: Math.round(document.querySelector('.frame-bar').getBoundingClientRect().height),
    scrolled: document.querySelector('.frame-bar').classList.contains('scrolled'),
    title: getComputedStyle(document.querySelector('.bar-trip')).display,
    tools: Math.round(document.querySelector('.tools').getBoundingClientRect().top),
    nav: getComputedStyle(document.querySelector('.bottom-nav')).display,
  }));
  check('Phone: hero folds into a 52 px bar with the trip title; place tabs (44 px) and tools stick under it; bottom bar visible', ph.bar === 52 && ph.scrolled && ph.title !== 'none' && ph.tools === 96 && ph.nav !== 'none', JSON.stringify(ph));
  await a.goto(url('stays'));
  await a.waitForSelector('.st-ph-sum', { timeout: 5000 }).catch(() => {});
  check('Phone Stays: summary + nights in order + "N alternatives" line', !!(await a.$('.st-ph-sum')) && !!(await a.$('.st-ph-list')) && !!(await a.$('.st-ph-alts')));
  await a.setViewportSize({ width: 1440, height: 900 });
  return { people };
}

// Sign-out with pending changes (run last: it signs the user out).
async function signOutWithPending({ b, ctxB, BASE, tripId, check }) {
  await b.goto(`${BASE}/app/t/${tripId}/checklist`);
  await b.waitForSelector('[data-act="done"]');
  await ctxB.setOffline(true);
  await b.click('[data-act="done"] >> nth=0');
  await until(b, () => !!document.querySelector('[data-outbox]'));
  const uid = await b.evaluate(() => Object.keys(localStorage).find((k) => k.startsWith('tp-outbox-v1:')));
  // keep the queued write from being sent while signing out (the queue must still be pending)
  await b.route('**/api/trips/**', (r) => (r.request().method() === 'GET' ? r.continue() : r.abort('internetdisconnected')));
  await ctxB.setOffline(false);
  await b.click('.bottom-nav a[href$="/account"], a[href="/app/account"]').catch(() => b.goto(`${BASE}/app/account`));
  if (!/\/account/.test(b.url())) await b.goto(`${BASE}/app/account`);
  await b.waitForSelector('[data-logout]');
  await b.click('[data-logout]');
  const dlg = await b.waitForSelector('dialog [data-ok]', { timeout: 8000 }).catch(() => null);
  check('Sign-out with unsent changes asks first', !!dlg);
  if (dlg) await b.click('dialog [data-ok]');
  await b.waitForURL(/\/login/, { timeout: 8000 }).catch(() => {});
  const left = uid ? await b.evaluate((k) => localStorage.getItem(k), uid) : 'no-key';
  check('Sign-out clears that user\'s queue on this device', left === null, String(uid));
  await b.unroute('**/api/trips/**');
}

module.exports = { iteration2, signOutWithPending };
