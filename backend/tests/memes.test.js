import { beforeEach, describe, expect, it } from 'vitest';
import { createCache } from '../src/config/cache.js';
import { ADMIN, setup } from './helpers.js';

const PNG = Buffer.from('\x89PNG\r\n\x1a\nrest of the file', 'latin1').toString('base64');

let t;
let submit;
let as;
let review;

function use(options) {
  t = setup(options);
  submit = (sub, body = {}) =>
    t.write('post', '/api/memes', sub).send({ title: 'My meme', imageBase64: PNG, ...body });
  as = (sub, url) => t.get(url).set('Authorization', `Bearer ${sub}`);
  review = (sub, id, action) => t.write('post', `/api/admin/memes/${id}/${action}`, sub);
}
beforeEach(() => use());

describe('submitting memes', () => {
  it('keeps a user submission private until it is approved', async () => {
    const res = await submit('ann');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 2, title: 'My meme', author: 'Name of ann', status: 'PENDING', publishedAt: null });

    expect((await t.get('/api/memes')).body.map((m) => m.id)).toEqual([1]);
    expect((await t.get('/api/memes/current')).body.id).toBe(1);
    for (const path of ['', '/captions', '/leaderboard']) {
      expect((await t.get(`/api/memes/2${path}`)).status).toBe(404);
    }
    expect((await t.caption('bob', 'too early', 2)).status).toBe(404);
  });

  it('publishes an admin meme at once', async () => {
    expect((await submit(ADMIN)).body).toMatchObject({ status: 'APPROVED', author: `Name of ${ADMIN}` });
    expect((await t.get('/api/memes/current')).body.id).toBe(2);
  });

  it('ignores a status, role or submitter sent in the body', async () => {
    const res = await submit('ann', { status: 'APPROVED', role: 'ADMIN', submitted_by: ADMIN });
    expect(res.body).toMatchObject({ status: 'PENDING', author: 'Name of ann' });
  });

  it.each([
    ['an empty title', { title: '  ' }],
    ['a long title', { title: 'a'.repeat(101) }],
    ['no image', { imageBase64: '' }],
    ['text that is not base64', { imageBase64: '<svg>' }],
    ['an SVG file', { imageBase64: Buffer.from('<svg onload="alert(1)"/>').toString('base64') }],
    ['an image over 3 MB', { imageBase64: 'A'.repeat(4 * 1024 * 1024 + 4) }],
  ])('rejects %s', async (_label, body) => {
    expect((await submit('ann', body)).status).toBe(400);
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM images').get().n).toBe(0);
  });

  it('limits how many memes one user can have waiting', async () => {
    for (let i = 0; i < 5; i += 1) expect((await submit('ann')).status).toBe(201);
    expect((await submit('ann')).body.error.code).toBe('TOO_MANY_PENDING');
    expect((await submit('bob')).status).toBe(201);
  });

  it('serves the uploaded image with its real type', async () => {
    const { image_url: url } = (await submit('ann')).body;
    const res = await t.get(url);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.body.toString('base64')).toBe(PNG);
    expect((await t.get('/api/images/unknown')).status).toBe(404);
  });

  it('shows users only their own submissions', async () => {
    await submit('ann');
    await submit('bob');
    const { body } = await as('ann', '/api/memes/mine');
    expect(body).toHaveLength(1);
    expect(body[0]).toMatchObject({ author: 'Name of ann', status: 'PENDING' });
  });
});

describe('reviewing memes', () => {
  beforeEach(() => submit('ann'));

  it('publishes an approved meme under the name of its submitter', async () => {
    const res = await review(ADMIN, 2, 'approve');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'APPROVED', author: 'Name of ann' });
    expect((await t.get('/api/memes')).body.map((m) => [m.id, m.author])).toEqual([[2, 'Name of ann'], [1, null]]);
    expect((await as('ann', '/api/memes/mine')).body[0].status).toBe('APPROVED');
  });

  it('keeps a rejected meme hidden and tells the submitter', async () => {
    expect((await review(ADMIN, 2, 'reject')).body.status).toBe('REJECTED');
    expect((await t.get('/api/memes/2')).status).toBe(404);
    expect((await as('ann', '/api/memes/mine')).body[0].status).toBe('REJECTED');
  });

  it('allows one decision only', async () => {
    await review(ADMIN, 2, 'approve');
    expect((await review(ADMIN, 2, 'reject')).status).toBe(409);
    expect((await t.get('/api/memes/2')).status).toBe(200);
    expect((await review(ADMIN, 99, 'approve')).status).toBe(404);
  });

  it('lists memes by status for the admin', async () => {
    const ids = async (query) => (await as(ADMIN, `/api/admin/memes${query}`)).body.map((m) => m.id);
    expect(await ids('')).toEqual([2]);
    expect(await ids('?status=APPROVED')).toEqual([1]);
    expect((await as(ADMIN, '/api/admin/memes?status=x')).status).toBe(400);
  });

  it('is closed to visitors and regular users', async () => {
    expect((await t.get('/api/admin/memes')).status).toBe(401);
    expect((await as('ann', '/api/admin/memes')).status).toBe(403);
    expect((await review('ann', 2, 'approve')).status).toBe(403);
    expect((await submit(undefined)).status).toBe(401);
    expect((await t.get('/api/memes/mine')).status).toBe(401);
    expect((await t.get('/api/memes/1/viewer')).status).toBe(401);
  });

  it('refreshes the cached current meme when one is published', async () => {
    const store = new Map();
    const upstashClient = {
      pipeline: () => {
        const keys = [];
        const chain = { get: (k) => (keys.push(k), chain), ttl: () => chain, exec: async () => [store.get(keys[0]) ?? null, 60] };
        return chain;
      },
      set: async (k, v) => store.set(k, v),
      del: async (k) => store.delete(k),
    };
    use({ cache: createCache({ upstashClient }) });
    await t.get('/api/memes/current');
    expect((await t.get('/api/memes/current')).headers['x-cache']).toBe('HIT');
    await submit('ann');
    await review(ADMIN, 2, 'approve');
    expect((await t.get('/api/memes/current')).body.id).toBe(2);
  });
});

describe('one competition per meme', () => {
  beforeEach(async () => {
    await submit(ADMIN);
    await t.caption('ann', 'on one', 1); // caption 1
    await t.caption('ann', 'on two', 2); // caption 2
    await t.caption('bob', 'also on two', 2); // caption 3
    await t.vote('cat', 3);
  });

  it('keeps leaderboards and caption lists separate', async () => {
    const board = async (url) => (await t.get(url)).body.data.map((e) => [e.rank, e.captionId, e.author, e.votes]);
    expect(await board('/api/memes/1/leaderboard')).toEqual([[1, 1, 'Name of ann', 0]]);
    expect(await board('/api/memes/2/leaderboard')).toEqual([[1, 3, 'Name of bob', 1], [2, 2, 'Name of ann', 0]]);
    expect(await board('/api/leaderboard')).toEqual(await board('/api/memes/2/leaderboard'));

    const { body } = await t.get('/api/memes/1/captions');
    expect(body).toEqual([
      { id: 1, memeId: 1, text: 'on one', author: 'Name of ann', votes: 0, createdAt: expect.any(String) },
    ]);
    expect((await t.get('/api/memes')).body.map((m) => [m.id, m.captionCount])).toEqual([[2, 2], [1, 1]]);
  });

  it('keeps the voting rules on every meme', async () => {
    expect((await t.vote('cat', 3)).status).toBe(409);
    expect((await t.vote('bob', 3)).status).toBe(403);
    expect((await t.vote('cat', 1)).status).toBe(201);
  });

  it('tells a user what they wrote and voted for, on that meme only', async () => {
    await t.vote('ann', 3);
    expect((await as('ann', '/api/memes/2/viewer')).body).toEqual({ ownCaptionIds: [2], votedCaptionIds: [3] });
    expect((await as('ann', '/api/memes/1/viewer')).body).toEqual({ ownCaptionIds: [1], votedCaptionIds: [] });
  });
});
