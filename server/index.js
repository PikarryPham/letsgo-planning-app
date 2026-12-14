// Entry point for a long-running server: `npm start` (or `node server/index.js`). Applies pending migrations, then serves.
// Database: DATABASE_URL (Postgres/Neon) or, when unset, PGlite in PGLITE_DIR (default var/pglite). See ADR-0007.
// On Vercel the entry point is api/index.js instead (migrations run at build time).
'use strict';
const http = require('node:http');
const { open, migrate } = require('./db');
const { createApp, defaultConfig } = require('./app');

async function main() {
  const config = defaultConfig();
  const db = await open();
  await migrate(db, { log: (m) => console.log(`[db] ${m}`) });
  const server = http.createServer(createApp({ db, config }));
  server.requestTimeout = 30e3;
  server.listen(config.port, config.host, () => {
    console.log(`[travel-plan] http://${config.host}:${config.port}/app/  (db: ${db.kind === 'postgres' ? 'Postgres (DATABASE_URL)' : `PGlite ${process.env.PGLITE_DIR || 'var/pglite'}`})`);
  });
  const stop = () => { server.close(() => { db.close().finally(() => process.exit(0)); }); setTimeout(() => process.exit(0), 3000).unref(); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((e) => { console.error('[travel-plan] failed to start:', e.message); process.exit(1); });
