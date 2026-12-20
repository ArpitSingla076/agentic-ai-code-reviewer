import { Router } from 'express';
import {
  getEvaluationDataset,
  getEvaluationResults,
  runEvaluation,
} from '../controllers/evaluationController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/dataset', getEvaluationDataset);
router.post('/run', runEvaluation);
router.get('/results', getEvaluationResults);

export default router;
