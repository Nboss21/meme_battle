import { Router } from 'express';

export function createMemeRoutes({ memeController, requireAuth, optionalImageUpload }) {
  const router = Router();
  router.get('/', memeController.listAll);
  router.get('/current', memeController.current);
  router.post('/submissions', requireAuth, optionalImageUpload, memeController.submit);
  router.get('/submissions/mine', requireAuth, memeController.listMine);
  router.get('/:id', memeController.getById);
  return router;
}
