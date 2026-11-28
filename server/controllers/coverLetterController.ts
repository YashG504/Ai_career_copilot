import { Request, Response } from 'express';
import CoverLetter from '../models/CoverLetter';
import Resume from '../models/Resume';
import { generateCoverLetterAI } from '../services/aiService';
import { AppError } from '../utils/AppError';

// @desc    Generate Cover Letter
// @route   POST /api/coverletter
// @access  Private
export const generateCoverLetter = async (req: Request, res: Response): Promise<void> => {
  const { resumeId, jobDescription, companyName, jobTitle } = req.body;

  const resume = await Resume.findOne({ _id: resumeId, user: req.user?._id });
  if (!resume) {
    throw new AppError('Resume not found', 404);
  }

  const content = await generateCoverLetterAI(
    resume.extractedText || 'No resume text available',
    jobDescription,
    companyName,
    jobTitle
  );

  const coverLetter = await CoverLetter.create({
    user: req.user?._id,
    jobTitle,
    companyName,
    content,
  });

  res.status(201).json({ success: true, data: coverLetter });
};

// @desc    Get all cover letters
// @route   GET /api/coverletter
// @access  Private
export const getCoverLetters = async (req: Request, res: Response): Promise<void> => {
  const coverLetters = await CoverLetter.find({ user: req.user?._id }).sort({ createdAt: -1 });
  res.status(200).json({ success: true, data: coverLetters });
};

// @desc    Get single cover letter
// @route   GET /api/coverletter/:id
// @access  Private
export const getCoverLetter = async (req: Request, res: Response): Promise<void> => {
  const coverLetter = await CoverLetter.findOne({ _id: req.params.id, user: req.user?._id });
  if (!coverLetter) {
    throw new AppError('Cover letter not found', 404);
  }
  res.status(200).json({ success: true, data: coverLetter });
};

// @desc    Update cover letter content
// @route   PUT /api/coverletter/:id
// @access  Private
export const updateCoverLetter = async (req: Request, res: Response): Promise<void> => {
  const { content } = req.body;
  const coverLetter = await CoverLetter.findOneAndUpdate(
    { _id: req.params.id, user: req.user?._id },
    { content },
    { new: true }
  );
  if (!coverLetter) {
    throw new AppError('Cover letter not found', 404);
  }
  res.status(200).json({ success: true, data: coverLetter });
};

// @desc    Delete cover letter
// @route   DELETE /api/coverletter/:id
// @access  Private
export const deleteCoverLetter = async (req: Request, res: Response): Promise<void> => {
  const coverLetter = await CoverLetter.findOneAndDelete({ _id: req.params.id, user: req.user?._id });
  if (!coverLetter) {
    throw new AppError('Cover letter not found', 404);
  }
  res.status(200).json({ success: true, message: 'Cover letter deleted' });
};
