import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { invalidateCacheKey } from './config/cache.js';
import { createAuthController } from './controllers/authController.js';
import { createCaptionController } from './controllers/captionController.js';
import { createLeaderboardController } from './controllers/leaderboardController.js';
import { createMemeController } from './controllers/memeController.js';
import { createEventHub } from './lib/events.js';
import { createImageStorage } from './lib/storage.js';
import { createOptionalAuth, createRequireAuth } from './middleware/authMiddleware.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import { createRateLimitMiddleware } from './middleware/rateLimitMiddleware.js';
import { createWriteGuard } from './middleware/requestSecurity.js';
import { createOptionalImageUpload } from './middleware/uploadMiddleware.js';
import { createAdminRoutes } from './routes/adminRoutes.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import { createCaptionRoutes } from './routes/captionRoutes.js';
import { createMemeRoutes } from './routes/memeRoutes.js';
import { updateProfileSchema } from './validators/authValidator.js';
import { validate } from './validators/validate.js';
import { CAPTIONS_LIST_KEY, createCaptionService } from './services/captionService.js';
import { createLeaderboardService } from './services/leaderboardService.js';
import { createMemeService } from './services/memeService.js';
import { createUserService } from './services/userService.js';

/**
 * Builds the app from its dependencies, so tests can supply their own.
 * `authenticate` is Member 3's middleware; `cache` is a cache object or null.
 */
export function createApp({
  db,
  authenticate,
  cache = null,
  rateLimiter = null,
  frontendOrigin,
  frontendOrigins = null,
  uploadsDir = './data/uploads',
  storage = null,
  adminSub = '',
  adminEmail = '',
  jwtSecret = '',
  nameClaim = 'name',
}) {
  const allowedOrigins = Array.isArray(frontendOrigins) && frontendOrigins.length > 0
    ? frontendOrigins
    : [frontendOrigin];

  const eventHub = createEventHub();
  const memeService = createMemeService({ db, cache });
  const leaderboardService = createLeaderboardService({ db, memeService, cache });
  const captionService = createCaptionService({
    db,
    memeService,
    leaderboardService,
    cache,
    onEvent: (evt) => eventHub.broadcast(evt),
  });
  const userService = createUserService({ db, adminSub, adminEmail, nameClaim });
  const authController = createAuthController({ userService, jwtSecret, nameClaim });

  const requireAuth = createRequireAuth({ authenticate, userService });
  const optionalAuth = createOptionalAuth({ authenticate, userService });
  const imageStorage = storage ?? createImageStorage({ uploadsDir });
  const optionalImageUpload = createOptionalImageUpload(imageStorage);

  const memeController = createMemeController({
    memeService,
    onMemeActivated: async (memeId) => {
      await Promise.all([
        leaderboardService.invalidate(memeId),
        invalidateCacheKey(cache, CAPTIONS_LIST_KEY),
      ]);
      eventHub.broadcast({ type: 'meme_changed', memeId });
    },
  });
  const captionController = createCaptionController({ captionService });
  const leaderboardController = createLeaderboardController({ leaderboardService });

  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Requested-With'],
      exposedHeaders: ['X-Cache', 'X-Cache-TTL'],
    }),
  );
  app.use('/uploads', express.static(path.resolve(uploadsDir)));
  app.use(createWriteGuard(allowedOrigins));
  app.use(createRateLimitMiddleware(rateLimiter));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', async (req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ok', database: 'ok' });
    } catch {
      res.status(503).json({ status: 'error', database: 'unreachable' });
    }
  });
  app.get('/api/events', (req, res) => eventHub.handler(req, res));
  app.use('/api/auth', createAuthRoutes({ authController }));
  app.get('/api/me', requireAuth, (req, res) => res.json(req.user));
  app.patch('/api/me', requireAuth, async (req, res) => {
    const patch = validate(updateProfileSchema, req.body);
    res.json(await userService.updateProfile(req.user.id, patch));
  });
  app.get('/api/me/stats', requireAuth, async (req, res) => {
    res.json(await userService.getStats(req.user.id));
  });
  app.use('/api/memes', createMemeRoutes({ memeController, requireAuth, optionalImageUpload }));
  app.use('/api/captions', createCaptionRoutes({ captionController, requireAuth, optionalAuth }));
  app.get('/api/leaderboard/global', optionalAuth, leaderboardController.getGlobal);
  app.get('/api/leaderboard', optionalAuth, leaderboardController.get);
  app.use(
    '/api/admin',
    createAdminRoutes({ captionController, memeController, requireAuth, optionalImageUpload }),
  );

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
