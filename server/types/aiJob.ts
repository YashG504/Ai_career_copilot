/**
 * AI Job type definitions.
 *
 * State ownership:
 *   - Redis (BullMQ): Owns the transient job lifecycle — queuing, active processing,
 *     retry scheduling, backoff timers. This data is ephemeral.
 *   - MongoDB (AIJob model): Owns the persistent record — status, result, error,
 *     timestamps. This is what the API and frontend query.
 *
 * Why not just use Redis? Because if Redis is flushed or restarted, we lose
 * all job history. MongoDB is the source of truth for user-facing data.
 * BullMQ is purely an execution engine.
 */

// ─── Job Types ──────────────────────────────────────────────────────────────────

export const AI_JOB_TYPES = {
  RESUME_ANALYSIS: 'RESUME_ANALYSIS',
  RESUME_VISION_ANALYSIS: 'RESUME_VISION_ANALYSIS',
  RESUME_COMPARISON: 'RESUME_COMPARISON',
  JOB_MATCH: 'JOB_MATCH',
  SKILL_GAP: 'SKILL_GAP',
  PORTFOLIO_ANALYSIS: 'PORTFOLIO_ANALYSIS',
  COVER_LETTER: 'COVER_LETTER',
  LEARNING_PATH: 'LEARNING_PATH',
  CV_IMPROVEMENT: 'CV_IMPROVEMENT',
} as const;

export type AIJobType = (typeof AI_JOB_TYPES)[keyof typeof AI_JOB_TYPES];

// ─── Job Status ─────────────────────────────────────────────────────────────────

export const AI_JOB_STATUSES = {
  QUEUED: 'QUEUED',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
} as const;

export type AIJobStatus = (typeof AI_JOB_STATUSES)[keyof typeof AI_JOB_STATUSES];

// ─── Typed Job Payloads ─────────────────────────────────────────────────────────

export interface ResumeAnalysisPayload {
  type: typeof AI_JOB_TYPES.RESUME_ANALYSIS;
  userId: string;
  aiJobId: string;
  resumeId: string;
  resumeText: string;
}

export interface ResumeVisionAnalysisPayload {
  type: typeof AI_JOB_TYPES.RESUME_VISION_ANALYSIS;
  userId: string;
  aiJobId: string;
  resumeId: string;
  filePath: string;
  fileType: string;
}

export interface ResumeComparisonPayload {
  type: typeof AI_JOB_TYPES.RESUME_COMPARISON;
  userId: string;
  aiJobId: string;
  resumeId1: string;
  resumeId2: string;
  resumeText1: string;
  resumeText2: string;
}

export interface JobMatchPayload {
  type: typeof AI_JOB_TYPES.JOB_MATCH;
  userId: string;
  aiJobId: string;
  resumeId: string;
  resumeText: string;
  jobDescription: string;
  jobTitle: string;
  company: string;
}

export interface SkillGapPayload {
  type: typeof AI_JOB_TYPES.SKILL_GAP;
  userId: string;
  aiJobId: string;
  resumeId: string;
  resumeText: string;
  jobDescription: string;
  jobTitle: string;
}

export interface PortfolioAnalysisPayload {
  type: typeof AI_JOB_TYPES.PORTFOLIO_ANALYSIS;
  userId: string;
  aiJobId: string;
  githubUsername: string;
  repoData: Record<string, unknown>[];
}

export interface CoverLetterPayload {
  type: typeof AI_JOB_TYPES.COVER_LETTER;
  userId: string;
  aiJobId: string;
  resumeText: string;
  jobDescription: string;
  companyName: string;
  jobTitle: string;
}

export interface LearningPathPayload {
  type: typeof AI_JOB_TYPES.LEARNING_PATH;
  userId: string;
  aiJobId: string;
  goal: string;
  currentLevel: string;
  durationDays: number;
}

export interface CvImprovementPayload {
  type: typeof AI_JOB_TYPES.CV_IMPROVEMENT;
  userId: string;
  aiJobId: string;
  resumeId: string;
  jobDescription: string;
}

export type AIJobPayload =
  | ResumeAnalysisPayload
  | ResumeVisionAnalysisPayload
  | ResumeComparisonPayload
  | JobMatchPayload
  | SkillGapPayload
  | PortfolioAnalysisPayload
  | CoverLetterPayload
  | LearningPathPayload
  | CvImprovementPayload;
