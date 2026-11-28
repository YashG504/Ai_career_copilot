import { Request, Response } from 'express';
import JobMatch from '../models/JobMatch';
import { matchJobWithResumeAI } from '../services/aiService';
import { AppError } from '../utils/AppError';
import { resolveUserResume } from '../utils/resumeHelper';

// @desc    Match a job description against a resume
// @route   POST /api/jobmatch
// @access  Private
export const matchJob = async (req: Request, res: Response): Promise<void> => {
  const { jobDescription, jobTitle, company, resumeId } = req.body;
  const resume = await resolveUserResume(req.user?._id, resumeId, { requireText: true });

  const analysis = await matchJobWithResumeAI(resume.extractedText, jobDescription);
  if (!analysis) {
    throw new AppError('AI matching failed', 500);
  }

  const jobMatch = await JobMatch.create({
    user: req.user?._id,
    resume: resume._id,
    jobTitle: jobTitle || '',
    company: company || '',
    jobDescription,
    matchScore: analysis.matchScore || 0,
    analysis,
  });

  res.status(201).json({ success: true, data: jobMatch });
};

// @desc    Get all job matches for user
// @route   GET /api/jobmatch
// @access  Private
export const getJobMatches = async (req: Request, res: Response): Promise<void> => {
  const matches = await JobMatch.find({ user: req.user?._id })
    .select('-jobDescription -analysis')
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, data: matches });
};

// @desc    Get single job match
// @route   GET /api/jobmatch/:id
// @access  Private
export const getJobMatch = async (req: Request, res: Response): Promise<void> => {
  const match = await JobMatch.findOne({ _id: req.params.id, user: req.user?._id });
  if (!match) {
    throw new AppError('Job match not found', 404);
  }

  res.status(200).json({ success: true, data: match });
};

// @desc    Delete a job match
// @route   DELETE /api/jobmatch/:id
// @access  Private
export const deleteJobMatch = async (req: Request, res: Response): Promise<void> => {
  const match = await JobMatch.findOneAndDelete({ _id: req.params.id, user: req.user?._id });
  if (!match) {
    throw new AppError('Job match not found', 404);
  }

  res.status(200).json({ success: true, message: 'Job match deleted' });
};
