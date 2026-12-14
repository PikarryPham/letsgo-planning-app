#!/usr/bin/env node
// One-off import of data from the old SQLite database (var/travel.db, before ADR-0007) into Postgres.
//   node scripts/import-sqlite.js [path/to/travel.db] [--force]
// Target: DATABASE_URL (e.g. Neon) when set, else the local PGlite (PGLITE_DIR, default var/pglite).
// - applies migrations on the target first;
// - refuses to run when the target already has users (pass --force to import anyway; ids must not collide);
// - copies every table in foreign-key order inside ONE transaction (all or nothing), keeping ids;
// - skips sessions and idempotency keys (everyone signs in again);
// - resets the identity sequence of changes.id.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { open, migrate } = require('../server/db');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const force = args.includes('--force');
const src = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(ROOT, 'var', 'travel.db'));

// parents before children (see REFERENCES in server/db/migrations)
const ORDER = ['users', 'trips', 'trip_people', 'trip_members', 'trip_invites', 'fx_rates', 'changes', 'trip_versions',
  'days', 'items', 'stay_sections', 'stay_options', 'feedback', 'stay_picks', 'checklist_items', 'packing_items',
  'purchase_groups', 'purchases', 'expenses', 'expense_shares', 'receipts', 'settlements'];
const SKIP = new Set(['sessions', 'idempotency_keys', 'schema_migrations', 'sqlite_sequence']);

async function main() {
  if (!fs.existsSync(src)) throw new Error(`SQLite file not found: ${src}`);
  const lite = new DatabaseSync(src, { readOnly: true });
  const srcTables = new Set(lite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name));
  const db = await open();
  console.log(`source: ${src}\ntarget: ${db.kind === 'postgres' ? 'Postgres (DATABASE_URL)' : `PGlite ${process.env.PGLITE_DIR || 'var/pglite'}`}`);
  try {
    await migrate(db, { log: (m) => console.log(m) });
    const users = (await db.get('SELECT COUNT(*) AS n FROM users')).n;
    if (users > 0 && !force) throw new Error(`target already has ${users} user(s); re-run with --force to import anyway`);
    const unknown = [...srcTables].filter((t) => !ORDER.includes(t) && !SKIP.has(t));
    if (unknown.length) console.warn(`skipping unknown tables: ${unknown.join(', ')}`);
    await db.tx(async () => {
      for (const table of ORDER) {
        if (!srcTables.has(table)) continue;
        const target = new Set((await db.all('SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ?', table)).map((c) => c.column_name));
        let rows = lite.prepare(`SELECT * FROM ${table}`).all(); // lint-allow-sql (fixed table list)
        if (table === 'items') rows = sortParentsFirst(rows);
        if (!rows.length) { console.log(`${table.padEnd(16)} 0`); continue; }
        const cols = Object.keys(rows[0]).filter((c) => target.has(c));
        const sql = `INSERT INTO ${table} (${cols.join(', ')}) OVERRIDING SYSTEM VALUE VALUES (${cols.map(() => '?').join(', ')})`; // lint-allow-sql
        for (const r of rows) await db.run(sql, ...cols.map((c) => (r[c] instanceof Uint8Array ? Buffer.from(r[c]) : r[c])));
        console.log(`${table.padEnd(16)} ${rows.length}`);
      }
      await db.run("SELECT setval(pg_get_serial_sequence('changes', 'id'), COALESCE((SELECT MAX(id) FROM changes), 0) + 1, false)");
    });
    console.log('import done — users must sign in again (sessions are not copied)');
  } finally {
    lite.close();
    await db.close();
  }
}

function sortParentsFirst(rows) {
  const out = []; const done = new Set(); let pending = rows;
  while (pending.length) {
    const next = [];
    for (const r of pending) if (!r.parent_id || done.has(r.parent_id)) { out.push(r); done.add(r.id); } else next.push(r);
    if (next.length === pending.length) { out.push(...next); break; } // dangling parents: let the FK report it
    pending = next;
  }
  return out;
}

main().catch((e) => { console.error(`import failed: ${e.message}`); process.exit(1); });
