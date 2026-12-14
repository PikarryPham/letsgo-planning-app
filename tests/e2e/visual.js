// Package C E2E checks (called from run.js after iteration 2): generated hero scene (+ reduced motion), a /assets/ photo
// on a Timeline card, Board Spacing / Row detail switches (remembered) + Duration column, hotel rows off the Board,
// Purchases tile 2. The page sweep in run.js covers 390/768/1440 px overflow and dark mode afterwards.
'use strict';

async function visual({ a, BASE, tripId, api, check }) {
  const T = `/trips/${tripId}`;
  const url = (p) => `${BASE}/app/t/${tripId}/${p}`;
  const days = (await api('GET', `${T}/timeline`)).body.days;
  const d = days[days.length - 1];
  const photo = (await api('POST', `${T}/items`, { day_id: d.id, kind: 'sight', title: 'Photo sight', core: true, duration: '1.5 h', detail: 'First point · Second point', image_url: '/assets/photos/KYO-02.jpg', image_credit: 'Wikimedia Commons' })).body.item;
  const hotel = (await api('POST', `${T}/items`, { day_id: d.id, kind: 'hotel', title: 'Hotel row VISUAL' })).body.item;
  check('Package C data created through the API', !!(photo && photo.image_url === '/assets/photos/KYO-02.jpg' && hotel));

  // hero scene
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.emulateMedia({ reducedMotion: 'no-preference' });
  await a.goto(url('timeline'));
  await a.waitForSelector('.hero .hero-scene');
  const hero = await a.evaluate(() => {
    const s = document.querySelector('.hero-scene');
    const bit = s.querySelector('.hs-bit');
    return { season: s.dataset.season, hidden: s.getAttribute('aria-hidden'), anim: bit ? getComputedStyle(bit).animationName : 'none', imgs: s.querySelectorAll('img').length };
  });
  check('Hero: generated scene for the trip season, decorative, animated', !!hero.season && hero.hidden === 'true' && hero.anim !== 'none' && hero.imgs === 0, JSON.stringify(hero));
  await a.emulateMedia({ reducedMotion: 'reduce' });
  const still = await a.evaluate(() => { const bit = document.querySelector('.hero-scene .hs-bit'); return bit ? getComputedStyle(bit).animationName : 'none'; });
  check('Hero: no animation under prefers-reduced-motion', still === 'none', still);
  await a.emulateMedia({ reducedMotion: 'no-preference' });

  // Timeline card photo (same-origin /assets/), in Explore mode (Compact lists core rows only)
  if (await a.$('[data-mode="explore"][aria-pressed="false"]')) await a.click('[data-mode="explore"]');
  await a.waitForSelector(`[data-card="${photo.id}"]`);
  const img = await a.evaluate((id) => { const i = document.querySelector(`[data-card="${id}"] .tl-face img`); return i ? { src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 } : null; }, photo.id);
  check('Timeline: card shows the /assets/ photo', !!img && img.src === '/assets/photos/KYO-02.jpg', JSON.stringify(img));

  // Board: hotel rows hidden, Duration column, Spacing / Row detail remembered
  await a.goto(url('board'));
  await a.waitForSelector('tr.bo-row');
  const board = await a.evaluate(() => ({ hotel: [...document.querySelectorAll('tr.bo-row')].some((r) => /Hotel row VISUAL/.test(r.textContent)), dur: !!document.querySelector('th.c-dur'), durText: [...document.querySelectorAll('td.c-dur')].map((t) => t.textContent.trim()) }));
  check('Board: hotel-kind rows are not listed (BO-1)', !board.hotel);
  check('Board: Duration column', board.dur && board.durText.includes('1.5 h'), JSON.stringify(board.durText.slice(0, 5)));
  await a.click('[data-density="compact"]');
  await a.click('[data-detail="detailed"]');
  await a.reload(); await a.waitForSelector('tr.bo-row');
  const prefs = await a.evaluate(() => ({ compact: !!document.querySelector('.bo-sheet.is-compact'), detailed: !!document.querySelector('.bo-sheet.is-detailed'), bullets: document.querySelectorAll('.bo-bullets li').length }));
  check('Board: Spacing and Row detail switches persist per device', prefs.compact && prefs.detailed && prefs.bullets >= 2, JSON.stringify(prefs));
  await a.click('[data-density="comfortable"]');
  await a.click('[data-detail="one"]');

  // Purchases tile 2 (PU-7): a 2-person room Binh books for 6,000,000 → the viewer's (An's) half is 3,000,000.
  // The tiles only render once the trip has purchases (iteration 2 deletes its own), so this creates one.
  const view = (await api('GET', T)).body;
  const binh = (view.people || []).find((p) => p.name === 'Binh');
  const room = binh && (await api('POST', `${T}/purchases`, { title: 'Room VISUAL', kind: 'hotel', amount: 6000000, pax: 2, who: [binh.id] })).body.item;
  check('Purchases: hotel booked by another person created through the API', !!(view.me && room), JSON.stringify({ me: view.me, room: !!room }));
  await a.goto(url('purchases'));
  await a.waitForSelector('.pu-tiles');
  const tile = await a.evaluate(() => (document.querySelectorAll('.pu-tiles .pu-tile')[1] || {}).textContent || '');
  check('Purchases: tile 2 is the viewer\'s half of the rooms booked by others (PU-7)', /Nửa tiền phòng của\s*An/.test(tile) && /3[.,\s]000[.,\s]000/.test(tile) && /1 phòng người khác đặt/.test(tile), tile.trim().replace(/\s+/g, ' ').slice(0, 120));

  if (room) await api('DELETE', `${T}/purchases/${room.id}`, { version: room.version });
  await api('DELETE', `${T}/items/${photo.id}`, { version: photo.version });
  await api('DELETE', `${T}/items/${hotel.id}`, { version: hotel.version });
}

module.exports = { visual };
