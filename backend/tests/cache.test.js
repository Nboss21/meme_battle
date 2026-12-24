import Redis from 'ioredis';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCache } from '../src/config/cache.js';
import { ADMIN, setup } from './helpers.js';

const url = process.env.TEST_REDIS_URL;
const KEY = 'leaderboard:1';

const board = async (t) => {
  const res = await t.get('/api/leaderboard');
  return { status: res.status, cache: res.headers['x-cache'], ttl: Number(res.headers['x-cache-ttl']), data: res.body.data };
};

function createFakeUpstashClient() {
  const store = new Map();
  return {
    store,
    pipeline() {
      const ops = [];
      const chain = {
        get(key) {
          ops.push(() => (store.has(key) ? store.get(key).value : null));
          return chain;
        },
        ttl(key) {
          ops.push(() => (store.has(key) ? store.get(key).ttl : -2));
          return chain;
        },
        async exec() {
          return ops.map((fn) => fn());
        },
      };
      return chain;
    },
    async set(key, value, { ex }) {
      store.set(key, { value, ttl: ex });
      return 'OK';
    },
    async del(key) {
      return store.delete(key) ? 1 : 0;
    },
  };
}

describe('without Redis', () => {
  it('reports BYPASS when Redis is not configured', async () => {
    const t = await setup();
    try {
      expect(await board(t)).toEqual({ status: 200, cache: 'BYPASS', ttl: 0, data: [] });
    } finally {
      await t.cleanup();
    }
  });

  it('keeps reads and writes working when Redis is unreachable', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const cache = createCache('redis://127.0.0.1:1');
    const t = await setup({ cache });
    try {
      expect((await t.caption('ann', 'still works')).status).toBe(201);
      const res = await board(t);
      expect(res).toMatchObject({ status: 200, cache: 'BYPASS', ttl: 0 });
      expect(res.data).toHaveLength(1);
    } finally {
      await t.cleanup();
      cache.close();
    }
  });
});

describe('with Upstash REST cache adapter', () => {
  it('caches leaderboard, captions and active meme with MISS -> HIT -> invalidate -> MISS', async () => {
    const upstashClient = createFakeUpstashClient();
    const cache = createCache({ upstashClient });
    const t = await setup({ cache });
    try {
      await t.caption('ann', 'upstash cached');

      const meme1 = await t.get('/api/memes/current');
      expect(meme1.headers['x-cache']).toBe('MISS');
      const meme2 = await t.get('/api/memes/current');
      expect(meme2.headers['x-cache']).toBe('HIT');

      const caps1 = await t.get('/api/captions');
      expect(caps1.headers['x-cache']).toBe('MISS');
      const caps2 = await t.get('/api/captions');
      expect(caps2.headers['x-cache']).toBe('HIT');
      expect(caps2.body).toEqual(caps1.body);

      const miss = await board(t);
      expect(miss).toMatchObject({ cache: 'MISS', ttl: 30 });
      upstashClient.store.get(KEY).ttl = 14;
      const hit = await board(t);
      expect(hit).toMatchObject({ cache: 'HIT', ttl: 14, data: miss.data });

      await t.vote('bob', 1);
      expect((await board(t)).cache).toBe('MISS');
      expect((await t.get('/api/captions')).headers['x-cache']).toBe('MISS');
    } finally {
      await t.cleanup();
    }
  });

  it('fails open to BYPASS if Upstash REST rejects', async () => {
    const failingUpstash = {
      pipeline: () => ({
        get() { return this; },
        ttl() { return this; },
        async exec() { throw new Error('Upstash timeout'); },
      }),
      async set() { throw new Error('Upstash timeout'); },
      async del() { throw new Error('Upstash timeout'); },
    };
    const cache = createCache({ upstashClient: failingUpstash });
    const t = await setup({ cache });
    try {
      await t.caption('ann', 'still works');
      const res = await board(t);
      expect(res).toMatchObject({ status: 200, cache: 'BYPASS', ttl: 0 });
      expect(res.data).toHaveLength(1);
    } finally {
      await t.cleanup();
    }
  });

  it('enforces 429 rate limits and fails open on rate-limiter errors', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const blockingLimiter = {
      async limit() {
        return { success: false, limit: 20, remaining: 0, reset: Date.now() + 5000, pending: Promise.resolve() };
      },
    };
    const blocked = await setup({ rateLimiter: blockingLimiter });
    try {
      const res429 = await blocked.caption('ann', 'too fast');
      expect(res429.status).toBe(429);
      expect(res429.body.error.code).toBe('RATE_LIMITED');
      expect(res429.headers['x-ratelimit-remaining']).toBe('0');
    } finally {
      await blocked.cleanup();
    }

    const errorLimiter = {
      async limit() {
        throw new Error('Upstash unavailable');
      },
    };
    const failOpen = await setup({ rateLimiter: errorLimiter });
    try {
      expect((await failOpen.caption('ann', 'allowed on error')).status).toBe(201);
    } finally {
      await failOpen.cleanup();
    }
  });
});

// Deletes the key leaderboard:1, so point TEST_REDIS_URL at a disposable Redis.
describe.skipIf(!url)('with a real Redis', () => {
  let cache;
  let redis;
  let t;

  beforeAll(async () => {
    redis = new Redis(url);
    cache = createCache(url);
    await vi.waitFor(() => cache.get('connection-check'));
  });
  beforeEach(async () => {
    await redis.del(KEY, 'captions:all', 'meme:current');
    t = await setup({ cache });
  });
  afterEach(async () => {
    await t?.cleanup();
  });
  afterAll(() => {
    cache?.close();
    redis?.disconnect();
  });

  it('goes from MISS to HIT with the real remaining TTL', async () => {
    await t.caption('ann', 'cached');
    const miss = await board(t);
    expect(miss).toMatchObject({ cache: 'MISS', ttl: 30 });
    expect(await redis.ttl(KEY)).toBeGreaterThan(0);

    await redis.expire(KEY, 12);
    const hit = await board(t);
    expect(hit.cache).toBe('HIT');
    expect(hit.ttl).toBeGreaterThanOrEqual(11);
    expect(hit.ttl).toBeLessThanOrEqual(12);
    expect(hit.data).toEqual(miss.data);
  });

  it('misses again after a caption, a vote or a deletion', async () => {
    const actions = [() => t.caption('ann', 'x'), () => t.vote('bob', 1), () => t.remove(ADMIN, 1)];
    for (const action of actions) {
      await board(t);
      expect((await board(t)).cache).toBe('HIT');
      await action();
      expect((await board(t)).cache).toBe('MISS');
    }
    expect((await board(t)).data).toEqual([]);
  });
});
