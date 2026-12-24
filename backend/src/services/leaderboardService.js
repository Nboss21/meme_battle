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
    /**
     * Returns { data, cacheStatus, ttl } for the active meme.
     *   HIT    - served from Redis; ttl is the real remaining time
     *   MISS   - read from SQLite and stored in Redis
     *   BYPASS - Redis is not configured or failed; read from SQLite, nothing stored
     */
    async getCurrent() {
      const meme = memeService.getCurrent();
      if (!meme) return { data: [], cacheStatus: 'BYPASS', ttl: 0 };
      if (!cache) return { data: ranked.all(meme.id), cacheStatus: 'BYPASS', ttl: 0 };

      const key = leaderboardKey(meme.id);
      try {
        const hit = await cache.get(key);
        if (hit) return { data: JSON.parse(hit.value), cacheStatus: 'HIT', ttl: hit.ttl };
      } catch {
        return { data: ranked.all(meme.id), cacheStatus: 'BYPASS', ttl: 0 };
      }

      const data = ranked.all(meme.id);
      try {
        await cache.set(key, JSON.stringify(data), LEADERBOARD_TTL_SECONDS);
        return { data, cacheStatus: 'MISS', ttl: LEADERBOARD_TTL_SECONDS };
      } catch {
        return { data, cacheStatus: 'BYPASS', ttl: 0 };
      }
    },

    /** Called after every write so votes and deletions show at once. */
    async invalidate(memeId) {
      try {
        await cache?.del(leaderboardKey(memeId));
      } catch {
        // The write already succeeded. A stale entry expires within the TTL.
      }
    },
  };
}
