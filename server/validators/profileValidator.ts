import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(50).optional(),
    avatar: z.string().url().optional().or(z.literal('')),
    phone: z.string().max(20).optional().or(z.literal('')),
    location: z.string().max(100).optional().or(z.literal('')),
    bio: z.string().max(500).optional().or(z.literal('')),
    skills: z.array(z.string()).optional(),
    experience: z.array(z.object({
      title: z.string(),
      company: z.string(),
      location: z.string().optional(),
      startDate: z.string(),
      endDate: z.string().optional(),
      current: z.boolean().optional(),
      description: z.string().optional(),
    })).optional(),
    education: z.array(z.object({
      degree: z.string(),
      institution: z.string(),
      fieldOfStudy: z.string().optional(),
      startDate: z.string(),
      endDate: z.string().optional(),
      current: z.boolean().optional(),
    })).optional(),
    preferences: z.object({
      jobType: z.string().optional(),
      expectedSalary: z.string().optional(),
      preferredLocations: z.array(z.string()).optional(),
      remotePreference: z.enum(['remote', 'hybrid', 'onsite', 'any']).optional(),
    }).optional(),
  }),
});
