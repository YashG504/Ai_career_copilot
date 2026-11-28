import { Request, Response } from 'express';
import LearningPath from '../models/LearningPath';
import { generateLearningPathAI } from '../services/aiService';
import { AppError } from '../utils/AppError';

// @desc    Generate a new learning path
// @route   POST /api/learning
// @access  Private
export const generatePath = async (req: Request, res: Response): Promise<void> => {
  const { goal, currentLevel, durationDays } = req.body;

  const duration = durationDays || 30;
  const level = currentLevel || 'beginner';

  const aiPlan = await generateLearningPathAI(goal, level, duration);

  if (!aiPlan || !aiPlan.days || aiPlan.days.length === 0) {
    throw new AppError('Failed to generate learning path', 500);
  }

  const days = aiPlan.days.map((day: any) => ({
    ...day,
    tasks: day.tasks.map((task: any) => ({ ...task, isCompleted: false })),
  }));

  const learningPath = await LearningPath.create({
    user: req.user?._id,
    goal,
    currentLevel: level,
    durationDays: duration,
    progress: 0,
    days,
  });

  res.status(201).json({ success: true, data: learningPath });
};

// @desc    Get all learning paths for user
// @route   GET /api/learning
// @access  Private
export const getPaths = async (req: Request, res: Response): Promise<void> => {
  const paths = await LearningPath.find({ user: req.user?._id })
    .select('goal currentLevel durationDays progress createdAt')
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, data: paths });
};

// @desc    Get a single learning path
// @route   GET /api/learning/:id
// @access  Private
export const getPath = async (req: Request, res: Response): Promise<void> => {
  const path = await LearningPath.findOne({ _id: req.params.id, user: req.user?._id });
  if (!path) {
    throw new AppError('Learning path not found', 404);
  }

  res.status(200).json({ success: true, data: path });
};

// @desc    Update task completion status
// @route   PUT /api/learning/:id/task
// @access  Private
export const updateTaskStatus = async (req: Request, res: Response): Promise<void> => {
  const { dayNumber, taskId, isCompleted } = req.body;
  const path = await LearningPath.findOne({ _id: req.params.id, user: req.user?._id });

  if (!path) {
    throw new AppError('Learning path not found', 404);
  }

  const day = path.days.find((d) => d.dayNumber === dayNumber);
  if (!day) {
    throw new AppError('Day not found in learning path', 404);
  }

  const task = day.tasks.find((t) => t._id?.toString() === taskId);
  if (!task) {
    throw new AppError('Task not found', 404);
  }

  task.isCompleted = isCompleted;

  let totalTasks = 0;
  let completedTasks = 0;
  path.days.forEach((d) => {
    d.tasks.forEach((t) => {
      totalTasks++;
      if (t.isCompleted) completedTasks++;
    });
  });

  path.progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  await path.save();

  res.status(200).json({ success: true, data: path });
};

// @desc    Delete a learning path
// @route   DELETE /api/learning/:id
// @access  Private
export const deletePath = async (req: Request, res: Response): Promise<void> => {
  const path = await LearningPath.findOneAndDelete({ _id: req.params.id, user: req.user?._id });
  if (!path) {
    throw new AppError('Learning path not found', 404);
  }

  res.status(200).json({ success: true, message: 'Learning path deleted' });
};
