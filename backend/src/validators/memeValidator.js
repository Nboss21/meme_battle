import { z } from 'zod';

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

export const memeIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,14}$/, 'Meme id must be a positive integer')
  .transform(Number);

export const memeStatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED']);

export const createMemeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title cannot be empty')
    .max(100, 'Title cannot be longer than 100 characters'),
  /** The image file, base64-encoded without a data: prefix. */
  imageBase64: z
    .string()
    .min(1, 'An image is required')
    .max(Math.ceil(MAX_IMAGE_BYTES / 3) * 4, 'Image cannot be larger than 3 MB')
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Image must be base64'),
});
