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

const router = Router();

// All routes require authentication
router.use(protect);

// Submit AI jobs (return 202 Accepted with jobId)
router.post('/analyze-resume', submitResumeAnalysis);
router.post('/job-match', submitJobMatch);
router.post('/skill-gap', submitSkillGap);
router.post('/portfolio', submitPortfolioAnalysis);
router.post('/cover-letter', submitCoverLetter);
router.post('/learning-path', submitLearningPath);

// Query job status
router.get('/jobs/events', streamAIJobEvents);
router.get('/jobs', getAIJobs);
router.get('/jobs/:jobId', getAIJobStatus);

export default router;
