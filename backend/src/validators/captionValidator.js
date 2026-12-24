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

export const reactionEmojiSchema = z.object({
  emoji: z.enum(['laugh', 'fire', 'skull']),
});

export const reportCaptionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Please give a short reason')
    .max(240, 'Reason must be 240 characters or fewer'),
});

export const resolveReportSchema = z.object({
  action: z.enum(['dismiss', 'delete_caption']),
});

export const reportIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,14}$/, 'Report id must be a positive integer')
  .transform(Number);
