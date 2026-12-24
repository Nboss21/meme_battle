import Redis from 'ioredis';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCache } from '../src/config/cache.js';
import { ADMIN, setup } from './helpers.js';

const url = process.env.TEST_REDIS_URL;
const KEY = 'leaderboard:1';

const board = async (t) => {
  const res = await t.get('/api/leaderboard');
  return { status: res.status, cache: res.headers['x-cache'], ttl: Number(res.headers['x-cache-ttl']), data: res.body.data };
};

describe('without Redis', () => {
  it('reports BYPASS when Redis is not configured', async () => {
    expect(await board(setup())).toEqual({ status: 200, cache: 'BYPASS', ttl: 0, data: [] });
  });

  it('keeps reads and writes working when Redis is unreachable', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const cache = createCache('redis://127.0.0.1:1');
    const t = setup({ cache });
    expect((await t.caption('ann', 'still works')).status).toBe(201);
    const res = await board(t);
    expect(res).toMatchObject({ status: 200, cache: 'BYPASS', ttl: 0 });
    expect(res.data).toHaveLength(1);
    cache.close();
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
    await redis.del(KEY);
    t = setup({ cache });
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
