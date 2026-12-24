import { Router } from 'express';
import { requireAdmin } from '../middleware/adminMiddleware.js';

export function createAdminRoutes({
  captionController,
  memeController,
  requireAuth,
  optionalImageUpload,
}) {
  const router = Router();
  router.use(requireAuth, requireAdmin); // covers every route added below
  router.delete('/captions/:id', captionController.remove);
  router.post('/memes', optionalImageUpload, memeController.createDirect);
  router.patch('/memes/:id', memeController.updateMeme);
  router.delete('/memes/:id', memeController.removeMeme);
  router.get('/submissions', memeController.listSubmissions);
  router.post('/submissions/:id/approve', memeController.approve);
  router.post('/submissions/:id/reject', memeController.reject);
  router.get('/reports', captionController.listReports);
  router.post('/reports/:id/resolve', captionController.resolveReport);
  return router;
}
