import { Router } from 'express';
import { requireAdmin } from '../middleware/adminMiddleware.js';

export function createAdminRoutes({ captionController, requireAuth }) {
  const router = Router();
  router.use(requireAuth, requireAdmin); // covers every route added below
  router.delete('/captions/:id', captionController.remove);
  return router;
}
