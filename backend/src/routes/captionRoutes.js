import { Router } from 'express';

export function createCaptionRoutes({ captionController, requireAuth }) {
  const router = Router();
  router.get('/', captionController.list);
  router.post('/', requireAuth, captionController.create);
  router.post('/:id/vote', requireAuth, captionController.vote);
  return router;
}
