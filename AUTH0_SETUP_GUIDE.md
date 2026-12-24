# Meme Battle — Auth0 Setup & Live Verification Guide

**Developer:** J (Authentication & Security)  
**Branch:** `feature/auth-security`

This guide explains how to finish configuring your Auth0 dashboard, populate your local `.env` files (without ever committing secrets), run the backend and frontend locally, and execute live authentication verification.

---

## 1. Auth0 Dashboard Configuration

### A. Single Page Application (`Meme Battle`)
1. Open **Auth0 Dashboard → Applications → Applications → Meme Battle → Settings**.
2. Confirm **Application Type** is **Single Page Application**.
3. Under **Application URIs**, set:
   - **Allowed Callback URLs:** `http://localhost:5173`
   - **Allowed Logout URLs:** `http://localhost:5173`
   - **Allowed Web Origins:** `http://localhost:5173`
4. Scroll to **Refresh Token Rotation** (or **Refresh Token Behavior**):
   - Enable **Rotation** (**ON** / **Rotating**).
   - Set **Reuse Interval** to `0` seconds.
5. Under **Advanced Settings → OAuth / Grant Types**:
   - Confirm **OIDC Conformant** is **ON**.
   - Ensure **Authorization Code** and **Refresh Token** are enabled.
6. Click **Save Changes**.
7. Under **Connections** tab on `Meme Battle`, confirm your login provider is enabled:
   - **Google (`google-oauth2`)** if configured with Google OAuth credentials, **or**
   - **Username-Password-Authentication** (Auth0's hosted database login) as the OIDC-compatible fallback.
8. Copy these **non-secret** values from **Basic Information**:
   - **Domain** (e.g., `your-tenant.us.auth0.com`)
   - **Client ID**

> **Security precaution:** Never copy or expose a **Client Secret** in frontend code, `.env.example`, chat, or Git. A React SPA using Authorization Code Flow + PKCE does not use a Client Secret.

### B. Auth0 API (`Meme Battle API`)
1. Open **Auth0 Dashboard → Applications → APIs → Meme Battle API → Settings**.
2. Confirm:
   - **Identifier (Audience):** `https://meme-battle-api`
   - **Signing Algorithm:** `RS256`
3. Under **Access Settings**, toggle **Allow Offline Access** to **ON** (required for `offline_access` and refresh-token rotation).
4. Click **Save**.

### C. Optional: Display Name in Access Tokens
By default, Auth0 access tokens include `sub` but not `name`, so newly synced users appear as `Anonymous` in SQLite unless you add a custom claim via a Post-Login Action:
1. **Auth0 Dashboard → Actions → Library → Create Action** (Trigger: `Login / Post Login`):
   ```js
   exports.onExecutePostLogin = async (event, api) => {
     api.accessToken.setCustomClaim('https://meme-battle.example/name', event.user.name);
   };
   ```
2. Deploy the Action, add it to the **Login** flow (**Actions → Triggers → post-login**), and set `AUTH_NAME_CLAIM=https://meme-battle.example/name` in `backend/.env`.

### D. Obtain `ADMIN_SUB`
1. Sign in once to your app (or create/locate your admin user in **Auth0 Dashboard → User Management → Users**).
2. Click the user and copy their **`user_id`** (the OIDC `sub` claim, e.g., `google-oauth2|1234567890` or `auth0|65f...`).
3. Set `ADMIN_SUB=<that exact user_id>` in `backend/.env` and restart the backend server.

---

## 2. Environment Variables (Local Only — Never Commit `.env`)

### Frontend (`frontend/.env` from `frontend/.env.example`)
```env
VITE_AUTH0_DOMAIN=<your-auth0-domain>          # e.g. dev-abc123.us.auth0.com
VITE_AUTH0_CLIENT_ID=<your-spa-client-id>      # from Meme Battle -> Settings -> Client ID
VITE_AUTH0_AUDIENCE=https://meme-battle-api
VITE_API_BASE_URL=http://localhost:3000/api
```

### Backend (`backend/.env` from `backend/.env.example`)
```env
PORT=3000
FRONTEND_ORIGIN=http://localhost:5173
DATABASE_PATH=./data/meme-battle.db

ADMIN_SUB=<admin-auth0-user-id>                # empty = nobody is admin

AUTH0_ISSUER_BASE_URL=https://<your-auth0-domain>
AUTH0_AUDIENCE=https://meme-battle-api

AUTH_NAME_CLAIM=name
REDIS_URL=
```
*(Note: `backend/src/config/env.js` also accepts `AUTH0_DOMAIN` if `AUTH0_ISSUER_BASE_URL` is omitted.)*

---

## 3. Running Frontend and Backend Locally

### Backend (`http://localhost:3000/api`)
```powershell
cd backend
npm install --ignore-scripts
Copy-Item .env.example .env
# Edit backend/.env with your Auth0 Issuer Base URL and ADMIN_SUB
npm run dev
```
*(On Windows without Visual Studio C++ Build Tools, `--ignore-scripts` extracts the prebuilt `better-sqlite3` `win32-x64.node` binary bundled in `better-sqlite3@13.2.0` cleanly without running `node-gyp rebuild`.)*

### Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
Copy-Item .env.example .env
# Edit frontend/.env with VITE_AUTH0_DOMAIN and VITE_AUTH0_CLIENT_ID
npm run dev
```

---

## 4. Live Authentication Verification Procedure

Once both `backend/.env` and `frontend/.env` contain your real Auth0 settings, run these checks in the browser (`http://localhost:5173`) and terminal:

1. **Public Route Without Login:** Visit `http://localhost:5173/` and `http://localhost:5173/leaderboard` while logged out. Confirm the meme challenge, captions, and leaderboard (`X-Cache` / `X-Cache-TTL`) load without redirecting to Auth0.
2. **Protected Route Enforcement:** Visit `http://localhost:5173/submit` or `/profile` while logged out. Confirm the page blocks access with "Sign in required" and does not render protected forms.
3. **Login with Auth0:** Click **Log In**, authenticate via Google (or Auth0 hosted database fallback), and verify redirect back to `http://localhost:5173` showing your name/role in the navbar. Check DevTools → Application → Local Storage to confirm **no Auth0 tokens are stored in `localStorage`** (`cacheLocation="memory"`).
4. **Valid Access Token to Backend:** Open `/profile` and confirm `GET /api/me` returns `{ id, name, role }`. Submit a caption on `/submit` and vote on another user's caption.
5. **Reject Missing & Invalid Tokens:**
   ```powershell
   curl.exe -i http://localhost:3000/api/me
   curl.exe -i -H "Authorization: Bearer invalid.token.here" http://localhost:3000/api/me
   ```
   Both must return HTTP `401`.
6. **USER vs ADMIN Permissions:**
   - Sign in as a non-admin user (`sub !== ADMIN_SUB`): `/profile` shows `USER`; `DELETE /api/admin/captions/1` returns HTTP `403`.
   - Sign in as the user matching `ADMIN_SUB`: `/profile` shows `ADMIN`, the **Admin** link appears, and deleting a caption returns HTTP `204`.
7. **Token Refresh Behavior:** With `useRefreshTokens={true}` and `offline_access` enabled, inspect DevTools → Network during silent token renewal (`oauth/token` with `grant_type=refresh_token`) to verify Auth0 issues a fresh access token and rotates the refresh token.
8. **Logout:** Click **Log Out**, confirm Auth0 redirects back to `http://localhost:5173`, the user badge disappears, and `/submit` / `/profile` require signing in again.

---

## 5. Security Precautions Checklist
- `.gitignore` and `backend/.gitignore` / `frontend/.gitignore` exclude `.env`, `.env.*` (except `.env.example`), `node_modules/`, `dist/`, `data/`, `*.db`, and `*.sqlite`.
- Backend enforces `helmet()`, exact CORS origin (`http://localhost:5173`), `Origin` validation, `X-Requested-With: XMLHttpRequest` CSRF guard, `application/json` validation on body writes, RS256 JWKS verification, server-side `ADMIN_SUB` check, Zod `1..150` char validation, and parameterized SQLite queries.
- Frontend renders captions with plain JSX (`{caption.text}`) and never uses `dangerouslySetInnerHTML`.
