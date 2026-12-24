import { invalidateCacheKey, readThroughCache } from '../config/cache.js';
import { withTransaction } from '../config/database.js';
import { HttpError } from '../utils/httpError.js';
import { GLOBAL_LEADERBOARD_KEY } from './leaderboardService.js';

const PG_UNIQUE_VIOLATION = '23505';
export const CAPTIONS_LIST_KEY = 'captions:all';
export const captionsMemeKey = (memeId) => `captions:meme:${memeId}`;
export const CAPTIONS_TTL_SECONDS = 30;

const SELECT_CAPTIONS = `
  SELECT c.id,
         c.meme_id AS "memeId",
         c.user_id AS "authorId",
         c.text,
         u.name AS author,
         u.avatar_color AS "authorAvatarColor",
         c.created_at AS "createdAt",
         COUNT(v.user_id)::int AS votes
  FROM captions c
  JOIN users u ON u.id = c.user_id
  LEFT JOIN votes v ON v.caption_id = c.id
`;

export function createCaptionService({ db, memeService, leaderboardService, cache = null, onEvent = null }) {
  async function findOrFail(id) {
    const { rows } = await db.query(
      'SELECT id, meme_id, user_id FROM captions WHERE id = $1',
      [id],
    );
    if (!rows[0]) throw new HttpError(404, 'CAPTION_NOT_FOUND', 'Caption not found');
    return rows[0];
  }

  async function findPublic(id) {
    const { rows } = await db.query(
      `${SELECT_CAPTIONS} WHERE c.id = $1 GROUP BY c.id, u.name, u.avatar_color`,
      [id],
    );
    return rows[0] ?? null;
  }

  async function invalidateCaches(memeId) {
    await Promise.all([
      leaderboardService.invalidate(memeId),
      invalidateCacheKey(cache, GLOBAL_LEADERBOARD_KEY),
      invalidateCacheKey(cache, CAPTIONS_LIST_KEY),
      invalidateCacheKey(cache, captionsMemeKey(memeId)),
    ]);
  }

  async function loadReactionSummary(captionIds, userId) {
    if (captionIds.length === 0) return { countsById: new Map(), mineById: new Map() };
    const countsRes = await db.query(
      `SELECT caption_id, emoji, COUNT(*)::int AS count
       FROM caption_reactions
       WHERE caption_id = ANY($1::int[])
       GROUP BY caption_id, emoji`,
      [captionIds],
    );
    const countsById = new Map();
    for (const r of countsRes.rows) {
      let bucket = countsById.get(r.caption_id);
      if (!bucket) {
        bucket = { laugh: 0, fire: 0, skull: 0 };
        countsById.set(r.caption_id, bucket);
      }
      bucket[r.emoji] = r.count;
    }

    const mineById = new Map();
    if (userId) {
      const mineRes = await db.query(
        `SELECT caption_id, emoji
         FROM caption_reactions
         WHERE user_id = $1 AND caption_id = ANY($2::int[])`,
        [userId, captionIds],
      );
      for (const r of mineRes.rows) {
        let list = mineById.get(r.caption_id);
        if (!list) {
          list = [];
          mineById.set(r.caption_id, list);
        }
        list.push(r.emoji);
      }
    }
    return { countsById, mineById };
  }

  async function decorateForViewer(rows, userId) {
    const captionIds = rows.map((r) => r.id);
    const [{ countsById, mineById }, votedRes] = await Promise.all([
      loadReactionSummary(captionIds, userId),
      userId
        ? db.query('SELECT caption_id FROM votes WHERE user_id = $1', [userId])
        : Promise.resolve({ rows: [] }),
    ]);
    const votedIds = new Set(votedRes.rows.map((r) => r.caption_id));
    return rows.map((row) => ({
      ...row,
      isOwner: Boolean(userId && row.authorId === userId),
      viewerHasVoted: userId ? votedIds.has(row.id) : null,
      reactions: countsById.get(row.id) ?? { laugh: 0, fire: 0, skull: 0 },
      myReactions: mineById.get(row.id) ?? [],
    }));
  }

  return {
    async list(userId = null, memeId = null, { q = '', limit = null, offset = 0 } = {}) {
      const trimmedQ = typeof q === 'string' ? q.trim() : '';
      const useCache = !trimmedQ && !limit && !offset;
      if (!useCache) {
        const conditions = [];
        const params = [];
        if (memeId) {
          params.push(memeId);
          conditions.push(`c.meme_id = $${params.length}`);
        }
        if (trimmedQ) {
          params.push(`%${trimmedQ}%`);
          conditions.push(`(c.text ILIKE $${params.length} OR u.name ILIKE $${params.length})`);
        }
        const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        let paging = '';
        if (limit) {
          params.push(limit);
          paging += ` LIMIT $${params.length}`;
        }
        if (offset) {
          params.push(offset);
          paging += ` OFFSET $${params.length}`;
        }
        const { rows } = await db.query(
          `${SELECT_CAPTIONS} ${where} GROUP BY c.id, u.name, u.avatar_color ORDER BY c.created_at DESC, c.id DESC${paging}`,
          params,
        );
        return {
          data: await decorateForViewer(rows, userId),
          cacheStatus: 'BYPASS',
          ttl: 0,
        };
      }

      const key = memeId ? captionsMemeKey(memeId) : CAPTIONS_LIST_KEY;
      const result = await readThroughCache({
        cache,
        key,
        ttlSeconds: CAPTIONS_TTL_SECONDS,
        load: async () => {
          if (memeId) {
            const { rows } = await db.query(
              `${SELECT_CAPTIONS} WHERE c.meme_id = $1 GROUP BY c.id, u.name, u.avatar_color ORDER BY c.created_at DESC, c.id DESC`,
              [memeId],
            );
            return rows;
          }
          const { rows } = await db.query(
            `${SELECT_CAPTIONS} GROUP BY c.id, u.name, u.avatar_color ORDER BY c.created_at DESC, c.id DESC`,
          );
          return rows;
        },
      });
      return {
        ...result,
        data: await decorateForViewer(result.data, userId),
      };
    },

    async create({ memeId, userId, text }) {
      const rules = await memeService.getRules(memeId);
      if (!rules) throw new HttpError(404, 'MEME_NOT_FOUND', 'Meme not found');
      if (rules.closed) {
        throw new HttpError(403, 'ROUND_CLOSED', 'This battle round is closed for new captions');
      }
      if (rules.oneCaptionPerUser) {
        const existing = await db.query(
          'SELECT 1 FROM captions WHERE meme_id = $1 AND user_id = $2 LIMIT 1',
          [memeId, userId],
        );
        if (existing.rows.length > 0) {
          throw new HttpError(409, 'ONE_CAPTION_LIMIT', 'Only one caption per player is allowed in this battle');
        }
      }
      const { rows } = await db.query(
        'INSERT INTO captions (meme_id, user_id, text) VALUES ($1, $2, $3) RETURNING id',
        [memeId, userId, text],
      );
      const created = await findPublic(rows[0].id);
      await invalidateCaches(memeId);
      onEvent?.({ type: 'caption_created', memeId });
      return {
        ...created,
        isOwner: true,
        viewerHasVoted: false,
        reactions: { laugh: 0, fire: 0, skull: 0 },
        myReactions: [],
      };
    },

    async vote({ captionId, userId }) {
      const caption = await findOrFail(captionId);
      if (await memeService.isClosed(caption.meme_id)) {
        throw new HttpError(403, 'ROUND_CLOSED', 'This battle round is closed for voting');
      }
      if (caption.user_id === userId) {
        throw new HttpError(403, 'SELF_VOTE', 'You cannot vote for your own caption');
      }
      try {
        await db.query('INSERT INTO votes (user_id, caption_id) VALUES ($1, $2)', [userId, captionId]);
      } catch (err) {
        if (err.code === PG_UNIQUE_VIOLATION) {
          throw new HttpError(409, 'DUPLICATE_VOTE', 'You have already voted for this caption');
        }
        throw err;
      }
      const updated = await findPublic(captionId);
      await invalidateCaches(caption.meme_id);
      onEvent?.({ type: 'vote_updated', memeId: caption.meme_id, captionId });
      return { ...updated, isOwner: false, viewerHasVoted: true };
    },

    async unvote({ captionId, userId }) {
      const caption = await findOrFail(captionId);
      if (await memeService.isClosed(caption.meme_id)) {
        throw new HttpError(403, 'ROUND_CLOSED', 'This battle round is closed');
      }
      await db.query('DELETE FROM votes WHERE user_id = $1 AND caption_id = $2', [userId, captionId]);
      const updated = await findPublic(captionId);
      await invalidateCaches(caption.meme_id);
      onEvent?.({ type: 'vote_updated', memeId: caption.meme_id, captionId });
      return { ...updated, isOwner: caption.user_id === userId, viewerHasVoted: false };
    },

    async toggleReaction({ captionId, userId, emoji }) {
      const caption = await findOrFail(captionId);
      const del = await db.query(
        'DELETE FROM caption_reactions WHERE user_id = $1 AND caption_id = $2 AND emoji = $3',
        [userId, captionId, emoji],
      );
      if (del.rowCount === 0) {
        await db.query(
          'INSERT INTO caption_reactions (user_id, caption_id, emoji) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
          [userId, captionId, emoji],
        );
      }
      const { countsById, mineById } = await loadReactionSummary([captionId], userId);
      onEvent?.({ type: 'reaction_updated', memeId: caption.meme_id, captionId });
      return {
        captionId,
        reactions: countsById.get(captionId) ?? { laugh: 0, fire: 0, skull: 0 },
        myReactions: mineById.get(captionId) ?? [],
      };
    },

    async reportCaption({ captionId, userId, reason }) {
      await findOrFail(captionId);
      try {
        const { rows } = await db.query(
          `INSERT INTO caption_reports (caption_id, reported_by, reason)
           VALUES ($1, $2, $3)
           RETURNING id, caption_id AS "captionId", reason, status, created_at AS "createdAt"`,
          [captionId, userId, reason],
        );
        onEvent?.({ type: 'report_created', captionId });
        return rows[0];
      } catch (err) {
        if (err.code === PG_UNIQUE_VIOLATION) {
          throw new HttpError(409, 'ALREADY_REPORTED', 'You have already reported this caption');
        }
        throw err;
      }
    },

    async listReports(status = 'OPEN') {
      const where = status && status !== 'ALL' ? 'WHERE r.status = $1' : '';
      const params = status && status !== 'ALL' ? [status] : [];
      const { rows } = await db.query(
        `SELECT r.id,
                r.caption_id AS "captionId",
                c.meme_id AS "memeId",
                c.text AS "captionText",
                author.name AS "authorName",
                reporter.name AS "reporterName",
                r.reason,
                r.status,
                r.created_at AS "createdAt",
                r.resolved_at AS "resolvedAt"
         FROM caption_reports r
         JOIN captions c ON c.id = r.caption_id
         JOIN users author ON author.id = c.user_id
         JOIN users reporter ON reporter.id = r.reported_by
         ${where}
         ORDER BY r.created_at DESC, r.id DESC`,
        params,
      );
      return rows;
    },

    async resolveReport({ reportId, reviewerId, action }) {
      const outcome = await withTransaction(db, async (client) => {
        const { rows } = await client.query(
          `SELECT r.id, r.caption_id, r.status, c.meme_id
           FROM caption_reports r
           JOIN captions c ON c.id = r.caption_id
           WHERE r.id = $1`,
          [reportId],
        );
        const report = rows[0];
        if (!report) throw new HttpError(404, 'REPORT_NOT_FOUND', 'Report not found');
        if (action === 'delete_caption') {
          await client.query('DELETE FROM captions WHERE id = $1', [report.caption_id]);
          return { action, memeId: report.meme_id, captionId: report.caption_id };
        }
        await client.query(
          `UPDATE caption_reports SET status = 'DISMISSED', resolved_by = $1, resolved_at = NOW() WHERE id = $2`,
          [reviewerId, reportId],
        );
        return { action, memeId: report.meme_id, captionId: report.caption_id };
      });
      if (action === 'delete_caption') {
        await invalidateCaches(outcome.memeId);
        onEvent?.({ type: 'caption_deleted', memeId: outcome.memeId, captionId: outcome.captionId });
      }
      return outcome;
    },

    async remove(captionId) {
      const caption = await findOrFail(captionId);
      await db.query('DELETE FROM captions WHERE id = $1', [captionId]);
      await invalidateCaches(caption.meme_id);
      onEvent?.({ type: 'caption_deleted', memeId: caption.meme_id, captionId });
    },

    async removeByActor({ captionId, userId, isAdmin }) {
      const caption = await findOrFail(captionId);
      if (!isAdmin && caption.user_id !== userId) {
        throw new HttpError(403, 'FORBIDDEN', 'You can only delete your own captions');
      }
      await db.query('DELETE FROM captions WHERE id = $1', [captionId]);
      await invalidateCaches(caption.meme_id);
      onEvent?.({ type: 'caption_deleted', memeId: caption.meme_id, captionId });
    },
  };
}
