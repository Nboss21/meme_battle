# Meme Battle — Authentication & Security Test Report

**Developer:** J (Authentication & Security)  
**Branch:** `feature/auth-security`  
**Base Implementation Commit:** `99e7cc0`  
**Report Date:** 2026-12-24

---

## 1. Automated Test Summary

All automated tests below were executed locally against the actual codebase (no fabricated results).

| Suite | Command | Result | Notes |
|---|---|---|---|
| **Backend (`vitest`)** | `cd backend && npm test` | **35 passed \| 2 skipped (37)** across 3 files | `tests/api.test.js` (30 passed), `tests/authJwt.test.js` (3 passed), `tests/cache.test.js` (2 passed, 2 skipped because `TEST_REDIS_URL` is unset). |
| **Frontend (`vitest`)** | `cd frontend && npm test` | **8 passed (8)** across 1 file | `src/tests/authSecurity.test.jsx` (8 passed using mocked `@auth0/auth0-react` and mocked `fetch`). |
| **Frontend Build (`vite`)** | `cd frontend && npm run build` | **Passed** | Produced production bundle in `frontend/dist/` (`63 modules transformed`, 0 errors). |

---

## 2. JWT Verification Test Cases (`backend/tests/authJwt.test.js`)

Verified using `createJwtAuthenticate` (`express-oauth2-jwt-bearer`), a local ephemeral JWKS HTTP server, and real RSA-2048 keys via `jose`:

| Test Case | Expected | Actual Result |
|---|---|---|
| Missing `Authorization` header on `GET /api/me` | HTTP `401` | **Passed (`401`)** |
| Non-Bearer header (`Authorization: Basic abc`) | HTTP `401` | **Passed (`401`)** |
| Malformed JWT (`Bearer not.a.jwt`) | HTTP `401` | **Passed (`401`)** |
| Invalid signature (signed with rogue RSA key not in JWKS) | HTTP `401` | **Passed (`401`)** |
| Expired JWT (`exp` in the past) | HTTP `401` | **Passed (`401`)** |
| Wrong audience (`aud !== https://meme-battle-api`) | HTTP `401` | **Passed (`401`)** |
| Wrong issuer (`iss !== issuerBaseURL + '/'`) | HTTP `401` | **Passed (`401`)** |
| Valid RS256 token on `GET /api/me` and `POST /api/captions` | HTTP `200` / `201` | **Passed (`200`, `201`)** |
| Public routes (`/api/health`, `/api/memes/current`, `/api/captions`, `/api/leaderboard`) without token | HTTP `200` | **Passed (`200`)** |

---

## 3. RBAC & Request Security Test Cases (`backend/tests/authJwt.test.js` & `backend/tests/api.test.js`)

| Test Case | Expected | Actual Result |
|---|---|---|
| Ordinary user (`sub !== ADMIN_SUB`) even with `{ role: 'ADMIN' }` in JWT or body | `role === 'USER'` | **Passed** |
| Ordinary user calling `DELETE /api/admin/captions/:id` | HTTP `403` | **Passed (`403`)** |
| Admin (`sub === ADMIN_SUB`) calling `DELETE /api/admin/captions/:id` | HTTP `204` + cascade vote delete | **Passed (`204`)** |
| Unconfigured Auth0 fallback (`defaultAuthenticate` in `api.test.js`) | `401` no header / `503` with header | **Passed** |
| Empty, blank, or `>150` char caption | HTTP `400` | **Passed (`400`)** |
| Missing or unexpected `Origin` header on writes | HTTP `403` | **Passed (`403`)** |
| Missing `X-Requested-With: XMLHttpRequest` header on writes | HTTP `403` | **Passed (`403`)** |
| Non-JSON body on writes (`application/x-www-form-urlencoded`) | HTTP `415` | **Passed (`415`)** |
| CORS preflight (`OPTIONS`) allowed only for `http://localhost:5173`; exposes `X-Cache`, `X-Cache-TTL` | Exact origin + exposed headers | **Passed** |
| Helmet security header (`x-content-type-options: nosniff`) | Present | **Passed** |

---

## 4. Frontend Auth & XSS Test Cases (`frontend/src/tests/authSecurity.test.jsx`)

| Test Case | Expected | Actual Result |
|---|---|---|
| `Auth0ProviderWithNavigate` props | `cacheLocation="memory"`, `useRefreshTokens={true}`, `offline_access`, `audience`, empty `localStorage` | **Passed** |
| Missing Auth0 `.env` values | Displays setup alert instead of crashing or faking login | **Passed** |
| Public routes (`/` and `/leaderboard`) when logged out | Accessible without login; displays `X-Cache: HIT` | **Passed** |
| Login button interaction | Calls `loginWithRedirect` | **Passed** |
| Protected routes (`/submit`, `/profile`) when logged out | Blocked (`Sign in required`), protected form hidden | **Passed** |
| Authenticated `/profile` & Logout button | Displays `USER` role from `/api/me`; Logout calls `logout({ logoutParams: { returnTo } })` | **Passed** |
| Auth0 `isLoading` and `error` states | Displays loading indicator and error alert | **Passed** |
| `createAuthenticatedApi` headers | Calls `getAccessTokenSilently()`, sends `Authorization: Bearer ...`, `X-Requested-With: XMLHttpRequest`, `Content-Type: application/json` | **Passed** |
| HTML/XSS payload in caption (`<script>...<img onerror=...>`) | Rendered as literal plain text; no `<script>` or `<img>` injected | **Passed** |

---

## 5. Remaining Live Auth0 Tests (Currently BLOCKED)

Live Auth0 browser & server integration tests could **not** run in this session because `backend/.env` and `frontend/.env` do not exist yet and no real Auth0 tenant credentials (`VITE_AUTH0_DOMAIN`, `VITE_AUTH0_CLIENT_ID`, `AUTH0_ISSUER_BASE_URL`, `ADMIN_SUB`) are configured in the workspace:

| Live Check | Status | Blocker |
|---|---|---|
| 1. Live Login with Auth0 (Google / hosted DB fallback) | **BLOCKED** | Requires `frontend/.env` (`VITE_AUTH0_DOMAIN`, `VITE_AUTH0_CLIENT_ID`) |
| 2. Live Logout session termination | **BLOCKED** | Requires live Auth0 login session |
| 3. Live Protected route flow in browser | **BLOCKED** | Requires `frontend/.env` |
| 4. Live Public route check in browser | **READY (local)** | Can run at `http://localhost:5173` once backend + frontend run |
| 5. Live valid Auth0 JWT accepted by running Express API | **BLOCKED** | Requires `backend/.env` (`AUTH0_ISSUER_BASE_URL`) + live login |
| 6. Live missing/invalid token rejection on running Express API | **READY (local)** | Returns `401` / `503` now; full `401` JWT check needs `AUTH0_ISSUER_BASE_URL` |
| 7. Live `USER` vs `ADMIN` permissions with real `ADMIN_SUB` | **BLOCKED** | Requires real Auth0 user `sub` in `backend/.env` (`ADMIN_SUB`) |
| 8. Live Auth0 refresh-token rotation (`grant_type=refresh_token`) | **BLOCKED** | Requires real Auth0 SPA + API with Allow Offline Access & Rotation ON |

---

## 6. Known Limitations
1. **Live Auth0 E2E & Refresh-Token Rotation:** Verified via unit/integration mocks (`jose` JWKS + mocked `@auth0/auth0-react`), not yet against a live Auth0 tenant.
2. **Redis Live Cache Tests:** 2 tests in `backend/tests/cache.test.js` were skipped because `TEST_REDIS_URL` was not set.
3. **Windows `better-sqlite3` Install:** On Windows machines without Visual Studio C++ Build Tools, `npm install` in `backend/` requires `npm install --ignore-scripts` so npm uses the prebuilt `win32-x64.node` binary bundled inside `better-sqlite3@13.2.0` instead of invoking `node-gyp rebuild`.
4. **Access Token Display Name:** Auth0 access tokens omit `name` by default; authors show as `Anonymous` until a Post-Login Action sets a custom claim matching `AUTH_NAME_CLAIM`.
5. **Vite Bundle Chunk Warning:** `vite build` notes the main JS bundle is `591.34 kB` (`> 500 kB`) due to bundling React, Router, Auth0 SDK, and Zod together without code-splitting.
