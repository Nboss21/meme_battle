import Redis from 'ioredis';

/**
 * Creates the cache used by the leaderboard, or null when no URL is configured.
 * All methods reject when Redis is unreachable; the leaderboard service handles that.
 */
export function createCache(redisUrl) {
  if (!redisUrl) return null;

  const redis = new Redis(redisUrl, {
    enableOfflineQueue: false, // fail at once instead of hanging requests
    maxRetriesPerRequest: 1,
    commandTimeout: 500,
  });

  // Without a listener ioredis prints every retry. Log only when the state changes.
  let down = false;
  redis.on('error', (err) => {
    if (!down) console.warn(`Redis unavailable, leaderboard is uncached: ${err.code || err.message}`);
    down = true;
  });
  redis.on('ready', () => {
    console.log('Redis connected');
    down = false;
  });

  return {
    /** Resolves to { value, ttl } or null. MULTI keeps the value and TTL consistent. */
    async get(key) {
      const [[getError, value], [ttlError, ttl]] = await redis.multi().get(key).ttl(key).exec();
      if (getError || ttlError) throw getError || ttlError;
      return value === null ? null : { value, ttl: Math.max(ttl, 0) };
    },
    async set(key, value, ttlSeconds) {
      await redis.set(key, value, 'EX', ttlSeconds);
    },
    async del(key) {
      await redis.del(key);
    },
    close() {
      redis.disconnect();
    },
  };
}
