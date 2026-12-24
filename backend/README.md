# Meme Battle – Backend

Express 5 + SQLite REST API.

## Run it

```bash
cd backend
npm install
cp .env.example .env
npm run dev        # restarts on changes; use `npm start` without watching
```

The API runs at `http://localhost:3000/api`. The tables and the first meme are created on startup. `npm run seed` does the same without starting the server.

```bash
npm test                                             # Redis tests are skipped
TEST_REDIS_URL=redis://localhost:6379 npm test       # everything
```

The Redis tests delete the key `leaderboard:1`, so use a disposable Redis.

## API (Member 1)

| Method | Path | Access | Success |
|---|---|---|---|
| GET | `/api/health` | Public | 200 `{ "status": "ok" }` |
| GET | `/api/me` | Logged in | 200 `{ id, name, role }` |
| GET | `/api/memes/current` | Public | 200 `{ id, title, image_url, author }` |
| GET | `/api/memes` | Public | 200, published memes, newest first |
| GET | `/api/memes/:id` | Public | 200 with one published meme |
| GET | `/api/memes/:id/captions` | Public | 200 `[{ id, memeId, text, author, votes, createdAt }]` |
| GET | `/api/memes/:id/leaderboard` | Public | 200, same format as `/api/leaderboard` |
| GET | `/api/memes/:id/viewer` | Logged in | 200 `{ ownCaptionIds, votedCaptionIds }` |
| POST | `/api/memes` | Logged in | 201 with the meme: `PENDING`, or `APPROVED` if an admin sent it |
| GET | `/api/memes/mine` | Logged in | 200, your own submissions with their status |
| GET | `/api/images/:id` | Public | The image file |
| GET | `/api/admin/memes?status=PENDING` | Admin | 200, memes with that status |
| POST | `/api/admin/memes/:id/approve` or `/reject` | Admin | 200 with the meme; 409 if already reviewed |
| GET | `/api/captions` | Public | 200 `[{ id, memeId, text, author, votes }]`, newest first |
| POST | `/api/captions` | Logged in | 201 with the caption |
| POST | `/api/captions/:id/vote` | Logged in | 201 with the caption and its new vote count |
| GET | `/api/leaderboard` | Public | 200 `{ data: [{ rank, captionId, author, text, votes }] }` |
| DELETE | `/api/admin/captions/:id` | Admin | 204, no body |

A meme is `{ id, title, image_url, author, status, createdAt, publishedAt, captionCount }`. `image_url` is either a full address or a path on this API (`/api/images/...`).

To send a meme, POST `{ "title": "...", "imageBase64": "..." }`. Titles have 1-100 characters; images are PNG, JPEG, GIF or WebP up to 3 MB. One user can have 5 memes waiting for review.

Every POST and DELETE needs the `X-Requested-With` header:

```js
await fetch('http://localhost:3000/api/captions', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  body: JSON.stringify({ memeId: 1, text: 'It works on my machine.' }),
});
```

Votes and deletes have no body. In curl or Postman, also send `Origin: http://localhost:5173`; browsers add it themselves.

Errors look like `{ "error": { "code": "DUPLICATE_VOTE", "message": "..." } }`:

| Status | Codes |
|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_IMAGE`, `BAD_REQUEST` (broken JSON) |
| 401 | `UNAUTHORIZED` |
| 403 | `SELF_VOTE`, `FORBIDDEN` (not admin), `INVALID_ORIGIN`, `MISSING_HEADER` |
| 404 | `CAPTION_NOT_FOUND`, `MEME_NOT_FOUND`, `NOT_FOUND` |
| 409 | `DUPLICATE_VOTE`, `ALREADY_REVIEWED`, `TOO_MANY_PENDING` |
| 415 | `UNSUPPORTED_MEDIA_TYPE` |
| 503 | `AUTH_NOT_CONFIGURED` (until the Auth0 values are set) |

Caption text is returned exactly as written, including any HTML. Render it as `{caption.text}`, which React escapes. Never use `dangerouslySetInnerHTML`.

For the cache display, read `res.headers.get('X-Cache')` and `res.headers.get('X-Cache-TTL')` from the leaderboard response.

## Authentication

`src/middleware/authenticate.js` checks Auth0 access tokens (signature, issuer, audience, expiry) once `AUTH0_ISSUER_BASE_URL` and `AUTH0_AUDIENCE` are set. Until then, protected routes return 401 without a token and 503 with one.

The backend then creates or updates the user. Only the user whose ID equals `ADMIN_SUB` is an admin; roles in tokens or request bodies are ignored. Step-by-step setup: [docs/SETUP.md](../docs/SETUP.md).

## Redis (Member 4)

Set `REDIS_URL=redis://localhost:6379` in `.env`. The key is `leaderboard:<memeId>` (`leaderboard:1` for the seeded meme), with a TTL of 30 seconds.

| `X-Cache` | Meaning | `X-Cache-TTL` |
|---|---|---|
| `MISS` | Read from SQLite and stored in Redis | 30 |
| `HIT` | Served from Redis | Real seconds remaining |
| `BYPASS` | Redis is not configured or failed; read from SQLite | 0 |

New captions, votes and deletions clear the key, so the next request is a `MISS`. To show a `HIT`, request the leaderboard twice with no writes in between.

If Redis goes down, the API keeps working and reports `BYPASS`. It reconnects by itself.

To use a different cache client, pass `createApp` an object with the async methods `get(key)` (returns `{ value, ttl }` or `null`), `set(key, value, ttlSeconds)` and `del(key)`.

In CI, run Redis as a service and set `TEST_REDIS_URL` so the cache tests are not skipped.
