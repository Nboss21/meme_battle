import { createApp } from './app.js';
import { createCache } from './config/cache.js';
import { openDatabase, seedDatabase } from './config/database.js';
import { env } from './config/env.js';
import { createUpstashRedis } from './lib/redis.js';
import { authenticate } from './middleware/authenticate.js';
import { createRateLimiter } from './middleware/rateLimitMiddleware.js';
import { HttpError } from './utils/httpError.js';

const db = openDatabase(env.databasePath);
seedDatabase(db);

const cache = createCache({
  upstashUrl: env.upstashRedisRestUrl,
  upstashToken: env.upstashRedisRestToken,
  redisUrl: env.redisUrl,
});

const rateLimitRedis = createUpstashRedis({
  url: env.upstashRedisRestUrl,
  token: env.upstashRedisRestToken,
});
const rateLimiter = createRateLimiter({ redis: rateLimitRedis });

const DEV_PERSONAS = new Map([
  ['demo-player', 'Alex Player'],
]);

function createDevAuthenticate({ sub, name, nameClaim }) {
  return (req, _res, next) => {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer dev:([a-z0-9-]+)$/i);
    if (match) {
      const requested = match[1].toLowerCase();
      if (requested === 'guest') {
        return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
      }
      if (requested === sub) {
        req.auth = { payload: { sub, [nameClaim]: name } };
        return next();
      }
      const personaName = DEV_PERSONAS.get(requested);
      if (personaName) {
        req.auth = { payload: { sub: requested, [nameClaim]: personaName } };
        return next();
      }
    }
    req.auth = { payload: { sub, [nameClaim]: name } };
    next();
  };
}

const useDevAuth = env.devAuthBypass && process.env.NODE_ENV !== 'production';
const activeAuthenticate = useDevAuth
  ? createDevAuthenticate({
      sub: env.devUserSub,
      name: env.devUserName,
      nameClaim: env.nameClaim,
    })
  : authenticate;

const app = createApp({
  db,
  cache,
  rateLimiter,
  authenticate: activeAuthenticate,
  frontendOrigin: env.frontendOrigin,
  trustProxy: env.trustProxy,
  adminSub: env.adminSub,
  nameClaim: env.nameClaim,
});

const server = app.listen(env.port, (err) => {
  if (err) {
    console.error(`Could not start: ${err.message}`);
    process.exit(1);
  }
  console.log(`Meme Battle API: http://localhost:${env.port}/api`);
  if (useDevAuth) {
    console.warn(
      `WARNING: DEV_AUTH_BYPASS is enabled — requests run as "${env.devUserName}" (${env.devUserSub}). Do not use in production.`,
    );
  }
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
