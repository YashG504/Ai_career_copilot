import { z } from 'zod';

export const jobApplicationSchema = z.object({
  body: z.object({
    company: z.string().min(1, 'Company name is required'),
    role: z.string().min(1, 'Role is required'),
    location: z.string().optional(),
    status: z.enum(['applied', 'oa', 'interview', 'offer', 'rejected']).optional(),
    salary: z.string().optional(),
    url: z.string().url('Invalid URL').optional().or(z.literal('')),
    notes: z.string().optional(),
    appliedAt: z.string().optional(),
  }),
});

export const updateJobStatusSchema = z.object({
  body: z.object({
    status: z.enum(['applied', 'oa', 'interview', 'offer', 'rejected'], {
      message: 'Invalid status. Must be one of: applied, oa, interview, offer, rejected'
    }),
  }),
});
