# Meme Battle — Authentication & Security Implementation Plan

**Author:** Developer J (Authentication & Security)  
**Assigned Branch:** `feature/auth-security`  
**Phase:** Preparation & Architecture Planning (No code implemented yet)

---

## 1. Current Repository Status

Based on a full inspection of `c:\Users\Je--rry\meme_battle` (branches `feature/auth-security`, `main`, and `origin/main` at commit `f186aa1`):

- **Existing files:**
  - `README.md` (contains `# meme_battle`)
  - `backend/.gitkeep`
  - `frontend/.gitkeep`
- **Currently missing (not yet created by the team):**
  - `backend/package.json` and `frontend/package.json`
  - React + Vite frontend application
  - Express backend server and API routes
  - SQLite database and schema
  - Redis caching layer and GitHub Actions workflows
  - `.env.example` and `.gitignore`

**Important:** Nothing in the application is implemented yet. Everything described below is a **plan** designed to plug cleanly into the work owned by Developer B (Frontend), Developer E (Backend & SQLite), and Developer N (Redis & DevOps) once their base structures are available.

---

## 2. My Responsibilities (Developer J)

As Authentication & Security Developer, my job is to make sure:
1. **Only real, verified users** can sign in and call protected backend endpoints (using **Auth0**, not fake login).
2. **Tokens stay safe** in the browser (stored in memory, rotated automatically via Auth0 refresh-token rotation).
3. **The backend never trusts the frontend** for identity or roles—it cryptographically verifies every JWT access token and determines admin rights strictly from a server-side environment variable (`ADMIN_SUB`).
4. **Common web attacks are blocked**, including:
   - **Unauthorized API access** (JWT signature, issuer, audience, and expiration checks)
   - **Privilege escalation** (ordinary users blocked with `403` on admin routes)
   - **Cross-Origin abuse (CORS)** (only `http://localhost:5173` allowed)
   - **Cross-Site Request Forgery (CSRF)** (Bearer tokens + `Origin` validation + custom header + `application/json` checks)
   - **Cross-Site Scripting (XSS)** (plain React text rendering, no `dangerouslySetInnerHTML`, strict Zod input validation)
   - **SQL Injection & Secret Leaks** (parameterized queries verification, Helmet headers, `.env.example`, `.gitignore`)
5. **Everything is tested and documented** in automated tests and a final `AUTH_SECURITY_REPORT.md`.

**Boundaries (What I do NOT own):**
- Main React UI/layout (Developer B)
- Express server core, main business logic, and SQLite schema (Developer E)
- Redis caching implementation and GitHub Actions setup (Developer N)

---

## 3. Proposed Security Architecture

### Plain-English Overview of the Pieces

| Layer | Technology | Role in Security |
|---|---|---|
| **Frontend** | React + Vite + `@auth0/auth0-react` | Handles login/logout via Auth0, stores tokens safely in memory, attaches the Access Token to API calls, and renders user captions safely as plain text. |
| **Identity Provider** | Auth0 (Google OAuth2 / OIDC fallback) | Authenticates users using **OAuth2 Authorization Code Flow with PKCE** and issues signed **JWT Access Tokens**, **ID Tokens**, and rotating **Refresh Tokens**. |
| **Backend API** | Express + `express-oauth2-jwt-bearer` + `helmet` + `cors` + `zod` | Applies security headers, restricts CORS, blocks CSRF-like requests, verifies every JWT mathematically using Auth0's public keys (JWKS), enforces `USER`/`ADMIN` permissions, and validates input. |
| **Database** | SQLite (Developer E) | Stores memes, captions, and votes using parameterized SQL queries, keyed by the verified Auth0 user ID (`sub`). |
| **Cache** | Redis (Developer N) | Caches read responses (e.g., memes/leaderboard) and sets `X-Cache` and `X-Cache-TTL` headers that CORS explicitly exposes to the browser. |

### Complete Login-to-Protected-API Flow

```text
[1] User clicks "Log in" in React (http://localhost:5173)
       |
       v  (OAuth2 Authorization Code Flow + PKCE; generates code_verifier & code_challenge)
[2] Browser redirects to Auth0 Universal Login -> Google Sign-In (or Auth0 DB fallback)
       |
       v  (User logs in; Auth0 redirects back to http://localhost:5173 with ?code=...)
[3] Auth0 React SDK sends ?code + code_verifier to Auth0 /oauth/token
       |
       v  (Auth0 validates PKCE and returns tokens; SDK keeps them in RAM/memory only)
       - ID Token (who the user is for UI display)
       - Access Token (JWT for audience "https://meme-battle-api")
       - Refresh Token (single-use, rotating token via offline_access)

[4] User submits a caption -> React calls getAccessTokenSilently()
       |  (If Access Token expired, Auth0 SDK automatically uses the Refresh Token
       |   to get a new Access Token + new Refresh Token — rotation!)
       v
[5] React sends HTTP request to Express:
       POST /api/captions
       Origin: http://localhost:5173
       Authorization: Bearer <access_token>
       Content-Type: application/json
       X-Requested-With: XMLHttpRequest   (required custom header)
       Body: { "memeId": "...", "text": "Funny caption" }

[6] Express Middleware Pipeline (in order):
       a) Helmet            -> Adds HTTP security headers
       b) CORS              -> Allows ONLY http://localhost:5173; exposes X-Cache, X-Cache-TTL
       c) Origin/CSRF Guard -> Rejects missing/wrong Origin (403), missing custom header,
                               or non-application/json on JSON writes
       d) JWT Verification  -> Checks signature (via Auth0 JWKS), iss, aud, exp -> 401 if invalid
       e) RBAC Middleware   -> Checks req.auth.payload.sub === process.env.ADMIN_SUB
                               Sets req.user = { sub, role: 'ADMIN' | 'USER' }
       f) Route + Zod       -> Validates caption is non-empty and <= 150 chars -> 400 if invalid
       g) Handler (Dev E)   -> Runs parameterized SQLite query / updates Redis (Dev N)

[7] Express responds -> React renders returned captions as plain text (no HTML execution).
```

### Why These Security Choices Matter (Beginner Explanation)
- **Why PKCE?** A React app runs in the browser, so it cannot safely hide a client secret. PKCE creates a temporary one-time secret (`code_verifier`) per login so nobody else can steal and redeem the login code.
- **Why tokens in memory (instead of `localStorage`)?** Any JavaScript running on the page can read `localStorage`. Keeping tokens in memory reduces exposure if a third-party script ever misbehaves, while rotating Refresh Tokens allow the SDK to get fresh short-lived Access Tokens seamlessly.
- **Why verify JWTs on the backend?** Anyone can edit JavaScript or fake a JSON body like `{ "role": "ADMIN" }`. A JWT is digitally signed by Auth0's private key—Express checks that signature against Auth0's public JWKS keys so forged or expired tokens are always rejected with `401`.
- **Why `ADMIN_SUB` on the server?** Even if someone edits React state in DevTools, only the server checks `process.env.ADMIN_SUB` against the cryptographically verified `sub` claim inside the JWT.

---

## 4. Implementation Phases

All file paths listed below are **proposed target paths** to be aligned with Developers B, E, and N once their files exist.

### Phase 1: Auth0 Application and API Configuration
- **What needs to be implemented (Manual Auth0 Dashboard Setup):**
  - Create a Single Page Application (SPA) in Auth0 for Meme Battle.
  - Configure Allowed Callback URLs, Allowed Logout URLs, and Allowed Web Origins to `http://localhost:5173`.
  - Enable **Refresh Token Rotation** and **OIDC** (`offline_access` scope).
  - Configure **Google Social Connection** (or enable Auth0's hosted **Username-Password-Authentication** database connection as the OIDC-compatible fallback if Google OAuth credentials are not ready).
  - Create an Auth0 API with Identifier/Audience `https://meme-battle-api` (RS256 signing algorithm).
  - Obtain the Auth0 Domain, SPA Client ID, and the Admin user's Auth0 `sub` value for `.env`.
- **Files eventually involved:**
  - `.env.example` (root and/or `backend/.env.example`, `frontend/.env.example`)
  - `.gitignore` (to ensure `.env*` and SQLite `*.db` / `*.sqlite` files are never committed)
- **Required dependencies:** None (Auth0 dashboard + environment variables).
- **How to test it:**
  - Confirm Auth0 OIDC discovery metadata loads at `https://<AUTH0_DOMAIN>/.well-known/openid-configuration` and public keys exist at `https://<AUTH0_DOMAIN>/.well-known/jwks.json`.
- **Depends on:** Auth0 account/tenant access (Developer J / team lead).

### Phase 2: Frontend Authentication Integration
- **What needs to be implemented:**
  - Configure `<Auth0Provider>` at the root of the React app with:
    - `domain`, `clientId` from Vite env vars (`VITE_AUTH0_DOMAIN`, `VITE_AUTH0_CLIENT_ID`)
    - `authorizationParams`: `redirect_uri: window.location.origin`, `audience: "https://meme-battle-api"`, `scope: "openid profile email offline_access"`
    - `useRefreshTokens: true`
    - `cacheLocation: "memory"` (explicitly keep tokens in memory, never `localStorage`)
  - Create authentication hook/helper and UI controls (or integrate with Developer B's navbar/buttons):
    - Login button (using `loginWithRedirect`, supporting Google connection when configured)
    - Logout button (`logout({ logoutParams: { returnTo: window.location.origin } })`)
    - Display authenticated user info (`user.name`, `user.email`, `user.picture`)
    - Handle `isLoading` and `error` states cleanly
    - Helper to fetch fresh access tokens with `getAccessTokenSilently()` and attach `Authorization: Bearer <token>` + custom CSRF header (`X-Requested-With`) + `Content-Type: application/json`.
- **Files eventually involved (proposed):**
  - `frontend/src/main.jsx` (or `main.tsx`) — wrap app in Auth0 provider
  - `frontend/src/auth/AuthProviderWithConfig.jsx` — Auth0 configuration wrapper
  - `frontend/src/auth/AuthControls.jsx` — Login/Logout/User status UI
  - `frontend/src/api/authenticatedFetch.js` — wrapper attaching Bearer token & required headers
- **Required dependencies:** `@auth0/auth0-react`
- **How to test it:**
  - Unit tests mocking `@auth0/auth0-react` for loading, error, logged-out, and logged-in states.
  - Manual live browser test at `http://localhost:5173`: complete login, verify no tokens appear in `localStorage`/`sessionStorage`, confirm `getAccessTokenSilently()` rotates tokens when refreshed.
- **Depends on:** **Developer B** (Vite + React app entry point, UI layout/header integration, API helper conventions).

### Phase 3: Backend JWT Verification
- **What needs to be implemented:**
  - Express JWT middleware using `express-oauth2-jwt-bearer` (`auth(...)`) configured with:
    - `audience: process.env.AUTH0_AUDIENCE` (`https://meme-battle-api`)
    - `issuerBaseURL: https://<AUTH0_DOMAIN>/`
    - `tokenSigningAlg: 'RS256'`
  - Custom error handler formatting JWT errors cleanly as HTTP `401 Unauthorized` (never leaking stack traces or internal key details) for missing, malformed, wrong-audience, wrong-issuer, invalid-signature, or expired tokens.
- **Files eventually involved (proposed):**
  - `backend/src/middleware/auth.js` — `requireAuth` JWT verification middleware & `401` error formatter
  - `backend/src/app.js` (or `server.js`) — registers error handler & middleware
- **Required dependencies:** `express-oauth2-jwt-bearer`
- **How to test it:**
  - Automated integration tests sending:
    1. No `Authorization` header -> `401`
    2. Malformed/tampered token -> `401`
    3. Expired RS256 token -> `401`
    4. Wrong audience/issuer token -> `401`
    5. Valid RS256 token signed by test JWKS -> passes middleware and populates `req.auth.payload.sub`.
- **Depends on:** **Developer E** (Express app setup, module format ESM/CJS, JS vs TS).

### Phase 4: User and Admin Authorization (RBAC)
- **What needs to be implemented:**
  - Middleware `attachUserRole` (runs after `requireAuth`):
    - Reads verified `req.auth.payload.sub`
    - Compares against `process.env.ADMIN_SUB` (exact match; ignores any role sent in request body/headers)
    - Assigns `req.user = { sub, role: sub === process.env.ADMIN_SUB ? 'ADMIN' : 'USER' }`
  - Middleware `requireAdmin`:
    - Checks `req.user?.role === 'ADMIN'`
    - Rejects ordinary users with HTTP `403 Forbidden`.
- **Files eventually involved (proposed):**
  - `backend/src/middleware/rbac.js` — `attachUserRole`, `requireAdmin`
- **Required dependencies:** None beyond Express (`express-oauth2-jwt-bearer` output from Phase 3).
- **How to test it:**
  - Unit & integration tests verifying:
    - Token with `sub !== ADMIN_SUB` gets `role: 'USER'` and receives `403` on admin routes.
    - Token with `sub === ADMIN_SUB` gets `role: 'ADMIN'` and succeeds on admin routes.
    - Sending `{ "role": "ADMIN" }` in body/headers from a normal user still results in `USER` and `403`.
- **Depends on:** **Developer E** (route/controller conventions and whether user info is also synced to SQLite).

### Phase 5: Protected API Routes
- **What needs to be implemented:**
  - Attach `requireAuth` + `attachUserRole` (and `requireAdmin` where needed) to the required endpoints:
    - `GET /api/me` -> protected (`USER` or `ADMIN`), returns verified `sub` and server-derived `role` (and safe profile fields if stored in DB).
    - `POST /api/captions` -> protected (`USER` or `ADMIN`), validates caption input, passes verified `req.user.sub` to E's caption creation handler.
    - `POST /api/captions/:id/vote` -> protected (`USER` or `ADMIN`), passes verified `req.user.sub` to E's vote handler.
    - `DELETE /api/admin/captions/:id` -> protected (`ADMIN` only via `requireAdmin`), deletes caption via E's DB layer.
  - Ensure public read endpoints (e.g., viewing memes / leaderboard) remain accessible to `USER`s (or confirm with B/E whether viewing memes/leaderboard requires login or is public).
- **Files eventually involved (proposed):**
  - `backend/src/routes/authRoutes.js` (for `GET /api/me`)
  - Developer E's route files (e.g., `captions`, `votes`, `admin`) — adding middleware hooks without rewriting E's business logic or SQL schema.
- **Required dependencies:** Existing Express + SQLite setup from Developer E.
- **How to test it:**
  - Integration tests covering `GET /api/me`, `POST /api/captions`, `POST /api/captions/:id/vote`, and `DELETE /api/admin/captions/:id` for unauthenticated (`401`), ordinary user (`200`/`201` on user routes, `403` on admin delete), and admin (`200`/`204` on admin delete).
- **Depends on:** **Developer E** (exact route paths, parameter names, and SQLite database functions).

### Phase 6: CORS, CSRF, XSS, and Input Validation
- **What needs to be implemented:**
  - **Helmet:** Apply `helmet()` early in the Express middleware chain for secure HTTP headers.
  - **CORS:** Configure `cors({ origin: 'http://localhost:5173', methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'], allowedHeaders: ['Authorization','Content-Type','X-Requested-With'], exposedHeaders: ['X-Cache','X-Cache-TTL'], credentials: false })`. Never use `*` with `credentials: true`.
  - **CSRF / Origin Defense-in-Depth:** Middleware for all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`):
    - Reject if `Origin` header is missing or not `http://localhost:5173` -> `403 Forbidden`.
    - Reject if required custom header (e.g., `X-Requested-With`) is missing -> `403 Forbidden`.
    - For requests with a JSON body (`POST`/`PUT`/`PATCH` write operations), require `Content-Type: application/json` -> `415` or `400`/`403`.
  - **XSS & Zod Input Validation:**
    - Backend Zod schema for captions: `z.object({ text: z.string().trim().min(1, 'Caption cannot be empty').max(150, 'Caption must be 150 characters or fewer'), ... })`.
    - Reject empty/whitespace-only or `> 150` char captions with `400 Bad Request`.
    - Audit/coordinate with Developer B so captions in React use plain JSX `{caption.text}` and never `dangerouslySetInnerHTML`.
    - Audit SQLite queries with Developer E to confirm 100% parameterized queries (`?` placeholders), never string concatenation.
- **Files eventually involved (proposed):**
  - `backend/src/middleware/security.js` — Helmet, CORS config, Origin/CSRF/Content-Type middleware
  - `backend/src/validators/captionValidator.js` — Zod schemas
  - Developer B's caption display component (verification/review only)
- **Required dependencies:** `helmet`, `cors`, `zod`
- **How to test it:**
  - Automated tests for:
    - Unexpected `Origin` -> `403`
    - Missing custom header -> rejected
    - Wrong `Content-Type` on JSON write -> rejected
    - `X-Cache` and `X-Cache-TTL` present in `Access-Control-Expose-Headers`
    - Empty caption (`""`, `"   "`) -> `400`
    - 151-character caption -> `400`
    - 150-character caption -> passes validation
    - React component test passing `<script>alert(1)</script>` or `<img onerror=...>` as caption text and asserting it renders as literal text with no `<script>` element executed.
- **Depends on:** **Developer B** (frontend custom header & plain-text rendering), **Developer E** (SQLite queries & request body structure), **Developer N** (exact Redis cache header names).

### Phase 7: Authentication and Security Testing
- **What needs to be implemented:**
  - Comprehensive backend test suite covering JWT, RBAC, CORS, CSRF, and Zod validation (items 1–8, 10–11 from the project test checklist).
  - Frontend component test verifying XSS-safe rendering (item 9) and Auth0 loading/error/login/logout states.
  - Manual live end-to-end verification checklist with real Auth0 tenant for Google login (or hosted DB fallback) and refresh-token rotation (item 12).
  - Final `AUTH_SECURITY_REPORT.md` categorizing everything into: *Implemented*, *Configured but awaiting credentials*, *Tested successfully*, and *Not implemented*.
- **Files eventually involved (proposed):**
  - `backend/tests/authSecurity.test.js` (or `.ts`)
  - `frontend/src/tests/authAndXss.test.jsx`
  - `AUTH_SECURITY_REPORT.md`
- **Required dependencies:** Test runner (`vitest` or `jest`), `supertest`, `jose` (local test JWKS), `@testing-library/react`.
- **How to test it:** Run backend & frontend test scripts + execute manual live Auth0 browser verification.
- **Depends on:** All teammates (**B**, **E**, **N**) having their base structure in place.

---

## 5. Required Dependencies (Not Installed Yet)

### Frontend (`frontend/package.json`)
| Package | Purpose |
|---|---|
| `@auth0/auth0-react` | Official Auth0 React SDK. Provides `Auth0Provider`, OAuth2 + PKCE flow, in-memory token caching, `getAccessTokenSilently()`, and official refresh-token rotation (`useRefreshTokens: true`). |
| `zod` *(optional on frontend)* | Can reuse caption validation rules for instant UI feedback before sending to the backend. |

### Backend (`backend/package.json`)
| Package | Purpose |
|---|---|
| `express-oauth2-jwt-bearer` | Official Auth0-maintained Express middleware to verify JWT signatures (via JWKS), `iss`, `aud`, and `exp`. |
| `helmet` | Sets secure HTTP response headers (X-Content-Type-Options, X-Frame-Options, etc.) to harden Express. |
| `cors` | Restricts cross-origin browser requests strictly to `http://localhost:5173` and exposes `X-Cache` and `X-Cache-TTL`. |
| `zod` | Validates incoming JSON payloads (rejects empty captions and captions over 150 characters with clean `400` errors). |
| `dotenv` *(if not already added by E)* | Loads `.env` configuration variables (`AUTH0_DOMAIN`, `AUTH0_AUDIENCE`, `ADMIN_SUB`) in local development. |

### Testing DevDependencies
| Package | Purpose |
|---|---|
| `vitest` (or `jest`) | Runs unit and integration tests for backend middleware and frontend components. |
| `supertest` | Sends simulated HTTP requests directly to the Express app in integration tests (testing status codes `401`, `403`, `400`, `200`, headers, etc.). |
| `jose` | Generates real signed RS256 JWTs and a local JWKS in tests so we can test valid, tampered, wrong-audience, and expired tokens reliably without hitting live Auth0. |
| `@testing-library/react` + `@testing-library/jest-dom` | Tests React auth components and verifies HTML payloads like `<script>` render safely as plain text. |

---

## 6. Team Integration Requirements

Before writing code on `feature/auth-security`, I need the following details from each teammate:

### From Developer B (Frontend — React + Vite)
1. **Project setup:** Confirmation of `frontend/package.json`, JavaScript vs TypeScript, and entry file (`main.jsx` / `main.tsx`).
2. **Routing & Layout:** Whether React Router is used and where Login / Logout / User profile UI should mount.
3. **API Client:** Where `fetch` / `axios` calls live so all protected requests consistently attach `Authorization: Bearer <token>`, `X-Requested-With`, and `Content-Type: application/json`.
4. **Caption Rendering:** Location of caption display components to confirm plain React text rendering (no `dangerouslySetInnerHTML`).
5. **Public vs Auth-gated views:** Confirm whether viewing memes/leaderboard is visible before login or requires authentication.

### From Developer E (Backend — Express + SQLite)
1. **Project setup:** `backend/package.json`, JavaScript vs TypeScript, ESM (`import`) vs CommonJS (`require`), and Express app factory vs server listener separation (`app` exported separately makes `supertest` integration tests clean).
2. **Exact Routes & Payloads:** Confirmation of route paths and expected request body fields for:
   - `GET /api/me`
   - `POST /api/captions` (e.g., `{ memeId, text }` or `{ caption }`?)
   - `POST /api/captions/:id/vote`
   - `DELETE /api/admin/captions/:id`
3. **Middleware Hook Points:** Where security middleware (Helmet, CORS, CSRF/Origin) and route auth middleware (`requireAuth`, `attachUserRole`, `requireAdmin`) should be mounted.
4. **SQLite Schema & Queries:** How user identity (`sub`) is stored/referenced in SQLite (e.g., `users` table or `user_sub` column on `captions`/`votes`) and confirmation that all queries use parameterized bindings.

### From Developer N (DevOps — Redis & CI)
1. **Cache Headers:** Exact header names and casing emitted by Redis middleware (expected: `X-Cache` and `X-Cache-TTL`) so CORS `exposedHeaders` matches accurately.
2. **Environment & Secrets:** Exact `.env` / `.env.example` conventions and which GitHub Actions secrets or test env vars will exist in CI.
3. **Gitignore:** Coordination on root `.gitignore` so `.env`, `.env.local`, `node_modules/`, and SQLite `*.db` / `*.sqlite` files are ignored.

---

## 7. Testing Strategy

Testing will be split into **Automated Tests (CI-safe, offline)** and **Live Auth0 Verification (Manual with real credentials)**:

| # | Requirement | Test Type | Verification Method |
|---|---|---|---|
| 1 | Unauthenticated request returns `401` | Backend integration (`supertest`) | Call protected routes with no `Authorization` header -> expect `401`. |
| 2 | Valid authenticated request succeeds | Backend integration (`supertest` + `jose`) | Sign RS256 token with test JWKS (`aud`, `iss`, future `exp`) -> expect `200`/`201`. |
| 3 | Invalid JWT returns `401` | Backend integration | Tamper signature / wrong `aud` / wrong `iss` -> expect `401`. |
| 4 | Expired JWT returns `401` | Backend integration | Sign token with past `exp` -> expect `401`. |
| 5 | Ordinary user cannot delete captions | Backend integration | Valid token with `sub !== ADMIN_SUB` calls `DELETE /api/admin/captions/:id` -> expect `403`. |
| 6 | Admin can delete captions | Backend integration | Valid token with `sub === ADMIN_SUB` calls `DELETE /api/admin/captions/:id` -> expect `200`/`204`. |
| 7 | Empty captions return `400` | Backend integration | Send `""` or `"   "` to `POST /api/captions` -> expect `400`. |
| 8 | Captions > 150 chars return `400` | Backend integration | Send 151-char string -> expect `400`; send 150-char string -> succeeds. |
| 9 | HTML input displayed as plain text | Frontend unit test (RTL) | Render caption `<img src=x onerror=alert(1)>` -> assert literal text appears and no HTML element/script is injected. |
| 10 | Unexpected `Origin` returns `403` | Backend integration | Send `POST /api/captions` with `Origin: http://evil.example` -> expect `403`. |
| 11 | Missing custom header is rejected | Backend integration | Send state-changing request without `X-Requested-With` -> expect `403`. |
| 12 | Refresh-token rotation via Auth0 SDK | Live browser E2E (Manual) | Log in against real Auth0 tenant; inspect Network tab (`oauth/token` grant_type=`refresh_token`) to verify new refresh + access tokens are issued and tokens never appear in `localStorage`. |

---

## 8. Risks and Unresolved Decisions

1. **Empty Repository / Blocked Integration Start:** Because `backend/` and `frontend/` currently only contain `.gitkeep`, actual auth/security files cannot be wired into Express or Vite yet without risking merge conflicts with Developers E and B.
2. **Language & Module Format Unknown:** We still need to align on JavaScript vs TypeScript and ESM vs CommonJS across `backend/` and `frontend/`.
3. **Google OAuth Credentials Availability:** Google Social Login in Auth0 requires a Google Cloud OAuth Client ID/Secret. If unavailable during development, we will configure Auth0's hosted Username-Password database login as the OIDC-compatible fallback and clearly note that in the final report.
4. **Refresh-Token Rotation Requires Live Auth0 Tenant:** Automated unit tests cannot prove real Auth0 refresh-token rotation; Developer J must manually verify this once the Auth0 SPA and API are configured.
5. **Custom CSRF Header Convention:** Exact header name (e.g., `X-Requested-With: XMLHttpRequest` or `X-CSRF-Protection: 1`) must match between Developer B's frontend fetch wrapper and Developer J's Express middleware.
6. **Public vs Protected Read Routes:** Need confirmation from E and B on whether `GET /api/memes` and `GET /api/leaderboard` are public or require `USER` authentication (since the role spec lists "View memes" and "View leaderboard" under `USER`).
7. **Syncing `GET /api/me` with SQLite:** Need confirmation from E whether `/api/me` returns only JWT + role data or also upserts/reads a user record in SQLite.
