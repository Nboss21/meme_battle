import { HttpError } from '../utils/httpError.js';
import { createMemeSchema, memeIdSchema, memeStatusSchema } from '../validators/memeValidator.js';
import { validate } from '../validators/validate.js';

export function createMemeController({ memeService }) {
  async function review(req, res, status) {
    const id = validate(memeIdSchema, req.params.id);
    res.json(await memeService.review({ id, status, adminId: req.user.id }));
  }

  return {
    async current(req, res) {
      const { data: meme, cacheStatus, ttl } = await memeService.getCurrentCached();
      if (!meme) throw new HttpError(404, 'MEME_NOT_FOUND', 'No active meme challenge');
      res.set({ 'X-Cache': cacheStatus, 'X-Cache-TTL': String(ttl), 'Cache-Control': 'no-store' });
      res.json(meme);
    },

    list(req, res) {
      res.json(memeService.listByStatus('APPROVED'));
    },

    get(req, res) {
      res.json(memeService.getPublishedOrFail(validate(memeIdSchema, req.params.id)));
    },

    mine(req, res) {
      res.set('Cache-Control', 'no-store');
      res.json(memeService.listBySubmitter(req.user.id));
    },

    async create(req, res) {
      const { title, imageBase64 } = validate(createMemeSchema, req.body);
      const image = Buffer.from(imageBase64, 'base64');
      res.status(201).json(await memeService.submit({ title, image, user: req.user }));
    },

    listByStatus(req, res) {
      const status = validate(memeStatusSchema, req.query.status ?? 'PENDING');
      res.set('Cache-Control', 'no-store');
      res.json(memeService.listByStatus(status));
    },

    approve: (req, res) => review(req, res, 'APPROVED'),
    reject: (req, res) => review(req, res, 'REJECTED'),
  };
}
