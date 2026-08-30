/**
 * AI Worker — processes Gemini jobs off the BullMQ queue.
 *
 * This is a SEPARATE process from the Express API server.
 * Run it with: npm run worker
 *
 * Architecture:
 *   BullMQ → Worker → AI Service → Gemini → Validate → MongoDB → Done
 *
 * The worker does NOT depend on Express or any HTTP request lifecycle.
 * It connects directly to Redis (for BullMQ) and MongoDB (for persistence).
 */

import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { Worker, Job } from 'bullmq';
import { createRedisConnection } from '../config/redis';
import { AI_QUEUE_NAME } from '../queues/aiQueue';
import {
  AIJobPayload,
  AI_JOB_TYPES,
  AI_JOB_STATUSES,
  ResumeAnalysisPayload,
  ResumeVisionAnalysisPayload,
  ResumeComparisonPayload,
  JobMatchPayload,
  SkillGapPayload,
  PortfolioAnalysisPayload,
  CoverLetterPayload,
  LearningPathPayload,
  CvImprovementPayload,
} from '../types/aiJob';
import AIJob from '../models/AIJob';
import Resume from '../models/Resume';
import ResumeVersion from '../models/ResumeVersion';
import JobMatch from '../models/JobMatch';
import SkillGap from '../models/SkillGap';
import PortfolioAnalysis from '../models/PortfolioAnalysis';
import CoverLetter from '../models/CoverLetter';
import LearningPath from '../models/LearningPath';
import {
  analyzeResumeWithAI,
  analyzeResumeWithAIVision,
  compareResumesWithAI,
  matchJobWithResumeAI,
  analyzeSkillGapAI,
  analyzePortfolioAI,
  generateCoverLetterAI,
  generateLearningPathAI,
  extractResumeStructureAI,
  analyzeJobDescriptionAI,
  improveCVForJDAI,
} from '../services/aiService';

// ─── MongoDB Connection ─────────────────────────────────────────────────────────

const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error('❌ MONGO_URI is required for the AI worker.');
  process.exit(1);
}

mongoose
  .connect(MONGO_URI)
  .then(() => console.log('✅ Worker: MongoDB connected'))
  .catch((err) => {
    console.error('❌ Worker: MongoDB connection error:', err);
    process.exit(1);
  });

// ─── Helper: fetch for Cloudinary files ─────────────────────────────────────────

const fetchFn = (globalThis as unknown as Record<string, unknown>).fetch as typeof fetch
  || require('node-fetch');

// ─── Job Processor ──────────────────────────────────────────────────────────────

async function processAIJob(job: Job<AIJobPayload>): Promise<void> {
  const { aiJobId } = job.data;

  // Mark as PROCESSING in MongoDB
  await AIJob.findByIdAndUpdate(aiJobId, {
    status: AI_JOB_STATUSES.PROCESSING,
    startedAt: new Date(),
    $inc: { attempts: 1 },
  });

  await job.updateProgress(10);

  try {
    switch (job.data.type) {
      case AI_JOB_TYPES.RESUME_ANALYSIS:
        await handleResumeAnalysis(job.data as ResumeAnalysisPayload, job);
        break;
      case AI_JOB_TYPES.RESUME_VISION_ANALYSIS:
        await handleResumeVisionAnalysis(job.data as ResumeVisionAnalysisPayload, job);
        break;
      case AI_JOB_TYPES.RESUME_COMPARISON:
        await handleResumeComparison(job.data as ResumeComparisonPayload, job);
        break;
      case AI_JOB_TYPES.JOB_MATCH:
        await handleJobMatch(job.data as JobMatchPayload, job);
        break;
      case AI_JOB_TYPES.SKILL_GAP:
        await handleSkillGap(job.data as SkillGapPayload, job);
        break;
      case AI_JOB_TYPES.PORTFOLIO_ANALYSIS:
        await handlePortfolioAnalysis(job.data as PortfolioAnalysisPayload, job);
        break;
      case AI_JOB_TYPES.COVER_LETTER:
        await handleCoverLetter(job.data as CoverLetterPayload, job);
        break;
      case AI_JOB_TYPES.LEARNING_PATH:
        await handleLearningPath(job.data as LearningPathPayload, job);
        break;
      case AI_JOB_TYPES.CV_IMPROVEMENT:
        await handleCvImprovement(job.data as CvImprovementPayload, job);
        break;
      default:
        throw new Error(`Unknown job type: ${(job.data as AIJobPayload).type}`);
    }
  } catch (error) {
    // Determine if this error is retryable
    const err = error instanceof Error ? error : new Error(String(error));
    const isRetryable = isRetryableError(err);

    if (!isRetryable || (job.attemptsMade >= (job.opts.attempts ?? 3) - 1)) {
      // Final failure — persist the error safely
      await AIJob.findByIdAndUpdate(aiJobId, {
        status: AI_JOB_STATUSES.FAILED,
        error: sanitizeErrorMessage(err),
        completedAt: new Date(),
      });
    }

    throw error; // Re-throw so BullMQ handles retries
  }
}

// ─── Retry Logic ────────────────────────────────────────────────────────────────

function isRetryableError(error: Error): boolean {
  const message = error.message.toLowerCase();

  // Non-retryable: user input errors, auth errors
  const nonRetryable = [
    'api key',
    'invalid argument',
    'not found',
    'permission denied',
    'quota exceeded', // permanent quota — retry won't help
  ];

  if (nonRetryable.some((term) => message.includes(term))) {
    return false;
  }

  // Retryable: rate limits, server errors, network issues
  const retryable = [
    'rate limit',
    '429',
    '500',
    '502',
    '503',
    'econnreset',
    'econnrefused',
    'etimedout',
    'fetch failed',
  ];

  return retryable.some((term) => message.includes(term));
}

function sanitizeErrorMessage(error: Error): string {
  // Never expose Gemini internal errors to users
  const message = error.message;
  if (message.includes('API key') || message.includes('quota')) {
    return 'AI service is temporarily unavailable. Please try again later.';
  }
  if (message.includes('rate limit') || message.includes('429')) {
    return 'AI service is busy. Your request will be retried automatically.';
  }
  if (message.includes('500') || message.includes('502') || message.includes('503')) {
    return 'AI service experienced a temporary error. Please try again.';
  }
  return 'AI analysis failed. Please try again.';
}

// ─── Individual Job Handlers ────────────────────────────────────────────────────

async function handleResumeAnalysis(data: ResumeAnalysisPayload, job: Job): Promise<void> {
  const analysis = await analyzeResumeWithAI(data.resumeText);
  await job.updateProgress(40);

  const structuredData = await extractResumeStructureAI(data.resumeText);
  await job.updateProgress(80);

  if (!analysis) throw new Error('AI analysis returned null');

  // Persist result on the resume document
  await Resume.findByIdAndUpdate(data.resumeId, {
    analysis,
    structuredData,
    isAnalyzed: true,
  });

  await AIJob.findByIdAndUpdate(data.aiJobId, {
    status: AI_JOB_STATUSES.COMPLETED,
    progress: 100,
    result: analysis as unknown as Record<string, unknown>,
    entityId: data.resumeId,
    entityType: 'Resume',
    completedAt: new Date(),
  });
}

async function handleResumeVisionAnalysis(data: ResumeVisionAnalysisPayload, job: Job): Promise<void> {
  // Download the file from Cloudinary or read locally
  let fileBuffer: Buffer;
  if (data.filePath.startsWith('http')) {
    const res = await fetchFn(data.filePath);
    const arrayBuffer = await res.arrayBuffer();
    fileBuffer = Buffer.from(arrayBuffer);
  } else {
    const fs = require('fs');
    const path = require('path');
    const safeName = path.basename(data.filePath);
    const localPath = path.join(__dirname, '..', 'uploads', safeName);
    fileBuffer = await fs.promises.readFile(localPath);
  }

  await job.updateProgress(40);

  const analysis = await analyzeResumeWithAIVision(fileBuffer, data.fileType);
  await job.updateProgress(60);
  
  // We need text to structure it, if possible. Vision analysis parses text?
  // Let's assume the text is extracted during the vision process, but we don't have it directly.
  // We can skip structuredData for vision for now, or assume data.resumeText is empty.
  
  if (!analysis) throw new Error('AI vision analysis returned null');

  await Resume.findByIdAndUpdate(data.resumeId, {
    analysis,
    isAnalyzed: true,
  });

  await AIJob.findByIdAndUpdate(data.aiJobId, {
    status: AI_JOB_STATUSES.COMPLETED,
    progress: 100,
    result: analysis as unknown as Record<string, unknown>,
    entityId: data.resumeId,
    entityType: 'Resume',
    completedAt: new Date(),
  });
}

async function handleResumeComparison(data: ResumeComparisonPayload, job: Job): Promise<void> {
  const comparison = await compareResumesWithAI(data.resumeText1, data.resumeText2);
  await job.updateProgress(80);

  if (!comparison) throw new Error('AI comparison returned null');

  await AIJob.findByIdAndUpdate(data.aiJobId, {
    status: AI_JOB_STATUSES.COMPLETED,
    progress: 100,
    result: comparison as unknown as Record<string, unknown>,
    completedAt: new Date(),
  });
}

async function handleJobMatch(data: JobMatchPayload, job: Job): Promise<void> {
  const analysis = await matchJobWithResumeAI(data.resumeText, data.jobDescription);
  await job.updateProgress(80);

  // Create the domain entity
  const jobMatch = await JobMatch.create({
    user: data.userId,
    resume: data.resumeId,
    jobTitle: data.jobTitle,
    company: data.company,
    jobDescription: data.jobDescription,
    matchScore: analysis.matchScore || 0,
    analysis,
  });

  await AIJob.findByIdAndUpdate(data.aiJobId, {
    status: AI_JOB_STATUSES.COMPLETED,
    progress: 100,
    result: analysis as unknown as Record<string, unknown>,
    entityId: jobMatch._id,
    entityType: 'JobMatch',
    completedAt: new Date(),
  });
}

async function handleSkillGap(data: SkillGapPayload, job: Job): Promise<void> {
  const analysis = await analyzeSkillGapAI(data.resumeText, data.jobDescription, data.jobTitle);
  await job.updateProgress(80);

  const skillGap = await SkillGap.create({
    user: data.userId,
    resume: data.resumeId,
    jobDescription: data.jobDescription,
    jobTitle: data.jobTitle,
    analysis,
  });

  await AIJob.findByIdAndUpdate(data.aiJobId, {
    status: AI_JOB_STATUSES.COMPLETED,
    progress: 100,
    result: analysis as unknown as Record<string, unknown>,
    entityId: skillGap._id,
    entityType: 'SkillGap',
    completedAt: new Date(),
  });
}

async function handlePortfolioAnalysis(data: PortfolioAnalysisPayload, job: Job): Promise<void> {
  const analysis = await analyzePortfolioAI(data.repoData);
  await job.updateProgress(80);

  const portfolio = await PortfolioAnalysis.create({
    user: data.userId,
    githubUsername: data.githubUsername,
    analysis,
  });

  await AIJob.findByIdAndUpdate(data.aiJobId, {
    status: AI_JOB_STATUSES.COMPLETED,
    progress: 100,
    result: analysis as unknown as Record<string, unknown>,
    entityId: portfolio._id,
    entityType: 'PortfolioAnalysis',
    completedAt: new Date(),
  });
}

async function handleCoverLetter(data: CoverLetterPayload, job: Job): Promise<void> {
  const content = await generateCoverLetterAI(
    data.resumeText,
    data.jobDescription,
    data.companyName,
    data.jobTitle
  );
  await job.updateProgress(80);

  const coverLetter = await CoverLetter.create({
    user: data.userId,
    jobTitle: data.jobTitle,
    companyName: data.companyName,
    content,
  });

  await AIJob.findByIdAndUpdate(data.aiJobId, {
    status: AI_JOB_STATUSES.COMPLETED,
    progress: 100,
    result: { content },
    entityId: coverLetter._id,
    entityType: 'CoverLetter',
    completedAt: new Date(),
  });
}

async function handleLearningPath(data: LearningPathPayload, job: Job): Promise<void> {
  const aiPlan = await generateLearningPathAI(data.goal, data.currentLevel, data.durationDays);
  await job.updateProgress(80);

  if (!aiPlan || !aiPlan.days || aiPlan.days.length === 0) {
    throw new Error('AI returned empty learning path');
  }

  const days = aiPlan.days.map((day) => ({
    ...day,
    tasks: day.tasks.map((task) => ({ ...task, isCompleted: false })),
  }));

  type LearningLevel = 'beginner' | 'intermediate' | 'advanced';

  const learningPath = await LearningPath.create({
    user: data.userId,
    goal: data.goal,
    currentLevel: (data.currentLevel || 'beginner') as LearningLevel,
    durationDays: data.durationDays,
    progress: 0,
    days,
  });

  await AIJob.findByIdAndUpdate(data.aiJobId, {
    status: AI_JOB_STATUSES.COMPLETED,
    progress: 100,
    result: { pathId: (learningPath as unknown as { _id: string })._id },
    entityId: (learningPath as unknown as { _id: string })._id,
    entityType: 'LearningPath',
    completedAt: new Date(),
  });
}

async function handleCvImprovement(data: CvImprovementPayload, job: Job): Promise<void> {
  const resume = await Resume.findById(data.resumeId);
  if (!resume) throw new Error('Resume not found');
  
  await job.updateProgress(10);
  
  // 1. Ensure we have structured resume data
  let resumeData = resume.structuredData;
  if (!resumeData && resume.extractedText) {
    resumeData = await extractResumeStructureAI(resume.extractedText);
    resume.structuredData = resumeData;
    await resume.save();
  }
  
  if (!resumeData) {
    throw new Error('Could not structure resume data. Please ensure the resume contains parseable text.');
  }
  await job.updateProgress(40);

  // 2. Analyze JD
  const jdData = await analyzeJobDescriptionAI(data.jobDescription);
  await job.updateProgress(60);

  // 3. Generate CV Improvements
  const improvement = await improveCVForJDAI(resumeData, jdData);
  await job.updateProgress(90);

  // 4. Create new Version
  const nextVersionNumber = (resume.version || 1) + 1;
  const resumeVersion = await ResumeVersion.create({
    user: data.userId,
    sourceResume: resume._id,
    targetJD: data.jobDescription,
    versionNumber: nextVersionNumber,
    changes: {
      originalSummary: resumeData.summary,
      updatedSummary: improvement.updatedSummary,
      experienceChanges: improvement.experienceChanges,
      suggestedSkills: improvement.suggestedSkills,
      warnings: improvement.warnings,
    }
  });

  // Increment original resume version counter to track total versions
  resume.version = nextVersionNumber;
  await resume.save();

  await AIJob.findByIdAndUpdate(data.aiJobId, {
    status: AI_JOB_STATUSES.COMPLETED,
    progress: 100,
    result: improvement as unknown as Record<string, unknown>,
    entityId: resumeVersion._id,
    entityType: 'ResumeVersion',
    completedAt: new Date(),
  });
}

// ─── Worker Setup ───────────────────────────────────────────────────────────────

const worker = new Worker<AIJobPayload>(AI_QUEUE_NAME, processAIJob, {
  connection: createRedisConnection(),
  concurrency: 3, // Process up to 3 Gemini requests in parallel
});

worker.on('completed', (job) => {
  console.log(`✅ AI Job completed: ${job.id} (${job.data.type})`);
});

worker.on('failed', (job, error) => {
  console.error(`❌ AI Job failed: ${job?.id} (${job?.data.type}) — ${error.message}`);
});

worker.on('error', (error) => {
  console.error('Worker error:', error);
});

console.log('🤖 AI Worker started. Listening for jobs...');

// ─── Graceful Shutdown ──────────────────────────────────────────────────────────

const shutdown = async (signal: string) => {
  console.log(`\n${signal} received. Shutting down worker gracefully...`);

  // Stop accepting new jobs, let active ones finish
  await worker.close();
  console.log('✅ Worker closed.');

  await mongoose.connection.close();
  console.log('✅ Worker: MongoDB connection closed.');

  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
