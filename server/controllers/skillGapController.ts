import { Request, Response } from 'express';
import SkillGap from '../models/SkillGap';
import { analyzeSkillGapAI } from '../services/aiService';
import { AppError } from '../utils/AppError';
import { resolveUserResume } from '../utils/resumeHelper';

// @desc    Analyze skill gap
// @route   POST /api/skillgap
// @access  Private
export const analyzeSkillGap = async (req: Request, res: Response): Promise<void> => {
  const { jobDescription, jobTitle, resumeId } = req.body;
  const resume = await resolveUserResume(req.user?._id, resumeId, {
    missingResumeMessage: 'No resume found. Upload one first.',
  });

  const analysis = await analyzeSkillGapAI(resume.extractedText, jobDescription, jobTitle || '');

  const skillGap = await SkillGap.create({
    user: req.user?._id,
    resume: resume._id,
    jobDescription,
    jobTitle: jobTitle || '',
    analysis,
  });

  res.status(201).json({ success: true, data: skillGap });
};

// @desc    Get all skill gap analyses
// @route   GET /api/skillgap
// @access  Private
export const getSkillGaps = async (req: Request, res: Response): Promise<void> => {
  const gaps = await SkillGap.find({ user: req.user?._id })
    .select('-jobDescription -analysis')
    .sort({ createdAt: -1 });
  res.status(200).json({ success: true, data: gaps });
};

// @desc    Get single skill gap
// @route   GET /api/skillgap/:id
// @access  Private
export const getSkillGap = async (req: Request, res: Response): Promise<void> => {
  const gap = await SkillGap.findOne({ _id: req.params.id, user: req.user?._id });
  if (!gap) throw new AppError('Not found', 404);
  res.status(200).json({ success: true, data: gap });
};

// @desc    Delete skill gap
// @route   DELETE /api/skillgap/:id
// @access  Private
export const deleteSkillGap = async (req: Request, res: Response): Promise<void> => {
  const gap = await SkillGap.findOneAndDelete({ _id: req.params.id, user: req.user?._id });
  if (!gap) throw new AppError('Not found', 404);
  res.status(200).json({ success: true, message: 'Deleted' });
};
