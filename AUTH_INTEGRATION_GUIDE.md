# Meme Battle — Developer B Frontend Integration Guide

**Author:** Developer J (Authentication & Security)  
**Branch:** `feature/auth-security`  
**Audience:** Developer B (Frontend — React + Vite + Tailwind)

This guide lists the authentication and security modules already implemented in `frontend/src/` so you can build or style the UI without reimplementing Auth0, token handling, or security headers.

---

## 1. Auth0 Provider (`frontend/src/auth/Auth0ProviderWithNavigate.jsx`)

Wrap `<App />` inside `<BrowserRouter>` with `<Auth0ProviderWithNavigate>`:

```jsx
import { BrowserRouter } from 'react-router-dom';
import { Auth0ProviderWithNavigate } from './auth/Auth0ProviderWithNavigate.jsx';

<BrowserRouter>
  <Auth0ProviderWithNavigate>
    <App />
  </Auth0ProviderWithNavigate>
</BrowserRouter>
```

- **Exports:**
  - `Auth0ProviderWithNavigate` (`frontend/src/auth/Auth0ProviderWithNavigate.jsx`)
  - `getAuthConfig()`, `isAuthConfigured()` (`frontend/src/auth/authConfig.js`)
- **Built-in behavior:**
  - Uses `@auth0/auth0-react` with PKCE, `cacheLocation="memory"` (no tokens in `localStorage`), `useRefreshTokens={true}`, and `scope: 'openid profile email offline_access'`.
  - Reads `VITE_AUTH0_DOMAIN`, `VITE_AUTH0_CLIENT_ID`, and `VITE_AUTH0_AUDIENCE` from `frontend/.env`.
  - Shows a safe setup message if env vars are missing instead of crashing.
  - Preserves `appState.returnTo` on redirect callback.

---

## 2. Protected Routes (`frontend/src/components/ProtectedRoute.jsx`)

Wrap any route that requires a logged-in user (e.g., `/submit`, `/profile`, `/admin`):

```jsx
import { ProtectedRoute } from './components/ProtectedRoute.jsx';

<Route
  path="/submit"
  element={
    <ProtectedRoute>
      <SubmitCaptionPage api={api} />
    </ProtectedRoute>
  }
/>
```

- Handles `isLoading` ("Checking authentication...") and Auth0 `error` states automatically.
- Blocks unauthenticated access and presents a **Log In** button calling `loginWithRedirect({ appState: { returnTo: location.pathname } })`.

---

## 3. Navbar & Auth State (`frontend/src/components/Navbar.jsx`)

Use `useAuth0()` directly anywhere inside `<Auth0ProviderWithNavigate>` (as done in `Navbar.jsx`):
- `isAuthenticated`, `isLoading`, `error`, `user` (`user.name`, `user.email`, `user.sub`)
- Login: `loginWithRedirect({ appState: { returnTo: window.location.pathname } })`
- Logout: `logout({ logoutParams: { returnTo: window.location.origin } })`

---

## 4. Authenticated API Client & Access Tokens (`frontend/src/api/apiClient.js`)

Create the API helper in `App.jsx` (or a context/hook) using `getAccessTokenSilently`:

```js
import { useAuth0 } from '@auth0/auth0-react';
import { createAuthenticatedApi } from './api/apiClient.js';

const { getAccessTokenSilently } = useAuth0();
const api = useMemo(() => createAuthenticatedApi(getAccessTokenSilently), [getAccessTokenSilently]);
```

- **Authenticated methods on `api`:**
  - `api.getMe()` → `GET /api/me` → returns `{ id, name, role }`
  - `api.createCaption({ memeId, text })` → `POST /api/captions`
  - `api.voteCaption(captionId)` → `POST /api/captions/:id/vote`
  - `api.deleteAdminCaption(captionId)` → `DELETE /api/admin/captions/:id`
- **Public helpers (no login required):**
  - `fetchCurrentMeme()` → `GET /api/memes/current`
  - `fetchCaptions()` → `GET /api/captions`
  - `fetchLeaderboard()` → `GET /api/leaderboard` → returns `{ data, cacheStatus, cacheTtl }` using `X-Cache` and `X-Cache-TTL`
- **Required security headers handled automatically:**
  - `Authorization: Bearer <access_token>`
  - `X-Requested-With: XMLHttpRequest` on all write requests (`POST`, `DELETE`, etc.)
  - `Content-Type: application/json` when a JSON body is sent (omitted on empty-body votes/deletes)
- **Validation helper:** `captionFormSchema` (Zod schema enforcing trimmed `1..150` chars).

---

## 5. Admin Authorization & XSS Rules

1. **Admin checks in UI:** Fetch `api.getMe()` once `isAuthenticated` is `true` (see `frontend/src/App.jsx`). Only show admin controls when `me?.role === 'ADMIN'`. The backend always enforces `ADMIN_SUB` independently and returns HTTP `403` for non-admins.
2. **XSS protection:** Always render user captions as plain React text (`<p>{caption.text}</p>`), as in `frontend/src/components/CaptionList.jsx`. **Never** use `dangerouslySetInnerHTML`.
3. **Never touch `localStorage` for tokens** and **never** include any Client Secret in frontend files.
