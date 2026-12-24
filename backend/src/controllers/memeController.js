import { HttpError } from '../utils/httpError.js';

export function createMemeController({ memeService }) {
  return {
    current(req, res) {
      const meme = memeService.getCurrent();
      if (!meme) throw new HttpError(404, 'MEME_NOT_FOUND', 'No active meme challenge');
      res.json(meme);
    },
  };
}
