# Meme Battle — API & Auth Integration Handoff (`mb-connect` / `mb-check`)

> Historical handoff note. The current API is described in [backend/README.md](../backend/README.md), Auth0 setup in [SETUP.md](SETUP.md).

Updated after inspecting the real backend merged in `298e4c0` (`backend/`).

## Active Frontend Configuration
- `client/.env.example`: `VITE_API_URL=http://localhost:3000/api`, `VITE_USE_MOCKS=false`
- `client/.env.local` (gitignored): `VITE_USE_MOCKS=false` (mock mode disabled)
- Production builds (`vite build`) always use `createHttpMemeBattleApi` and exclude mock services.

## Verified Backend Contract (`backend/src/`)

| Method | Path | Auth | Request / Response | Frontend Status |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `200 { status: "ok" }` | Documented |
| `GET` | `/api/me` | Required | `200 { id, name, role: "USER" \| "ADMIN" }` | Wired in `httpApi.ts` |
| `GET` | `/api/memes/current` | Public | `200 { id, title, image_url }` | Wired in `httpApi.ts` |
| `GET` | `/api/captions` | Public | `200 [{ id, memeId, text, author, votes }]` (newest first) | Wired in `httpApi.ts` (client-side sort for `most-votes`) |
| `POST` | `/api/captions` | Required | Body `{ memeId: number, text: string }`, header `X-Requested-With: XMLHttpRequest` → `201` caption | Wired in `httpApi.ts` |
| `POST` | `/api/captions/:id/vote` | Required | No body, header `X-Requested-With: XMLHttpRequest` → `201 { id, memeId, text, author, votes }` | Wired in `httpApi.ts` |
| `GET` | `/api/leaderboard` | Public | `200 { data: [{ rank, captionId, author, text, votes }] }`, headers `X-Cache` (`HIT`\|`MISS`\|`BYPASS`), `X-Cache-TTL` (seconds) | Wired in `httpApi.ts` & `CacheStatusStrip.tsx` |
| `DELETE` | `/api/admin/captions/:id` | Admin | No body, header `X-Requested-With: XMLHttpRequest` → `204` | Wired in `httpApi.ts` |

### CORS & CSRF Contract (`backend/src/app.js`, `requestSecurity.js`)
- Allowed origin: exact `FRONTEND_ORIGIN` (`http://localhost:5173`)
- Allowed headers: `Authorization`, `Content-Type`, `X-Requested-With`
- Exposed headers: `X-Cache`, `X-Cache-TTL`
- Credentials: `true` (`credentials: 'include'`)
- Write guard requires `Origin === FRONTEND_ORIGIN`, `X-Requested-With: XMLHttpRequest`, and JSON body when body is non-empty (`POST /vote` and `DELETE` send no body).

### Error Envelope (`backend/src/middleware/errorMiddleware.js`)
- `{ error: { code, message } }`
- Handled codes: `400/415/422` validation, `401 UNAUTHORIZED`, `403 SELF_VOTE / FORBIDDEN / INVALID_ORIGIN / MISSING_HEADER`, `404 NOT_FOUND / CAPTION_NOT_FOUND / MEME_NOT_FOUND`, `409 DUPLICATE_VOTE`, `429` rate limit, `503 AUTH_NOT_CONFIGURED`, non-JSON/network errors.

## Blockers & Gaps Requiring Teammate Attention

### Member 3 — Auth0 / Google OAuth2/OIDC
1. **Backend JWT middleware not configured**: `backend/src/middleware/authenticate.js` is still a stub returning `401` without a token and `503 AUTH_NOT_CONFIGURED` with one.
2. **Backend `.env` is empty**: Needs `ADMIN_SUB`, `AUTH_NAME_CLAIM`, `FRONTEND_ORIGIN`, `DATABASE_PATH`, and Auth0 issuer/audience variables.
3. **Frontend OIDC SDK wrapper not yet added**: No Auth0/OIDC package or provider exists in the repository. `client/src/services/serviceFactory.ts` displays an explicit unavailable-auth message in live mode rather than simulating login. Once Member 3 supplies the SDK wrapper (`getAccessToken`, Google login/logout, silent token refresh), wire it into `serviceFactory.ts`.

### Member 2 — Backend Contract Gaps (Non-Blocking for Read/Write, Required for Full UX)
1. **`GET /api/captions` omits `authorId`, `createdAt`, `isOwner`, and `viewerHasVoted`**:
   - Without `authorId` / `isOwner`, the frontend cannot pre-disable the viewer's own caption button reliably across reloads (never matches by display name). The backend still enforces `403 SELF_VOTE` on vote attempts, which the UI surfaces.
   - Without `viewerHasVoted`, voted state resets on full page reload (tracked in-memory for the current session only; `409 DUPLICATE_VOTE` marks it voted if re-clicked).
   - Without `createdAt`, client-side tie-breaking for `most-votes` falls back to caption `id`.
2. **`GET /api/leaderboard` omits `authorId` / `isOwner`**:
   - Shared Redis cache should stay user-agnostic, so the frontend cannot highlight "Your Best Rank" or "YOU" reliably from leaderboard entries without a separate personal endpoint or client-side match on a reliable `authorId`.

### Member 4 — Redis & Runtime Verification
1. **`backend/node_modules` not installed** and **`REDIS_URL` not configured** in `backend/.env` yet.
2. Once backend + Redis are running with `npm run dev` on port 3000, verify live `MISS` (30s) → `HIT` (countdown) → write invalidation → `MISS` → TTL expiry sequence.

## Live Demo Sequence (Once Auth0 + Backend + Redis Are Running)
1. Guest visits `http://localhost:5173/` → views current meme, captions, leaderboard preview, and real `X-Cache` header.
2. Player signs in via Google OIDC → `GET /api/me` resolves `USER` role.
3. Player posts a disposable caption → `POST /api/captions` (`201`) → leaderboard cache invalidated.
4. Player votes on another author's caption → `POST /api/captions/:id/vote` (`201`) → duplicate vote returns `409`.
5. Navigate to `/leaderboard` and click refresh twice to observe real `MISS` (30s) then `HIT` (remaining TTL).
6. Admin signs in → `GET /api/me` resolves `ADMIN` role → removes disposable caption → `DELETE /api/admin/captions/:id` (`204`).
7. Sign out → local viewer state cleared.
