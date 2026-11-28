import { z } from 'zod';

export const matchJobSchema = z.object({
  body: z.object({
    jobDescription: z.string().trim().min(50, 'Job description must be at least 50 characters'),
    jobTitle: z.string().optional(),
    company: z.string().optional(),
    resumeId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid Resume ID').optional(),
  }),
});
