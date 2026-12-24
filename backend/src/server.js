import { createApp } from './app.js';
import { createCache } from './config/cache.js';
import { openDatabase, seedDatabase } from './config/database.js';
import { env } from './config/env.js';
import { authenticate } from './middleware/authenticate.js';

const db = openDatabase(env.databasePath);
seedDatabase(db);
const cache = createCache(env.redisUrl);

const app = createApp({
  db,
  cache,
  authenticate,
  frontendOrigin: env.frontendOrigin,
  adminSub: env.adminSub,
  nameClaim: env.nameClaim,
});

const server = app.listen(env.port, (err) => {
  if (err) {
    console.error(`Could not start: ${err.message}`);
    process.exit(1);
  }
  console.log(`Meme Battle API: http://localhost:${env.port}/api`);
  if (!env.adminSub) console.warn('ADMIN_SUB is not set: nobody has admin access');
});

function shutdown() {
  server.close(() => {
    cache?.close();
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
