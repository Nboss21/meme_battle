import express, { Router } from 'express';

export function createMemeRoutes({ memeController, captionController, leaderboardController, requireAuth }) {
  const router = Router();
  router.get('/', memeController.list);
  // requireAuth runs before the parser, so strangers cannot make us read large bodies.
  router.post('/', requireAuth, express.json({ limit: '5mb' }), memeController.create);

  // Fixed paths go before /:id.
  router.get('/current', memeController.current);
  router.get('/mine', requireAuth, memeController.mine);

  router.get('/:id', memeController.get);
  router.get('/:id/captions', captionController.listForMeme);
  router.get('/:id/leaderboard', leaderboardController.forMeme);
  router.get('/:id/viewer', requireAuth, captionController.viewerState);
  return router;
}
