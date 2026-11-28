import { Request, Response } from 'express';
import User from '../models/User';
import Resume from '../models/Resume';
import JobApplication from '../models/JobApplication';
import Interview from '../models/Interview';
import JobMatch from '../models/JobMatch';
import SkillGap from '../models/SkillGap';
import LearningPath from '../models/LearningPath';
import { AppError } from '../utils/AppError';

// @desc    Get user profile
// @route   GET /api/profile
// @access  Private
export const getProfile = async (req: Request, res: Response): Promise<void> => {
  const user = await User.findById(req.user?._id);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  res.status(200).json({ success: true, data: user });
};

// @desc    Update user profile
// @route   PUT /api/profile
// @access  Private
export const updateProfile = async (req: Request, res: Response): Promise<void> => {
  const allowedFields = [
    'name', 'phone', 'location', 'bio', 'avatar',
    'skills', 'experience', 'education', 'preferences',
  ];

  const updateData: Record<string, any> = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updateData[field] = req.body[field];
    }
  }

  const user = await User.findByIdAndUpdate(
    req.user?._id,
    updateData,
    { new: true, runValidators: true }
  );

  if (!user) {
    throw new AppError('User not found', 404);
  }

  res.status(200).json({ success: true, data: user });
};

// @desc    Get dashboard stats
// @route   GET /api/profile/dashboard
// @access  Private
export const getDashboardStats = async (req: Request, res: Response): Promise<void> => {
  const user = await User.findById(req.user?._id);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const [latestResume, jobApplications, activeInterviews, allInterviews, aiCredits] = await Promise.all([
    Resume.findOne({ user: user._id }).sort({ createdAt: -1 }),
    JobApplication.countDocuments({ user: user._id }),
    Interview.countDocuments({ user: user._id, status: 'in-progress' }),
    Interview.find({ user: user._id, status: 'completed' }),
    Promise.all([
      Resume.countDocuments({ user: user._id }),
      JobMatch.countDocuments({ user: user._id }),
      SkillGap.countDocuments({ user: user._id }),
      LearningPath.countDocuments({ user: user._id }),
      Interview.countDocuments({ user: user._id }),
    ]).then((counts) => counts.reduce((a, b) => a + b, 0)),
  ]);

  let avgInterviewScore = 0;
  if (allInterviews.length > 0) {
    const totalScore = allInterviews.reduce((sum, iv) => sum + (iv.report?.overallScore || 0), 0);
    avgInterviewScore = Math.round(totalScore / allInterviews.length);
  }

  const stats = {
    resumeScore: latestResume?.analysis?.overallScore || 0,
    jobApplications,
    activeInterviews,
    interviewScore: avgInterviewScore,
    atsScore: latestResume?.analysis?.atsScore || 0,
    aiCreditsUsed: aiCredits,
    weeklyProgress: 0,
    profileCompletion: calculateProfileCompletion(user),
    recentActivities: [],
  };

  res.status(200).json({ success: true, data: stats });
};

// Helper: Calculate profile completion percentage
function calculateProfileCompletion(user: any): number {
  let score = 0;
  const total = 7;

  if (user.name) score++;
  if (user.email) score++;
  if (user.phone) score++;
  if (user.bio) score++;
  if (user.skills?.length > 0) score++;
  if (user.experience?.length > 0) score++;
  if (user.education?.length > 0) score++;

  return Math.round((score / total) * 100);
}
