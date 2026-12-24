import { z } from 'zod';

export const createCaptionSchema = z.object({
  memeId: z.number().int().positive(),
  text: z
    .string()
    .trim()
    .min(1, 'Caption cannot be empty')
    .max(150, 'Caption cannot be longer than 150 characters'),
});

export const captionIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,14}$/, 'Caption id must be a positive integer')
  .transform(Number);
