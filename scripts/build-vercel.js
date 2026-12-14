#!/usr/bin/env node
// Vercel build (`npm run vercel-build`, see vercel.json):
//  1. applies pending migrations to Neon (DATABASE_URL) — a build without DATABASE_URL on Vercel fails loudly;
//  2. builds public/ (served as static files, before vercel.json rewrites):
//     - the legacy Japan deck (same allowlist as server/app.js);
//     - the app's browser assets web/{js,css,img} → public/app/. They MUST be static: files bundled into the function
//       are compiled from ES modules to CommonJS by Vercel (package.json has no "type": "module"), and the browser
//       then fails with "exports is not defined" (the app hangs on "Đang tải…").
// The app shell (/app, /app/<route> → web/index.html) and /api are served by the api/index.js function.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { open, migrate } = require('../server/db');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'public');
// keep in sync with LEGACY_FILES / LEGACY_DIRS / LEGACY_DENY in server/app.js
const FILES = ['index.html', 'home.html', 'styles.css', 'app.js'];
const DIRS = ['budget', 'data', 'assets'];
const DENY = new Set(['data/project_state.js']);
const APP_ASSET_DIRS = ['js', 'css', 'img']; // web/<dir> → public/app/<dir>; web/index.html stays with the function

function copyDir(src, dst, rel) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const r = `${rel}/${e.name}`;
    if (DENY.has(r)) continue;
    if (e.isDirectory()) copyDir(path.join(src, e.name), path.join(dst, e.name), r);
    else if (e.isFile()) fs.copyFileSync(path.join(src, e.name), path.join(dst, e.name));
  }
}

async function main() {
  if (process.env.DATABASE_URL) {
    const db = await open();
    try {
      const applied = await migrate(db, { log: (m) => console.log(`[build] ${m}`) });
      console.log(`[build] migrations: ${applied.length ? applied.length + ' applied' : 'up to date'}`);
    } finally { await db.close(); }
  } else if (process.env.VERCEL) {
    throw new Error('DATABASE_URL chưa được cấu hình. Vercel → Settings → Environment Variables → thêm DATABASE_URL (Production + Preview), rồi deploy lại.');
  } else {
    console.log('[build] no DATABASE_URL: skipping migrations (local build)');
  }
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of FILES) if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
  for (const d of DIRS) if (fs.existsSync(path.join(ROOT, d))) copyDir(path.join(ROOT, d), path.join(OUT, d), d);
  for (const d of APP_ASSET_DIRS) copyDir(path.join(ROOT, 'web', d), path.join(OUT, 'app', d), `app/${d}`);
  console.log(`[build] public/ ready (legacy deck: ${FILES.length} files + ${DIRS.join(', ')}; app assets: ${APP_ASSET_DIRS.map((d) => 'app/' + d).join(', ')})`);
}

main().catch((e) => { console.error(`[build] ${e.message}`); process.exit(1); });
