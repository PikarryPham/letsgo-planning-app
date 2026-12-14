#!/usr/bin/env node
// Browser E2E + UI verification (npm run test:e2e).
//  1. starts the app on a temp DB and a free port, seeds nothing;
//  2. starts headless Edge/Chrome with a CDP port (no Playwright browser download needed);
//  3. drives TWO users in separate browser contexts through the multi-user flow;
//  4. visits every trip page at 1440 / 768 / 390 px: no console errors, no page errors, no horizontal overflow;
//  5. saves screenshots to docs/screenshots/app/ (with --shots).
// Env: BROWSER=<path to msedge/chrome> to override detection. Exit code 1 on any failure.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { iteration2, signOutWithPending } = require('./iteration2');
const { visual } = require('./visual');

const ROOT = path.resolve(__dirname, '..', '..');
const SHOTS = process.argv.includes('--shots') ? path.join(ROOT, 'docs', 'screenshots', 'app') : null;
let chromium;
try { ({ chromium } = require('playwright-core')); } catch { console.error('playwright-core missing: run `npm install`'); process.exit(2); }

const BROWSERS = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const freePort = () => new Promise((r) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(url, ms = 15000) {
  const t = Date.now();
  while (Date.now() - t < ms) { try { const r = await fetch(url); if (r.ok) return r; } catch { /* not yet */ } await sleep(200); }
  throw new Error(`timeout waiting for ${url}`);
}

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? '✔' : '✖'} ${name}${detail ? ` — ${detail}` : ''}`); };

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tp-e2e-'));
  const appPort = await freePort();
  const cdpPort = await freePort();
  // E2E_SERVER=tests/e2e/vercel-sim.js runs the Vercel shape (vercel.json + api/index.js); E2E_DATABASE_URL uses a real
  // Postgres instead of a throw-away PGlite (its data is NOT wiped — use a scratch database).
  const serverEntry = process.env.E2E_SERVER ? path.resolve(ROOT, process.env.E2E_SERVER) : path.join(ROOT, 'server', 'index.js');
  const server = spawn(process.execPath, [serverEntry], { env: { ...process.env, PORT: String(appPort), DATABASE_URL: process.env.E2E_DATABASE_URL || '', PGLITE_DIR: path.join(tmp, 'pg'), AUTH_RATE_LIMIT: '1000' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let serverErr = '';
  server.stderr.on('data', (d) => { serverErr += d; });
  const exe = BROWSERS.find((b) => fs.existsSync(b));
  if (!exe) throw new Error('No Edge/Chrome found; set BROWSER=');
  const browserProc = spawn(exe, ['--headless=new', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${path.join(tmp, 'profile')}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  const cleanup = () => { try { server.kill(); } catch { /* */ } try { browserProc.kill(); } catch { /* */ } };
  process.on('exit', cleanup);
  const BASE = `http://127.0.0.1:${appPort}`;
  try {
    await waitFor(`${BASE}/healthz`);
    await waitFor(`http://127.0.0.1:${cdpPort}/json/version`);
    const browser = await chromium.connectOverCDP(`http://127.0.0.1:${cdpPort}`);
    await scenario(browser, BASE);
    await browser.close().catch(() => {});
  } finally {
    cleanup();
    // the temp DB + browser profile are ~100 MB a run: wait for both processes to exit, then remove them
    await Promise.all([server, browserProc].map((c) => (c.exitCode !== null || c.signalCode ? null : new Promise((r) => { c.once('exit', r); setTimeout(r, 5000); }))));
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { console.log(`[e2e] could not remove ${tmp}: ${e.message}`); }
    if (serverErr.trim()) console.log('[server stderr]\n' + serverErr.split('\n').filter((l) => !/ExperimentalWarning|--trace-warnings/.test(l)).join('\n'));
  }
  const failed = results.filter((r) => !r.ok);
  if (failed.length) console.log(`\nFailed:\n${failed.map((r) => `✖ ${r.name}${r.detail ? ` — ${r.detail}` : ''}`).join('\n')}`);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
}

function watch(page, label) {
  const errors = [];
  // Expected on purpose: ERR_INTERNET_DISCONNECTED while the offline-queue checks cut the network, and the 404 of a
  // queued tick whose purchase another user deleted meanwhile (the "Not saved: …" rejection check).
  let expected404 = false;
  page.on('response', (r) => { if (r.status() === 404 && /\/purchases\/[^/]+\/done$/.test(r.url())) expected404 = true; });
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() !== 'error' || /fonts\.(googleapis|gstatic)|ERR_INTERNET_DISCONNECTED/.test(t)) return;
    if (expected404 && /status of 404/.test(t)) return;
    errors.push(`${label} console: ${t}`);
  });
  page.on('pageerror', (e) => errors.push(`${label} pageerror: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`${label} HTTP ${r.status()} ${r.url()}`); });
  return errors;
}

async function scenario(browser, BASE) {
  const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const ctxB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const a = await ctxA.newPage();
  const b = await ctxB.newPage();
  const errA = watch(a, 'A');
  const errB = watch(b, 'B');
  const pw = 'e2e-password-123';

  // --- A registers and creates a trip
  await a.goto(`${BASE}/`);
  await a.waitForURL(/\/app\/login/);
  check('unauthenticated / redirects to login', true);
  await a.click('text=Tạo tài khoản');
  await a.fill('input[name=display_name]', 'An');
  await a.fill('input[name=email]', 'an@e2e.test');
  await a.fill('input[name=password]', pw);
  await a.click('button[type=submit]');
  await a.waitForSelector('text=Chuyến đi của bạn');
  check('register → trip list', true);
  await a.click('[data-new] >> nth=0');
  await a.fill('input[name=title]', 'E2E Japan');
  await a.fill('input[name=flag]', '🇯🇵');
  await a.fill('input[name=subtitle]', 'Osaka · Kyoto');
  await a.fill('input[name=start_date]', '2027-11-01');
  await a.fill('input[name=end_date]', '2027-11-04');
  await a.fill('textarea[name=people]', 'Binh');
  await a.click('dialog button[type=submit]');
  await a.waitForURL(/\/app\/t\/[^/]+\/settings/);
  const tripId = a.url().match(/\/t\/([^/]+)\//)[1];
  check('create trip → settings', true, tripId);
  await a.waitForSelector('.hero-title');
  check('header shows the trip title', (await a.textContent('.hero-title')).includes('E2E Japan'));

  // --- invite B
  await a.click('[data-invite] button[type=submit]');
  await a.waitForSelector('.invite-code');
  const code = (await a.textContent('.invite-code')).trim();
  check('owner creates an invite code', /^[A-Z0-9x]{8,}$/i.test(code));

  await b.goto(`${BASE}/app/join?code=${encodeURIComponent(code)}`);
  await b.waitForURL(/\/app\/login/);
  await b.click('text=Tạo tài khoản');
  await b.fill('input[name=display_name]', 'Binh');
  await b.fill('input[name=email]', 'binh@e2e.test');
  await b.fill('input[name=password]', pw);
  await b.click('button[type=submit]');
  await b.waitForURL(/\/app\/join/);
  await b.waitForSelector('text=Tham gia');
  await b.click('button[type=submit]');
  await b.waitForURL(/\/settings\?welcome=1/);
  check('second user joins with the code (next= round-trip)', true);
  // first visit without a claimed person → the "You are…" dialog (AC-FR-13)
  await b.waitForSelector('dialog [data-pick]');
  check('"You are…" dialog appears for a member without a person', true);
  await b.click('dialog [data-pick]:has-text("Binh")');
  await b.waitForSelector('.pill b:has-text("Binh")');
  check('second user claims a person ("You: Binh")', true);

  // --- isolation: a third user cannot open the trip
  const ctxC = await browser.newContext();
  const c = await ctxC.newPage();
  await c.goto(`${BASE}/app/register`);
  await c.fill('input[name=display_name]', 'Chi');
  await c.fill('input[name=email]', 'chi@e2e.test');
  await c.fill('input[name=password]', pw);
  await c.click('button[type=submit]');
  await c.waitForSelector('text=Chuyến đi của bạn');
  await c.goto(`${BASE}/app/t/${tripId}/timeline`);
  await c.waitForSelector('text=Không tìm thấy chuyến đi');
  check('non-member sees "Trip not found"', true);
  await ctxC.close();

  // --- data through the API (as A, in-page so the session cookie is used), then UI checks
  const api = (method, p, body) => a.evaluate(async ([m, url, bd]) => {
    const r = await fetch('/api' + url, { method: m, headers: { 'X-Requested-With': 'travelplan', 'Content-Type': 'application/json' }, body: bd ? JSON.stringify(bd) : undefined });
    return { status: r.status, body: await r.json().catch(() => null) };
  }, [method, p, body]);
  const T = `/trips/${tripId}`;
  const gen = await api('POST', `${T}/days/generate`);
  check('API: generate days', gen.status === 200 || gen.status === 201, String(gen.status));
  const tl = await api('GET', `${T}/timeline`);
  const day1 = tl.body && tl.body.days && tl.body.days[0];
  let itemId = null;
  if (day1) {
    const it = await api('POST', `${T}/items`, { day_id: day1.id, kind: 'sight', title: 'Fushimi Inari', time_start: '09:00', price_pp: 250000 });
    itemId = it.body && it.body.item && it.body.item.id;
    check('API: create item', it.status === 201, String(it.status));
  }

  // B reviews the item in the UI (reject → summary drops it), then the header total updates for A after a sync
  if (itemId) {
    await b.goto(`${BASE}/app/t/${tripId}/timeline#card=${itemId}`);
    const opened = await b.waitForSelector('dialog .review-btn[data-status=rejected]', { timeout: 8000 }).then(() => true).catch(() => false);
    check('deep link #card opens the item modal with review controls', opened);
    if (opened) {
      await b.click('dialog .review-btn[data-status=rejected]');
      await b.waitForSelector('dialog .review-status:has-text("Đã lưu")');
      check('reviewer rejects an item from the modal', true);
      await b.keyboard.press('Escape');
    }
    const sum = await api('GET', `${T}/summary`);
    check('rejected item leaves the total per person (agreed state)', sum.body.total_pp === 0, `total_pp=${sum.body.total_pp}`);
  }

  // --- iteration 2: board journeys / hover / board feedback / booked, timeline nights, stays consensus, offline queue, phone frame
  const apiB = (method, p, body) => b.evaluate(async ([m, url, bd]) => {
    const r = await fetch('/api' + url, { method: m, headers: { 'X-Requested-With': 'travelplan', 'Content-Type': 'application/json' }, body: bd ? JSON.stringify(bd) : undefined });
    return { status: r.status, body: await r.json().catch(() => null) };
  }, [method, p, body]);
  try { await iteration2({ a, b, ctxA, ctxB, BASE, tripId, api, apiB, check }); } catch (e) { check('iteration 2 scenario ran to the end', false, e.message.split(String.fromCharCode(10))[0]); }
  // --- Package C: hero scene, card photos, Board display options + Duration + BO-1, Purchases tile 2
  try { await visual({ a, BASE, tripId, api, check }); } catch (e) { check('Package C scenario ran to the end', false, e.message.split(String.fromCharCode(10))[0]); }

  // --- Changes page: grouped rows + cost badge on desktop; phone list, #<id> opens the sheet, closing clears the hash (AC-CH-1,3,5,10,11)
  try {
    await api('POST', `${T}/versions`, { summary: 'E2E: kế hoạch đầu tiên, có giá' });
    const label = (await api('GET', `${T}/versions`)).body.versions[0].label;
    await a.goto(`${BASE}/app/t/${tripId}/changes`);
    await a.waitForSelector('.ch-version .ch-row', { timeout: 8000 });
    check('Changes: only the newest version is open (AC-CH-1)', (await a.$$('.ch-toggle[aria-expanded="true"]')).length === 1);
    check('Changes: rows have kind, date column and price delta (AC-CH-5)', !!(await a.$('.ch-version .ch-row .ch-kind')) && !!(await a.$('.ch-version .ch-row .ch-date')) && !!(await a.$('.ch-version .ch-row .ch-pdelta')));
    check('Changes: version shows the cost-per-person badge (AC-CH-3)', !!(await a.$('.ch-toggle .ch-cost-badge')));
    await a.setViewportSize({ width: 390, height: 844 });
    await a.goto(`${BASE}/app/t/${tripId}/timeline`);
    await a.goto(`${BASE}/app/t/${tripId}/changes#${encodeURIComponent(label)}`);
    const sheet = await a.waitForSelector('dialog.ch-sheet', { timeout: 8000 }).catch(() => null);
    check('Changes phone: #<id> opens the version sheet (AC-CH-10)', !!sheet);
    check('Changes phone: the sheet groups changes by day (AC-CH-11)', !!(await a.$('dialog.ch-sheet .ch-day')));
    await a.keyboard.press('Escape');
    await sleep(250);
    check('Changes phone: closing the sheet clears the hash (AC-CH-10)', (await a.evaluate(() => location.hash)) === '');
    check('Changes phone: tappable version list (AC-CH-11)', !!(await a.$('.ch-vlist .ch-vbtn')));
    // a long note edit in its own version: the sheet's Show all / Show less must work (the sheet lives outside the page)
    if (itemId) {
      const find = (o) => (o && typeof o === 'object' ? (o.id === itemId ? o : Object.values(o).reduce((f, x) => f || find(x), null)) : null);
      const cur = find((await api('GET', `${T}/timeline`)).body);
      const long = (w) => Array.from({ length: 40 }, (_, i) => (i === 20 ? w : `từ${i}`)).join(' ');
      await api('PATCH', `${T}/items/${itemId}`, { note: long('cũ'), version: cur.version });
      await api('POST', `${T}/versions`, { summary: 'E2E: ghi chú ngắn' });
      const mid = find((await api('GET', `${T}/timeline`)).body);
      await api('PATCH', `${T}/items/${itemId}`, { note: long('mới'), version: mid.version });
      await api('POST', `${T}/versions`, { summary: 'E2E: ghi chú dài' });
      const lbl = (await api('GET', `${T}/versions`)).body.versions.find((v) => v.summary === 'E2E: ghi chú dài').label;
      await a.goto(`${BASE}/app/t/${tripId}/timeline`);
      await a.goto(`${BASE}/app/t/${tripId}/changes#${encodeURIComponent(lbl)}`);
      await a.waitForSelector('dialog.ch-sheet', { timeout: 8000 });
      await a.evaluate(() => document.querySelectorAll('dialog.ch-sheet details').forEach((d) => { d.open = true; }));
      const btn = 'dialog.ch-sheet [data-showall]';
      const before = await a.$eval(btn, (b) => b.textContent.trim()).catch(() => '');
      await a.click(btn);
      const after = await a.$eval(btn, (b) => b.textContent.trim()).catch(() => '');
      check('Changes phone: Show all in the sheet expands the long text (AC-CH-7)', before === 'Xem tất cả' && after === 'Thu gọn', `${before} → ${after}`);
      await a.keyboard.press('Escape');
      await sleep(250);
    }
  } catch (e) { check('Changes page scenario ran to the end', false, e.message.split(String.fromCharCode(10))[0]); }
  await a.setViewportSize({ width: 1440, height: 900 });
  // --- Package B data: a pinned item for the Map (OSM tiles served locally: no network in CI), a shopping item
  const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  await a.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG1 }));
  const tl2 = await api('GET', `${T}/timeline`);
  const mapDay = tl2.body && tl2.body.days && tl2.body.days[0];
  if (mapDay) {
    const pinned = await api('POST', `${T}/items`, { day_id: mapDay.id, kind: 'sight', title: 'Kiyomizu-dera', time_start: '09:00', lat: 34.9949, lng: 135.785 });
    check('API: item with lat/lng for the Map', pinned.status === 201 && pinned.body.item.lat === 34.9949, String(pinned.status));
  }
  const shop = await api('POST', `${T}/shopping`, { label: 'Matcha', shop: 'Uji Market', qty: 2, price: 1200, currency: 'JPY' });
  check('API: shopping item created', shop.status === 201, String(shop.status));

  // --- every page, 3 widths: renders, no errors, no horizontal overflow
  const pages = ['today', 'timeline', 'map', 'stays', 'money', 'board', 'checklist', 'purchases', 'shopping', 'changes', 'settings'];
  for (const [w, h, tag] of [[1440, 900, 'desktop'], [768, 1024, 'tablet'], [390, 844, 'mobile']]) {
    await a.setViewportSize({ width: w, height: h });
    for (const p of pages) {
      await a.goto(`${BASE}/app/t/${tripId}/${p}`);
      await a.waitForSelector('.frame-main .page, .frame-main .empty', { timeout: 8000 }).catch(() => {});
      await sleep(250);
      const overflow = await a.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      // on failure, name the widest offending elements so the fix is obvious
      const culprits = overflow > 1 ? await a.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > W + 1 && !e.closest('[hidden]')).slice(-3).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} "${(e.textContent || '').trim().slice(0, 40)}"`).join(' | '); }) : '';
      check(`${p} @${w}px renders without horizontal overflow`, overflow <= 1, overflow > 1 ? `overflow ${overflow}px: ${culprits}` : '');
      if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await a.screenshot({ path: path.join(SHOTS, `${p}-${tag}.png`), fullPage: tag !== 'desktop' ? false : true }); }
    }
  }
  // Package B pages: Today, Map (pins + tiles + attribution, whole trip), Shopping (grouped by shop, tick), phone Today
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.goto(`${BASE}/app/t/${tripId}/map`);
  await a.waitForSelector('.mp-pin', { timeout: 8000 }).catch(() => {});
  check('Map shows a numbered pin over OSM tiles with attribution', (await a.$$('.mp-pin')).length >= 1 && (await a.$$('.mp-tile')).length >= 1
    && /OpenStreetMap/.test(await a.textContent('.mp-attr').catch(() => '')));
  await a.click('button[data-all]').catch(() => {});
  check('Map whole-trip view keeps the pin', (await a.$$('.mp-pin')).length >= 1);
  await a.goto(`${BASE}/app/t/${tripId}/timeline`);
  await a.waitForSelector('.tl-modes a[href$="/map"]', { timeout: 8000 }).catch(() => {});
  check('Timeline has the 4th view switch "Bản đồ"', !!(await a.$('.tl-modes a[href$="/map"]')));
  await a.goto(`${BASE}/app/t/${tripId}/shopping`);
  await a.waitForSelector('.sh-group', { timeout: 8000 }).catch(() => {});
  check('Shopping groups by shop with a subtotal', /Uji Market/.test(await a.textContent('.sh-group-h').catch(() => '')) && /2\.400/.test(await a.textContent('.sh-group-h').catch(() => '')));
  await a.click('[data-tick]').catch(() => {});
  await a.waitForSelector('.sh-tick.is-on', { timeout: 5000 }).catch(() => {});
  check('Shopping bought tick shows the person', !!(await a.$('.sh-tick.is-on .sh-ini')));
  await a.goto(`${BASE}/app/t/${tripId}/today`);
  await a.waitForSelector('.td-page', { timeout: 8000 }).catch(() => {});
  check('Today renders the countdown / day and the local clock', !!(await a.$('.td-count')) && /\d\d:\d\d/.test(await a.textContent('[data-clock]').catch(() => '')));
  await a.setViewportSize({ width: 390, height: 844 });
  await a.goto(`${BASE}/app/t/${tripId}/shopping`);
  const todayLink = `.bottom-nav a[href="/app/t/${tripId}/today"]`;
  await a.waitForSelector(todayLink, { timeout: 8000 }).catch(() => {});
  check('phone bottom bar Today opens /today', !!(await a.$(todayLink)));
  // dark mode smoke
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.goto(`${BASE}/app/t/${tripId}/timeline`);
  await a.click('[data-theme-btn]'); await a.click('[data-theme-btn]');
  const dark = await a.evaluate(() => document.documentElement.dataset.theme);
  check('theme toggle cycles to dark and persists', dark === 'dark');
  if (SHOTS) await a.screenshot({ path: path.join(SHOTS, 'timeline-dark.png') });
  await a.reload();
  check('theme persists after reload', (await a.evaluate(() => document.documentElement.dataset.theme)) === 'dark');

  // --- legacy deck still served
  const legacy = await a.goto(`${BASE}/index.html`);
  check('legacy Japan deck still served', legacy.status() === 200);

  try { await signOutWithPending({ b, ctxB, BASE, tripId, check }); } catch (e) { check('sign-out scenario ran to the end', false, e.message.split(String.fromCharCode(10))[0]); }

  check('no console/page errors for user A', errA.length === 0, errA.slice(0, 5).join(' | '));
  check('no console/page errors for user B', errB.length === 0, errB.slice(0, 5).join(' | '));
  await ctxA.close(); await ctxB.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
