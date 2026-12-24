import Redis from 'ioredis';
import { createUpstashRedis } from '../lib/redis.js';

function createUpstashCache(client) {
  return {
    /** Resolves to { value, ttl } or null. Pipeline keeps value and TTL in one REST call. */
    async get(key) {
      const [value, ttl] = await client.pipeline().get(key).ttl(key).exec();
      if (value === null || value === undefined) return null;
      return {
        value: typeof value === 'string' ? value : JSON.stringify(value),
        ttl: Math.max(Number(ttl) || 0, 0),
      };
    },
    async set(key, value, ttlSeconds) {
      await client.set(key, value, { ex: ttlSeconds });
    },
    async del(key) {
      await client.del(key);
    },
    close() {
      // HTTP/REST client is stateless; no persistent socket to close.
    },
  };
}

function createIoredisCache(redisUrl) {
  const redis = new Redis(redisUrl, {
    enableOfflineQueue: false, // fail at once instead of hanging requests
    maxRetriesPerRequest: 1,
    commandTimeout: 500,
  });

  // Without a listener ioredis prints every retry. Log only when the state changes.
  let down = false;
  redis.on('error', (err) => {
    if (!down) console.warn(`Redis unavailable, caching bypassed: ${err.code || err.message}`);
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

/**
 * Creates the Redis cache adapter or returns null when no Redis backend is configured.
 * Supports:
 *   - Upstash REST ({ upstashUrl, upstashToken }) or injected Upstash client ({ upstashClient })
 *   - Standard Redis URL string or { redisUrl } via ioredis
 * All methods reject when Redis is unreachable; callers handle errors and fall back to SQLite.
 */
export function createCache(config) {
  if (!config) return null;

  if (typeof config === 'string') {
    return createIoredisCache(config);
  }

  if (config.upstashClient) {
    return createUpstashCache(config.upstashClient);
  }

  if (config.upstashUrl && config.upstashToken) {
    const client = createUpstashRedis({
      url: config.upstashUrl,
      token: config.upstashToken,
      automaticDeserialization: false,
    });
    return client ? createUpstashCache(client) : null;
  }

  if (config.redisUrl) {
    return createIoredisCache(config.redisUrl);
  }

  return null;
}

/**
 * Shared read-through helper for services: returns { data, cacheStatus, ttl }.
 * Always falls back to `load()` with BYPASS if cache is null or Redis fails.
 */
export async function readThroughCache({ cache, key, ttlSeconds, load }) {
  if (!cache) return { data: await load(), cacheStatus: 'BYPASS', ttl: 0 };

  try {
    const hit = await cache.get(key);
    if (hit) return { data: JSON.parse(hit.value), cacheStatus: 'HIT', ttl: hit.ttl };
  } catch {
    return { data: await load(), cacheStatus: 'BYPASS', ttl: 0 };
  }

  const data = await load();
  try {
    await cache.set(key, JSON.stringify(data), ttlSeconds);
    return { data, cacheStatus: 'MISS', ttl: ttlSeconds };
  } catch {
    return { data, cacheStatus: 'BYPASS', ttl: 0 };
  }
}

/** Best-effort cache invalidation helper; Redis errors never break writes. */
export async function invalidateCacheKey(cache, key) {
  try {
    await cache?.del(key);
  } catch {
    // Write already succeeded in SQLite; stale entry expires within TTL.
  }
}
