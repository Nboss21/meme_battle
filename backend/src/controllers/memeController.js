import { HttpError } from '../utils/httpError.js';
import {
  closesAtSchema,
  createMemeJsonSchema,
  memeIdSchema,
  memeTitleSchema,
  rejectSubmissionSchema,
  submissionIdSchema,
  submissionStatusSchema,
  updateMemeSchema,
} from '../validators/memeValidator.js';
import { validate } from '../validators/validate.js';

function resolveMemeInput(req) {
  if (req.uploadedImageUrl || req.file) {
    const title = validate(memeTitleSchema, req.body?.title);
    const closesAt = validate(closesAtSchema, req.body?.closesAt);
    const oneCaptionPerUser = req.body?.oneCaptionPerUser === 'true' || req.body?.oneCaptionPerUser === true;
    const imageUrl = req.uploadedImageUrl || `/uploads/${req.file.filename}`;
    return { title, imageUrl, closesAt, oneCaptionPerUser };
  }
  return validate(createMemeJsonSchema, req.body);
}

export function createMemeController({ memeService, onMemeActivated }) {
  return {
    async current(req, res) {
      const { data: meme, cacheStatus, ttl } = await memeService.getCurrentCached();
      if (!meme) throw new HttpError(404, 'MEME_NOT_FOUND', 'No active meme challenge');
      res.set({ 'X-Cache': cacheStatus, 'X-Cache-TTL': String(ttl), 'Cache-Control': 'no-store' });
      res.json(meme);
    },

    async listAll(req, res) {
      res.json({ data: await memeService.listAll() });
    },

    async getById(req, res) {
      const id = validate(memeIdSchema, req.params.id);
      const meme = await memeService.getById(id);
      if (!meme) throw new HttpError(404, 'MEME_NOT_FOUND', 'Meme challenge not found');
      res.json(meme);
    },

    async submit(req, res) {
      const { title, imageUrl } = resolveMemeInput(req);
      const submission = await memeService.createSubmission({
        userId: req.user.id,
        title,
        imageUrl,
      });
      res.status(201).json(submission);
    },

    async listMine(req, res) {
      res.json({ data: await memeService.listSubmissionsByUser(req.user.id) });
    },

    async listSubmissions(req, res) {
      const status = validate(submissionStatusSchema, req.query.status);
      res.json({ data: await memeService.listSubmissions(status) });
    },

    async createDirect(req, res) {
      const { title, imageUrl, closesAt, oneCaptionPerUser } = resolveMemeInput(req);
      const meme = await memeService.createMeme({ title, imageUrl, closesAt, oneCaptionPerUser });
      if (onMemeActivated) await onMemeActivated(meme.id);
      res.status(201).json(meme);
    },

    async updateMeme(req, res) {
      const id = validate(memeIdSchema, req.params.id);
      const body = validate(updateMemeSchema, req.body);
      const meme = await memeService.updateMeme({ id, ...body });
      if (onMemeActivated) await onMemeActivated(meme.id);
      res.json(meme);
    },

    async removeMeme(req, res) {
      const id = validate(memeIdSchema, req.params.id);
      await memeService.deleteMeme(id);
      if (onMemeActivated) await onMemeActivated(id);
      res.status(204).end();
    },

    async approve(req, res) {
      const submissionId = validate(submissionIdSchema, req.params.id);
      const result = await memeService.approveSubmission({
        submissionId,
        reviewerId: req.user.id,
      });
      if (onMemeActivated) await onMemeActivated(result.meme.id);
      res.json(result);
    },

    async reject(req, res) {
      const submissionId = validate(submissionIdSchema, req.params.id);
      const body = validate(rejectSubmissionSchema, req.body);
      const submission = await memeService.rejectSubmission({
        submissionId,
        reviewerId: req.user.id,
        reason: body?.reason ?? null,
      });
      res.json({ submission });
    },
  };
}
