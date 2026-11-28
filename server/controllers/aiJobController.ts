import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { resolveUserResume } from '../utils/resumeHelper';
import { fetchGitHubPortfolioRepos } from '../services/githubService';
import AIJob from '../models/AIJob';
import Resume from '../models/Resume';
import { enqueueAIJob } from '../services/aiJobService';
import { addSSEClient } from '../services/sseService';
import { AI_JOB_TYPES, AI_JOB_STATUSES } from '../types/aiJob';

// ─── Unified AI Job Submission Endpoints ────────────────────────────────────────

// @desc    Submit resume analysis job
// @route   POST /api/ai/analyze-resume
// @access  Private
export const submitResumeAnalysis = async (req: Request, res: Response): Promise<void> => {
  const { resumeId } = req.body;

  if (!resumeId) {
    throw new AppError('Resume ID is required', 400);
  }

  const resume = await Resume.findOne({ _id: resumeId, user: req.user?._id });
  if (!resume) {
    throw new AppError('Resume not found', 404);
  }

  const hasText = resume.extractedText && resume.extractedText.length >= 50;
  const jobType = hasText
    ? AI_JOB_TYPES.RESUME_ANALYSIS
    : AI_JOB_TYPES.RESUME_VISION_ANALYSIS;

  const payload = hasText
    ? { resumeId: resume._id.toString(), resumeText: resume.extractedText }
    : { resumeId: resume._id.toString(), filePath: resume.filePath || '', fileType: resume.fileType };

  const { aiJob, isExisting } = await enqueueAIJob({
    userId: req.user!._id.toString(),
    type: jobType,
    payload,
    idempotencyKey: `resume-analysis:${resumeId}`,
  });

  res.status(isExisting ? 200 : 202).json({
    success: true,
    data: {
      jobId: aiJob._id,
      status: aiJob.status,
      type: aiJob.type,
      ...(isExisting && { message: 'Analysis already in progress' }),
    },
  });
};

// @desc    Submit job match job
// @route   POST /api/ai/job-match
// @access  Private
export const submitJobMatch = async (req: Request, res: Response): Promise<void> => {
  const { jobDescription, jobTitle, company, resumeId } = req.body;
  const resume = await resolveUserResume(req.user?._id, resumeId, { requireText: true });

  const { aiJob, isExisting } = await enqueueAIJob({
    userId: req.user!._id.toString(),
    type: AI_JOB_TYPES.JOB_MATCH,
    payload: {
      resumeId: resume._id.toString(),
      resumeText: resume.extractedText,
      jobDescription,
      jobTitle: jobTitle || '',
      company: company || '',
    },
  });

  res.status(isExisting ? 200 : 202).json({
    success: true,
    data: {
      jobId: aiJob._id,
      status: aiJob.status,
      type: aiJob.type,
    },
  });
};

// @desc    Submit skill gap analysis job
// @route   POST /api/ai/skill-gap
// @access  Private
export const submitSkillGap = async (req: Request, res: Response): Promise<void> => {
  const { jobDescription, jobTitle, resumeId } = req.body;
  const resume = await resolveUserResume(req.user?._id, resumeId, {
    missingResumeMessage: 'No resume found. Upload one first.',
  });

  const { aiJob, isExisting } = await enqueueAIJob({
    userId: req.user!._id.toString(),
    type: AI_JOB_TYPES.SKILL_GAP,
    payload: {
      resumeId: resume._id.toString(),
      resumeText: resume.extractedText,
      jobDescription,
      jobTitle: jobTitle || '',
    },
  });

  res.status(isExisting ? 200 : 202).json({
    success: true,
    data: { jobId: aiJob._id, status: aiJob.status, type: aiJob.type },
  });
};

// @desc    Submit portfolio analysis job
// @route   POST /api/ai/portfolio
// @access  Private
export const submitPortfolioAnalysis = async (req: Request, res: Response): Promise<void> => {
  const { githubUsername } = req.body;
  const repoData = await fetchGitHubPortfolioRepos(githubUsername);

  const { aiJob, isExisting } = await enqueueAIJob({
    userId: req.user!._id.toString(),
    type: AI_JOB_TYPES.PORTFOLIO_ANALYSIS,
    payload: { githubUsername, repoData },
    idempotencyKey: `portfolio:${githubUsername}`,
  });

  res.status(isExisting ? 200 : 202).json({
    success: true,
    data: { jobId: aiJob._id, status: aiJob.status, type: aiJob.type },
  });
};

// @desc    Submit cover letter generation job
// @route   POST /api/ai/cover-letter
// @access  Private
export const submitCoverLetter = async (req: Request, res: Response): Promise<void> => {
  const { resumeId, jobDescription, companyName, jobTitle } = req.body;

  const resume = await Resume.findOne({ _id: resumeId, user: req.user?._id });
  if (!resume) throw new AppError('Resume not found', 404);

  const { aiJob, isExisting } = await enqueueAIJob({
    userId: req.user!._id.toString(),
    type: AI_JOB_TYPES.COVER_LETTER,
    payload: {
      resumeText: resume.extractedText || 'No resume text available',
      jobDescription,
      companyName,
      jobTitle,
    },
  });

  res.status(isExisting ? 200 : 202).json({
    success: true,
    data: { jobId: aiJob._id, status: aiJob.status, type: aiJob.type },
  });
};

// @desc    Submit learning path generation job
// @route   POST /api/ai/learning-path
// @access  Private
export const submitLearningPath = async (req: Request, res: Response): Promise<void> => {
  const { goal, currentLevel, durationDays } = req.body;

  const { aiJob, isExisting } = await enqueueAIJob({
    userId: req.user!._id.toString(),
    type: AI_JOB_TYPES.LEARNING_PATH,
    payload: {
      goal,
      currentLevel: currentLevel || 'beginner',
      durationDays: durationDays || 30,
    },
  });

  res.status(isExisting ? 200 : 202).json({
    success: true,
    data: { jobId: aiJob._id, status: aiJob.status, type: aiJob.type },
  });
};

// @desc    Submit CV improvement for JD
// @route   POST /api/resume/improve-for-jd
// @access  Private
export const submitCvImprovement = async (req: Request, res: Response): Promise<void> => {
  const { resumeId, jobDescription } = req.body;

  if (!resumeId) {
    throw new AppError('Resume ID is required', 400);
  }

  if (!jobDescription || jobDescription.trim().length < 50) {
    throw new AppError('Job description must be at least 50 characters', 400);
  }

  const resume = await Resume.findOne({ _id: resumeId, user: req.user?._id });
  if (!resume) throw new AppError('Resume not found', 404);

  const { aiJob, isExisting } = await enqueueAIJob({
    userId: req.user!._id.toString(),
    type: AI_JOB_TYPES.CV_IMPROVEMENT,
    payload: {
      resumeId: resume._id.toString(),
      jobDescription,
    },
    idempotencyKey: `cv-improvement:${resumeId}`,
  });

  res.status(isExisting ? 200 : 202).json({
    success: true,
    data: { jobId: aiJob._id, status: aiJob.status, type: aiJob.type },
  });
};

// ─── Job Status Endpoint ────────────────────────────────────────────────────────

// @desc    Subscribe to AI Job SSE events
// @route   GET /api/ai/jobs/events
// @access  Private
export const streamAIJobEvents = (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  addSSEClient(req.user!._id.toString(), res);
};

// @desc    Get AI job status (with ownership enforcement)
// @route   GET /api/ai/jobs/:jobId
// @access  Private
export const getAIJobStatus = async (req: Request, res: Response): Promise<void> => {
  const job = await AIJob.findOne({
    _id: req.params.jobId,
    user: req.user?._id, // Ownership enforcement — prevents IDOR
  });

  if (!job) {
    throw new AppError('Job not found', 404);
  }

  res.status(200).json({
    success: true,
    data: {
      jobId: job._id,
      type: job.type,
      status: job.status,
      progress: job.progress,
      attempts: job.attempts,
      result: job.status === AI_JOB_STATUSES.COMPLETED ? job.result : undefined,
      error: job.status === AI_JOB_STATUSES.FAILED ? job.error : undefined,
      entityId: job.entityId,
      entityType: job.entityType,
      createdAt: job.createdAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
    },
  });
};

// @desc    Get all AI jobs for the current user
// @route   GET /api/ai/jobs
// @access  Private
export const getAIJobs = async (req: Request, res: Response): Promise<void> => {
  const jobs = await AIJob.find({ user: req.user?._id })
    .select('-result')
    .sort({ createdAt: -1 })
    .limit(50);

  res.status(200).json({ success: true, data: jobs });
};
