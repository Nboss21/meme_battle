import 'dotenv/config';

const rawDomain = process.env.AUTH0_DOMAIN?.trim();
const rawIssuer = process.env.AUTH0_ISSUER_BASE_URL?.trim();
const auth0IssuerBaseUrl =
  rawIssuer || (rawDomain ? (rawDomain.startsWith('http') ? rawDomain : `https://${rawDomain}`) : '');

export const env = {
  port: Number(process.env.PORT) || 3000,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  databasePath: process.env.DATABASE_PATH || './data/meme-battle.db',
  adminSub: process.env.ADMIN_SUB || '',
  nameClaim: process.env.AUTH_NAME_CLAIM || 'name',
  redisUrl: process.env.REDIS_URL || '',
  auth0IssuerBaseUrl,
  auth0Audience: process.env.AUTH0_AUDIENCE?.trim() || '',
};
