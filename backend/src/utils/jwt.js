import jwt from 'jsonwebtoken';
import { env, getIntegrationReadiness } from '../config/env.js';
import { AppError } from './AppError.js';

const assertJwtConfigured = () => {
  if (!getIntegrationReadiness().jwt) {
    throw new AppError(
      'JWT_SECRET is not configured on the server. Add a strong random secret to backend/.env.',
      503,
      'JWT_UNCONFIGURED'
    );
  }
};

export const signAuthToken = (userId) => {
  assertJwtConfigured();
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
};

export const verifyAuthToken = (token) => {
  assertJwtConfigured();
  return jwt.verify(token, env.jwtSecret);
};
