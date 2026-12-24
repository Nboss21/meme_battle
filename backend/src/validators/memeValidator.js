import { z } from 'zod';

const httpUrlSchema = z
  .string()
  .trim()
  .min(1, 'Image URL is required')
  .max(1000, 'Image URL is too long')
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    'Image URL must start with http:// or https://',
  );

export const memeTitleSchema = z
  .string()
  .trim()
  .min(1, 'Title cannot be empty')
  .max(120, 'Title cannot be longer than 120 characters');

export const closesAtSchema = z
  .union([z.string().datetime({ offset: true }), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val ? val : null));

export const createMemeJsonSchema = z.object({
  title: memeTitleSchema,
  imageUrl: httpUrlSchema,
  closesAt: closesAtSchema,
  oneCaptionPerUser: z.boolean().optional().default(false),
});

export const updateMemeSchema = z
  .object({
    title: memeTitleSchema.optional(),
    closesAt: closesAtSchema,
    oneCaptionPerUser: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.closesAt !== undefined ||
      data.oneCaptionPerUser !== undefined,
    {
      message: 'Provide title, closesAt, or oneCaptionPerUser to update',
    },
  );

export const memeIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,14}$/, 'Meme id must be a positive integer')
  .transform(Number);

export const submissionIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,14}$/, 'Submission id must be a positive integer')
  .transform(Number);

export const submissionStatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional();

export const rejectSubmissionSchema = z
  .object({
    reason: z.string().trim().max(240, 'Reason must be 240 characters or fewer').optional(),
  })
  .optional();
