# Meme Battle — Backend API Contract Handoff (`mb-connect`)

> Historical handoff note. The current API is described in [backend/README.md](../backend/README.md), Auth0 setup in [SETUP.md](SETUP.md).

The frontend HTTP adapter lives in `client/src/services/httpApi.ts`.
Mock mode is strictly gated to `import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true'`.
Production builds (`vite build`) always use the live HTTP adapter against `VITE_API_URL`.

## Environment Variables (`client/.env.example`)
- `VITE_API_URL=http://localhost:3000/api`
- `VITE_USE_MOCKS=false`

## Expected Endpoints

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/auth/me` | Optional | Returns `User` JSON or `401` when signed out. |
| `GET` | `/memes/current` | Public | Returns current `Meme` (`id`, `battleNumber`, `label`, `imageUrl`, `altText`, `captionCount`, `isLive`). |
| `GET` | `/memes/:memeId/captions?sort=most-votes\|newest` | Optional | Returns `Caption[]` (or `{ captions: Caption[] }`). Include `isOwner` and `viewerHasVoted` when authenticated. |
| `POST` | `/memes/:memeId/captions` | Required | Body `{ text: string }` (1–150 trimmed chars). Returns created `Caption`. |
| `POST` | `/captions/:captionId/vote` | Required | Returns `{ voteCount: number }`. Return `409` for duplicate votes, `403` for self-vote. |
| `GET` | `/memes/:memeId/leaderboard` | Public | Returns `{ battleNumber, totalCaptions, entries: RankingEntry[] }`. Expose `X-Cache` (`HIT`\|`MISS`) and `X-Cache-TTL` (seconds) via CORS `Access-Control-Expose-Headers`. |
| `DELETE` | `/admin/captions/:captionId` | Admin | Returns `200`/`204`. Return `403` for non-admins, `404` if missing. |

## CORS & Auth Notes
- Frontend sends `credentials: 'include'` and optional `Authorization: Bearer <token>`.
- Configure CORS to allow `http://localhost:5173` and expose `X-Cache, X-Cache-TTL`.
- SPA hosting requires a fallback rewrite so `/leaderboard` serves `index.html`.
- `AuthSessionAdapter` in `client/src/services/serviceFactory.ts` currently returns an explicit unavailable-auth error in live mode until wired to the team's OIDC wrapper.
