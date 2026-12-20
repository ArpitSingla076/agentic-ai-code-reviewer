import { Router } from 'express';
import {
  createReview,
  getReviewById,
  getReviewStatus,
  listReviews,
} from '../controllers/reviewController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  createReviewSchema,
  reviewIdParamsSchema,
} from '../validators/reviewValidators.js';

const router = Router();

router.use(requireAuth);

router.post('/', validate(createReviewSchema), createReview);
router.get('/', listReviews);
router.get('/:reviewId', validate(reviewIdParamsSchema), getReviewById);
router.get('/:reviewId/status', validate(reviewIdParamsSchema), getReviewStatus);

export default router;
