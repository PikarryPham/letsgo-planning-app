// Entry point: `npm start` (or `node server/index.js`). Applies pending migrations, then serves.
'use strict';
const http = require('node:http');
const { open, migrate } = require('./db');
const { createApp, defaultConfig } = require('./app');

const config = defaultConfig();
const db = open(config.dbFile);
migrate(db, { log: (m) => console.log(`[db] ${m}`) });
const server = http.createServer(createApp({ db, config }));
server.requestTimeout = 30e3;
server.listen(config.port, config.host, () => {
  console.log(`[travel-plan] http://${config.host}:${config.port}/app/  (db: ${config.dbFile})`);
});
const stop = () => { server.close(() => { db.close(); process.exit(0); }); setTimeout(() => process.exit(0), 3000).unref(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
