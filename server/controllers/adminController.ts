import { Request, Response } from 'express';
import User from '../models/User';
import Resume from '../models/Resume';
import JobMatch from '../models/JobMatch';
import Interview from '../models/Interview';
import SkillGap from '../models/SkillGap';
import LearningPath from '../models/LearningPath';
import JobApplication from '../models/JobApplication';

// @desc    Get system wide stats
// @route   GET /api/admin/stats
// @access  Private/Admin
export const getSystemStats = async (req: Request, res: Response): Promise<void> => {
  const [
    totalUsers,
    totalResumes,
    totalJobMatches,
    totalInterviews,
    totalSkillGaps,
    totalLearningPaths,
    totalJobApplications,
  ] = await Promise.all([
    User.countDocuments(),
    Resume.countDocuments(),
    JobMatch.countDocuments(),
    Interview.countDocuments(),
    SkillGap.countDocuments(),
    LearningPath.countDocuments(),
    JobApplication.countDocuments(),
  ]);

  const totalAIGenerations = totalJobMatches + totalInterviews + totalSkillGaps + totalLearningPaths;

  res.status(200).json({
    success: true,
    data: {
      totalUsers,
      totalResumes,
      totalJobApplications,
      totalAIGenerations,
      breakdown: {
        jobMatches: totalJobMatches,
        interviews: totalInterviews,
        skillGaps: totalSkillGaps,
        learningPaths: totalLearningPaths,
      },
    },
  });
};

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private/Admin
export const getAllUsers = async (req: Request, res: Response): Promise<void> => {
  const users = await User.find({}).select('-password').sort({ createdAt: -1 });
  res.status(200).json({ success: true, data: users });
};
