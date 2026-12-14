// Postgres access (ADR-0007): Neon/any Postgres when DATABASE_URL is set (production, Vercel), otherwise PGlite — an
// embedded Postgres (WASM) stored in var/pglite (local dev) or in memory (tests). One SQL dialect everywhere.
//
// API (all async):  db.get(sql, ...params) → first row | undefined
//                   db.all(sql, ...params) → rows
//                   db.run(sql, ...params) → { changes }
//                   db.exec(sql)           → runs a multi-statement script (migrations)
//                   db.tx(async () => …)   → transaction; nested calls become savepoints
// SQL keeps `?` placeholders (converted to $1…$n here). Inside db.tx every db.* call made in the same async flow is
// routed to the transaction's connection (AsyncLocalStorage), so route code only needs `await`.
// Booleans are sent as 1/0 (boolean-ish columns are INTEGER), undefined as NULL; BIGINT (COUNT, SUM of ints, ids)
// comes back as Number; BYTEA comes back as Buffer.
// Migrations: server/db/migrations/NNN_name.sql (Postgres), applied in order, tracked in schema_migrations.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { AsyncLocalStorage } = require('node:async_hooks');

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const ROOT = path.resolve(__dirname, '..', '..');

/** Convert `?` placeholders to $1…$n, skipping quoted strings, quoted identifiers and comments. */
function toPg(sql) {
  let out = ''; let n = 0;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (c === "'" || c === '"') {
      const j = sql.indexOf(c, i + 1);
      const end = j === -1 ? sql.length : j;
      out += sql.slice(i, end + 1); i = end;
    } else if (c === '-' && sql[i + 1] === '-') {
      const j = sql.indexOf('\n', i);
      const end = j === -1 ? sql.length : j;
      out += sql.slice(i, end); i = end - 1;
    } else if (c === '?') { n += 1; out += `$${n}`; } else out += c;
  }
  return out;
}

const param = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);
function plainRow(row) {
  if (!row) return row;
  const o = {};
  for (const [k, v] of Object.entries(row)) o[k] = v instanceof Uint8Array && !Buffer.isBuffer(v) ? Buffer.from(v) : v;
  return o;
}

// ---- drivers: { query(text, params) → { rows, count }, exec(text), transaction(fn(conn)), close() } -------------
async function postgresDriver(url, opts = {}) {
  const postgres = require('postgres');
  const sql = postgres(url, {
    prepare: false, // Neon's pooled endpoint (PgBouncer, transaction mode) does not keep prepared statements
    max: Number(process.env.PG_POOL_MAX) || opts.max || 5,
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
    types: { bigint: { to: 20, from: [20], serialize: (x) => String(x), parse: (x) => Number(x) } },
  });
  const conn = (s) => ({
    query: async (text, params) => { const r = await s.unsafe(text, params); return { rows: Array.from(r), count: r.count }; },
    exec: (text) => s.unsafe(text),
  });
  return {
    kind: 'postgres',
    ...conn(sql),
    transaction: (fn) => sql.begin((tx) => fn(conn(tx))),
    close: () => sql.end({ timeout: 5 }),
  };
}

async function pgliteDriver(dataDir) {
  const { PGlite } = require('@electric-sql/pglite');
  if (dataDir && !dataDir.includes('://')) fs.mkdirSync(path.dirname(dataDir), { recursive: true });
  const pg = new PGlite(dataDir || undefined, { parsers: { 20: (v) => Number(v) } });
  await pg.waitReady;
  const conn = (c) => ({
    query: async (text, params) => { const r = await c.query(text, params); return { rows: r.rows, count: r.affectedRows || 0 }; },
    exec: (text) => c.exec(text),
  });
  return {
    kind: 'pglite',
    ...conn(pg),
    transaction: (fn) => pg.transaction((tx) => fn(conn(tx))),
    close: () => pg.close(),
  };
}

/**
 * open({ url, dir }) — url: Postgres connection string; dir: PGlite data dir (omit or ':memory:' for in-memory).
 * Defaults come from the environment: DATABASE_URL, else PGLITE_DIR, else var/pglite.
 */
async function open(opts = {}) {
  const url = opts.url !== undefined ? opts.url : process.env.DATABASE_URL;
  let driver;
  if (url) driver = await postgresDriver(url, opts);
  else {
    if (process.env.VERCEL && !process.env.ALLOW_PGLITE) {
      throw new Error('DATABASE_URL chưa được cấu hình. Trên Vercel: Settings → Environment Variables → thêm DATABASE_URL (tick Production), rồi deploy lại.');
    }
    const dir = opts.dir !== undefined ? opts.dir : process.env.PGLITE_DIR || path.join(ROOT, 'var', 'pglite');
    driver = await pgliteDriver(dir === ':memory:' ? null : dir);
  }
  return wrap(driver);
}

function wrap(driver) {
  const als = new AsyncLocalStorage(); // store: { conn, depth }
  const current = () => als.getStore()?.conn || driver;
  const q = async (sql, params) => {
    try { return await current().query(toPg(sql), params.map(param)); } catch (e) {
      e.message = `${e.message}\n  SQL: ${sql.replace(/\s+/g, ' ').slice(0, 300)}`;
      throw e;
    }
  };
  let spSeq = 0;
  return {
    kind: driver.kind,
    get: async (sql, ...p) => plainRow((await q(sql, p)).rows[0]),
    all: async (sql, ...p) => (await q(sql, p)).rows.map(plainRow),
    run: async (sql, ...p) => ({ changes: (await q(sql, p)).count }),
    exec: (sql) => current().exec(sql),
    /** Run fn inside a transaction; nested db.tx calls use savepoints on the same connection. */
    async tx(fn) {
      const store = als.getStore();
      if (!store) return driver.transaction((conn) => als.run({ conn, depth: 1 }, fn));
      const sp = `sp_${++spSeq}`;
      await store.conn.exec(`SAVEPOINT ${sp}`);
      try {
        const r = await fn();
        await store.conn.exec(`RELEASE SAVEPOINT ${sp}`);
        return r;
      } catch (e) {
        await store.conn.exec(`ROLLBACK TO SAVEPOINT ${sp}`);
        throw e;
      }
    },
    close: () => driver.close(),
  };
}

async function migrate(db, { log = () => {} } = {}) {
  await db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const done = new Set((await db.all('SELECT name FROM schema_migrations')).map((r) => r.name));
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  const applied = [];
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, f), 'utf8');
    await db.tx(async () => {
      await db.exec(sql);
      await db.run('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', f, new Date().toISOString());
    });
    applied.push(f);
    log(`migrated ${f}`);
  }
  return applied;
}

module.exports = { open, migrate, toPg };
