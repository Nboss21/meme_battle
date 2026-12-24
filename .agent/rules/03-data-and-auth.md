---
trigger: always_on
---
# API and session boundaries
Use a shared typed interface for mock and HTTP implementations. Components consume domain models only. Keep endpoint paths, envelope parsing, error normalization and HTTP headers in one place. Verify unknown JSON at runtime. Distinguish server data from local draft and pending UI. Never silently replace a failed real request with mock data. Mock mode is explicit, visibly labeled, restricted to development or tests and excluded from production execution.
Use the team's OIDC SDK wrapper and API access token. Never collect passwords, parse tokens as proof of authority, store credentials in browser storage, log tokens or expose secrets via VITE_ variables. Server permissions are authoritative. Render captions as plain JSX text. No raw HTML injection. Allow only trusted image schemes and sources. Send authorization only to configured API origin. Follow the team's CSRF and CORS contract. Never weaken server policy, set browser Origin manually or use no-cors.
Handle duplicate clicks, race conditions and account changes. Disable pending writes. Never automatically replay a write after login or network failure. Clear user-specific state on logout. Display real cache metadata only when present, including zero TTL. Never simulate a real cache hit, rotation or security check.
