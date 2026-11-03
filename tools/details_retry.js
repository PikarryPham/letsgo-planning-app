// Retry pass: re-fetch EN / JA place pages for records whose first pass came back empty or errored.
const { chromium } = require('playwright-core');
const fs = require('fs');
const keys = ['osaka_nara', 'fukui_ishikawa', 'kyoto'];
async function grab(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  for (const t of ['Accept all', 'すべて同意']) { const b = page.getByRole('button', { name: t }); if (await b.count()) { try { await b.first().click({ timeout: 1500 }); await page.waitForTimeout(2500); } catch (e) {} } }
  try { await page.waitForSelector('h1', { timeout: 8000 }); } catch (e) {}
  await page.waitForTimeout(1000);
  return await page.evaluate(() => {
    const h1 = document.querySelector('h1'); const addr = document.querySelector('button[data-item-id="address"]');
    const cat = document.querySelector('button[jsaction*="category"]'); const main = document.querySelector('div[role="main"]');
    return { title: h1 ? h1.innerText.trim() : '', address: addr ? (addr.getAttribute('aria-label') || addr.innerText) : '', category: cat ? cat.innerText.trim() : '',
             main_label: main ? main.getAttribute('aria-label') : '', head: main ? main.innerText.slice(0, 400) : '', url: location.href };
  });
}
const bad = (x) => !x || !x.title;
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
  const ctx = browser.contexts()[0] || await browser.newContext();
  const page = await ctx.newPage(); let fixed = 0, still = 0;
  for (const key of keys) {
    const file = `details_${key}.json`; if (!fs.existsSync(file)) continue;
    const recs = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const d of recs) {
      if (!d || !d.cid) continue;
      for (const lang of ['en', 'ja']) {
        if (!bad(d[lang])) continue;
        for (let a = 0; a < 3 && bad(d[lang]); a++) { try { d[lang] = await grab(page, `https://www.google.com/maps?cid=${d.cid}&hl=${lang}`); } catch (e) { d[`${lang}_error`] = String(e.message).slice(0, 150); } }
        if (bad(d[lang])) still++; else { fixed++; delete d[`${lang}_error`]; }
        console.log(key, d.saved_name, lang, bad(d[lang]) ? 'STILL EMPTY' : 'ok: ' + d[lang].title);
      }
    }
    fs.writeFileSync(file, JSON.stringify(recs, null, 1));
  }
  console.log('RETRY DONE fixed', fixed, 'still empty', still);
  await page.close(); await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
