import { Request, Response } from 'express';
import Interview from '../models/Interview';
import { generateInterviewQuestionsAI, evaluateAnswerAI, generateInterviewReportAI } from '../services/aiService';
import { AppError } from '../utils/AppError';

// @desc    Start a new interview
// @route   POST /api/interview/start
// @access  Private
export const startInterview = async (req: Request, res: Response): Promise<void> => {
  const { type, domain, difficulty, totalQuestions } = req.body;

  const count = totalQuestions || 5;
  const questionTexts = await generateInterviewQuestionsAI(domain, type, difficulty || 'medium', count);

  const questions = questionTexts.map((q) => ({
    question: q,
    userAnswer: '',
    evaluation: null,
  }));

  const interview = await Interview.create({
    user: req.user?._id,
    type,
    domain,
    difficulty: difficulty || 'medium',
    questions,
    totalQuestions: count,
  });

  res.status(201).json({ success: true, data: interview });
};

// @desc    Submit answer for current question
// @route   POST /api/interview/:id/answer
// @access  Private
export const submitAnswer = async (req: Request, res: Response): Promise<void> => {
  const { answer } = req.body;
  const interview = await Interview.findOne({ _id: req.params.id, user: req.user?._id });

  if (!interview) {
    throw new AppError('Interview not found', 404);
  }

  if (interview.status !== 'in-progress') {
    throw new AppError('Interview is already completed', 400);
  }

  const idx = interview.currentQuestionIndex;
  if (idx >= interview.questions.length) {
    throw new AppError('All questions answered', 400);
  }

  const currentQ = interview.questions[idx]!;
  currentQ.userAnswer = answer || '';
  currentQ.answeredAt = new Date();

  const evaluation = await evaluateAnswerAI(currentQ.question, answer, interview.domain, interview.type);
  currentQ.evaluation = evaluation;

  interview.currentQuestionIndex = idx + 1;

  if (interview.currentQuestionIndex >= interview.totalQuestions) {
    interview.status = 'completed';
    const report = await generateInterviewReportAI(interview.questions, interview.domain, interview.type);
    if (report) interview.report = report;
  }

  await interview.save();
  res.status(200).json({ success: true, data: interview });
};

// @desc    Get all interviews for user
// @route   GET /api/interview
// @access  Private
export const getInterviews = async (req: Request, res: Response): Promise<void> => {
  const interviews = await Interview.find({ user: req.user?._id })
    .select('-questions')
    .sort({ createdAt: -1 });
  res.status(200).json({ success: true, data: interviews });
};

// @desc    Get single interview
// @route   GET /api/interview/:id
// @access  Private
export const getInterview = async (req: Request, res: Response): Promise<void> => {
  const interview = await Interview.findOne({ _id: req.params.id, user: req.user?._id });
  if (!interview) {
    throw new AppError('Interview not found', 404);
  }
  res.status(200).json({ success: true, data: interview });
};

// @desc    Delete interview
// @route   DELETE /api/interview/:id
// @access  Private
export const deleteInterview = async (req: Request, res: Response): Promise<void> => {
  const interview = await Interview.findOneAndDelete({ _id: req.params.id, user: req.user?._id });
  if (!interview) {
    throw new AppError('Interview not found', 404);
  }
  res.status(200).json({ success: true, message: 'Interview deleted' });
};
