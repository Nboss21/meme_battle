import { z } from 'zod';

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Display name is required')
    .max(60, 'Display name must be 60 characters or fewer'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address')
    .max(254, 'Email is too long'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address')
    .max(254, 'Email is too long'),
  password: z.string().min(1, 'Password is required').max(128, 'Password is too long'),
});

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Display name cannot be empty')
      .max(60, 'Display name must be 60 characters or fewer')
      .optional(),
    avatarColor: z.enum(['primary', 'secondary', 'success', 'danger', 'accent-pink']).optional(),
  })
  .refine((d) => d.name !== undefined || d.avatarColor !== undefined, {
    message: 'Provide name or avatarColor to update',
  });
