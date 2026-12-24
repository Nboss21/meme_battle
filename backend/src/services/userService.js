import crypto from 'node:crypto';
import { hashPassword, verifyPassword } from '../lib/localAuth.js';
import { HttpError } from '../utils/httpError.js';

const DEFAULT_NAME = 'Anonymous';
const PG_UNIQUE_VIOLATION = '23505';

export function computeBadges({ captionCount, votesReceived, battleWins, approvedSubmissions, topThreeCount = 0 }) {
  const badges = [];
  if (battleWins >= 1) badges.push({ id: 'first-win', label: 'First Win', tone: 'primary' });
  if (votesReceived >= 5) badges.push({ id: 'crowd-favorite', label: 'Crowd Favorite', tone: 'success' });
  if (captionCount >= 5) badges.push({ id: 'caption-machine', label: 'Caption Machine', tone: 'secondary' });
  if (approvedSubmissions >= 1) badges.push({ id: 'meme-curator', label: 'Meme Curator', tone: 'accent-pink' });
  if (topThreeCount >= 2 || votesReceived >= 10) badges.push({ id: 'hot-streak', label: 'Hot Streak', tone: 'danger' });
  return badges;
}

export function createUserService({ db, adminSub, adminEmail = '', nameClaim }) {
  const normalizedAdminEmail = adminEmail.trim().toLowerCase();

  return {
    async syncFromClaims(claims) {
      const rawName = claims[nameClaim];
      const name = typeof rawName === 'string' && rawName.trim() ? rawName.trim() : null;
      const claimEmail = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : null;
      const isConfiguredAdmin = Boolean(
        (adminSub && claims.sub === adminSub) ||
          (normalizedAdminEmail && claimEmail && claimEmail === normalizedAdminEmail),
      );
      const isLocal = claims.provider === 'local' || String(claims.sub).startsWith('local:');
      if (isLocal) {
        const { rows } = await db.query(
          'SELECT id, name, email, role, avatar_color AS "avatarColor" FROM users WHERE id = $1',
          [claims.sub],
        );
        if (!rows[0]) throw new HttpError(401, 'UNAUTHORIZED', 'Account no longer exists');
        if (isConfiguredAdmin && rows[0].role !== 'ADMIN') {
          const updated = await db.query(
            'UPDATE users SET role = \'ADMIN\' WHERE id = $1 RETURNING id, name, email, role, avatar_color AS "avatarColor"',
            [claims.sub],
          );
          return updated.rows[0];
        }
        return rows[0];
      }

      const role = isConfiguredAdmin ? 'ADMIN' : 'USER';
      const { rows } = await db.query(
        `INSERT INTO users (id, name, email, role)
         VALUES ($1, COALESCE($2, $5), $3, $4)
         ON CONFLICT (id) DO UPDATE
           SET name = CASE
                        WHEN users.name = $5 AND $2 IS NOT NULL THEN $2
                        ELSE users.name
                      END,
               email = COALESCE($3, users.email),
               role = $4
         RETURNING id, name, email, role, avatar_color AS "avatarColor"`,
        [claims.sub, name, claimEmail, role, DEFAULT_NAME],
      );
      return rows[0];
    },

    async updateProfile(userId, { name, avatarColor }) {
      const sets = [];
      const params = [];
      if (name !== undefined) {
        params.push(name);
        sets.push(`name = $${params.length}`);
      }
      if (avatarColor !== undefined) {
        params.push(avatarColor);
        sets.push(`avatar_color = $${params.length}`);
      }
      params.push(userId);
      const { rows } = await db.query(
        `UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}
         RETURNING id, name, email, role, avatar_color AS "avatarColor"`,
        params,
      );
      if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'User not found');
      return rows[0];
    },

    async registerLocal({ name, email, password }) {
      const id = `local:${crypto.randomUUID()}`;
      const passwordHash = await hashPassword(password);
      const role = normalizedAdminEmail && email === normalizedAdminEmail ? 'ADMIN' : 'USER';
      try {
        const { rows } = await db.query(
          `INSERT INTO users (id, name, email, password_hash, role)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, name, email, role, avatar_color AS "avatarColor"`,
          [id, name, email, passwordHash, role],
        );
        return rows[0];
      } catch (err) {
        if (err.code === PG_UNIQUE_VIOLATION) {
          throw new HttpError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
        }
        throw err;
      }
    },

    async verifyLocalLogin({ email, password }) {
      const { rows } = await db.query(
        'SELECT id, name, email, role, avatar_color AS "avatarColor", password_hash FROM users WHERE email = $1',
        [email],
      );
      const user = rows[0];
      if (!user || !user.password_hash) {
        throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }
      const ok = await verifyPassword(password, user.password_hash);
      if (!ok) {
        throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }
      if (normalizedAdminEmail && user.email === normalizedAdminEmail && user.role !== 'ADMIN') {
        await db.query("UPDATE users SET role = 'ADMIN' WHERE id = $1", [user.id]);
        user.role = 'ADMIN';
      }
      return { id: user.id, name: user.name, email: user.email, role: user.role, avatarColor: user.avatarColor };
    },

    async getStats(userId) {
      const [capStatsRes, subStatsRes, winsRes, recentRes] = await Promise.all([
        db.query(
          `SELECT COUNT(DISTINCT c.id)::int AS "captionCount",
                  COALESCE(COUNT(v.user_id), 0)::int AS "votesReceived"
           FROM captions c
           LEFT JOIN votes v ON v.caption_id = c.id
           WHERE c.user_id = $1`,
          [userId],
        ),
        db.query(
          `SELECT status, COUNT(*)::int AS count
           FROM meme_submissions
           WHERE submitted_by = $1
           GROUP BY status`,
          [userId],
        ),
        db.query(
          `WITH ranked AS (
             SELECT c.meme_id, c.user_id, COUNT(v.user_id) AS vote_count,
                    ROW_NUMBER() OVER (PARTITION BY c.meme_id ORDER BY COUNT(v.user_id) DESC, c.created_at ASC, c.id ASC) AS rn
             FROM captions c
             LEFT JOIN votes v ON v.caption_id = c.id
             GROUP BY c.id
           )
           SELECT COUNT(*) FILTER (WHERE rn = 1 AND vote_count > 0)::int AS wins,
                  COUNT(*) FILTER (WHERE rn <= 3 AND vote_count > 0)::int AS "topThree"
           FROM ranked
           WHERE user_id = $1`,
          [userId],
        ),
        db.query(
          `SELECT c.id,
                  c.meme_id AS "memeId",
                  m.title AS "memeTitle",
                  c.text,
                  c.created_at AS "createdAt",
                  COUNT(v.user_id)::int AS votes
           FROM captions c
           JOIN memes m ON m.id = c.meme_id
           LEFT JOIN votes v ON v.caption_id = c.id
           WHERE c.user_id = $1
           GROUP BY c.id, m.title
           ORDER BY c.created_at DESC, c.id DESC
           LIMIT 20`,
          [userId],
        ),
      ]);

      const submissions = { pending: 0, approved: 0, rejected: 0 };
      for (const row of subStatsRes.rows) {
        const key = String(row.status).toLowerCase();
        if (key in submissions) submissions[key] = row.count;
      }

      const captionCount = capStatsRes.rows[0]?.captionCount ?? 0;
      const votesReceived = capStatsRes.rows[0]?.votesReceived ?? 0;
      const battleWins = winsRes.rows[0]?.wins ?? 0;
      const topThreeCount = winsRes.rows[0]?.topThree ?? 0;

      return {
        captionCount,
        votesReceived,
        battleWins,
        submissions,
        badges: computeBadges({
          captionCount,
          votesReceived,
          battleWins,
          approvedSubmissions: submissions.approved,
          topThreeCount,
        }),
        recentCaptions: recentRes.rows,
      };
    },
  };
}
