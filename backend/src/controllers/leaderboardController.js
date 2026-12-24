export function createLeaderboardController({ leaderboardService }) {
  return {
    async get(req, res) {
      const { data, cacheStatus, ttl } = await leaderboardService.getCurrent();
      res.set({ 'X-Cache': cacheStatus, 'X-Cache-TTL': String(ttl), 'Cache-Control': 'no-store' });
      res.json({ data });
    },
  };
}
