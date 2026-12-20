import { Router } from 'express';
import {
  getActivityAnalytics,
  getAnalyticsOverview,
  getSeverityAnalytics,
} from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/overview', getAnalyticsOverview);
router.get('/severity', getSeverityAnalytics);
router.get('/activity', getActivityAnalytics);

export default router;
