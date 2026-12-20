import { Router } from 'express';
import { getMe, login, register } from '../controllers/authController.js';
import { requireAuth, requireDatabase } from '../middleware/authMiddleware.js';
import { authLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { loginSchema, registerSchema } from '../validators/authValidators.js';

const router = Router();

router.post(
  '/register',
  authLimiter,
  requireDatabase,
  validate(registerSchema),
  register
);

router.post(
  '/login',
  authLimiter,
  requireDatabase,
  validate(loginSchema),
  login
);

router.get('/me', requireAuth, getMe);

export default router;
