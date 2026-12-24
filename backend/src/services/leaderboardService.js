import { invalidateCacheKey, readThroughCache } from '../config/cache.js';

export const LEADERBOARD_TTL_SECONDS = 30;
export const leaderboardKey = (memeId) => `leaderboard:${memeId}`;

export function createLeaderboardService({ db, memeService, cache }) {
  const ranked = db.prepare(`
    SELECT ROW_NUMBER() OVER (ORDER BY COUNT(v.user_id) DESC, c.created_at ASC, c.id ASC) AS rank,
           c.id AS captionId, u.name AS author, c.text, COUNT(v.user_id) AS votes
    FROM captions c
    JOIN users u ON u.id = c.user_id
    LEFT JOIN votes v ON v.caption_id = c.id
    WHERE c.meme_id = ?
    GROUP BY c.id
    ORDER BY rank
  `);

  return {
    /** The ranking of the active meme. */
    async getCurrent() {
      const meme = memeService.getCurrent();
      if (!meme) return { data: [], cacheStatus: 'BYPASS', ttl: 0 };
      return this.getForMeme(meme.id);
    },

    /**
     * Returns { data, cacheStatus, ttl } for one published meme.
     *   HIT    - served from Redis; ttl is the real remaining time
     *   MISS   - read from SQLite and stored in Redis
     *   BYPASS - Redis is not configured or failed; read from SQLite, nothing stored
     */
    async getForMeme(memeId) {
      memeService.getPublishedOrFail(memeId);
      return readThroughCache({
        cache,
        key: leaderboardKey(memeId),
        ttlSeconds: LEADERBOARD_TTL_SECONDS,
        load: () => ranked.all(memeId),
      });
    },

    /** Called after every write so votes and deletions show at once. */
    async invalidate(memeId) {
      await invalidateCacheKey(cache, leaderboardKey(memeId));
    },
  };
}
