// Second pass: for every extracted place, open its Google Maps place page (by CID) in English and Japanese
// and capture the official title, address line and primary category. Writes details_<list>.json.
const { chromium } = require('playwright-core');
const fs = require('fs');
const keys = ['osaka_nara', 'fukui_ishikawa', 'kyoto'];
const CONC = 3;
function cidOf(url) { const m = url.match(/!1s0x[0-9a-f]+:0x([0-9a-f]+)/); return m ? BigInt('0x' + m[1]).toString() : null; }
async function grab(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3500);
  for (const t of ['Accept all', 'すべて同意']) { const b = page.getByRole('button', { name: t }); if (await b.count()) { try { await b.first().click({ timeout: 1500 }); await page.waitForTimeout(2500); } catch (e) {} } }
  return await page.evaluate(() => {
    const h1 = document.querySelector('h1'); const addr = document.querySelector('button[data-item-id="address"]');
    const cat = document.querySelector('button[jsaction*="category"]');
    const main = document.querySelector('div[role="main"]');
    return { title: h1 ? h1.innerText.trim() : '', address: addr ? (addr.getAttribute('aria-label') || addr.innerText) : '',
             category: cat ? cat.innerText.trim() : '', main_label: main ? main.getAttribute('aria-label') : '',
             head: main ? main.innerText.slice(0, 400) : '', url: location.href };
  });
}
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
  const ctx = browser.contexts()[0] || await browser.newContext();
  for (const key of keys) {
    const recs = JSON.parse(fs.readFileSync(`places_${key}.json`, 'utf8'));
    const out = new Array(recs.length).fill(null);
    let next = 0;
    async function worker(wid) {
      const page = await ctx.newPage();
      while (true) {
        const i = next++; if (i >= recs.length) break;
        const r = recs[i]; const d = { index: r.index, saved_name: r.saved_name };
        const cid = r.url ? cidOf(r.url) : null; d.cid = cid;
        if (cid) {
          try { d.en = await grab(page, `https://www.google.com/maps?cid=${cid}&hl=en`); } catch (e) { d.en_error = String(e.message).slice(0, 150); }
          try { d.ja = await grab(page, `https://www.google.com/maps?cid=${cid}&hl=ja`); } catch (e) { d.ja_error = String(e.message).slice(0, 150); }
        } else { d.error = 'no cid'; }
        out[i] = d; console.log(key, i + 1, r.saved_name, '|', d.en && d.en.title, '|', d.ja && d.ja.title, '|', d.en && d.en.address);
        fs.writeFileSync(`details_${key}.json`, JSON.stringify(out, null, 1));
      }
      await page.close();
    }
    await Promise.all(Array.from({ length: CONC }, (_, w) => worker(w)));
  }
  await browser.close(); console.log('DONE');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
