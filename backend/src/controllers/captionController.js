import {
  captionIdSchema,
  createCaptionSchema,
  reactionEmojiSchema,
  reportCaptionSchema,
  reportIdSchema,
  resolveReportSchema,
} from '../validators/captionValidator.js';
import { memeIdSchema } from '../validators/memeValidator.js';
import { validate } from '../validators/validate.js';

// Express 5 forwards thrown errors and rejected promises to the error handler.
export function createCaptionController({ captionService }) {
  return {
    async list(req, res) {
      const memeId = req.query.memeId ? validate(memeIdSchema, req.query.memeId) : null;
      const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
      const rawLimit = Number(req.query.limit);
      const rawOffset = Number(req.query.offset);
      const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : null;
      const offset = Number.isInteger(rawOffset) && rawOffset > 0 ? rawOffset : 0;
      const { data, cacheStatus, ttl } = await captionService.list(req.user?.id ?? null, memeId, {
        q,
        limit,
        offset,
      });
      res.set({ 'X-Cache': cacheStatus, 'X-Cache-TTL': String(ttl), 'Cache-Control': 'no-store' });
      res.json(data);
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

    async unvote(req, res) {
      const captionId = validate(captionIdSchema, req.params.id);
      res.json(await captionService.unvote({ captionId, userId: req.user.id }));
    },

    async removeOwn(req, res) {
      const captionId = validate(captionIdSchema, req.params.id);
      await captionService.removeByActor({
        captionId,
        userId: req.user.id,
        isAdmin: req.user.role === 'ADMIN',
      });
      res.status(204).end();
    },

    async remove(req, res) {
      await captionService.remove(validate(captionIdSchema, req.params.id));
      res.status(204).end();
    },

    async react(req, res) {
      const captionId = validate(captionIdSchema, req.params.id);
      const { emoji } = validate(reactionEmojiSchema, req.body);
      res.json(await captionService.toggleReaction({ captionId, userId: req.user.id, emoji }));
    },

    async report(req, res) {
      const captionId = validate(captionIdSchema, req.params.id);
      const { reason } = validate(reportCaptionSchema, req.body);
      res.status(201).json(await captionService.reportCaption({ captionId, userId: req.user.id, reason }));
    },

    async listReports(req, res) {
      const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'OPEN';
      res.json({ data: await captionService.listReports(status) });
    },

    async resolveReport(req, res) {
      const reportId = validate(reportIdSchema, req.params.id);
      const { action } = validate(resolveReportSchema, req.body);
      res.json(await captionService.resolveReport({ reportId, reviewerId: req.user.id, action }));
    },
  };
}
