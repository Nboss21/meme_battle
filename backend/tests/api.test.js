import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { authenticate as defaultAuthenticate } from '../src/middleware/authenticate.js';
import { ADMIN, ORIGIN, setup } from './helpers.js';

let t;
beforeEach(() => {
  t = setup();
});

describe('public endpoints', () => {
  it('reports health', async () => {
    const res = await t.get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['x-content-type-options']).toBe('nosniff'); // helmet
  });

  it('returns the seeded meme', async () => {
    const res = await t.get('/api/memes/current');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 1, title: expect.any(String), image_url: expect.stringMatching(/^https:/), author: null,
    });
  });

  it('lists captions', async () => {
    expect((await t.get('/api/captions')).body).toEqual([]);
    await t.caption('ann', 'Hello');
    const res = await t.get('/api/captions');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 1, memeId: 1, text: 'Hello', author: 'Name of ann', votes: 0 }]);
  });

  it('returns 404 for unknown routes', async () => {
    expect((await t.get('/api/nope')).status).toBe(404);
  });
});

describe('creating captions', () => {
  it('returns 201 and trims the text', async () => {
    const res = await t.caption('ann', '  It works on my machine.  ');
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: 1, memeId: 1, text: 'It works on my machine.', author: 'Name of ann', votes: 0,
    });
  });

  it.each([['empty', ''], ['blank', '   '], ['151 characters', 'a'.repeat(151)], ['not a string', 5]])(
    'rejects %s text with 400',
    async (_label, text) => {
      expect((await t.caption('ann', text)).status).toBe(400);
      expect((await t.get('/api/captions')).body).toEqual([]);
    },
  );

  it('accepts exactly 150 characters', async () => {
    expect((await t.caption('ann', 'a'.repeat(150))).status).toBe(201);
  });

  it('returns 404 for an unknown meme and 400 for broken JSON', async () => {
    expect((await t.caption('ann', 'hi', 99)).status).toBe(404);
    const res = await t.write('post', '/api/captions', 'ann').type('json').send('{"memeId":');
    expect(res.status).toBe(400);
  });

  it('returns HTML as plain JSON text, never as a page', async () => {
    const html = '<script>alert(1)</script>';
    await t.caption('ann', html);
    const res = await t.get('/api/captions');
    expect(res.headers['content-type']).toMatch(/^application\/json/);
    expect(res.body[0].text).toBe(html);
  });

  it('ignores a user ID or role sent in the body', async () => {
    await t.write('post', '/api/captions', 'ann').send({ memeId: 1, text: 'x', userId: ADMIN, role: 'ADMIN' });
    expect(t.db.prepare('SELECT id, role FROM users').all()).toEqual([{ id: 'ann', role: 'USER' }]);
  });
});

describe('authentication', () => {
  it.each([
    ['get', '/api/me'],
    ['post', '/api/captions'],
    ['post', '/api/captions/1/vote'],
    ['delete', '/api/admin/captions/1'],
  ])('%s %s returns 401 without a user', async (method, url) => {
    expect((await t.write(method, url)).status).toBe(401);
  });

  it('returns identity, with ADMIN decided by ADMIN_SUB', async () => {
    const me = (sub) => t.get('/api/me').set('Authorization', `Bearer ${sub}`);
    expect((await me('ann')).body).toEqual({ id: 'ann', name: 'Name of ann', role: 'USER' });
    expect((await me(ADMIN)).body.role).toBe('ADMIN');
  });

  it('refuses everything while the real middleware is not installed', async () => {
    const { get } = setup({ authenticate: defaultAuthenticate });
    expect((await get('/api/me')).status).toBe(401);
    expect((await get('/api/me').set('Authorization', 'Bearer anything')).status).toBe(503);
  });
});

describe('voting', () => {
  beforeEach(async () => {
    await t.caption('ann', 'first');
    await t.caption('ann', 'second');
  });

  it('allows votes for different captions', async () => {
    const res = await t.vote('bob', 1);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 1, votes: 1 });
    expect((await t.vote('bob', 2)).status).toBe(201);
  });

  it('rejects a duplicate with 409', async () => {
    await t.vote('bob', 1);
    expect((await t.vote('bob', 1)).status).toBe(409);
  });

  it('counts only one of several simultaneous votes', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => t.vote('bob', 1)));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM votes').get().n).toBe(1);
  });

  it('rejects self-votes, unknown captions and bad ids', async () => {
    expect((await t.vote('ann', 1)).status).toBe(403);
    expect((await t.vote('bob', 99)).status).toBe(404);
    expect((await t.vote('bob', 'abc')).status).toBe(400);
  });
});

describe('leaderboard ranking', () => {
  it('sorts by votes, then by earliest submission', async () => {
    for (const text of ['one', 'two', 'three']) await t.caption('ann', text);
    // Make caption 2 the earliest, so the tie cannot be decided by id alone.
    t.db.prepare("UPDATE captions SET created_at = '2020-01-01T00:00:00.000Z' WHERE id = 2").run();
    await t.vote('bob', 3);
    const res = await t.get('/api/leaderboard');
    expect(res.body.data).toEqual([
      { rank: 1, captionId: 3, author: 'Name of ann', text: 'three', votes: 1 },
      { rank: 2, captionId: 2, author: 'Name of ann', text: 'two', votes: 0 },
      { rank: 3, captionId: 1, author: 'Name of ann', text: 'one', votes: 0 },
    ]);
  });
});

describe('admin deletion', () => {
  beforeEach(async () => {
    await t.caption('ann', 'bad caption');
    await t.vote('bob', 1);
  });

  it('lets the admin delete a caption together with its votes', async () => {
    expect((await t.remove(ADMIN, 1)).status).toBe(204);
    expect((await t.get('/api/captions')).body).toEqual([]);
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM votes').get().n).toBe(0);
    expect((await t.remove(ADMIN, 1)).status).toBe(404);
  });

  it('forbids regular users, including the author', async () => {
    expect((await t.remove('ann', 1)).status).toBe(403);
    expect((await t.get('/api/captions')).body).toHaveLength(1);
  });
});

describe('request security', () => {
  const post = () => request(t.app).post('/api/captions').set('Authorization', 'Bearer ann');
  const body = { memeId: 1, text: 'x' };

  it('requires the exact origin', async () => {
    const send = (req) => req.set('X-Requested-With', 'XMLHttpRequest').send(body);
    expect((await send(post())).status).toBe(403);
    expect((await send(post().set('Origin', `${ORIGIN}.evil.com`))).status).toBe(403);
  });

  it('requires the custom header', async () => {
    expect((await post().set('Origin', ORIGIN).send(body)).status).toBe(403);
  });

  it('accepts JSON bodies only', async () => {
    const res = await t.write('post', '/api/captions', 'ann').type('form').send(body);
    expect(res.status).toBe(415);
  });

  it('answers CORS preflight for the frontend only', async () => {
    const preflight = (origin) =>
      request(t.app).options('/api/captions').set('Origin', origin).set('Access-Control-Request-Method', 'POST');
    expect((await preflight(ORIGIN)).headers['access-control-allow-origin']).toBe(ORIGIN);
    expect((await preflight('http://evil.com')).headers['access-control-allow-origin']).toBeUndefined();
    const res = await t.get('/api/leaderboard').set('Origin', ORIGIN);
    expect(res.headers['access-control-expose-headers']).toBe('X-Cache,X-Cache-TTL');
  });
});
