import { Router } from 'express';
import {
  submitResumeAnalysis,
  submitJobMatch,
  submitSkillGap,
  submitPortfolioAnalysis,
  submitCoverLetter,
  submitLearningPath,
  getAIJobStatus,
  getAIJobs,
  streamAIJobEvents,
} from '../controllers/aiJobController';
import { protect } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { matchJobSchema } from '../validators/jobMatchValidator';
import { analyzeSkillGapSchema } from '../validators/skillGapValidator';
import { analyzePortfolioSchema } from '../validators/portfolioValidator';
import { generateCoverLetterSchema } from '../validators/coverLetterValidator';
import { generateLearningPathSchema } from '../validators/learningValidator';

const router = Router();

// All routes require authentication
router.use(protect);

// Submit AI jobs (return 202 Accepted with jobId)
router.post('/analyze-resume', submitResumeAnalysis);
router.post('/job-match', validate(matchJobSchema), submitJobMatch);
router.post('/skill-gap', validate(analyzeSkillGapSchema), submitSkillGap);
router.post('/portfolio', validate(analyzePortfolioSchema), submitPortfolioAnalysis);
router.post('/cover-letter', validate(generateCoverLetterSchema), submitCoverLetter);
router.post('/learning-path', validate(generateLearningPathSchema), submitLearningPath);

// Query job status
router.get('/jobs/events', streamAIJobEvents);
router.get('/jobs', getAIJobs);
router.get('/jobs/:jobId', getAIJobStatus);

export default router;
