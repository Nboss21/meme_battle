import { memeIdSchema } from '../validators/memeValidator.js';
import { validate } from '../validators/validate.js';

function send(res, { data, cacheStatus, ttl }) {
  res.set({ 'X-Cache': cacheStatus, 'X-Cache-TTL': String(ttl), 'Cache-Control': 'no-store' });
  res.json({ data });
}

export function createLeaderboardController({ leaderboardService }) {
  return {
    async current(req, res) {
      send(res, await leaderboardService.getCurrent());
    },
    async forMeme(req, res) {
      send(res, await leaderboardService.getForMeme(validate(memeIdSchema, req.params.id)));
    },
  };
}
