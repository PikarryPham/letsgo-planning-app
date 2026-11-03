// Re-extract specific items whose captured URL name did not match the saved name.
const { chromium } = require('playwright-core');
const fs = require('fs');
const targets = { osaka_nara: ["Cup Noodles Museum Osaka Ikeda", "Minoh Park Insectarium"] };
const urls = { osaka_nara: 'https://www.google.com/maps/@/data=!3m1!4b1!4m3!11m2!2s5PaYrrSRQiyvqzeyoVYwOg!3e3?entry=tts&hl=en' };
async function loadAll(page, expected) {
  let last = -1, same = 0;
  for (let k = 0; k < 40; k++) {
    const n = await page.evaluate(() => { const stars = document.querySelectorAll('[aria-label$=" stars"], [aria-label*=" stars "]'); let el = stars[stars.length - 1]; const seen = new Set(); while (el) { if (el.scrollHeight > el.clientHeight + 5 && !seen.has(el)) { seen.add(el); el.scrollTop = el.scrollHeight; } el = el.parentElement; } return stars.length; });
    if (n >= expected) return n; if (n === last) { same++; if (same >= 5) return n; } else { same = 0; last = n; }
    await page.waitForTimeout(900);
  }
  return last;
}
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
  const ctx = browser.contexts()[0] || await browser.newContext();
  for (const [key, names] of Object.entries(targets)) {
    const file = `places_${key}.json`; const recs = JSON.parse(fs.readFileSync(file, 'utf8'));
    const page = await ctx.newPage();
    for (const name of names) {
      let ok = false;
      for (let attempt = 0; attempt < 4 && !ok; attempt++) {
        try {
          await page.goto(urls[key], { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.waitForTimeout(6000);
          await loadAll(page, 36); await page.waitForTimeout(1500);
          const loc = page.getByText(name, { exact: true }).first();
          await loc.scrollIntoViewIfNeeded({ timeout: 8000 }); await page.waitForTimeout(800);
          await loc.click({ timeout: 8000 });
          await page.waitForURL(/\/maps\/place\//, { timeout: 20000 }); await page.waitForTimeout(3000);
          const url = page.url(); const m2 = url.match(/\/maps\/place\/([^/]+)\//); const urlName = m2 ? decodeURIComponent(m2[1].replace(/\+/g, ' ')) : '';
          console.log(name, 'attempt', attempt, '->', urlName);
          if (urlName.toLowerCase() === name.toLowerCase()) {
            const r = recs.find((x) => x.saved_name === name); r.url = url; const m = url.match(/!3d(-?[0-9.]+)!4d(-?[0-9.]+)/); r.lat = parseFloat(m[1]); r.lng = parseFloat(m[2]); r.url_name = urlName; r.status = 'ok'; r.refixed = true; ok = true;
          }
        } catch (e) { console.log(name, 'attempt', attempt, 'error', e.message.slice(0, 120)); }
      }
      if (!ok) { const r = recs.find((x) => x.saved_name === name); r.status = 'error'; r.error = 'could not re-capture; url name mismatch'; delete r.lat; delete r.lng; delete r.url; }
    }
    fs.writeFileSync(file, JSON.stringify(recs, null, 1)); await page.close();
  }
  await browser.close(); console.log('FIX DONE');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
