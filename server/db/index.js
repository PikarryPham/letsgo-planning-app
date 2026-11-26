// SQLite access via the built-in node:sqlite (Node ≥ 22.13). Single file DB, WAL mode.
// Migrations: server/db/migrations/NNN_name.sql, applied in order, tracked in schema_migrations.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

function open(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  return wrap(db);
}

function wrap(db) {
  const cache = new Map();
  const stmt = (sql) => {
    let s = cache.get(sql);
    if (!s) { s = db.prepare(sql); cache.set(sql, s); }
    return s;
  };
  let depth = 0;
  const api = {
    raw: db,
    /** first row or undefined */
    get: (sql, ...p) => plain(stmt(sql).get(...nul(p))),
    all: (sql, ...p) => stmt(sql).all(...nul(p)).map(plain),
    run: (sql, ...p) => stmt(sql).run(...nul(p)),
    exec: (sql) => db.exec(sql),
    /** Run fn inside a transaction (re-entrant via savepoints). */
    tx(fn) {
      const sp = `sp${depth}`;
      db.exec(depth === 0 ? 'BEGIN IMMEDIATE' : `SAVEPOINT ${sp}`);
      depth += 1;
      try {
        const r = fn();
        depth -= 1;
        db.exec(depth === 0 ? 'COMMIT' : `RELEASE ${sp}`);
        return r;
      } catch (e) {
        depth -= 1;
        db.exec(depth === 0 ? 'ROLLBACK' : `ROLLBACK TO ${sp}; RELEASE ${sp}`);
        throw e;
      }
    },
    close: () => db.close(),
  };
  return api;
}

const plain = (row) => (row ? { ...row } : row);
// node:sqlite rejects undefined; treat it as NULL so optional fields can be passed straight through.
const nul = (p) => p.map((v) => (v === undefined ? null : v));

function migrate(db, { log = () => {} } = {}) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`);
  const done = new Set(db.all('SELECT name FROM schema_migrations').map((r) => r.name));
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  const applied = [];
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, f), 'utf8');
    db.tx(() => {
      db.exec(sql);
      db.run('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', f, new Date().toISOString());
    });
    applied.push(f);
    log(`migrated ${f}`);
  }
  return applied;
}

module.exports = { open, migrate };
