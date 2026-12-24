import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT) || 3000,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  databasePath: process.env.DATABASE_PATH || './data/meme-battle.db',
  adminSub: process.env.ADMIN_SUB || '',
  nameClaim: process.env.AUTH_NAME_CLAIM || 'name',
  redisUrl: process.env.REDIS_URL || '',
  upstashRedisRestUrl: process.env.UPSTASH_REDIS_REST_URL || '',
  upstashRedisRestToken: process.env.UPSTASH_REDIS_REST_TOKEN || '',
  devAuthBypass: process.env.DEV_AUTH_BYPASS === 'true',
  devUserSub: process.env.DEV_USER_SUB || 'dev-user-1',
  devUserName: process.env.DEV_USER_NAME || 'Dev Player',
};
