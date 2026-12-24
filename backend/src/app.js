import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createCaptionController } from './controllers/captionController.js';
import { createImageController } from './controllers/imageController.js';
import { createLeaderboardController } from './controllers/leaderboardController.js';
import { createMemeController } from './controllers/memeController.js';
import { createRequireAuth } from './middleware/authMiddleware.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import { createRateLimitMiddleware } from './middleware/rateLimitMiddleware.js';
import { createWriteGuard } from './middleware/requestSecurity.js';
import { createAdminRoutes } from './routes/adminRoutes.js';
import { createCaptionRoutes } from './routes/captionRoutes.js';
import { createMemeRoutes } from './routes/memeRoutes.js';
import { createCaptionService } from './services/captionService.js';
import { createImageService } from './services/imageService.js';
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
  trustProxy = 0,
  adminSub = '',
  nameClaim = 'name',
}) {
  const imageService = createImageService({ db });
  const memeService = createMemeService({ db, cache, imageService });
  const leaderboardService = createLeaderboardService({ db, memeService, cache });
  const captionService = createCaptionService({ db, memeService, leaderboardService, cache });
  const userService = createUserService({ db, adminSub, nameClaim });

  const requireAuth = createRequireAuth({ authenticate, userService });
  const imageController = createImageController({ imageService });
  const memeController = createMemeController({ memeService });
  const captionController = createCaptionController({ captionService });
  const leaderboardController = createLeaderboardController({ leaderboardService });

  const app = express();
  app.set('trust proxy', trustProxy);
  app.use(helmet());
  app.use(
    cors({
      origin: [frontendOrigin], // an array makes cors compare exactly
      credentials: true,
      methods: ['GET', 'POST', 'DELETE'],
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Requested-With'],
      exposedHeaders: ['X-Cache', 'X-Cache-TTL'],
    }),
  );
  app.use(createWriteGuard(frontendOrigin));
  app.use(createRateLimitMiddleware(rateLimiter));
  // Before the global parser: memes carry an image, so their route has its own size limit.
  app.use('/api/memes', createMemeRoutes({ memeController, captionController, leaderboardController, requireAuth }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.get('/api/me', requireAuth, (req, res) => res.json(req.user));
  app.use('/api/captions', createCaptionRoutes({ captionController, requireAuth }));
  app.get('/api/leaderboard', leaderboardController.current);
  app.get('/api/images/:id', imageController.get);
  app.use('/api/admin', createAdminRoutes({ captionController, memeController, requireAuth }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
