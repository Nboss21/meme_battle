import { Router } from 'express';

export function createMemeRoutes({ memeController }) {
  const router = Router();
  router.get('/current', memeController.current);
  return router;
}
