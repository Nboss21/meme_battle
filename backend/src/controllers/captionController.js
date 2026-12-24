import { captionIdSchema, createCaptionSchema } from '../validators/captionValidator.js';
import { memeIdSchema } from '../validators/memeValidator.js';
import { validate } from '../validators/validate.js';

// Express 5 forwards thrown errors and rejected promises to the error handler.
export function createCaptionController({ captionService }) {
  return {
    async list(req, res) {
      const { data, cacheStatus, ttl } = await captionService.list();
      res.set({ 'X-Cache': cacheStatus, 'X-Cache-TTL': String(ttl), 'Cache-Control': 'no-store' });
      res.json(data);
    },

    listForMeme(req, res) {
      res.json(captionService.listForMeme(validate(memeIdSchema, req.params.id)));
    },

    viewerState(req, res) {
      const memeId = validate(memeIdSchema, req.params.id);
      res.set('Cache-Control', 'no-store');
      res.json(captionService.viewerState({ memeId, userId: req.user.id }));
    },

    async create(req, res) {
      const { memeId, text } = validate(createCaptionSchema, req.body);
      const caption = await captionService.create({ memeId, text, userId: req.user.id });
      res.status(201).json(caption);
    },

    async vote(req, res) {
      const captionId = validate(captionIdSchema, req.params.id);
      res.status(201).json(await captionService.vote({ captionId, userId: req.user.id }));
    },

    async remove(req, res) {
      await captionService.remove(validate(captionIdSchema, req.params.id));
      res.status(204).end();
    },
  };
}
