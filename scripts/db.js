#!/usr/bin/env node
// Database CLI.
//   node scripts/db.js migrate          apply pending migrations to DB_FILE (default var/travel.db)
//   node scripts/db.js seed             create 2 demo users + a demo trip (through the real API, so all rules apply)
//   node scripts/db.js reset --yes      delete the DB file, migrate, seed
//   node scripts/db.js status           list applied migrations and row counts
// The seed password comes from SEED_PASSWORD, or a random one is generated and printed once.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const http = require('node:http');
const { open, migrate } = require('../server/db');
const { createApp, defaultConfig } = require('../server/app');

const config = defaultConfig();
const cmd = process.argv[2] || 'status';

async function main() {
  if (cmd === 'reset') {
    if (!process.argv.includes('--yes')) { console.error('Refusing to delete the database without --yes'); process.exit(2); }
    for (const f of [config.dbFile, config.dbFile + '-wal', config.dbFile + '-shm']) if (fs.existsSync(f)) fs.rmSync(f);
    console.log(`deleted ${config.dbFile}`);
  }
  const db = open(config.dbFile);
  const applied = migrate(db, { log: (m) => console.log(m) });
  if (cmd === 'migrate') console.log(applied.length ? `applied ${applied.length} migration(s)` : 'up to date');
  if (cmd === 'status') {
    console.log('migrations:', db.all('SELECT name FROM schema_migrations ORDER BY name').map((r) => r.name).join(', '));
    for (const t of ['users', 'trips', 'trip_members', 'days', 'items', 'stay_options', 'expenses', 'checklist_items', 'purchases', 'changes']) {
      try { console.log(`${t.padEnd(16)} ${db.get(`SELECT COUNT(*) AS n FROM ${t}`).n}`); } catch { /* table missing */ }
    }
  }
  if (cmd === 'seed' || cmd === 'reset') await seed(db);
  db.close();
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
