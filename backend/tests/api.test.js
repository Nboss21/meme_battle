import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { authenticate as defaultAuthenticate } from '../src/middleware/authenticate.js';
import { ADMIN, ORIGIN, setup } from './helpers.js';

let t;
beforeEach(async () => {
  t = await setup();
});
afterEach(async () => {
  await t?.cleanup();
});

describe('public endpoints', () => {
  it('reports health', async () => {
    const res = await t.get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'ok' });
    expect(res.headers['x-content-type-options']).toBe('nosniff'); // helmet
  });

  it('returns the seeded meme', async () => {
    const res = await t.get('/api/memes/current');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 1,
      title: expect.any(String),
      image_url: expect.stringMatching(/^https:/),
      closesAt: null,
      oneCaptionPerUser: false,
    });
  });

  it('lists captions', async () => {
    expect((await t.get('/api/captions')).body).toEqual([]);
    await t.caption('ann', 'Hello');
    const res = await t.get('/api/captions');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      {
        id: 1,
        memeId: 1,
        authorId: 'ann',
        text: 'Hello',
        author: 'Name of ann',
        authorAvatarColor: null,
        createdAt: expect.any(String),
        votes: 0,
        isOwner: false,
        viewerHasVoted: null,
        reactions: { laugh: 0, fire: 0, skull: 0 },
        myReactions: [],
      },
    ]);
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
      id: 1,
      memeId: 1,
      authorId: 'ann',
      text: 'It works on my machine.',
      author: 'Name of ann',
      authorAvatarColor: null,
      createdAt: expect.any(String),
      votes: 0,
      isOwner: true,
      viewerHasVoted: false,
      reactions: { laugh: 0, fire: 0, skull: 0 },
      myReactions: [],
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
    expect((await t.db.query('SELECT id, role FROM users')).rows).toEqual([{ id: 'ann', role: 'USER' }]);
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
    expect((await me('ann')).body).toEqual({
      id: 'ann',
      name: 'Name of ann',
      email: null,
      role: 'USER',
      avatarColor: null,
    });
    expect((await me(ADMIN)).body.role).toBe('ADMIN');
  });

  it('refuses everything while the real middleware is not installed', async () => {
    const stub = await setup({ authenticate: defaultAuthenticate });
    try {
      expect((await stub.get('/api/me')).status).toBe(401);
      expect((await stub.get('/api/me').set('Authorization', 'Bearer anything')).status).toBe(503);
    } finally {
      await stub.cleanup();
    }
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
    expect((await t.db.query('SELECT COUNT(*)::int AS n FROM votes')).rows[0].n).toBe(1);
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
    await t.db.query("UPDATE captions SET created_at = '2020-01-01T00:00:00.000Z' WHERE id = 2");
    await t.vote('bob', 3);
    const res = await t.get('/api/leaderboard');
    expect(res.body.data).toEqual([
      {
        rank: 1,
        captionId: 3,
        authorId: 'ann',
        author: 'Name of ann',
        authorAvatarColor: null,
        text: 'three',
        votes: 1,
        isOwner: false,
      },
      {
        rank: 2,
        captionId: 2,
        authorId: 'ann',
        author: 'Name of ann',
        authorAvatarColor: null,
        text: 'two',
        votes: 0,
        isOwner: false,
      },
      {
        rank: 3,
        captionId: 1,
        authorId: 'ann',
        author: 'Name of ann',
        authorAvatarColor: null,
        text: 'one',
        votes: 0,
        isOwner: false,
      },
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
    expect((await t.db.query('SELECT COUNT(*)::int AS n FROM votes')).rows[0].n).toBe(0);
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

describe('viewer ownership and vote state', () => {
  it('decorates isOwner and viewerHasVoted per viewer', async () => {
    await t.caption('ann', 'Ann caption');
    await t.caption('bob', 'Bob caption');
    await t.vote('bob', 1);

    const annCaps = await t.get('/api/captions').set('Authorization', 'Bearer ann');
    expect(annCaps.body.find((c) => c.id === 1)).toMatchObject({ isOwner: true, viewerHasVoted: false });
    expect(annCaps.body.find((c) => c.id === 2)).toMatchObject({ isOwner: false, viewerHasVoted: false });

    const bobCaps = await t.get('/api/captions').set('Authorization', 'Bearer bob');
    expect(bobCaps.body.find((c) => c.id === 1)).toMatchObject({ isOwner: false, viewerHasVoted: true });
    expect(bobCaps.body.find((c) => c.id === 2)).toMatchObject({ isOwner: true, viewerHasVoted: false });

    const annBoard = await t.get('/api/leaderboard').set('Authorization', 'Bearer ann');
    expect(annBoard.body.data.find((e) => e.captionId === 1).isOwner).toBe(true);
    expect(annBoard.body.data.find((e) => e.captionId === 2).isOwner).toBe(false);
  });
});

describe('meme submissions and admin publishing', () => {
  it('lets a user submit a meme and admin approve it to become active', async () => {
    const submitRes = await t
      .write('post', '/api/memes/submissions', 'ann')
      .send({ title: 'Ship on Friday?', imageUrl: 'https://i.imgflip.com/26am.jpg' });
    expect(submitRes.status).toBe(201);
    expect(submitRes.body).toMatchObject({
      id: 1,
      title: 'Ship on Friday?',
      imageUrl: 'https://i.imgflip.com/26am.jpg',
      status: 'PENDING',
      submitterName: 'Name of ann',
    });

    const mine = await t.get('/api/memes/submissions/mine').set('Authorization', 'Bearer ann');
    expect(mine.status).toBe(200);
    expect(mine.body.data).toHaveLength(1);

    // Non-admin cannot view admin queue or approve
    expect((await t.get('/api/admin/submissions').set('Authorization', 'Bearer ann')).status).toBe(403);
    expect((await t.write('post', '/api/admin/submissions/1/approve', 'ann')).status).toBe(403);

    const queue = await t.get('/api/admin/submissions?status=PENDING').set('Authorization', `Bearer ${ADMIN}`);
    expect(queue.status).toBe(200);
    expect(queue.body.data).toHaveLength(1);

    const approveRes = await t.write('post', '/api/admin/submissions/1/approve', ADMIN);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.submission.status).toBe('APPROVED');
    expect(approveRes.body.meme).toMatchObject({ id: 2, title: 'Ship on Friday?' });

    // Double review rejected
    expect((await t.write('post', '/api/admin/submissions/1/approve', ADMIN)).status).toBe(409);

    // New meme is now the current challenge
    const current = await t.get('/api/memes/current');
    expect(current.body).toMatchObject({ id: 2, title: 'Ship on Friday?' });
  });

  it('lets an admin post a meme directly and reject submissions', async () => {
    expect(
      (
        await t
          .write('post', '/api/admin/memes', 'ann')
          .send({ title: 'Nope', imageUrl: 'https://i.imgflip.com/1bij.jpg' })
      ).status,
    ).toBe(403);

    const direct = await t
      .write('post', '/api/admin/memes', ADMIN)
      .send({ title: 'Admin Battle', imageUrl: 'https://i.imgflip.com/30b1gx.jpg' });
    expect(direct.status).toBe(201);
    expect(direct.body).toMatchObject({ id: 2, title: 'Admin Battle' });

    await t
      .write('post', '/api/memes/submissions', 'bob')
      .send({ title: 'Bad URL rejected', imageUrl: 'https://i.imgflip.com/1otk96.jpg' });
    const rejected = await t.write('post', '/api/admin/submissions/1/reject', ADMIN);
    expect(rejected.status).toBe(200);
    expect(rejected.body.submission.status).toBe('REJECTED');

    // Rejects dangerous URL schemes
    const bad = await t
      .write('post', '/api/memes/submissions', 'bob')
      .send({ title: 'XSS', imageUrl: 'javascript:alert(1)' });
    expect(bad.status).toBe(400);
  });
});

describe('local auth, toggle vote, own delete, and battle archive', () => {
  it('supports email/password register & login, rejecting duplicates and wrong password', async () => {
    const authT = await setup({ jwtSecret: 'test-jwt-secret-key-for-unit-tests-123456' });
    try {
      const reg = await authT
        .write('post', '/api/auth/register')
        .send({ name: 'Nadia', email: 'nadia@example.com', password: 'password123' });
      expect(reg.status).toBe(201);
      expect(reg.body.user).toMatchObject({ name: 'Nadia', email: 'nadia@example.com', role: 'USER' });
      expect(typeof reg.body.token).toBe('string');

      const dup = await authT
        .write('post', '/api/auth/register')
        .send({ name: 'Nadia 2', email: 'nadia@example.com', password: 'password123' });
      expect(dup.status).toBe(409);

      const badLogin = await authT
        .write('post', '/api/auth/login')
        .send({ email: 'nadia@example.com', password: 'wrong' });
      expect(badLogin.status).toBe(401);

      const goodLogin = await authT
        .write('post', '/api/auth/login')
        .send({ email: 'nadia@example.com', password: 'password123' });
      expect(goodLogin.status).toBe(200);
      expect(goodLogin.body.user.email).toBe('nadia@example.com');
    } finally {
      await authT.cleanup();
    }
  });

  it('supports unvoting, deleting own caption, battle listing, and rejection reason', async () => {
    await t.caption('ann', 'Ann original');
    await t.vote('bob', 1);
    const unvoted = await t.write('delete', '/api/captions/1/vote', 'bob');
    expect(unvoted.status).toBe(200);
    expect(unvoted.body).toMatchObject({ id: 1, votes: 0, viewerHasVoted: false });

    // Non-owner cannot delete Ann's caption
    expect((await t.write('delete', '/api/captions/1', 'bob')).status).toBe(403);
    // Owner can delete their own caption
    expect((await t.write('delete', '/api/captions/1', 'ann')).status).toBe(204);

    // Battle list returns active meme with caption count
    const battles = await t.get('/api/memes');
    expect(battles.status).toBe(200);
    expect(battles.body.data).toHaveLength(1);
    expect(battles.body.data[0]).toMatchObject({ id: 1, isLive: true, captionCount: 0 });

    // Rejection stores optional reason note
    await t
      .write('post', '/api/memes/submissions', 'bob')
      .send({ title: 'Low res', imageUrl: 'https://i.imgflip.com/1otk96.jpg' });
    const rej = await t
      .write('post', '/api/admin/submissions/1/reject', ADMIN)
      .send({ reason: 'Please upload a clearer image.' });
    expect(rej.status).toBe(200);
    expect(rej.body.submission).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'Please upload a clearer image.',
    });
  });
});
