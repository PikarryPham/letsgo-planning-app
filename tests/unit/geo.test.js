'use strict';
// Map math (web/js/shared/geo.js): web-mercator projection, fit, tiles, Google Maps link parsing.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { project, unproject, fitView, toScreen, tilesFor, tileUrl, zoomView, parseLatLng, pinsOf } = require('../../web/js/shared/geo.js');

const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);

test('project: world corners and centre; Tokyo falls in the known OSM tile 10/909/403', () => {
  assert.deepEqual(project(0, 0, 0), { x: 128, y: 128 });
  const ne = project(85.05112878, 180, 0);
  near(ne.x, 256, 1e-9, 'x at the date line');
  near(ne.y, 0, 1e-6, 'y at the mercator cut-off');
  const sw = project(-85.05112878, -180, 1);
  near(sw.x, 0, 1e-9, 'x');
  near(sw.y, 512, 1e-6, 'y');
  const tokyo = project(35.6895, 139.6917, 10);
  assert.equal(Math.floor(tokyo.x / 256), 909);
  assert.equal(Math.floor(tokyo.y / 256), 403);
  const back = unproject(tokyo.x, tokyo.y, 10);
  near(back.lat, 35.6895, 1e-9, 'lat round trip');
  near(back.lng, 139.6917, 1e-9, 'lng round trip');
});

test('fitView: none → null; one point → street zoom centred on it; two cities fit with padding', () => {
  assert.equal(fitView([], 400, 300), null);
  assert.equal(fitView([{ lat: null, lng: 3 }], 400, 300), null);
  const one = fitView([{ lat: 21.0285, lng: 105.8542 }], 400, 300);
  assert.equal(one.z, 15);
  const s = toScreen(one, 21.0285, 105.8542, 400, 300);
  near(s.left, 200, 1e-6, 'centred x');
  near(s.top, 150, 1e-6, 'centred y');

  const pts = [{ lat: 21.0285, lng: 105.8542 }, { lat: 10.7769, lng: 106.7009 }]; // Hà Nội, TP.HCM
  const v = fitView(pts, 400, 400, { pad: 32 });
  for (const p of pts) {
    const q = toScreen(v, p.lat, p.lng, 400, 400);
    assert.ok(q.left >= 32 && q.left <= 368 && q.top >= 32 && q.top <= 368, `inside the padded box at z${v.z}: ${JSON.stringify(q)}`);
  }
  const tighter = zoomView(v, 1);
  const outside = pts.map((p) => toScreen(tighter, p.lat, p.lng, 400, 400)).some((q) => q.top < 32 || q.top > 368);
  assert.ok(outside, 'one zoom level more would not fit: the highest fitting zoom was chosen');
});

test('tilesFor covers the box, wraps x, skips rows outside the world', () => {
  const t = tilesFor({ z: 1, cx: 256, cy: 256 }, 512, 512);
  assert.deepEqual(t.map((x) => [x.x, x.y, x.left, x.top]), [[0, 0, 0, 0], [1, 0, 256, 0], [0, 1, 0, 256], [1, 1, 256, 256]]);
  const wrap = tilesFor({ z: 1, cx: 0, cy: 128 }, 256, 256);
  assert.deepEqual(wrap.map((x) => [x.x, x.y]), [[1, 0], [0, 0]], 'west of x=0 wraps to the last column');
  const top = tilesFor({ z: 1, cx: 256, cy: 0 }, 256, 256);
  assert.ok(top.every((x) => x.y >= 0), 'no tile above the world');
  assert.equal(tileUrl({ z: 3, x: 6, y: 2 }), 'https://tile.openstreetmap.org/3/6/2.png');
});

test('parseLatLng: Google Maps / OSM links and plain pairs; junk and short links → null', () => {
  assert.deepEqual(parseLatLng('https://www.google.com/maps/place/Kiyomizu-dera/@34.9948561,135.7850463,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d34.9948562!4d135.7850464'),
    { lat: 34.9948562, lng: 135.7850464 }, 'the place pin (!3d!4d) wins over the camera (@)');
  assert.deepEqual(parseLatLng('https://www.google.com/maps/@35.0116,135.7681,15z'), { lat: 35.0116, lng: 135.7681 });
  assert.deepEqual(parseLatLng('https://maps.google.com/?q=35.0116,135.7681'), { lat: 35.0116, lng: 135.7681 });
  assert.deepEqual(parseLatLng('https://www.google.com/maps/search/?api=1&query=21.0285%2C105.8542'), { lat: 21.0285, lng: 105.8542 });
  assert.deepEqual(parseLatLng('https://www.openstreetmap.org/#map=16/21.0285/105.8542'), { lat: 21.0285, lng: 105.8542 });
  assert.deepEqual(parseLatLng(' 10.7769, 106.7009 '), { lat: 10.7769, lng: 106.7009 });
  assert.deepEqual(parseLatLng('-33.8568 151.2153'), { lat: -33.8568, lng: 151.2153 });
  for (const bad of ['', null, undefined, 'Hanoi', 'https://maps.app.goo.gl/AbCdEf', '91, 10', '10, 181', 'https://x.test/%E0%A4%A']) {
    assert.equal(parseLatLng(bad), null, String(bad));
  }
});

test('pinsOf numbers only the items with valid coordinates, in order', () => {
  const pins = pinsOf([{ id: 'a', lat: 1, lng: 2 }, { id: 'b', lat: null, lng: 2 }, { id: 'c', lat: '3.5', lng: '4' }, { id: 'd', lat: 95, lng: 0 }, { id: 'e' }]);
  assert.deepEqual(pins.map((p) => [p.n, p.item.id, p.lat, p.lng]), [[1, 'a', 1, 2], [2, 'c', 3.5, 4]]);
});
