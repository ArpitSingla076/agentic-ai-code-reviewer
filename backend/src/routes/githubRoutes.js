import { Router } from 'express';
import {
  disconnectGitHub,
  getGitHubConnectUrl,
  getGitHubStatus,
  getPullRequestDetails,
  handleGitHubCallback,
  listRepositories,
  listRepositoryPullRequests,
} from '../controllers/githubController.js';
import { requireAuth, requireDatabase } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  pullRequestIdParamsSchema,
  repositoryIdParamsSchema,
} from '../validators/githubValidators.js';

const router = Router();

// OAuth callback cannot send Bearer header; security is enforced via signed JWT `state`.
router.get('/callback', requireDatabase, handleGitHubCallback);

// Authenticated read-only GitHub endpoints
router.get('/connect', requireAuth, getGitHubConnectUrl);
router.get('/status', requireAuth, getGitHubStatus);
router.post('/disconnect', requireAuth, disconnectGitHub);
router.get('/repositories', requireAuth, listRepositories);
router.get(
  '/repositories/:repositoryId/pulls',
  requireAuth,
  validate(repositoryIdParamsSchema),
  listRepositoryPullRequests
);
router.get(
  '/pulls/:pullRequestId',
  requireAuth,
  validate(pullRequestIdParamsSchema),
  getPullRequestDetails
);

export default router;
