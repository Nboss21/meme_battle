import 'dotenv/config';

const auth0Domain = process.env.AUTH0_DOMAIN?.trim();
const auth0IssuerBaseUrl =
  process.env.AUTH0_ISSUER_BASE_URL?.trim() ||
  (auth0Domain ? (auth0Domain.startsWith('http') ? auth0Domain : `https://${auth0Domain}`) : '');

export const env = {
  port: Number(process.env.PORT) || 3000,
  // Browsers send origins without a trailing slash, and the comparison is exact.
  frontendOrigin: (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').trim().replace(/\/+$/, ''),
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  databasePath: process.env.DATABASE_PATH || './data/meme-battle.db',
  adminSub: process.env.ADMIN_SUB || '',
  nameClaim: process.env.AUTH_NAME_CLAIM || 'name',
  auth0IssuerBaseUrl,
  auth0Audience: process.env.AUTH0_AUDIENCE?.trim() || '',
  redisUrl: process.env.REDIS_URL || '',
  upstashRedisRestUrl: process.env.UPSTASH_REDIS_REST_URL || '',
  upstashRedisRestToken: process.env.UPSTASH_REDIS_REST_TOKEN || '',
  devAuthBypass: process.env.DEV_AUTH_BYPASS === 'true',
  devUserSub: process.env.DEV_USER_SUB || 'dev-user-1',
  devUserName: process.env.DEV_USER_NAME || 'Dev Player',
};
