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
| GET | `/api/health` | Public | 200 `{ status, database }` |
| GET | `/api/me` | Logged in | 200 `{ id, name, email, role, avatarColor }` |
| GET | `/api/memes/current` | Public | 200 `{ id, title, image_url, closesAt, oneCaptionPerUser }` |
| GET | `/api/captions` | Public | 200 captions with author, viewer, and reaction details, newest first |
| POST | `/api/captions` | Logged in | 201 with the caption |
| POST | `/api/captions/:id/vote` | Logged in | 201 with the caption and its new vote count |
| GET | `/api/leaderboard` | Public | 200 `{ data: [{ rank, captionId, authorId, author, authorAvatarColor, text, votes, isOwner }] }` |
| DELETE | `/api/admin/captions/:id` | Admin | 204, no body |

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
| 400 | `VALIDATION_ERROR`, `BAD_REQUEST` (broken JSON) |
| 401 | `UNAUTHORIZED` |
| 403 | `SELF_VOTE`, `FORBIDDEN` (not admin), `INVALID_ORIGIN`, `MISSING_HEADER` |
| 404 | `CAPTION_NOT_FOUND`, `MEME_NOT_FOUND`, `NOT_FOUND` |
| 409 | `DUPLICATE_VOTE` |
| 415 | `UNSUPPORTED_MEDIA_TYPE` |
| 503 | `AUTH_NOT_CONFIGURED` (until Member 3's part is in) |

Caption text is returned exactly as written, including any HTML. Render it as `{caption.text}`, which React escapes. Never use `dangerouslySetInnerHTML`.

For the cache display, read `res.headers.get('X-Cache')` and `res.headers.get('X-Cache-TTL')` from the leaderboard response.

## Adding Auth0 (Member 3)

Replace the function in `src/middleware/authenticate.js`. No route needs to change. Until then, protected routes return 401 without a token and 503 with one.

Your middleware must:

- on a valid token, set `req.auth = { payload }` with the verified claims, including `sub`, and call `next()`
- otherwise, call `next(err)` with `err.status = 401`

`express-oauth2-jwt-bearer` is designed to work this way (not yet tested here):

```js
import { auth } from 'express-oauth2-jwt-bearer';

export const authenticate = auth({
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL,
  audience: process.env.AUTH0_AUDIENCE,
});
```

The backend then creates or updates the user and sets `req.user = { id, name, role }`.

- **Admin:** set `ADMIN_SUB` in `.env` to the admin's Auth0 user ID. Roles in tokens or request bodies are ignored.
- **Names:** Auth0 access tokens don't include the user's name, so authors show as "Anonymous" until you add it in a post-login Action. Set `AUTH_NAME_CLAIM` to the same claim:

  ```js
  exports.onExecutePostLogin = async (event, api) => {
    api.accessToken.setCustomClaim('https://meme-battle.example/name', event.user.name);
  };
  ```

- **CORS and CSRF:** basic checks are already in `src/app.js` and `src/middleware/requestSecurity.js` (exact origin, `X-Requested-With`, JSON only). Change them there instead of adding a second set.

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
