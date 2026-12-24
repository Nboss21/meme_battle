import { createApp } from './app.js';
import { createCache } from './config/cache.js';
import { initDatabase, openDatabase, seedDatabase } from './config/database.js';
import { env } from './config/env.js';
import { createUpstashRedis } from './lib/redis.js';
import { createAuthenticate } from './middleware/authenticate.js';
import { verifyLocalToken } from './lib/localAuth.js';
import { createImageStorage } from './lib/storage.js';
import { createRateLimiter } from './middleware/rateLimitMiddleware.js';
import { HttpError } from './utils/httpError.js';

const db = openDatabase(env.databaseUrl);
await initDatabase(db);
await seedDatabase(db);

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
const useAuth0 = Boolean(env.auth0IssuerBaseUrl && env.auth0Audience);
const devAuthenticate = useDevAuth
  ? createDevAuthenticate({
      sub: env.devUserSub,
      name: env.devUserName,
      nameClaim: env.nameClaim,
    })
  : null;
const auth0Authenticate = createAuthenticate({
  issuerBaseUrl: env.auth0IssuerBaseUrl,
  audience: env.auth0Audience,
});

function activeAuthenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';

  // 1. Local email/password HS256 JWT takes priority when valid.
  if (token && env.jwtSecret) {
    const localPayload = verifyLocalToken(token, env.jwtSecret);
    if (localPayload) {
      req.auth = { payload: localPayload };
      return next();
    }
  }

  // 2. Opt-in dev persona switcher (non-production only).
  if (devAuthenticate && (!token || token.startsWith('dev:'))) {
    return devAuthenticate(req, res, next);
  }

  // 3. Auth0 JWT validation (or strict 401/503 stub when not configured).
  return auth0Authenticate(req, res, next);
}

const storage = createImageStorage({
  uploadsDir: env.uploadsDir,
  endpoint: env.s3Endpoint,
  region: env.s3Region,
  accessKeyId: env.s3AccessKeyId,
  secretAccessKey: env.s3SecretAccessKey,
  bucket: env.s3Bucket,
});

const app = createApp({
  db,
  cache,
  rateLimiter,
  authenticate: activeAuthenticate,
  frontendOrigin: env.frontendOrigin,
  frontendOrigins: env.frontendOrigins,
  uploadsDir: env.uploadsDir,
  storage,
  adminSub: env.adminSub,
  adminEmail: env.adminEmail,
  jwtSecret: env.jwtSecret,
  nameClaim: env.nameClaim,
});

const server = app.listen(env.port, (err) => {
  if (err) {
    console.error(`Could not start: ${err.message}`);
    process.exit(1);
  }
  console.log(`Meme Battle API: http://localhost:${env.port}/api`);
  console.log(
    storage.mode === 'neon-s3'
      ? `Image storage: Neon Object Storage (bucket: ${storage.bucket})`
      : 'Image storage: local disk fallback (run `neon deploy` + `neon env pull` for Neon Object Storage)',
  );
  if (useDevAuth) {
    console.warn(
      `WARNING: DEV_AUTH_BYPASS is enabled — requests run as "${env.devUserName}" (${env.devUserSub}). Do not use in production.`,
    );
  } else if (useAuth0) {
    console.log(`Auth0 JWT validation enabled (${env.auth0IssuerBaseUrl})`);
  } else {
    console.warn('Auth0 is not configured: protected routes will return 401/503');
  }
  if (!env.adminSub) console.warn('ADMIN_SUB is not set: nobody has admin access');
});

function shutdown() {
  server.close(async () => {
    cache?.close();
    await db.end();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
