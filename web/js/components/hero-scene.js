// Generated hero scene (AC-FR parity with the reference's animated header): a layered landscape drawn in code — sky,
// sun or moon, two ridges (hills / sea / city skyline) and drifting particles (petals, fireflies, leaves, snow) —
// picked from the trip's season (month of the start date, flipped for the southern hemisphere, always summer in the
// tropics) and destination (flag + title + route keywords). Original art: no image files, so no asset licences.
// Motion is CSS only (web/css/hero.css) and stops under prefers-reduced-motion. Decorative: aria-hidden.
import { html } from '../core/html.js';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const MOTIFS = ['hills', 'sea', 'city'];

const SOUTH_FLAGS = ['🇦🇺', '🇳🇿', '🇦🇷', '🇨🇱', '🇿🇦', '🇧🇷', '🇺🇾', '🇵🇾', '🇳🇦', '🇧🇼', '🇱🇸', '🇸🇿', '🇲🇬', '🇲🇺', '🇫🇯', '🇵🇪', '🇧🇴'];
const TROPIC_FLAGS = ['🇹🇭', '🇸🇬', '🇲🇾', '🇮🇩', '🇵🇭', '🇰🇭', '🇱🇦', '🇲🇻', '🇱🇰', '🇲🇲', '🇧🇳', '🇹🇱'];
const SOUTH_RE = /\b(australia|sydney|melbourne|new zealand|auckland|argentina|buenos aires|chile|santiago|south africa|cape town|brazil|rio|uruguay)\b|(?:^|[\s·,])úc(?:$|[\s·,])|nam phi/i;
const TROPIC_RE = /\b(thailand|bangkok|phuket|singapore|malaysia|kuala lumpur|bali|indonesia|philippines|maldives|sri lanka|cambodia|siem reap)\b|thái lan|phú quốc/i;
const SEA_RE = /\b(beach|island|coast|bay|okinawa|hawaii|bali|phuket|maldives|santorini)\b|biển|đảo|vịnh|bờ biển/i;
const CITY_RE = /\b(tokyo|seoul|paris|london|new york|singapore|hong kong|bangkok|shanghai|taipei|dubai|city)\b|thành phố/i;

/** 'north' | 'south' | 'tropic' from the destination text (flags first, then place names). */
export function hemisphereOf(text) {
  const t = String(text || '');
  if (TROPIC_FLAGS.some((f) => t.includes(f)) || TROPIC_RE.test(t)) return 'tropic';
  if (SOUTH_FLAGS.some((f) => t.includes(f)) || SOUTH_RE.test(t)) return 'south';
  return 'north';
}

/** Meteorological season of a month (1–12): Mar–May spring … Dec–Feb winter; south shifts 6 months; tropic = summer. */
export function seasonOf(month, hemisphere = 'north') {
  const m = Number(month);
  if (!Number.isInteger(m) || m < 1 || m > 12) return 'summer';
  if (hemisphere === 'tropic') return 'summer';
  return BY_MONTH[(m - 1 + (hemisphere === 'south' ? 6 : 0)) % 12];
}
const BY_MONTH = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];

/** Landscape motif from the destination text: sea (beaches, islands), city (big cities) or hills (default). */
export function motifOf(text, hemisphere = 'north') {
  const t = String(text || '');
  if (SEA_RE.test(t)) return 'sea';
  if (CITY_RE.test(t)) return 'city';
  return hemisphere === 'tropic' ? 'sea' : 'hills';
}

/**
 * Scene for a trip: { season, hemisphere, motif, month }. The month is the start date's; a trip without dates uses
 * `today` (YYYY-MM-DD), so the header still matches the time of year it is planned in.
 */
export function pickScene(trip, today = new Date().toISOString().slice(0, 10)) {
  const t = trip || {};
  const date = /^\d{4}-\d{2}/.test(t.start_date || '') ? t.start_date : today;
  const month = Number(String(date).slice(5, 7));
  const text = [t.flag, t.title, t.subtitle].filter(Boolean).join(' ');
  const hemisphere = hemisphereOf(text);
  return { season: seasonOf(month, hemisphere), hemisphere, motif: motifOf(text, hemisphere), month };
}

// Deterministic pseudo-random (stable between renders, so a re-draw does not make particles jump).
const rand = (seed) => { const x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); };

const RIDGES = {
  // far ridge, near ridge (viewBox 0 0 1200 200, filled to the bottom)
  hills: ['M0 130 L120 92 L230 118 L360 60 L470 104 L600 74 L720 112 L850 50 L960 98 L1080 80 L1200 108 L1200 200 L0 200Z',
    'M0 168 C150 140 260 150 380 160 S640 132 760 150 S1020 170 1200 146 L1200 200 L0 200Z'],
  sea: ['M0 140 L180 128 L260 96 L330 126 L520 134 L1200 132 L1200 200 L0 200Z',
    'M0 160 Q75 150 150 160 T300 160 T450 160 T600 160 T750 160 T900 160 T1050 160 T1200 160 T1350 160 T1500 160 L1500 200 L0 200Z'],
  city: ['M0 132 H70 V104 H110 V120 H170 V84 H215 V116 H280 V96 H330 V124 H410 V70 H450 V118 H520 V100 H585 V128 H660 V90 H700 V112 H780 V78 H830 V122 H900 V102 H960 V126 H1040 V88 H1090 V116 H1200 V200 H0Z',
    'M0 170 C200 156 400 176 600 164 S1000 150 1200 166 L1200 200 L0 200Z'],
};

/** Scene markup (decorative). `scene` = pickScene(trip). */
export function sceneHtml(scene) {
  const s = scene || pickScene(null);
  const season = SEASONS.includes(s.season) ? s.season : 'summer';
  const motif = MOTIFS.includes(s.motif) ? s.motif : 'hills';
  const [far, near] = RIDGES[motif];
  const night = season === 'winter' || season === 'autumn';
  const count = season === 'summer' ? 10 : 16;
  const bits = Array.from({ length: count }, (_, i) => {
    const x = Math.round(rand(i + 1) * 100);
    const delay = (rand(i + 31) * -14).toFixed(2);
    const dur = (9 + rand(i + 61) * 9).toFixed(2);
    const size = (season === 'winter' ? 3 : 6) + Math.round(rand(i + 91) * 5);
    return html`<span class="hs-bit" style="--x:${x}%;--d:${delay}s;--t:${dur}s;--z:${size}px"></span>`;
  });
  return html`<div class="hero-scene hs-${season} hs-${motif}" aria-hidden="true" data-season="${season}" data-motif="${motif}">
    <span class="hs-sky"></span>
    <span class="hs-orb ${night ? 'is-moon' : 'is-sun'}"></span>
    <svg class="hs-far" viewBox="0 0 1200 200" preserveAspectRatio="none" focusable="false"><path d="${far}"/></svg>
    <svg class="hs-near ${motif === 'sea' ? 'is-wave' : ''}" viewBox="0 0 ${motif === 'sea' ? 1500 : 1200} 200" preserveAspectRatio="none" focusable="false"><path d="${near}"/></svg>
    <span class="hs-bits">${bits}</span>
    <span class="hs-shade"></span>
  </div>`;
}
