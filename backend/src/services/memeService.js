import { invalidateCacheKey, readThroughCache } from '../config/cache.js';
import { HttpError } from '../utils/httpError.js';

export const MEME_CURRENT_KEY = 'meme:current';
export const MEME_TTL_SECONDS = 60;
export const MAX_PENDING_PER_USER = 5;

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

export function createMemeService({ db, cache = null, imageService }) {
  const SELECT = `
    SELECT m.id, m.title, m.image_url, u.name AS author, m.status, m.created_at AS createdAt,
           CASE m.status WHEN 'APPROVED' THEN m.reviewed_at END AS publishedAt,
           (SELECT COUNT(*) FROM captions c WHERE c.meme_id = m.id) AS captionCount
    FROM memes m LEFT JOIN users u ON u.id = m.submitted_by
  `;
  // The most recently published meme is the active challenge.
  const current = db.prepare(`
    SELECT m.id, m.title, m.image_url, u.name AS author
    FROM memes m LEFT JOIN users u ON u.id = m.submitted_by
    WHERE m.status = 'APPROVED' ORDER BY m.reviewed_at DESC, m.id DESC LIMIT 1
  `);
  const findAny = db.prepare(`${SELECT} WHERE m.id = ?`);
  const published = db.prepare(`${SELECT} WHERE m.id = ? AND m.status = 'APPROVED'`);
  const byStatus = {
    // Oldest first, so nobody waits forever; everything else newest first.
    PENDING: db.prepare(`${SELECT} WHERE m.status = 'PENDING' ORDER BY m.created_at, m.id`),
    APPROVED: db.prepare(`${SELECT} WHERE m.status = 'APPROVED' ORDER BY m.reviewed_at DESC, m.id DESC`),
    REJECTED: db.prepare(`${SELECT} WHERE m.status = 'REJECTED' ORDER BY m.reviewed_at DESC, m.id DESC`),
  };
  const bySubmitter = db.prepare(`${SELECT} WHERE m.submitted_by = ? ORDER BY m.created_at DESC, m.id DESC`);
  const countPending = db
    .prepare("SELECT COUNT(*) FROM memes WHERE submitted_by = ? AND status = 'PENDING'")
    .pluck();
  const insert = db.prepare(`
    INSERT INTO memes (title, image_url, submitted_by, status, created_at, reviewed_by, reviewed_at)
    VALUES (@title, @imageUrl, @userId, @status, ${NOW},
            CASE @status WHEN 'APPROVED' THEN @userId END,
            CASE @status WHEN 'APPROVED' THEN ${NOW} END)
  `);
  // Only a PENDING meme changes, so two admins cannot both decide. The submitter is never touched.
  const review = db.prepare(`
    UPDATE memes SET status = @status, reviewed_by = @adminId, reviewed_at = ${NOW}
    WHERE id = @id AND status = 'PENDING'
  `);

  const insertWithImage = db.transaction(({ title, image, userId, status }) => {
    if (status === 'PENDING' && countPending.get(userId) >= MAX_PENDING_PER_USER) {
      throw new HttpError(
        409,
        'TOO_MANY_PENDING',
        `You already have ${MAX_PENDING_PER_USER} memes waiting for review`,
      );
    }
    const imageUrl = imageService.save(image);
    return insert.run({ title, imageUrl, userId, status }).lastInsertRowid;
  });

  return {
    getCurrent: () => current.get(),

    async getCurrentCached() {
      const meme = current.get();
      if (!meme) return { data: null, cacheStatus: 'BYPASS', ttl: 0 };
      return readThroughCache({
        cache,
        key: MEME_CURRENT_KEY,
        ttlSeconds: MEME_TTL_SECONDS,
        load: () => meme,
      });
    },

    /** Memes that are not approved look the same as missing ones. */
    getPublishedOrFail(id) {
      const meme = published.get(id);
      if (!meme) throw new HttpError(404, 'MEME_NOT_FOUND', 'Meme not found');
      return meme;
    },

    listByStatus: (status) => byStatus[status].all(),
    listBySubmitter: (userId) => bySubmitter.all(userId),

    /** An admin's meme is published at once; everyone else's waits for approval. */
    async submit({ title, image, user }) {
      const status = user.role === 'ADMIN' ? 'APPROVED' : 'PENDING';
      const id = insertWithImage.immediate({ title, image, userId: user.id, status });
      if (status === 'APPROVED') await invalidateCacheKey(cache, MEME_CURRENT_KEY);
      return findAny.get(id);
    },

    async review({ id, status, adminId }) {
      if (review.run({ id, status, adminId }).changes === 0) {
        if (!findAny.get(id)) throw new HttpError(404, 'MEME_NOT_FOUND', 'Meme not found');
        throw new HttpError(409, 'ALREADY_REVIEWED', 'This meme has already been reviewed');
      }
      if (status === 'APPROVED') await invalidateCacheKey(cache, MEME_CURRENT_KEY);
      return findAny.get(id);
    },
  };
}
