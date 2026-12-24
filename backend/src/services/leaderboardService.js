import { invalidateCacheKey, readThroughCache } from '../config/cache.js';
import { computeBadges } from './userService.js';

export const LEADERBOARD_TTL_SECONDS = 30;
export const leaderboardKey = (memeId) => `leaderboard:${memeId}`;
export const GLOBAL_LEADERBOARD_KEY = 'leaderboard:global';

const RANKED_QUERY = `
  SELECT ROW_NUMBER() OVER (ORDER BY COUNT(v.user_id) DESC, c.created_at ASC, c.id ASC)::int AS rank,
         c.id AS "captionId",
         c.user_id AS "authorId",
         u.name AS author,
         u.avatar_color AS "authorAvatarColor",
         c.text,
         COUNT(v.user_id)::int AS votes
  FROM captions c
  JOIN users u ON u.id = c.user_id
  LEFT JOIN votes v ON v.caption_id = c.id
  WHERE c.meme_id = $1
  GROUP BY c.id, u.name, u.avatar_color
  ORDER BY rank
`;

const GLOBAL_QUERY = `
  WITH caption_scores AS (
    SELECT c.id, c.meme_id, c.user_id, COUNT(v.user_id)::int AS vote_count,
           ROW_NUMBER() OVER (PARTITION BY c.meme_id ORDER BY COUNT(v.user_id) DESC, c.created_at ASC, c.id ASC) AS rn
    FROM captions c
    LEFT JOIN votes v ON v.caption_id = c.id
    GROUP BY c.id
  ),
  approved_counts AS (
    SELECT submitted_by AS user_id, COUNT(*)::int AS approved_submissions
    FROM meme_submissions
    WHERE status = 'APPROVED'
    GROUP BY submitted_by
  )
  SELECT u.id AS "userId",
         u.name AS "displayName",
         u.avatar_color AS "avatarColor",
         COUNT(cs.id)::int AS "captionCount",
         COALESCE(SUM(cs.vote_count), 0)::int AS "votesReceived",
         COUNT(*) FILTER (WHERE cs.rn = 1 AND cs.vote_count > 0)::int AS "battleWins",
         COUNT(*) FILTER (WHERE cs.rn <= 3 AND cs.vote_count > 0)::int AS "topThree",
         COALESCE(ac.approved_submissions, 0)::int AS "approvedSubmissions"
  FROM users u
  JOIN caption_scores cs ON cs.user_id = u.id
  LEFT JOIN approved_counts ac ON ac.user_id = u.id
  GROUP BY u.id, u.name, u.avatar_color, ac.approved_submissions
  ORDER BY "votesReceived" DESC, "battleWins" DESC, "captionCount" ASC
  LIMIT 50
`;

export function createLeaderboardService({ db, memeService, cache }) {
  return {
    async getCurrent(userId = null, memeId = null) {
      const meme = memeId ? await memeService.getById(memeId) : await memeService.getCurrent();
      if (!meme) return { data: [], cacheStatus: 'BYPASS', ttl: 0 };

      const result = await readThroughCache({
        cache,
        key: leaderboardKey(meme.id),
        ttlSeconds: LEADERBOARD_TTL_SECONDS,
        load: async () => {
          const { rows } = await db.query(RANKED_QUERY, [meme.id]);
          return rows;
        },
      });
      return {
        ...result,
        data: result.data.map((entry) => ({
          ...entry,
          isOwner: Boolean(userId && entry.authorId === userId),
        })),
      };
    },

    async getGlobal(userId = null) {
      const result = await readThroughCache({
        cache,
        key: GLOBAL_LEADERBOARD_KEY,
        ttlSeconds: LEADERBOARD_TTL_SECONDS,
        load: async () => {
          const { rows } = await db.query(GLOBAL_QUERY);
          return rows.map((row, idx) => ({
            rank: idx + 1,
            userId: row.userId,
            displayName: row.displayName,
            avatarColor: row.avatarColor,
            captionCount: row.captionCount,
            votesReceived: row.votesReceived,
            battleWins: row.battleWins,
            badges: computeBadges({
              captionCount: row.captionCount,
              votesReceived: row.votesReceived,
              battleWins: row.battleWins,
              approvedSubmissions: row.approvedSubmissions,
              topThreeCount: row.topThree,
            }),
          }));
        },
      });
      return {
        ...result,
        data: result.data.map((entry) => ({
          ...entry,
          isOwner: Boolean(userId && entry.userId === userId),
        })),
      };
    },

    async invalidate(memeId) {
      await invalidateCacheKey(cache, leaderboardKey(memeId));
    },
  };
}
