#!/usr/bin/env node
// Database CLI (Postgres via DATABASE_URL, else PGlite in PGLITE_DIR — default var/pglite; see ADR-0007).
//   node scripts/db.js migrate          apply pending migrations (Vercel build runs this against Neon)
//   node scripts/db.js seed             create 2 demo users + a demo trip (through the real API, so all rules apply)
//   node scripts/db.js reset --yes      local PGlite only: delete the data dir, migrate, seed
//   node scripts/db.js status           list applied migrations and row counts
// The seed password comes from SEED_PASSWORD, or a random one is generated and printed once.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const http = require('node:http');
const { open, migrate } = require('../server/db');
const { createApp, defaultConfig, ROOT } = require('../server/app');

const config = defaultConfig();
const cmd = process.argv[2] || 'status';
const PGLITE_DIR = process.env.PGLITE_DIR || path.join(ROOT, 'var', 'pglite');

async function main() {
  if (cmd === 'reset') {
    if (!process.argv.includes('--yes')) { console.error('Refusing to delete the database without --yes'); process.exit(2); }
    if (process.env.DATABASE_URL) { console.error('reset only works on the local PGlite database (unset DATABASE_URL)'); process.exit(2); }
    if (fs.existsSync(PGLITE_DIR)) fs.rmSync(PGLITE_DIR, { recursive: true, force: true });
    console.log(`deleted ${PGLITE_DIR}`);
  }
  const db = await open();
  console.log(`database: ${db.kind === 'postgres' ? 'Postgres (DATABASE_URL)' : `PGlite ${PGLITE_DIR}`}`);
  try {
    const applied = await migrate(db, { log: (m) => console.log(m) });
    if (cmd === 'migrate') console.log(applied.length ? `applied ${applied.length} migration(s)` : 'up to date');
    if (cmd === 'status') {
      console.log('migrations:', (await db.all('SELECT name FROM schema_migrations ORDER BY name')).map((r) => r.name).join(', '));
      for (const t of ['users', 'trips', 'trip_members', 'days', 'items', 'stay_options', 'expenses', 'checklist_items', 'purchases', 'changes']) {
        try { console.log(`${t.padEnd(16)} ${(await db.get(`SELECT COUNT(*) AS n FROM ${t}`)).n}`); } catch { /* table missing */ } // lint-allow-sql
      }
    }
    if (cmd === 'seed' || cmd === 'reset') await seed(db);
  } finally {
    await db.close();
  }
}

async function seed(db) {
  const server = http.createServer(createApp({ db, config: { ...config, authRateLimit: 1000 } }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await require(path.join(__dirname, 'seed-demo.js')).run(base, process.env.SEED_PASSWORD || crypto.randomBytes(9).toString('base64url'));
  } finally {
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
