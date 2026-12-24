import { Router } from 'express';
import { requireAdmin } from '../middleware/adminMiddleware.js';

export function createAdminRoutes({ captionController, memeController, requireAuth }) {
  const router = Router();
  router.use(requireAuth, requireAdmin); // covers every route added below
  router.delete('/captions/:id', captionController.remove);
  router.get('/memes', memeController.listByStatus);
  router.post('/memes/:id/approve', memeController.approve);
  router.post('/memes/:id/reject', memeController.reject);
  return router;
}
