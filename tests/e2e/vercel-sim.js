#!/usr/bin/env node
// Local stand-in for the Vercel deployment, driven by vercel.json (ADR-0007): runs the build step, then serves
//   redirects → static files from outputDirectory (public/) → the api/index.js function (direct + rewrites).
// Used by `npm run test:e2e:vercel` (E2E_SERVER=tests/e2e/vercel-sim.js). Env: PORT, DATABASE_URL or PGLITE_DIR.
// Not a full Vercel emulator: only the features vercel.json uses (redirects, rewrites with :param / :param*, functions).
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const OUT = path.join(ROOT, cfg.outputDirectory || 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

// build step (migrations against DATABASE_URL + public/); PGlite has no build-time migration, so migrate it here
execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-vercel.js')], { stdio: 'inherit', env: process.env });
if (!process.env.DATABASE_URL) execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'db.js'), 'migrate'], { stdio: 'inherit', env: process.env });

const handler = require(path.join(ROOT, 'api', 'index.js'));
// Strict matching like Vercel (path-to-regexp, strict): "/app/:path*" matches "/app" and "/app/a/b" but NOT "/app/"
// (the slash belongs to the optional group), so a trailing-slash URL needs its own rule. ":name" = one segment.
const compile = (src) => new RegExp(`^${src.split(/(\/?:\w+\*?)/).map((t) => {
  const m = /^(\/?):(\w+)(\*?)$/.exec(t);
  if (!m) return t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  const [, slash, name, star] = m;
  if (star) return slash ? `(?:/(?<${name}>[^/]+(?:/[^/]+)*))?` : `(?<${name}>.*)`;
  return `${slash}(?<${name}>[^/]+)`;
}).join('')}$`);
const fill = (dest, groups) => dest.replace(/:(\w+)\*?/g, (_, k) => (groups && groups[k] !== undefined ? groups[k] : ''));
const redirects = (cfg.redirects || []).map((r) => ({ ...r, re: compile(r.source) }));
const rewrites = (cfg.rewrites || []).map((r) => ({ ...r, re: compile(r.source) }));

function staticFile(p) {
  let rel;
  try { rel = decodeURIComponent(p); } catch { return null; }
  const full = path.resolve(OUT, `.${rel}`);
  if (!full.startsWith(OUT)) return null;
  if (fs.existsSync(full) && fs.statSync(full).isFile()) return full;
  const idx = path.join(full, 'index.html');
  return fs.existsSync(idx) ? idx : null;
}

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://local');
  const p = u.pathname;
  for (const r of redirects) {
    const m = r.re.exec(p);
    if (m) { res.writeHead(r.permanent ? 308 : 307, { Location: fill(r.destination, m.groups) }); res.end(); return; }
  }
  const file = staticFile(p);
  if (file) { res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res); return; }
  if (p === '/api/index') { handler(req, res); return; }
  for (const r of rewrites) {
    const m = r.re.exec(p);
    if (!m) continue;
    const dest = new URL(fill(r.destination, m.groups), 'http://local');
    for (const [k, v] of u.searchParams) if (!dest.searchParams.has(k)) dest.searchParams.append(k, v); // Vercel merges the query
    req.url = dest.pathname + dest.search;
    handler(req, res);
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found');
}).listen(Number(process.env.PORT) || 3000, '127.0.0.1', () => console.log(`[vercel-sim] http://127.0.0.1:${process.env.PORT || 3000}/`));
