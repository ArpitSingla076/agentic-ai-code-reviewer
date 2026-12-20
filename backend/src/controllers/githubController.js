import { env } from '../config/env.js';
import { PullRequest } from '../models/PullRequest.js';
import { Repository } from '../models/Repository.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { decryptSecret, encryptSecret } from '../utils/crypto.js';
import {
  buildGitHubAuthorizeUrl,
  createOAuthState,
  exchangeCodeForAccessToken,
  isGitHubOAuthReady,
  revokeGitHubToken,
  verifyOAuthState,
} from '../services/github/githubOAuthService.js';
import {
  fetchPullRequestDetailsAndDiffs,
  fetchRepositoryPullRequests,
  fetchUserRepositories,
  getAuthenticatedGitHubUser,
} from '../services/github/githubService.js';

const getUserGitHubToken = async (userId) => {
  const userWithToken = await User.findById(userId).select('+githubAccessToken');
  if (!userWithToken?.githubAccessToken || !userWithToken.githubId) {
    throw new AppError(
      'GitHub account is not connected. Connect your GitHub account in Settings first.',
      400,
      'GITHUB_NOT_CONNECTED'
    );
  }
  return decryptSecret(userWithToken.githubAccessToken);
};

export const getGitHubConnectUrl = asyncHandler(async (req, res) => {
  const state = createOAuthState(req.user._id);
  const authorizeUrl = buildGitHubAuthorizeUrl(state);

  res.status(200).json({
    success: true,
    authorizeUrl,
  });
});

export const handleGitHubCallback = async (req, res) => {
  const settingsUrl = `${env.clientUrl.replace(/\/$/, '')}/settings`;

  try {
    const { code, state, error: oauthError, error_description: errorDescription } = req.query;

    if (oauthError) {
      const reason = encodeURIComponent(errorDescription || oauthError);
      return res.redirect(`${settingsUrl}?github=error&reason=${reason}`);
    }

    if (!code || typeof code !== 'string') {
      return res.redirect(
        `${settingsUrl}?github=error&reason=${encodeURIComponent('Missing authorization code from GitHub.')}`
      );
    }

    const userId = verifyOAuthState(state);
    const user = await User.findById(userId);
    if (!user) {
      return res.redirect(
        `${settingsUrl}?github=error&reason=${encodeURIComponent('Account not found.')}`
      );
    }

    const accessToken = await exchangeCodeForAccessToken(code);
    const { githubId, githubUsername } = await getAuthenticatedGitHubUser(accessToken);

    const existingOwner = await User.findOne({
      githubId,
      _id: { $ne: user._id },
    });
    if (existingOwner) {
      return res.redirect(
        `${settingsUrl}?github=error&reason=${encodeURIComponent('This GitHub account is already linked to another user.')}`
      );
    }

    user.githubId = githubId;
    user.githubUsername = githubUsername;
    user.githubAccessToken = encryptSecret(accessToken);
    user.githubConnectedAt = new Date();
    await user.save();

    return res.redirect(`${settingsUrl}?github=connected`);
  } catch (error) {
    const reason = encodeURIComponent(error.message || 'GitHub connection failed.');
    return res.redirect(`${settingsUrl}?github=error&reason=${reason}`);
  }
};

export const getGitHubStatus = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    oauthConfigured: isGitHubOAuthReady(),
    connected: Boolean(req.user.githubId),
    githubUsername: req.user.githubUsername || null,
    connectedAt: req.user.githubConnectedAt || null,
  });
});

export const disconnectGitHub = asyncHandler(async (req, res) => {
  const userWithToken = await User.findById(req.user._id).select('+githubAccessToken');

  if (userWithToken?.githubAccessToken) {
    try {
      const token = decryptSecret(userWithToken.githubAccessToken);
      await revokeGitHubToken(token);
    } catch {
      // Proceed with local disconnection even if decryption/remote revocation fails.
    }
  }

  await User.findByIdAndUpdate(req.user._id, {
    $unset: { githubId: 1 },
    $set: {
      githubUsername: null,
      githubAccessToken: null,
      githubConnectedAt: null,
    },
  });

  res.status(200).json({
    success: true,
    connected: false,
    message: 'GitHub account disconnected and stored credentials removed.',
  });
});

export const listRepositories = asyncHandler(async (req, res) => {
  const accessToken = await getUserGitHubToken(req.user._id);
  const githubRepos = await fetchUserRepositories(accessToken);

  if (githubRepos.length > 0) {
    await Repository.bulkWrite(
      githubRepos.map((repo) => ({
        updateOne: {
          filter: {
            userId: req.user._id,
            githubRepositoryId: repo.githubRepositoryId,
          },
          update: {
            $set: { ...repo, userId: req.user._id },
          },
          upsert: true,
        },
      }))
    );
  }

  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const query = { userId: req.user._id };
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { fullName: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
    ];
  }

  const repositories = await Repository.find(query).sort({ updatedAt: -1 });

  res.status(200).json({
    success: true,
    count: repositories.length,
    repositories,
  });
});

export const listRepositoryPullRequests = asyncHandler(async (req, res) => {
  const { repositoryId } = req.validatedParams;

  // Authorization check: user can only inspect their own synced repository.
  const repository = await Repository.findOne({
    _id: repositoryId,
    userId: req.user._id,
  });
  if (!repository) {
    throw new AppError('Repository not found or access denied.', 404, 'REPOSITORY_NOT_FOUND');
  }

  const accessToken = await getUserGitHubToken(req.user._id);
  const githubPulls = await fetchRepositoryPullRequests(accessToken, repository.fullName);

  if (githubPulls.length > 0) {
    await PullRequest.bulkWrite(
      githubPulls.map((pr) => ({
        updateOne: {
          filter: {
            repositoryId: repository._id,
            number: pr.number,
          },
          update: {
            $set: { ...pr, repositoryId: repository._id },
          },
          upsert: true,
        },
      }))
    );
  }

  const pullRequests = await PullRequest.find({
    repositoryId: repository._id,
    state: 'open',
  }).sort({ number: -1 });

  res.status(200).json({
    success: true,
    repository,
    count: pullRequests.length,
    pullRequests,
  });
});

export const getPullRequestDetails = asyncHandler(async (req, res) => {
  const { pullRequestId } = req.validatedParams;

  const pullRequest = await PullRequest.findById(pullRequestId);
  if (!pullRequest) {
    throw new AppError('Pull request not found.', 404, 'PULL_REQUEST_NOT_FOUND');
  }

  // Authorization check via parent Repository ownership.
  const repository = await Repository.findOne({
    _id: pullRequest.repositoryId,
    userId: req.user._id,
  });
  if (!repository) {
    throw new AppError('Pull request not found or access denied.', 404, 'PULL_REQUEST_NOT_FOUND');
  }

  const accessToken = await getUserGitHubToken(req.user._id);
  const details = await fetchPullRequestDetailsAndDiffs(
    accessToken,
    repository.fullName,
    pullRequest.number
  );

  // Keep cached metadata up to date
  Object.assign(pullRequest, details.metadata);
  await pullRequest.save();

  res.status(200).json({
    success: true,
    repository,
    pullRequest,
    files: details.files,
    skippedFiles: details.skippedFiles,
    limitations: details.limitations,
  });
});
