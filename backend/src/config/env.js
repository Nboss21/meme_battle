import 'dotenv/config';

const rawFrontendOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const frontendOrigins = rawFrontendOrigin
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const env = {
  port: Number(process.env.PORT) || 3000,
  frontendOrigin: frontendOrigins[0] || 'http://localhost:5173',
  frontendOrigins: frontendOrigins.length > 0 ? frontendOrigins : ['http://localhost:5173'],
  databaseUrl: process.env.DATABASE_URL || '',
  uploadsDir: process.env.UPLOADS_DIR || './data/uploads',
  s3Endpoint: process.env.AWS_ENDPOINT_URL_S3 || '',
  s3Region: process.env.AWS_REGION || 'us-east-2',
  s3AccessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
  s3SecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  s3Bucket: process.env.NEON_STORAGE_BUCKET || 'meme-images',
  adminSub: process.env.ADMIN_SUB || '',
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  jwtSecret: process.env.JWT_SECRET || '',
  nameClaim: process.env.AUTH_NAME_CLAIM || 'name',
  auth0IssuerBaseUrl: process.env.AUTH0_ISSUER_BASE_URL || '',
  auth0Audience: process.env.AUTH0_AUDIENCE || '',
  redisUrl: process.env.REDIS_URL || '',
  upstashRedisRestUrl: process.env.UPSTASH_REDIS_REST_URL || '',
  upstashRedisRestToken: process.env.UPSTASH_REDIS_REST_TOKEN || '',
  devAuthBypass: process.env.DEV_AUTH_BYPASS === 'true',
  devUserSub: process.env.DEV_USER_SUB || 'dev-user-1',
  devUserName: process.env.DEV_USER_NAME || 'Dev Player',
};
