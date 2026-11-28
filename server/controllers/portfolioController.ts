import { Request, Response } from 'express';
import PortfolioAnalysis from '../models/PortfolioAnalysis';
import { analyzePortfolioAI } from '../services/aiService';
import { fetchGitHubPortfolioRepos } from '../services/githubService';
import { AppError } from '../utils/AppError';

// @desc    Analyze GitHub portfolio
// @route   POST /api/portfolio
// @access  Private
export const analyzePortfolio = async (req: Request, res: Response): Promise<void> => {
  const { githubUsername } = req.body;

  const repoDataForAI = await fetchGitHubPortfolioRepos(githubUsername);
  const analysis = await analyzePortfolioAI(repoDataForAI);

  const portfolioAnalysis = await PortfolioAnalysis.create({
    user: req.user?._id,
    githubUsername,
    analysis,
  });

  res.status(201).json({ success: true, data: portfolioAnalysis });
};

// @desc    Get all portfolio analyses
// @route   GET /api/portfolio
// @access  Private
export const getPortfolios = async (req: Request, res: Response): Promise<void> => {
  const portfolios = await PortfolioAnalysis.find({ user: req.user?._id }).sort({ createdAt: -1 });
  res.status(200).json({ success: true, data: portfolios });
};

// @desc    Get single portfolio analysis
// @route   GET /api/portfolio/:id
// @access  Private
export const getPortfolio = async (req: Request, res: Response): Promise<void> => {
  const portfolio = await PortfolioAnalysis.findOne({ _id: req.params.id, user: req.user?._id });
  if (!portfolio) {
    throw new AppError('Analysis not found', 404);
  }
  res.status(200).json({ success: true, data: portfolio });
};

// @desc    Delete portfolio analysis
// @route   DELETE /api/portfolio/:id
// @access  Private
export const deletePortfolio = async (req: Request, res: Response): Promise<void> => {
  const portfolio = await PortfolioAnalysis.findOneAndDelete({ _id: req.params.id, user: req.user?._id });
  if (!portfolio) {
    throw new AppError('Analysis not found', 404);
  }
  res.status(200).json({ success: true, message: 'Analysis deleted' });
};
