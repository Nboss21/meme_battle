import { Router } from 'express';

export function createCaptionRoutes({ captionController, requireAuth, optionalAuth }) {
  const router = Router();
  router.get('/', optionalAuth, captionController.list);
  router.post('/', requireAuth, captionController.create);
  router.delete('/:id', requireAuth, captionController.removeOwn);
  router.post('/:id/vote', requireAuth, captionController.vote);
  router.delete('/:id/vote', requireAuth, captionController.unvote);
  router.post('/:id/reactions', requireAuth, captionController.react);
  router.post('/:id/report', requireAuth, captionController.report);
  return router;
}
