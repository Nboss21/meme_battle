import { Ratelimit } from '@upstash/ratelimit';
import { HttpError } from '../utils/httpError.js';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Creates an Upstash Ratelimit instance or null when no Upstash Redis client is configured.
 */
export function createRateLimiter({
  redis,
  requests = 20,
  window = '10 s',
  prefix = 'meme-battle:ratelimit',
} = {}) {
  if (!redis) return null;
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(requests, window),
    prefix,
    timeout: 1000,
  });
}

/**
 * Express middleware that rate-limits write operations using Upstash Ratelimit.
 * Fails open if Redis is unavailable so outages never block valid traffic.
 */
export function createRateLimitMiddleware(rateLimiter) {
  return async function rateLimitMiddleware(req, res, next) {
    if (!rateLimiter || !WRITE_METHODS.has(req.method)) return next();

    const identifier = req.auth?.payload?.sub || req.ip || 'anonymous';
    try {
      const { success, limit, remaining, reset, pending } = await rateLimiter.limit(identifier);
      pending?.catch(() => {});

      res.set({
        'X-RateLimit-Limit': String(limit),
        'X-RateLimit-Remaining': String(remaining),
        'X-RateLimit-Reset': String(reset),
      });

      if (!success) {
        const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
        res.set('Retry-After', String(retryAfter));
        return next(new HttpError(429, 'RATE_LIMITED', 'Too many requests. Please try again shortly.'));
      }
    } catch (err) {
      console.warn(`Rate limiter bypassed: ${err.message}`);
    }

    next();
  };
}
