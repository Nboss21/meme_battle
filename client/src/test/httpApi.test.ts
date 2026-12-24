import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHttpMemeBattleApi, parseCacheHeaders } from '../services/httpApi';
import { ApiError } from '../types/domain';

function mockFetchOnce(response: Response) {
  const spy = vi.fn().mockResolvedValueOnce(response);
  vi.stubGlobal('fetch', spy);
  return spy;
}

describe('httpApi backend contract', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('parses HIT, MISS, BYPASS and preserves 0 TTL', () => {
    expect(parseCacheHeaders(new Headers({ 'X-Cache': 'BYPASS', 'X-Cache-TTL': '0' }), 500)).toEqual({
      status: 'BYPASS',
      ttlSeconds: 0,
      receivedAtMs: 500,
      simulated: false,
    });
    expect(parseCacheHeaders(new Headers({ 'X-Cache': 'HIT', 'X-Cache-TTL': '29' }), 500)).toEqual({
      status: 'HIT',
      ttlSeconds: 29,
      receivedAtMs: 500,
      simulated: false,
    });
    expect(parseCacheHeaders(new Headers(), 500)).toEqual({
      status: 'UNKNOWN',
      ttlSeconds: null,
      receivedAtMs: 500,
      simulated: false,
    });
  });

  it('calls GET /me with Bearer token and maps ADMIN role', async () => {
    const spy = mockFetchOnce(
      new Response(JSON.stringify({ id: 'auth0|123', name: 'Bemnet', role: 'ADMIN' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const api = createHttpMemeBattleApi({
      baseUrl: 'http://localhost:3000/api',
      getAccessToken: () => 'test-token',
    });

    const me = await api.getMe();
    expect(me).toMatchObject({ id: 'auth0|123', displayName: 'Bemnet', role: 'admin' });
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:3000/api/me');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer test-token');
    expect(init.credentials).toBe('include');
  });

  it('returns null from getMe on 401', async () => {
    mockFetchOnce(
      new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const api = createHttpMemeBattleApi({ baseUrl: 'http://localhost:3000/api' });
    expect(await api.getMe()).toBeNull();
  });

  it('maps GET /memes/current { id, title, image_url }', async () => {
    mockFetchOnce(
      new Response(
        JSON.stringify({ id: 1, title: 'Office Cat', image_url: 'https://example.com/cat.jpg' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const api = createHttpMemeBattleApi({ baseUrl: 'http://localhost:3000/api' });
    const meme = await api.currentMeme();
    expect(meme).toMatchObject({
      id: '1',
      battleNumber: 1,
      label: 'BATTLE #001',
      imageUrl: 'https://example.com/cat.jpg',
      altText: 'Office Cat',
    });
  });

  it('maps GET /captions and sorts most-votes deterministically', async () => {
    mockFetchOnce(
      new Response(
        JSON.stringify([
          { id: 10, memeId: 1, text: 'Second place', author: 'Alice', votes: 5 },
          { id: 11, memeId: 1, text: 'First place', author: 'Bob', votes: 9 },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const api = createHttpMemeBattleApi({ baseUrl: 'http://localhost:3000/api' });
    const list = await api.listCaptions('1', 'most-votes');
    expect(list.map((c) => c.id)).toEqual(['11', '10']);
    expect(list[0]).toMatchObject({ authorUsername: 'Bob', voteCount: 9 });
  });

  it('sends X-Requested-With and numeric memeId on POST /captions', async () => {
    const spy = mockFetchOnce(
      new Response(
        JSON.stringify({ id: 12, memeId: 1, text: 'It works!', author: 'Bemnet', votes: 0 }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const api = createHttpMemeBattleApi({
      baseUrl: 'http://localhost:3000/api',
      getAccessToken: () => 'tok',
    });

    const created = await api.submitCaption('1', 'It works!');
    expect(created).toMatchObject({ id: '12', memeId: '1', text: 'It works!', voteCount: 0 });
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:3000/api/captions');
    expect(new Headers(init.headers).get('X-Requested-With')).toBe('XMLHttpRequest');
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({ memeId: 1, text: 'It works!' });
  });

  it('sends POST /captions/:id/vote without body and parses updated votes', async () => {
    const spy = mockFetchOnce(
      new Response(
        JSON.stringify({ id: 5, memeId: 1, text: 'Nice', author: 'Alice', votes: 11 }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const api = createHttpMemeBattleApi({ baseUrl: 'http://localhost:3000/api' });
    const result = await api.vote('5');
    expect(result).toEqual({ captionId: '5', voteCount: 11, viewerHasVoted: true });
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:3000/api/captions/5/vote');
    expect(init.body).toBeUndefined();
    expect(new Headers(init.headers).get('X-Requested-With')).toBe('XMLHttpRequest');
  });

  it('normalizes 403 SELF_VOTE, 409 DUPLICATE_VOTE, and 503 AUTH_NOT_CONFIGURED', async () => {
    const api = createHttpMemeBattleApi({ baseUrl: 'http://localhost:3000/api' });

    mockFetchOnce(
      new Response(JSON.stringify({ error: { code: 'SELF_VOTE', message: 'You cannot vote for your own caption' } }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await expect(api.vote('1')).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });

    mockFetchOnce(
      new Response(JSON.stringify({ error: { code: 'DUPLICATE_VOTE', message: 'You have already voted for this caption' } }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await expect(api.vote('1')).rejects.toMatchObject({ status: 409, code: 'CONFLICT' });

    mockFetchOnce(
      new Response(JSON.stringify({ error: { code: 'AUTH_NOT_CONFIGURED', message: 'Token validation is not configured yet' } }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await expect(api.getMe()).rejects.toBeInstanceOf(ApiError);
  });

  it('parses GET /leaderboard { data } and Redis cache headers', async () => {
    const spy = mockFetchOnce(
      new Response(
        JSON.stringify({
          data: [{ rank: 1, captionId: 5, author: 'Alice', text: 'Winner', votes: 10 }],
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'X-Cache': 'MISS',
            'X-Cache-TTL': '30',
          },
        },
      ),
    );
    const api = createHttpMemeBattleApi({ baseUrl: 'http://localhost:3000/api' });
    const res = await api.leaderboard('1', { bypassBrowserCache: true });
    expect(res.entries[0]).toMatchObject({
      rank: 1,
      captionId: '5',
      authorUsername: 'Alice',
      text: 'Winner',
      voteCount: 10,
    });
    expect(res.cache.status).toBe('MISS');
    expect(res.cache.ttlSeconds).toBe(30);
    expect((spy.mock.calls[0] as [string, RequestInit])[1].cache).toBe('no-store');
  });

  it('handles 204 DELETE /admin/captions/:id with X-Requested-With', async () => {
    const spy = mockFetchOnce(new Response(null, { status: 204 }));
    const api = createHttpMemeBattleApi({ baseUrl: 'http://localhost:3000/api' });
    expect(await api.removeCaption('7')).toEqual({ captionId: '7', removed: true });
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:3000/api/admin/captions/7');
    expect(init.method).toBe('DELETE');
    expect(new Headers(init.headers).get('X-Requested-With')).toBe('XMLHttpRequest');
  });

  it('asks for one meme and marks what the signed-in user wrote and voted for', async () => {
    const json = (body: unknown) =>
      new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    const spy = vi.fn(async (url: string) => {
      if (url.endsWith('/memes/4/viewer')) return json({ ownCaptionIds: [1], votedCaptionIds: [2] });
      if (url.endsWith('/memes/4/captions')) {
        return json([
          { id: 1, memeId: 4, text: 'mine', author: 'Ann', votes: 0 },
          { id: 2, memeId: 4, text: 'voted', author: 'Bob', votes: 1 },
        ]);
      }
      return json({ data: [{ rank: 1, captionId: 1, author: 'Ann', text: 'mine', votes: 0 }] });
    });
    vi.stubGlobal('fetch', spy);
    const api = createHttpMemeBattleApi({ baseUrl: 'http://localhost:3000/api', getAccessToken: () => 'tok' });

    const captions = await api.listCaptions('4', 'newest');
    expect(captions.map((c) => [c.isOwner, c.viewerHasVoted])).toEqual([[true, false], [false, true]]);
    expect((await api.leaderboard('4')).entries[0].isOwner).toBe(true);
    expect(spy.mock.calls.map(([url]) => url)).toContain('http://localhost:3000/api/memes/4/leaderboard');
  });

  it('loads uploaded images from the API origin', async () => {
    mockFetchOnce(
      new Response(
        JSON.stringify([{ id: 2, title: 'Mine', image_url: '/api/images/abc', author: 'Ann', status: 'PENDING' }]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const api = createHttpMemeBattleApi({ baseUrl: 'https://api.example.com/api', getAccessToken: () => 'tok' });
    expect((await api.myMemes())[0]).toMatchObject({
      title: 'Mine', authorName: 'Ann', status: 'PENDING', imageUrl: 'https://api.example.com/api/images/abc',
    });
  });

  it('handles non-JSON error responses safely', async () => {
    mockFetchOnce(new Response('Bad Gateway', { status: 502, headers: { 'Content-Type': 'text/plain' } }));
    const api = createHttpMemeBattleApi({ baseUrl: 'http://localhost:3000/api' });
    await expect(api.currentMeme()).rejects.toMatchObject({ status: 502, code: 'SERVER_ERROR' });
  });
});
