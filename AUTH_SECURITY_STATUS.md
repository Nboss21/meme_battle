# Meme Battle — Auth & Security Status Tracker

**Developer:** J (Authentication & Security)  
**Branch:** `feature/auth-security`  
**Last Updated:** 2026-12-24  
**Current Phase:** Phase 1 Complete (Inspect Before Coding) — Awaiting approval to proceed to Phase 2

---

## 1. Phase 1 Inspection Findings

- **Git State:**
  - Active branch: `feature/auth-security`
  - Local `main` and remote `origin/main` are both at initial commit `f186aa1` (`first commit`).
  - No other remote branches exist on `origin`.
- **Existing Files in Repository:**
  - `README.md` (contains `# meme_battle`)
  - `backend/.gitkeep`
  - `frontend/.gitkeep`
  - `AUTH_SECURITY_IMPLEMENTATION_PLAN.md` (planning document created in preparation phase)
  - `AUTH_SECURITY_STATUS.md` (this status tracker)
- **Existing Files Relevant to Authentication:**
  - **None yet** in application code. There are currently no `package.json` files, no Express server, no React + Vite app, no `.env.example`, no `.gitignore`, and no existing auth/security middleware.
  - Planning/status docs relevant to auth: `AUTH_SECURITY_IMPLEMENTATION_PLAN.md`, `AUTH_SECURITY_STATUS.md`.
- **Language & Module Conventions (JS/TS, ESM/CommonJS):**
  - **Not yet established.** Neither `backend/` nor `frontend/` has source files, `package.json`, or `tsconfig.json`.
- **Teammate Implementations Observed:**
  - **Developer B (Frontend):** Not yet present in repository.
  - **Developer E (Backend & SQLite):** Not yet present in repository.
  - **Developer N (DevOps & Redis):** Not yet present in repository.

---

## 2. Work Tracker (Completed / Pending / Blocked)

### Completed
- [x] **Phase 1 — Repository & Branch Inspection:** Verified branch `feature/auth-security`, checked `origin/main`, confirmed no existing code or conflicts.
- [x] **Auth0 Base Setup (by Developer J in Auth0 Dashboard):**
  - Created SPA application `Meme Battle` (`http://localhost:5173` for Callback, Logout, Web Origins).
  - Created API `Meme Battle API` with Identifier `https://meme-battle-api` and `RS256` signing algorithm.
- [x] Created `AUTH_SECURITY_IMPLEMENTATION_PLAN.md`.
- [x] Created `AUTH_SECURITY_STATUS.md`.

### In Progress / Next Up
- [ ] **Phase 2 — Auth0 Dashboard Configuration (Guidance & Verification):**
  - Enable **Allow Offline Access** on `Meme Battle API`.
  - Enable **Refresh Token Rotation** on `Meme Battle` SPA.
  - Configure **Google** social connection (or verify hosted Username-Password fallback).
  - Double-check Callback, Logout, Web Origins, Audience, and `RS256`.
  - Note non-secret config values locally (`AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_AUDIENCE`, `ADMIN_SUB`) — **never paste or commit any Client Secret**.

### Pending (Phases 3–8)
- [ ] **Phase 3:** Frontend `@auth0/auth0-react` integration (Universal Login, PKCE, memory cache, `getAccessTokenSilently()`, loading/error states).
- [ ] **Phase 4:** Backend `express-oauth2-jwt-bearer` JWT validation (`iss`, `aud`, `exp`, `RS256`, `401`).
- [ ] **Phase 5:** Server-side RBAC (`USER` / `ADMIN` via `ADMIN_SUB`, `requireAdmin` -> `403`).
- [ ] **Phase 6:** Protected routes (`GET /api/me`, `POST /api/captions`, `POST /api/captions/:id/vote`, `DELETE /api/admin/captions/:id`).
- [ ] **Phase 7:** Security middleware (Helmet, strict CORS with `X-Cache` & `X-Cache-TTL`, preflight `OPTIONS` before CSRF, Origin check, custom header check, `application/json` check, Zod validation `1..150` chars, plain-text React rendering, parameterized SQL check, `.env.example`, `.gitignore`).
- [ ] **Phase 8:** Automated unit/integration tests + live Auth0 refresh-token rotation test + `AUTH_SECURITY_REPORT.md`.

### Blocked (Waiting on Teammates)
- **Blocked on Developer B:** Need `frontend/package.json`, Vite + React structure, JS vs TS decision, API fetch client, and UI mount points before writing Phase 3 frontend auth code.
- **Blocked on Developer E:** Need `backend/package.json`, Express app structure, JS vs TS and ESM (`import`) vs CommonJS (`require`) conventions, route definitions, and SQLite schema details before wiring Phases 4–7 backend code.
- **Blocked on Developer N:** Need exact Redis cache header names (`X-Cache`, `X-Cache-TTL`), `.gitignore` rules, and CI environment variable conventions before finalizing Phase 7 CORS/CI setup.

---

## 3. Integration Questions for Teammates

### For Developer B (Frontend — React + Vite)
1. Will `frontend/` use **JavaScript** (`.jsx`) or **TypeScript** (`.tsx`)?
2. What will the entry file be (`frontend/src/main.jsx` or `main.tsx`), and are you using React Router?
3. Where will API calls live (e.g., a shared `fetch` helper or `axios` instance) so we can automatically attach `Authorization: Bearer <token>`, `Content-Type: application/json`, and our custom CSRF header?
4. Where in the UI (e.g., Navbar / Header) should the **Login**, **Logout**, and **User Info** components appear?
5. Will viewing memes and the leaderboard require signing in, or should those be visible to unauthenticated visitors while posting/voting require login?
6. Can you confirm all caption text will render as plain React JSX (`{caption.text}`) without `dangerouslySetInnerHTML`?

### For Developer E (Backend — Express + SQLite)
1. Will `backend/` use **JavaScript** or **TypeScript**, and **ESM** (`"type": "module"`, `import`) or **CommonJS** (`require`)?
2. Will you export the Express `app` separately from `app.listen(...)` (which makes `supertest` automated security testing much cleaner)?
3. What exact route paths and JSON field names will you use for:
   - `GET /api/me`
   - `POST /api/captions` (e.g., `{ memeId, text }` or `{ caption }`?)
   - `POST /api/captions/:id/vote`
   - `DELETE /api/admin/captions/:id`
4. How should `GET /api/me` work—should it return only the verified Auth0 `sub` + server-computed `role`, or also read/create a user profile row in SQLite?
5. How will user IDs (`sub` strings from Auth0 like `google-oauth2|...` or `auth0|...`) be stored in SQLite tables, and can we confirm every SQL query uses parameterized placeholders (`?`)?

### For Developer N (DevOps — Redis & GitHub Actions)
1. What exact HTTP header names and casing will Redis caching middleware set (confirming `X-Cache` and `X-Cache-TTL`) so CORS `exposedHeaders` matches exactly?
2. Should `.env.example` and `.gitignore` live at the repository root, inside `backend/` & `frontend/`, or both?
3. What Node.js version and test command (`npm test`) will GitHub Actions run, and which mock/test environment variables (`AUTH0_DOMAIN`, `AUTH0_AUDIENCE`, `ADMIN_SUB`) will CI provide?

---

## 4. Clear Next-Step Checklist

1. **[You — Now]** Review Phase 1 findings above and reply to approve moving to **Phase 2 (Auth0 Dashboard Configuration)**.
2. **[Phase 2]** Walk through Auth0 Dashboard settings step-by-step:
   - Enable **Allow Offline Access** on `Meme Battle API`.
   - Enable **Refresh Token Rotation** on `Meme Battle` SPA.
   - Verify **Google** social connection (or hosted database fallback).
   - Confirm Callback/Logout/Web Origins (`http://localhost:5173`), Audience (`https://meme-battle-api`), and `RS256`.
3. **[Team Coordination]** Share the integration questions above with Developers B, E, and N so their repo structure aligns cleanly when pushed.
4. **[Phases 3–8]** Once Phase 2 is confirmed and teammate base files (or agreed project structure) are ready, implement and test one phase at a time with your approval after each step.
