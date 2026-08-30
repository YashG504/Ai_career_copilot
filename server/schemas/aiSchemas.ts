import { z } from 'zod';
import { SchemaType, ResponseSchema } from '@google/generative-ai';

// Zod schemas for validation after AI returns the object

export const jdAnalysisZodSchema = z.object({
  roleTitle: z.string(),
  requiredSkills: z.array(z.string()),
  preferredSkills: z.array(z.string()),
  technologies: z.array(z.string()),
  responsibilities: z.array(z.string()),
  educationRequirements: z.string(),
  experienceRequirements: z.string(),
  keywords: z.array(z.string()),
});

export const resumeJdMatchZodSchema = z.object({
  optimizationScore: z.number().min(0).max(100),
  matchedSkills: z.array(z.string()),
  partiallyMatchedSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  relevantExperience: z.array(z.string()),
  keywordCoverage: z.number().min(0).max(100),
  educationMatch: z.string(),
  recommendations: z.array(z.string()),
});

export const cvImprovementZodSchema = z.object({
  updatedSummary: z.string(),
  summaryReason: z.string(),
  experienceChanges: z.array(
    z.object({
      title: z.string(),
      company: z.string(),
      originalResponsibilities: z.array(z.string()),
      updatedResponsibilities: z.array(z.string()),
      explanation: z.string(),
    })
  ),
  suggestedSkills: z.array(z.string()),
  warnings: z.array(z.string()),
});

export const structuredResumeZodSchema = z.object({
  summary: z.string(),
  experience: z.array(
    z.object({
      title: z.string(),
      company: z.string(),
      duration: z.string(),
      responsibilities: z.array(z.string()),
    })
  ),
  education: z.array(
    z.object({
      degree: z.string(),
      institution: z.string(),
      duration: z.string(),
    })
  ),
  skills: z.array(z.string()),
  projects: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      technologies: z.array(z.string()),
    })
  ),
  certifications: z.array(z.string()),
});

// Gemini Schema objects to enforce JSON structure from the AI

export const GeminiStructuredResumeSchema: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    summary: { type: SchemaType.STRING },
    experience: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          title: { type: SchemaType.STRING },
          company: { type: SchemaType.STRING },
          duration: { type: SchemaType.STRING },
          responsibilities: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.STRING },
          },
        },
      },
    },
    education: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          degree: { type: SchemaType.STRING },
          institution: { type: SchemaType.STRING },
          duration: { type: SchemaType.STRING },
        },
      },
    },
    skills: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    projects: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          name: { type: SchemaType.STRING },
          description: { type: SchemaType.STRING },
          technologies: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.STRING },
          },
        },
      },
    },
    certifications: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
  },
  required: ['summary', 'experience', 'education', 'skills', 'projects', 'certifications'],
};

export const GeminiJdAnalysisSchema: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    roleTitle: { type: SchemaType.STRING },
    requiredSkills: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    preferredSkills: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    technologies: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    responsibilities: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    educationRequirements: { type: SchemaType.STRING },
    experienceRequirements: { type: SchemaType.STRING },
    keywords: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
  },
  required: ['roleTitle', 'requiredSkills', 'preferredSkills', 'technologies', 'responsibilities', 'educationRequirements', 'experienceRequirements', 'keywords'],
};

export const GeminiResumeJdMatchSchema: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    optimizationScore: { type: SchemaType.INTEGER, description: 'Optimization/match score from 0 to 100' },
    matchedSkills: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    partiallyMatchedSkills: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    missingSkills: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    relevantExperience: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    keywordCoverage: { type: SchemaType.INTEGER, description: 'Percentage from 0 to 100' },
    educationMatch: { type: SchemaType.STRING },
    recommendations: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
  },
  required: ['optimizationScore', 'matchedSkills', 'partiallyMatchedSkills', 'missingSkills', 'relevantExperience', 'keywordCoverage', 'educationMatch', 'recommendations'],
};

export const GeminiCvImprovementSchema: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    updatedSummary: { type: SchemaType.STRING },
    summaryReason: { type: SchemaType.STRING },
    experienceChanges: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          title: { type: SchemaType.STRING },
          company: { type: SchemaType.STRING },
          originalResponsibilities: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
          updatedResponsibilities: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
          explanation: { type: SchemaType.STRING },
        },
      },
    },
    suggestedSkills: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING }, description: "Potentially relevant skills already implied by existing experience. DO NOT FABRICATE." },
    warnings: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING }, description: "Warnings about missing qualifications that cannot be naturally added." },
  },
  required: ['updatedSummary', 'summaryReason', 'experienceChanges', 'suggestedSkills', 'warnings'],
};
