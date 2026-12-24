# Meme Battle

One image. Everyone writes a caption. Most votes win.

Users send in memes, an admin approves them, and each published meme has its own captions and leaderboard.

**Auth0 values and deployment: [docs/SETUP.md](docs/SETUP.md)**

## Repository Structure

- `client/` — React + Vite + Tailwind CSS frontend (`http://localhost:5173`)
- `backend/` — Node 22 + Express 5 + SQLite (`better-sqlite3`) + Redis (`ioredis` / `@upstash/redis`) API (`http://localhost:3000/api`)
- `docs/` — Shared API contract and integration handoff docs
- `docker-compose.yml` — Local Redis 7 container (`6379`)
- `.github/workflows/ci.yml` — GitHub Actions CI pipeline

## Teammate Setup

### 1. Start Local Redis (Docker) or Use Upstash Redis

Option A — Local Redis 7 via Docker:
```bash
docker compose up -d
docker compose exec redis redis-cli ping
# Expected: PONG
```

Option B — Upstash Redis REST:
Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in `backend/.env` (takes precedence over `REDIS_URL`).

### 2. Backend Setup (`backend/`)

```bash
cd backend
cp .env.example .env
# Edit backend/.env with REDIS_URL or UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN and Auth0 settings
npm ci
npm run seed
npm run dev
```

### 3. Client Setup (`client/`)

```bash
cd client
cp .env.example .env.local
npm ci
npm run dev
```

## Running Tests

Run backend test files one at a time when pointing `TEST_REDIS_URL` at a shared Redis so keys do not collide:

```bash
cd backend
TEST_REDIS_URL=redis://localhost:6379 npx vitest run tests/api.test.js
TEST_REDIS_URL=redis://localhost:6379 npx vitest run tests/cache.test.js
npx vitest run tests/authJwt.test.js tests/memes.test.js tests/migrations.test.js
npm audit --audit-level=high
```

```bash
cd client
npm test
npm run build
npm audit --audit-level=high
```

## Merge Order & Integration Protocol

Merge feature branches into `main` in this order, running tests after every merge:

1. `feature/backend` -> `main` (run `backend` tests)
2. `feature/auth-security` -> `main` (run `backend` tests + verify `GET /api/me`)
3. `feature/devops-cache` -> `main` (verify CI, `docker-compose.yml`, Redis caching + `X-Cache` headers)
4. `feat/frontend` / `feature/frontend` -> `main` (run `client` tests, `npm run build`, and full local demo)

### Resolving `package-lock.json` Conflicts

If a merge creates conflicts in `backend/package-lock.json` or `client/package-lock.json`:

1. Keep the merged `package.json` with all required dependencies.
2. Accept either lockfile version (`git checkout --ours package-lock.json` or `--theirs`).
3. Regenerate cleanly inside the affected directory:
   ```bash
   npm install --package-lock-only
   npm ci
   ```
4. Commit the regenerated `package-lock.json` and run the test suite.

## Pre-Demo Checklist

- [ ] `git ls-files | grep -E '(^|/)\.env(\.|$)' | grep -v '\.env\.example$'` returns nothing (no secrets committed).
- [ ] Redis responds (`docker compose exec redis redis-cli ping` -> `PONG` or Upstash REST configured in `backend/.env`).
- [ ] `backend` starts on `http://localhost:3000/api` and `GET /api/health` returns `{"status":"ok"}`.
- [ ] `client` starts on `http://localhost:5173` with `VITE_USE_MOCKS=false`.
- [ ] Auth0 login resolves `GET /api/me` (`USER` and `ADMIN` via `ADMIN_SUB`).
- [ ] `GET /api/leaderboard` shows `X-Cache: MISS` -> `X-Cache: HIT` -> write invalidation -> `X-Cache: MISS`.
- [ ] CI workflow is green on `main`.
