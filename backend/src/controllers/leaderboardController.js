import { memeIdSchema } from '../validators/memeValidator.js';
import { validate } from '../validators/validate.js';

export function createLeaderboardController({ leaderboardService }) {
  return {
    async get(req, res) {
      const memeId = req.query.memeId ? validate(memeIdSchema, req.query.memeId) : null;
      const { data, cacheStatus, ttl } = await leaderboardService.getCurrent(
        req.user?.id ?? null,
        memeId,
      );
      res.set({ 'X-Cache': cacheStatus, 'X-Cache-TTL': String(ttl), 'Cache-Control': 'no-store' });
      res.json({ data });
    },

    async getGlobal(req, res) {
      const { data, cacheStatus, ttl } = await leaderboardService.getGlobal(req.user?.id ?? null);
      res.set({ 'X-Cache': cacheStatus, 'X-Cache-TTL': String(ttl), 'Cache-Control': 'no-store' });
      res.json({ data });
    },
  };
}
