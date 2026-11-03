const { chromium } = require('playwright-core');
const fs = require('fs');
const lists = {
  osaka_nara: { url: 'https://www.google.com/maps/@/data=!3m1!4b1!4m3!11m2!2s5PaYrrSRQiyvqzeyoVYwOg!3e3?entry=tts&hl=en', names: [
    "Isuien Garden and Neiraku Museum","Murou Art Forest","Mount Yoshino","Tatsuta Park","Hase-dera","Yoshimizu Shrine","Takagiyama Observatory","Soni Highlands","Mt. Kasuga Primeval Forest","Wakakusayama Hill","Todai-ji Temple","Nandaimon Gate","Nara Park","Halal Honolu Grande Shinsaibashi","Animate Osaka Nipponbashi","Nipponbashi Denden Town","Daimaru Shinsaibashi","Pokemon Center Osaka DX","Pokémon Cafe Osaka Shinsaibashi","Nakanoshima Park","Osaka Tenmangu Shrine","Ikeda Castle Ruins","Cup Noodles Museum Osaka Ikeda","Umeda Sky Building","Tsutenkaku","Zauo Fishing Restaurant Namba","Janjan-Yokocho (Nanyo-dori Shopping Street)","Tennoji Zoo","Shinsekai","Minoh Park Insectarium","Minoh Falls","Dotonbori","Osaka Museum of History","Osaka Castle","Osaka Culturarium at Tempozan","Osaka Aquarium Kaiyukan"] },
  fukui_ishikawa: { url: 'https://www.google.com/maps/@/data=!3m1!4b1!4m3!11m2!2sXDUlBetSI8tOZmCbDMpb_A!3e3?entry=tts&hl=en', names: [
    "Ganmon","Notojima Aquarium","Tsukiusagi no Sato","Ishikawa Zoo","Shishiku Highland","Chirihama Nagisa Driveway","Shiroyone Senmaida Rice Terraces","Hiyo Moss Garden","Kakusenkei Gorges","Natadera Temple","SAM Hakusan Ichirino Ski Resort","Hakusan National Park","Hakusan Shirakawago White Rd","Animate Kanazawa","Hard Off Kanazawa Teraji","Book Market Higashikanazawa","BOOKOFF","Pokemon Center Kanazawa","Mangamichi","Dannystoy for girls","Lashinbang Kanazawa Store","BELSEL","Mizuhiki Jiyukajin","Higashi Chaya District","Samurai Residence Kurando Terashima's House","Utatsuyama Park","Oyama Shrine","American Maple Street","Oyama Shrine Garden","Gyokusen-inmaru Garden","Kenroku-en","Tsuzumi-mon Gate","Kanazawa Castle Park","Osensui Park","Mantokuji Temple","Nishiyama Park","Sabae City Nishiyama Zoo","Ichijōdani Asakura Clan Ruins","Kazura Bridge","Yōkōkan Garden","Atagozaka","Echizen Ono Castle","Lake Kuzuryu","Daihonzan Eiheiji","Fukui Prefectural Dinosaur Museum"] },
  kyoto: { url: 'https://www.google.com/maps/@/data=!3m1!4b1!4m3!11m2!2syg4oq1I94jxH3NM7jPon3ZEdXruXVw!3e2?entry=tts&hl=en', names: [
    "Mirei Shigemori Garden Museum","Tenryu-ji","Arashiyama Yusai-Tei Gallery","Hakuryū-en Garden","Azalea Hill","Enryaku-ji Temple","Kinone-michi","Kuramadera Temple","Togetsukyō Bridge","Tōfuku-ji Temple","Japanime Art Gallery","Hirobun","Kimono Forest","Kyoto National Museum","Arashiyama","Byōdo-in Temple","Nakamura Tokichi Main Branch","Arashiyama Bamboo Forest","Arashiyama Monkey Park Iwatayama","Kyoto City KYOCERA Museum of Art","Otowa-no-taki Falls","Kiyomizu-dera","CHAMPION -チャンピオン- 京都本店","Melonbooks Kyoto","Lashinbang Kyoto Main Store","Kyoto International Manga Museum","Animate Kyoto","Pokémon Center Kyoto","Ippodo Tea Kyoto Main Store","Yasaka Shrine","Shirakawa Canal","Nishiki Market","MACCHA HOUSE Kyoto Kawaramachi","Higashiyama Ward","Ryozen museum","Sannenzaka","Kitano Tenman-gu","Hirano Shrine","Sabanji","Kinkaku-ji","Kobogataki Falls","Fushimi Inari Taisha","Nijō Castle","Shōseien Garden","Ryukoku Museum","Gojūnotō (Five Story Pagoda)","Kyoto Railway Museum","Kyoto Aquarium","To-ji Temple","Rikyuan Kyōto Nishikyōgoku","Kifune Shrine"] },
};
async function loadAll(page, expected) {
  let last = -1, same = 0;
  for (let k = 0; k < 40; k++) {
    const n = await page.evaluate(() => {
      const stars = document.querySelectorAll('[aria-label$=" stars"], [aria-label*=" stars "]');
      let el = stars[stars.length - 1]; const seen = new Set();
      while (el) { if (el.scrollHeight > el.clientHeight + 5 && !seen.has(el)) { seen.add(el); el.scrollTop = el.scrollHeight; } el = el.parentElement; }
      document.querySelectorAll('div[role="main"], div[role="feed"]').forEach(e => { e.scrollTop = e.scrollHeight; });
      return stars.length;
    });
    if (n >= expected) return n;
    if (n === last) { same++; if (same >= 5) return n; } else { same = 0; last = n; }
    await page.waitForTimeout(900);
  }
  return last;
}
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
  const ctx = browser.contexts()[0] || await browser.newContext();
  for (const [key, L] of Object.entries(lists)) {
    const out = []; const outFile = `places_${key}.json`;
    const page = await ctx.newPage();
    await page.goto(L.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(7000);
    for (let i = 0; i < L.names.length; i++) {
      const name = L.names[i];
      const rec = { index: i + 1, saved_name: name };
      try {
        if (!page.url().includes('!11m')) { await page.goto(L.url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.waitForTimeout(6000); }
        await loadAll(page, L.names.length);
        const loc = page.getByText(name, { exact: true }).first();
        await loc.scrollIntoViewIfNeeded({ timeout: 8000 });
        await loc.click({ timeout: 8000 });
        await page.waitForURL(/\/maps\/place\//, { timeout: 20000 });
        await page.waitForTimeout(3000);
        rec.url = page.url();
        const m = rec.url.match(/!3d(-?[0-9.]+)!4d(-?[0-9.]+)/);
        if (m) { rec.lat = parseFloat(m[1]); rec.lng = parseFloat(m[2]); }
        const m2 = rec.url.match(/\/maps\/place\/([^/]+)\//); if (m2) rec.url_name = decodeURIComponent(m2[1].replace(/\+/g, ' '));
        rec.panel = await page.evaluate(() => { const el = document.querySelector('div[role="main"]'); return el ? el.innerText.slice(0, 1500) : ''; });
        rec.panel_label = await page.evaluate(() => { const el = document.querySelector('div[role="main"]'); return el ? el.getAttribute('aria-label') : ''; });
        rec.title = await page.evaluate(() => { const h = document.querySelector('h1'); return h ? h.innerText : ''; });
        rec.status = 'ok';
        await page.goBack({ waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.waitForTimeout(2500);
      } catch (e) {
        rec.status = 'error'; rec.error = String(e.message).slice(0, 200);
        try { await page.goto(L.url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.waitForTimeout(6000); } catch (e2) {}
      }
      out.push(rec);
      fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
      console.log(key, i + 1, name, rec.status, rec.lat, rec.lng);
    }
    await page.close();
  }
  await browser.close();
  console.log('DONE');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
