# Setup: Auth0 values and deployment

Browsing works without any of this. Signing in, posting, voting and admin pages stay locked until Auth0 is configured.

## 1. Where each value goes

Copy the templates first: `backend/.env.example` to `backend/.env`, and `client/.env.example` to `client/.env.local`. Both copies are ignored by Git.

| Value | Where to find it in Auth0 | Put it in |
|---|---|---|
| Domain, e.g. `YOUR_TENANT.us.auth0.com` | Applications > your Single Page Application > Settings | `VITE_AUTH0_DOMAIN` (client) |
| The same domain with `https://` in front | same | `AUTH0_ISSUER_BASE_URL` (backend) |
| Client ID | same page | `VITE_AUTH0_CLIENT_ID` (client) |
| API Identifier | Applications > APIs > your API > Settings | `VITE_AUTH0_AUDIENCE` (client) **and** `AUTH0_AUDIENCE` (backend); they must be identical |
| Admin's `user_id`, e.g. `google-oauth2\|1234` | User Management > Users, after that person signed in once | `ADMIN_SUB` (backend) |
| Name claim, see 2.4 | you choose it | `AUTH_NAME_CLAIM` (backend) |

The app never needs the **Client Secret** or anybody's token. Do not paste them into files, chats or commits. Restart both servers after changing a value.

## 2. Auth0 dashboard

1. **Application** (type: Single Page Application). Set Allowed Callback URLs, Allowed Logout URLs and Allowed Web Origins to `http://localhost:5173`. Turn on Refresh Token Rotation.
2. **API** (signing algorithm RS256). Turn on Allow Offline Access.
3. **Google**: Authentication > Social > Google, enabled for the application. Use your own Google client ID and secret (entered in Auth0 only). Auth0's shared development keys do not keep people signed in after a page reload.
4. **Names**: access tokens carry no name, so authors show as "Anonymous" until you add a post-login Action:

   ```js
   exports.onExecutePostLogin = async (event, api) => {
     api.accessToken.setCustomClaim('https://meme-battle.example/name', event.user.name);
   };
   ```

   Then set `AUTH_NAME_CLAIM=https://meme-battle.example/name`. This is only a label; the address does not have to exist.

### Staying signed in

Tokens are kept in memory, not in browser storage, and refresh tokens rotate. After a page reload the app asks Auth0 again in the background. Browsers that block third-party cookies (Safari, Firefox, some Chrome setups) refuse this, so people there must click Sign In again after a reload. An Auth0 custom domain fixes that.

## 3. Deploying on Render

`render.yaml` describes both services. Render creates the URLs. The API needs a **paid** plan, because SQLite needs a persistent disk; without one, every deploy would erase all data. The client is a free static site.

1. Push the repository. In Render: New > Blueprint > choose it.
2. Fill in the Auth0 values. You do not know the URLs yet, so enter `http://localhost:5173` for `FRONTEND_ORIGIN` and `http://localhost:3000/api` for `VITE_API_URL`.
3. When both services exist, copy their URLs from the dashboard and correct these two:
   - `FRONTEND_ORIGIN` (API service) = the client URL
   - `VITE_API_URL` (client service) = the API URL followed by `/api`
4. Redeploy both. The client must be **rebuilt**, because Vite writes the values into the files.
5. In Auth0, add the client URL to Allowed Callback URLs, Allowed Logout URLs and Allowed Web Origins (comma-separated, keep the localhost one).
6. Check: `<API URL>/api/health` answers `{"status":"ok"}`, and the client shows the meme.

Redis is optional. To use it, set both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`; this also turns on rate limiting.

On another host, set the same variables, plus `NODE_ENV=production`, `TRUST_PROXY=1`, a `DATABASE_PATH` on a persistent disk, and a rule that serves `index.html` for unknown client paths. Never set `DEV_AUTH_BYPASS` on a server.

## 4. Database changes

Schema updates run by themselves when the API starts. Before changing an existing database, it saves a copy next to it named `*.backup.db`.
