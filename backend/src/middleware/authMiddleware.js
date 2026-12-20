import { isDatabaseConnected } from '../config/database.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAuthToken } from '../utils/jwt.js';

export const requireDatabase = (_req, _res, next) => {
  if (!isDatabaseConnected()) {
    return next(
      new AppError(
        'Database is not connected. Configure MONGODB_URI in backend/.env and restart the server.',
        503,
        'DATABASE_UNAVAILABLE'
      )
    );
  }
  return next();
};

export const requireAuth = asyncHandler(async (req, _res, next) => {
  if (!isDatabaseConnected()) {
    throw new AppError(
      'Database is not connected. Configure MONGODB_URI in backend/.env.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is missing.', 401, 'UNAUTHORIZED');
  }

  const payload = verifyAuthToken(token);
  const user = await User.findById(payload.sub);

  if (!user) {
    throw new AppError('User account no longer exists.', 401, 'UNAUTHORIZED');
  }

  req.user = user;
  next();
});
