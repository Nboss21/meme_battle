import { invalidateCacheKey, readThroughCache } from '../config/cache.js';
import { withTransaction } from '../config/database.js';
import { HttpError } from '../utils/httpError.js';

export const MEME_CURRENT_KEY = 'meme:current';
export const MEME_TTL_SECONDS = 60;

const SELECT_SUBMISSION = `
  SELECT s.id,
         s.title,
         s.image_url AS "imageUrl",
         s.status,
         s.rejection_reason AS "rejectionReason",
         s.submitted_by AS "submittedBy",
         u.name AS "submitterName",
         s.reviewed_by AS "reviewedBy",
         s.created_at AS "createdAt",
         s.reviewed_at AS "reviewedAt"
  FROM meme_submissions s
  JOIN users u ON u.id = s.submitted_by
`;

export function createMemeService({ db, cache = null }) {
  async function findSubmission(client, id) {
    const { rows } = await client.query(`${SELECT_SUBMISSION} WHERE s.id = $1`, [id]);
    return rows[0] ?? null;
  }

  return {
    async getCurrent() {
      const { rows } = await db.query(
        'SELECT id, title, image_url, closes_at AS "closesAt", one_caption_per_user AS "oneCaptionPerUser" FROM memes ORDER BY id DESC LIMIT 1',
      );
      return rows[0] ?? null;
    },

    async getById(id) {
      const { rows } = await db.query(
        'SELECT id, title, image_url, closes_at AS "closesAt", one_caption_per_user AS "oneCaptionPerUser" FROM memes WHERE id = $1',
        [id],
      );
      return rows[0] ?? null;
    },

    async getRules(id) {
      const { rows } = await db.query(
        `SELECT (closes_at IS NOT NULL AND closes_at <= NOW()) AS closed,
                one_caption_per_user AS "oneCaptionPerUser"
         FROM memes WHERE id = $1`,
        [id],
      );
      return rows[0] ?? null;
    },

    async isClosed(id) {
      const rules = await this.getRules(id);
      return rules ? Boolean(rules.closed) : null;
    },

    async listAll() {
      const { rows } = await db.query(`
        SELECT m.id,
               m.title,
               m.image_url,
               m.closes_at AS "closesAt",
               m.one_caption_per_user AS "oneCaptionPerUser",
               (SELECT COUNT(*)::int FROM captions c WHERE c.meme_id = m.id) AS "captionCount",
               (SELECT c.text
                FROM captions c
                LEFT JOIN votes v ON v.caption_id = c.id
                WHERE c.meme_id = m.id
                GROUP BY c.id
                ORDER BY COUNT(v.user_id) DESC, c.created_at ASC, c.id ASC
                LIMIT 1) AS "winningCaption",
               (SELECT COUNT(v.user_id)::int
                FROM captions c
                LEFT JOIN votes v ON v.caption_id = c.id
                WHERE c.meme_id = m.id
                GROUP BY c.id
                ORDER BY COUNT(v.user_id) DESC, c.created_at ASC, c.id ASC
                LIMIT 1) AS "winningVotes"
        FROM memes m
        ORDER BY m.id DESC
      `);
      const latestId = rows[0]?.id ?? null;
      return rows.map((row) => ({
        ...row,
        isLive: row.id === latestId && !(row.closesAt && new Date(row.closesAt).getTime() <= Date.now()),
        isClosed: Boolean(row.closesAt && new Date(row.closesAt).getTime() <= Date.now()),
      }));
    },

    async getCurrentCached() {
      const meme = await this.getCurrent();
      if (!meme) return { data: null, cacheStatus: 'BYPASS', ttl: 0 };
      return readThroughCache({
        cache,
        key: MEME_CURRENT_KEY,
        ttlSeconds: MEME_TTL_SECONDS,
        load: () => meme,
      });
    },

    async exists(id) {
      const { rows } = await db.query('SELECT id FROM memes WHERE id = $1', [id]);
      return rows.length > 0;
    },

    async createMeme({ title, imageUrl, closesAt = null, oneCaptionPerUser = false }) {
      const { rows } = await db.query(
        `INSERT INTO memes (title, image_url, closes_at, one_caption_per_user)
         VALUES ($1, $2, $3, $4)
         RETURNING id, title, image_url, closes_at AS "closesAt", one_caption_per_user AS "oneCaptionPerUser"`,
        [title, imageUrl, closesAt, Boolean(oneCaptionPerUser)],
      );
      await invalidateCacheKey(cache, MEME_CURRENT_KEY);
      return rows[0];
    },

    async updateMeme({ id, title, closesAt, oneCaptionPerUser }) {
      const sets = [];
      const params = [];
      if (title !== undefined) {
        params.push(title);
        sets.push(`title = $${params.length}`);
      }
      if (closesAt !== undefined) {
        params.push(closesAt);
        sets.push(`closes_at = $${params.length}`);
      }
      if (oneCaptionPerUser !== undefined) {
        params.push(Boolean(oneCaptionPerUser));
        sets.push(`one_caption_per_user = $${params.length}`);
      }
      params.push(id);
      const { rows } = await db.query(
        `UPDATE memes SET ${sets.join(', ')} WHERE id = $${params.length}
         RETURNING id, title, image_url, closes_at AS "closesAt", one_caption_per_user AS "oneCaptionPerUser"`,
        params,
      );
      if (!rows[0]) throw new HttpError(404, 'MEME_NOT_FOUND', 'Meme not found');
      await invalidateCacheKey(cache, MEME_CURRENT_KEY);
      return rows[0];
    },

    async deleteMeme(id) {
      const { rowCount } = await db.query('DELETE FROM memes WHERE id = $1', [id]);
      if (rowCount === 0) throw new HttpError(404, 'MEME_NOT_FOUND', 'Meme not found');
      await invalidateCacheKey(cache, MEME_CURRENT_KEY);
    },

    async createSubmission({ userId, title, imageUrl }) {
      const { rows } = await db.query(
        'INSERT INTO meme_submissions (submitted_by, title, image_url) VALUES ($1, $2, $3) RETURNING id',
        [userId, title, imageUrl],
      );
      return findSubmission(db, rows[0].id);
    },

    async listSubmissionsByUser(userId) {
      const { rows } = await db.query(
        `${SELECT_SUBMISSION} WHERE s.submitted_by = $1 ORDER BY s.created_at DESC, s.id DESC`,
        [userId],
      );
      return rows;
    },

    async listSubmissions(status) {
      if (status) {
        const { rows } = await db.query(
          `${SELECT_SUBMISSION} WHERE s.status = $1 ORDER BY s.created_at DESC, s.id DESC`,
          [status],
        );
        return rows;
      }
      const { rows } = await db.query(
        `${SELECT_SUBMISSION}
         ORDER BY CASE s.status WHEN 'PENDING' THEN 0 ELSE 1 END, s.created_at DESC, s.id DESC`,
      );
      return rows;
    },

    async approveSubmission({ submissionId, reviewerId }) {
      const result = await withTransaction(db, async (client) => {
        const existing = await findSubmission(client, submissionId);
        if (!existing) throw new HttpError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found');
        if (existing.status !== 'PENDING') {
          throw new HttpError(409, 'ALREADY_REVIEWED', 'This submission has already been reviewed');
        }
        const { rows: memeRows } = await client.query(
          'INSERT INTO memes (title, image_url) VALUES ($1, $2) RETURNING id, title, image_url',
          [existing.title, existing.imageUrl],
        );
        await client.query(
          `UPDATE meme_submissions
           SET status = 'APPROVED', rejection_reason = NULL, reviewed_by = $1, reviewed_at = NOW()
           WHERE id = $2`,
          [reviewerId, submissionId],
        );
        return {
          submission: await findSubmission(client, submissionId),
          meme: memeRows[0],
        };
      });
      await invalidateCacheKey(cache, MEME_CURRENT_KEY);
      return result;
    },

    async rejectSubmission({ submissionId, reviewerId, reason = null }) {
      return withTransaction(db, async (client) => {
        const existing = await findSubmission(client, submissionId);
        if (!existing) throw new HttpError(404, 'SUBMISSION_NOT_FOUND', 'Submission not found');
        if (existing.status !== 'PENDING') {
          throw new HttpError(409, 'ALREADY_REVIEWED', 'This submission has already been reviewed');
        }
        const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim() : null;
        await client.query(
          `UPDATE meme_submissions
           SET status = 'REJECTED', rejection_reason = $3, reviewed_by = $1, reviewed_at = NOW()
           WHERE id = $2`,
          [reviewerId, submissionId, cleanReason],
        );
        return findSubmission(client, submissionId);
      });
    },
  };
}
