import { invalidateCacheKey, readThroughCache } from '../config/cache.js';
import { HttpError } from '../utils/httpError.js';

const DUPLICATE_CODES = new Set(['SQLITE_CONSTRAINT_UNIQUE', 'SQLITE_CONSTRAINT_PRIMARYKEY']);
export const CAPTIONS_LIST_KEY = 'captions:all';
export const CAPTIONS_TTL_SECONDS = 30;

export function createCaptionService({ db, memeService, leaderboardService, cache = null }) {
  const selectCaptions = `
    SELECT c.id, c.meme_id AS memeId, c.text, u.name AS author, COUNT(v.user_id) AS votes
    FROM captions c
    JOIN users u ON u.id = c.user_id
    LEFT JOIN votes v ON v.caption_id = c.id
  `;
  const listAll = db.prepare(`${selectCaptions} GROUP BY c.id ORDER BY c.created_at DESC, c.id DESC`);
  const listByMeme = db.prepare(`
    SELECT c.id, c.meme_id AS memeId, c.text, u.name AS author, COUNT(v.user_id) AS votes,
           c.created_at AS createdAt
    FROM captions c
    JOIN users u ON u.id = c.user_id
    LEFT JOIN votes v ON v.caption_id = c.id
    WHERE c.meme_id = ?
    GROUP BY c.id
    ORDER BY c.created_at DESC, c.id DESC
  `);
  const ownIds = db.prepare('SELECT id FROM captions WHERE meme_id = ? AND user_id = ?').pluck();
  const votedIds = db
    .prepare(
      `SELECT v.caption_id FROM votes v JOIN captions c ON c.id = v.caption_id
       WHERE c.meme_id = ? AND v.user_id = ?`,
    )
    .pluck();
  const findPublic = db.prepare(`${selectCaptions} WHERE c.id = ? GROUP BY c.id`);
  const findRow = db.prepare('SELECT id, meme_id, user_id FROM captions WHERE id = ?');
  const insertCaption = db.prepare('INSERT INTO captions (meme_id, user_id, text) VALUES (?, ?, ?)');
  const insertVote = db.prepare('INSERT INTO votes (user_id, caption_id) VALUES (?, ?)');
  const deleteCaption = db.prepare('DELETE FROM captions WHERE id = ?');

  function findOrFail(id) {
    const caption = findRow.get(id);
    if (!caption) throw new HttpError(404, 'CAPTION_NOT_FOUND', 'Caption not found');
    return caption;
  }

  async function invalidateCaches(memeId) {
    await Promise.all([
      leaderboardService.invalidate(memeId),
      invalidateCacheKey(cache, CAPTIONS_LIST_KEY),
    ]);
  }

  return {
    list: () =>
      readThroughCache({
        cache,
        key: CAPTIONS_LIST_KEY,
        ttlSeconds: CAPTIONS_TTL_SECONDS,
        load: () => listAll.all(),
      }),

    listForMeme(memeId) {
      memeService.getPublishedOrFail(memeId);
      return listByMeme.all(memeId);
    },

    /** What one user did on a meme. Kept apart so the shared caches hold nothing personal. */
    viewerState({ memeId, userId }) {
      memeService.getPublishedOrFail(memeId);
      return {
        ownCaptionIds: ownIds.all(memeId, userId),
        votedCaptionIds: votedIds.all(memeId, userId),
      };
    },

    async create({ memeId, userId, text }) {
      memeService.getPublishedOrFail(memeId);
      const { lastInsertRowid } = insertCaption.run(memeId, userId, text);
      const created = findPublic.get(lastInsertRowid);
      await invalidateCaches(memeId);
      return created;
    },

    async vote({ captionId, userId }) {
      const caption = findOrFail(captionId);
      if (caption.user_id === userId) {
        throw new HttpError(403, 'SELF_VOTE', 'You cannot vote for your own caption');
      }
      try {
        // No "already voted?" query first: the UNIQUE constraint decides, even under concurrency.
        insertVote.run(userId, captionId);
      } catch (err) {
        if (DUPLICATE_CODES.has(err.code)) {
          throw new HttpError(409, 'DUPLICATE_VOTE', 'You have already voted for this caption');
        }
        throw err;
      }
      const updated = findPublic.get(captionId);
      await invalidateCaches(caption.meme_id);
      return updated;
    },

    /** Votes are removed by ON DELETE CASCADE. */
    async remove(captionId) {
      const caption = findOrFail(captionId);
      deleteCaption.run(captionId);
      await invalidateCaches(caption.meme_id);
    },
  };
}
