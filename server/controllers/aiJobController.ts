import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import AIJob from '../models/AIJob';
import Resume from '../models/Resume';
import { enqueueAIJob } from '../services/aiJobService';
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

  if (!jobDescription || jobDescription.trim().length < 50) {
    throw new AppError('Please provide a job description (at least 50 characters)', 400);
  }

  let resumeText = '';
  let selectedResumeId = resumeId;

  if (resumeId) {
    const resume = await Resume.findOne({ _id: resumeId, user: req.user?._id });
    if (!resume) throw new AppError('Resume not found', 404);
    resumeText = resume.extractedText;
  } else {
    const latestResume = await Resume.findOne({ user: req.user?._id }).sort({ createdAt: -1 });
    if (!latestResume) throw new AppError('No resume found. Please upload a resume first.', 400);
    resumeText = latestResume.extractedText;
    selectedResumeId = latestResume._id.toString();
  }

  if (!resumeText || resumeText.length < 50) {
    throw new AppError('Resume text could not be extracted. Please upload a valid PDF resume.', 400);
  }

  const { aiJob, isExisting } = await enqueueAIJob({
    userId: req.user!._id.toString(),
    type: AI_JOB_TYPES.JOB_MATCH,
    payload: {
      resumeId: selectedResumeId,
      resumeText,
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

  if (!jobDescription || jobDescription.trim().length < 50) {
    throw new AppError('Job description must be at least 50 characters', 400);
  }

  let resumeText = '';
  let selectedResumeId = resumeId;

  if (resumeId) {
    const resume = await Resume.findOne({ _id: resumeId, user: req.user?._id });
    if (!resume) throw new AppError('Resume not found', 404);
    resumeText = resume.extractedText;
  } else {
    const latest = await Resume.findOne({ user: req.user?._id }).sort({ createdAt: -1 });
    if (!latest) throw new AppError('No resume found. Upload one first.', 400);
    resumeText = latest.extractedText;
    selectedResumeId = latest._id.toString();
  }

  const { aiJob, isExisting } = await enqueueAIJob({
    userId: req.user!._id.toString(),
    type: AI_JOB_TYPES.SKILL_GAP,
    payload: {
      resumeId: selectedResumeId,
      resumeText,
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

  if (!githubUsername) {
    throw new AppError('GitHub username is required', 400);
  }

  // Fetch GitHub data here (lightweight, ~1s) so the worker doesn't need HTTP access
  const fetchFn = (globalThis as unknown as Record<string, unknown>).fetch as typeof fetch
    || require('node-fetch');
  const githubRes = await fetchFn(`https://api.github.com/users/${githubUsername}/repos?sort=updated&per_page=10`, {
    headers: {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'AI-Career-Copilot',
    },
  });

  if (!githubRes.ok) {
    throw new AppError('Failed to fetch GitHub profile or user not found', 400);
  }

  const repos = await githubRes.json() as Array<Record<string, unknown>>;
  const repoData = repos.map((repo) => ({
    name: repo.name,
    description: repo.description || 'No description',
    language: repo.language || 'Unknown',
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    hasPages: repo.has_pages,
    topics: repo.topics || [],
    updatedAt: repo.updated_at,
  }));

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

  if (!resumeId || !jobDescription || !companyName || !jobTitle) {
    throw new AppError('All fields are required (resumeId, jobDescription, companyName, jobTitle)', 400);
  }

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

  if (!goal) {
    throw new AppError('Please provide a learning goal', 400);
  }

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

import { addSSEClient } from '../services/sseService';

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
