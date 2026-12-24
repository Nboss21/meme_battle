I already have an existing Meme Battle frontend and backend. I want you to finish and improve the existing project, not rebuild it from scratch.

Act as a senior full-stack developer. Inspect the complete repository, understand the existing implementation, identify unfinished features and bugs, and fix them.

### 1. Preserve my existing frontend

- My frontend is already developed.
- Do not create a new frontend.
- Do not replace the existing design or rebuild the pages.
- Inspect all existing React components, pages, styles and functionality.
- Finish incomplete pages, forms, buttons, navigation and API integrations.
- Fix broken functionality and responsive issues.
- Keep the current design and improve it only where necessary.
- Remove mock data when real backend integration is available.
- Make sure every visible feature works.

### 2. Implement the new Meme Battle features

**Meme submissions**

- Admins can publish memes directly.
- Normal users can submit memes for admin approval.
- User submissions start with PENDING status.
- Admins can approve or reject submissions.
- Approved memes become publicly visible.
- Preserve the original submitter's name when an admin approves a meme.
- Users can see their submission status.

**Individual meme competitions**

- Every published meme has its own competition.
- Users can submit captions for each meme.
- Users can vote for captions.
- Each meme has an independent leaderboard.
- Show caption author, caption text, vote count and rank.
- Prevent duplicate votes and self-voting.
- Keep the existing voting and scoring rules.

**Admin and user features**

- Complete the existing admin dashboard.
- Add meme moderation if missing.
- Complete the user dashboard.
- Allow users to track their submissions.
- Ensure admin-only operations are protected.

### 3. Google authentication

Implement Google sign-in using Auth0.

I have not received the final credentials and configuration details from my teammates yet.

Do not wait for them to implement the authentication structure.

Instead:

- Prepare the Auth0 React SDK integration.
- Prepare backend JWT verification.
- Implement login and logout.
- Implement protected routes.
- Implement role-based authorization.
- Prepare refresh-token support.
- Use environment variables for every credential.
- Create `.env.example` files with clearly named placeholders.
- Never invent credentials.
- Never hardcode secrets.
- Never commit `.env` files.

Use placeholders until I receive the real configuration.

Clearly document exactly where I must enter each value when my teammates provide it.

The application should still support local development of non-authenticated public features while credentials are unavailable. Do not weaken protected routes or create fake authentication as a workaround.

### 4. Backend and database

Inspect the existing Express and SQLite implementation.

- Preserve existing working APIs.
- Add missing endpoints only when needed.
- Support multiple meme competitions.
- Add safe database migrations.
- Preserve existing data.
- Keep foreign keys and validation.
- Maintain Redis as optional.
- Fix all frontend/backend integration problems.

### 5. Cloud deployment preparation

I do not have deployment URLs yet.

Prepare deployment configuration that can generate its own URLs through the hosting platform.

- Prepare backend deployment.
- Prepare frontend deployment.
- Configure environment-variable placeholders.
- Prepare persistent SQLite storage or explain the necessary storage configuration.
- Prepare CORS configuration.
- Document Auth0 callback URLs that will be needed after deployment.
- Do not invent URLs.
- Do not claim deployment succeeded unless it actually did.

### 6. Testing and fixing

Inspect and test the complete application.

- Run existing backend tests.
- Add tests for new features.
- Run the frontend production build.
- Fix broken API connections.
- Fix console errors.
- Fix incomplete components.
- Check authorization and validation.
- Check meme submission and approval.
- Check independent leaderboards.
- Check voting rules.

Do not remove tests just to make them pass.

### 7. Final report

At the end, provide:

1. What was already working.
2. What you fixed.
3. What new features you implemented.
4. What remains unfinished.
5. Files changed.
6. Tests and build results.
7. Environment variables I must fill in later.
8. What information I need from my teammates.
9. Exact local run commands.
10. Cloud deployment steps and generated URLs if actually deployed.

IMPORTANT:

- Work on my existing project.
- Preserve the existing frontend design.
- Do not create a second frontend.
- Do not rewrite working code unnecessarily.
- Do not hardcode credentials.
- Do not expose secrets.
- Do not overwrite other teammates' work.
- Make the application functional, not just visually complete.

Start with a project audit, then fix and finish the existing implementation in small stages.
