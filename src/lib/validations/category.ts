import { z } from 'zod';

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
  icon: z.string().trim().min(1).max(64),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #6366f1'),
  description: z.string().max(200).nullish(),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
