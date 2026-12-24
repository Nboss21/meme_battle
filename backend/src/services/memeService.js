import { readThroughCache } from '../config/cache.js';

export const MEME_CURRENT_KEY = 'meme:current';
export const MEME_TTL_SECONDS = 60;

export function createMemeService({ db, cache = null }) {
  // The newest meme is the active challenge.
  const current = db.prepare('SELECT id, title, image_url FROM memes ORDER BY id DESC LIMIT 1');
  const byId = db.prepare('SELECT id FROM memes WHERE id = ?');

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
    exists: (id) => byId.get(id) !== undefined,
  };
}
