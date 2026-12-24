import { Redis } from '@upstash/redis';

/**
 * Creates an Upstash REST Redis client when url and token are configured, or null.
 * Pass `automaticDeserialization: false` when storing pre-serialized JSON cache strings.
 */
export function createUpstashRedis({
  url = process.env.UPSTASH_REDIS_REST_URL,
  token = process.env.UPSTASH_REDIS_REST_TOKEN,
  automaticDeserialization = true,
} = {}) {
  if (!url || !token) return null;
  return new Redis({ url, token, automaticDeserialization });
}

export const redis = createUpstashRedis();
