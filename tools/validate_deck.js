// VALIDATION — render the deck in a real browser engine (Edge via CDP) and check every slide.
// Usage: start Edge headless with --remote-debugging-port=9333, then:
//   node tools/validate_deck.js [cdpUrl] [shotDir] [index.html | index-internal.html]
// Checks: console errors, slide count, per-slide overflow (scrollHeight > clientHeight on the slide
// and on grid/card containers), map markers present, Google Maps links well-formed; screenshots each slide.
const path = require('path');
const fs = require('fs');
const { chromium } = require(path.join(process.env.PW_MODULES || path.join(__dirname, '..', 'node_modules'), 'playwright-core'));
const cdp = process.argv[2] || 'http://127.0.0.1:9333';
const shotDir = process.argv[3] || path.join(__dirname, '..', 'docs', 'screenshots');
fs.mkdirSync(shotDir, { recursive: true });
const deckFile = process.argv[4] || 'index.html';
const indexUrl = 'file:///' + path.join(__dirname, '..', deckFile).replace(/\\/g, '/');
(async () => {
  const browser = await chromium.connectOverCDP(cdp);
  const ctx = browser.contexts()[0] || await browser.newContext();
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  await page.goto(indexUrl, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const n = await page.evaluate(() => window.JTP ? window.JTP.slides.length : -1);
  console.log(deckFile, 'slides:', n, 'console errors:', errors.length);
  errors.forEach((e) => console.log('  ERR', e));
  const problems = [];
  for (let i = 0; i < n; i++) {
    await page.evaluate((k) => window.JTP.go(k), i);
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const s = document.querySelector('.slide.active'); const id = s.id;
      const over = [];
      const check = (e, label) => { if (e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflowY !== 'auto' && getComputedStyle(e).overflowY !== 'scroll') over.push(`${label} ${e.scrollHeight}>${e.clientHeight}`); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'auto') over.push(`${label} wide ${e.scrollWidth}>${e.clientWidth}`); };
      check(s, 'slide');
      s.querySelectorAll('.cards, .loc-card, .airports, .routes, .route-card, .flow, .overview, .map-slide, .detail, .state .card, .arch, .coverage, .two, .three, .autumn-overview, .autumn-cols, .ref-grid, .link-cols').forEach((e, j) => check(e, e.className.split(' ')[0] + '#' + j));
      const markers = s.querySelectorAll('.marker').length; const cards = s.querySelectorAll('.loc-card').length;
      const badLinks = [...s.querySelectorAll('a[href]')].filter((a) => /google\.com\/maps/.test(a.href) && !/cid=\d+|maps\.app\.goo\.gl|\/maps\/@/.test(a.href)).length;
      return { id, over, markers, cards, badLinks, title: (s.querySelector('h1,h2') || {}).textContent };
    });
    const flag = r.over.length || r.badLinks ? '  <-- CHECK' : '';
    console.log(`${String(i + 1).padStart(2)} ${r.id.padEnd(34)} markers=${String(r.markers).padStart(3)} cards=${String(r.cards).padStart(2)} overflow=${r.over.join('; ') || '-'}${flag}`);
    if (r.over.length || r.badLinks) problems.push(r);
    await page.screenshot({ path: path.join(shotDir, `${String(i + 1).padStart(2, '0')}-${r.id}.png`) });
  }
  // modal check
  await page.evaluate(() => window.JTP.openDetail(window.JTP.locations[0].id));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shotDir, `modal-${'detail'}.png`) });
  const modalOk = await page.evaluate(() => document.querySelector('#modal').classList.contains('open') && document.querySelector('#modal .detail') !== null);
  console.log('modal renders:', modalOk);
  console.log('problem slides:', problems.length, 'console errors:', errors.length);
  await page.close(); await browser.close();
  process.exit(problems.length || errors.length ? 1 : 0);
})().catch((e) => { console.error('ERR', e); process.exit(2); });
