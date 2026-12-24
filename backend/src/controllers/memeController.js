import { HttpError } from '../utils/httpError.js';

export function createMemeController({ memeService }) {
  return {
    async current(req, res) {
      const { data: meme, cacheStatus, ttl } = await memeService.getCurrentCached();
      if (!meme) throw new HttpError(404, 'MEME_NOT_FOUND', 'No active meme challenge');
      res.set({ 'X-Cache': cacheStatus, 'X-Cache-TTL': String(ttl), 'Cache-Control': 'no-store' });
      res.json(meme);
    },
  };
}
