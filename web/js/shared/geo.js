// Map helpers for the Map page (web/js/views/map.js): our own web-mercator math over OSM raster tiles, and
// coordinates from a pasted Google Maps link. Pure functions, unit-tested in tests/unit/geo.test.js.
//
// World pixels at zoom z: the whole world is TILE * 2^z pixels wide; x grows east, y grows south.

export const TILE = 256;
export const MIN_ZOOM = 2;
export const MAX_ZOOM = 17;
export const MAX_LAT = 85.05112878;   // web-mercator cut-off
export const ATTRIBUTION = '© OpenStreetMap contributors';
export const ATTRIBUTION_URL = 'https://www.openstreetmap.org/copyright';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** { lat, lng } → world pixels { x, y } at zoom z. */
export function project(lat, lng, z) {
  const size = TILE * 2 ** z;
  const s = Math.sin((clamp(lat, -MAX_LAT, MAX_LAT) * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size,
  };
}

/** World pixels → { lat, lng } at zoom z (inverse of project). */
export function unproject(x, y, z) {
  const size = TILE * 2 ** z;
  const n = Math.PI - (2 * Math.PI * y) / size;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng: (x / size) * 360 - 180 };
}

export const validLatLng = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/**
 * The view that shows every point inside a width × height box with `pad` pixels free on each side:
 * the highest zoom (≤ maxZoom) where the points' extent fits, centred on the extent. → { z, cx, cy } (world px)
 * or null when there is no point. One point → maxZoom (clamped to 15, a street view).
 */
export function fitView(points, width, height, { pad = 32, maxZoom = 15, minZoom = MIN_ZOOM } = {}) {
  const pts = (points || []).filter((p) => p && validLatLng(p.lat, p.lng));
  if (!pts.length) return null;
  const w = Math.max(1, width - 2 * pad);
  const h = Math.max(1, height - 2 * pad);
  let z = maxZoom;
  for (; z > minZoom; z--) {
    const xy = pts.map((p) => project(p.lat, p.lng, z));
    const xs = xy.map((p) => p.x);
    const ys = xy.map((p) => p.y);
    if (Math.max(...xs) - Math.min(...xs) <= w && Math.max(...ys) - Math.min(...ys) <= h) break;
  }
  const xy = pts.map((p) => project(p.lat, p.lng, z));
  const xs = xy.map((p) => p.x);
  const ys = xy.map((p) => p.y);
  return { z, cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

/** Screen position (px from the box's top-left) of a point for a view { z, cx, cy } in a width × height box. */
export function toScreen(view, lat, lng, width, height) {
  const p = project(lat, lng, view.z);
  return { left: p.x - view.cx + width / 2, top: p.y - view.cy + height / 2 };
}

/**
 * Tiles covering a width × height box for view { z, cx, cy }: [{ z, x, y, left, top }], left/top in px from the box's
 * top-left. x wraps around the date line; rows outside the world (y < 0 or ≥ 2^z) are skipped.
 */
export function tilesFor(view, width, height) {
  const n = 2 ** view.z;
  const x0 = view.cx - width / 2;
  const y0 = view.cy - height / 2;
  const out = [];
  for (let ty = Math.floor(y0 / TILE); ty * TILE < y0 + height; ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(x0 / TILE); tx * TILE < x0 + width; tx++) {
      out.push({ z: view.z, x: ((tx % n) + n) % n, y: ty, left: Math.round(tx * TILE - x0), top: Math.round(ty * TILE - y0) });
    }
  }
  return out;
}

/** Standard OSM raster tile URL. */
export const tileUrl = (t) => `https://tile.openstreetmap.org/${t.z}/${t.x}/${t.y}.png`;

/** Zoom by `dz` keeping the centre in place. */
export function zoomView(view, dz) {
  const z = clamp(view.z + dz, MIN_ZOOM, MAX_ZOOM);
  const f = 2 ** (z - view.z);
  return { z, cx: view.cx * f, cy: view.cy * f };
}

const pair = (a, b) => {
  const lat = Number(a);
  const lng = Number(b);
  return validLatLng(lat, lng) ? { lat, lng } : null;
};
const NUM = '(-?\\d{1,3}(?:\\.\\d+)?)';

/**
 * Coordinates from text the user pastes: a Google Maps link (…/@lat,lng,15z · …!3dlat!4dlng · ?q=lat,lng ·
 * ?ll= · ?query= · ?destination=), an OSM link (#map=z/lat/lng · ?mlat=&mlon=) or a plain "lat, lng".
 * → { lat, lng } or null. Short links (maps.app.goo.gl) carry no coordinates → null.
 */
export function parseLatLng(text) {
  if (text === null || text === undefined) return null;
  let s = String(text).trim();
  if (!s) return null;
  try { s = decodeURIComponent(s); } catch { /* keep raw */ }
  let m = new RegExp(`!3d${NUM}!4d${NUM}`).exec(s);          // place pin (more precise than the camera @)
  if (m) return pair(m[1], m[2]);
  m = new RegExp(`@${NUM},${NUM}`).exec(s);
  if (m) return pair(m[1], m[2]);
  m = new RegExp(`[?&](?:q|ll|query|destination|center|sll)=(?:loc:)?${NUM},\\s*${NUM}`).exec(s);
  if (m) return pair(m[1], m[2]);
  m = new RegExp(`[?&]mlat=${NUM}&mlon=${NUM}`).exec(s);
  if (m) return pair(m[1], m[2]);
  m = new RegExp(`#map=\\d+/${NUM}/${NUM}`).exec(s);
  if (m) return pair(m[1], m[2]);
  m = new RegExp(`^${NUM}\\s*[,;\\s]\\s*${NUM}$`).exec(s);
  if (m) return pair(m[1], m[2]);
  return null;
}

/** Items with usable coordinates, numbered 1… in the given order: [{ n, item, lat, lng }]. */
export function pinsOf(items) {
  const out = [];
  for (const it of items || []) {
    if (!it || it.lat === null || it.lat === undefined || it.lng === null || it.lng === undefined) continue;
    const lat = Number(it.lat);
    const lng = Number(it.lng);
    if (validLatLng(lat, lng)) out.push({ n: out.length + 1, item: it, lat, lng });
  }
  return out;
}
