import { getIntegrationReadiness } from '../config/env.js';
import { PullRequest } from '../models/PullRequest.js';
import { Repository } from '../models/Repository.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { decryptSecret } from '../utils/crypto.js';
import { fetchPullRequestDetailsAndDiffs } from '../services/github/githubService.js';
import { buildReviewContext } from '../services/review/contextBuilder.js';
import { runBasicReview } from '../services/review/basicReviewService.js';
import {
  INITIAL_MULTI_STAGE_STEPS,
  runMultiStageReview,
} from '../services/review/multiStageReviewService.js';

const getUserGitHubToken = async (userId) => {
  const userWithToken = await User.findById(userId).select('+githubAccessToken');
  if (!userWithToken?.githubAccessToken || !userWithToken.githubId) {
    throw new AppError(
      'GitHub account is not connected. Connect GitHub in Settings before starting a review.',
      400,
      'GITHUB_NOT_CONNECTED'
    );
  }
  return decryptSecret(userWithToken.githubAccessToken);
};

const updateStageProgress = async (review, stageKey, status, message = '') => {
  const now = new Date();
  const idx = review.pipelineProgress.findIndex((s) => s.stage === stageKey);
  if (idx !== -1) {
    const step = review.pipelineProgress[idx];
    if (status === 'running' && !step.startedAt) step.startedAt = now;
    if (['completed', 'failed', 'skipped'].includes(status)) {
      if (!step.startedAt) step.startedAt = now;
      step.completedAt = now;
    }
    step.status = status;
    step.message = message;
  }
  review.markModified('pipelineProgress');
  await review.save();
};

const executeReviewInBackground = async ({
  reviewId,
  accessToken,
  repository,
  pullRequest,
  mode,
}) => {
  const startedAt = Date.now();
  const review = await Review.findById(reviewId);
  if (!review) return;

  try {
    await updateStageProgress(review, 'fetch_pr', 'running', 'Fetching PR metadata and diffs from GitHub...');
    const prDetails = await fetchPullRequestDetailsAndDiffs(
      accessToken,
      repository.fullName,
      pullRequest.number
    );

    await PullRequest.findByIdAndUpdate(pullRequest._id, {
      $set: prDetails.metadata,
    });

    await updateStageProgress(
      review,
      'fetch_pr',
      'completed',
      `Fetched ${prDetails.files.length} changed file(s).`
    );

    const context = buildReviewContext({
      repository,
      pullRequest: { ...pullRequest.toObject(), ...prDetails.metadata },
      files: prDetails.files,
      initialSkippedFiles: prDetails.skippedFiles,
      initialLimitations: prDetails.limitations,
    });

    review.filesAnalyzed = context.files.length;
    review.skippedFiles = context.skippedFiles;
    await review.save();

    if (mode === 'baseline') {
      await updateStageProgress(review, 'basic_ai_review', 'running', 'Running single-pass baseline Gemini review...');
      const result = await runBasicReview(context);

      review.status = 'completed';
      review.reviewSummary = result.reviewSummary;
      review.overallStatus = result.overallStatus;
      review.findings = result.findings;
      review.recommendedTests = result.recommendedTests;
      review.aiModel = result.aiModel;
      review.totalAiRequests = result.totalAiRequests;
      review.tokenUsage = result.tokenUsage;
      review.duration = Date.now() - startedAt;
      review.limitations = result.limitations;
      await updateStageProgress(
        review,
        'basic_ai_review',
        'completed',
        `Analyzed ${context.files.length} file(s) with ${result.aiModel}.`
      );
      return;
    }

    const result = await runMultiStageReview(context, (stageKey, status, message) =>
      updateStageProgress(review, stageKey, status, message)
    );

    review.status = 'completed';
    review.reviewSummary = result.reviewSummary;
    review.overallStatus = result.overallStatus;
    review.prUnderstanding = result.prUnderstanding;
    review.findings = result.findings;
    review.recommendedTests = result.recommendedTests;
    review.validationStats = result.validationStats;
    review.aiModel = result.aiModel;
    review.totalAiRequests = result.totalAiRequests;
    review.tokenUsage = result.tokenUsage;
    review.duration = Date.now() - startedAt;
    review.limitations = result.limitations;
    await review.save();
  } catch (error) {
    console.error(`[REVIEW ${reviewId}] Failed:`, error.message);
    review.status = 'failed';
    review.errorMessage = error.message || 'Review failed unexpectedly.';
    review.duration = Date.now() - startedAt;
    review.pipelineProgress = review.pipelineProgress.map((step) =>
      step.status === 'running'
        ? { ...step, status: 'failed', completedAt: new Date(), message: error.message }
        : step
    );
    review.markModified('pipelineProgress');
    await review.save();
  }
};

export const createReview = asyncHandler(async (req, res) => {
  const { pullRequestId, mode = 'multi_stage' } = req.body;

  if (!getIntegrationReadiness().gemini) {
    throw new AppError(
      'GEMINI_API_KEY is not configured. Add your Google AI Studio key to backend/.env and restart the server.',
      503,
      'GEMINI_UNCONFIGURED'
    );
  }

  const pullRequest = await PullRequest.findById(pullRequestId);
  if (!pullRequest) {
    throw new AppError('Pull request not found.', 404, 'PULL_REQUEST_NOT_FOUND');
  }

  const repository = await Repository.findOne({
    _id: pullRequest.repositoryId,
    userId: req.user._id,
  });
  if (!repository) {
    throw new AppError('Pull request not found or access denied.', 404, 'PULL_REQUEST_NOT_FOUND');
  }

  const activeReview = await Review.findOne({
    userId: req.user._id,
    pullRequestId: pullRequest._id,
    status: { $in: ['pending', 'running'] },
  });
  if (activeReview) {
    throw new AppError(
      'A review is already running for this pull request.',
      409,
      'REVIEW_IN_PROGRESS'
    );
  }

  const accessToken = await getUserGitHubToken(req.user._id);

  const initialSteps =
    mode === 'baseline'
      ? [
          { stage: 'fetch_pr', status: 'pending', startedAt: null, completedAt: null, message: '' },
          { stage: 'basic_ai_review', status: 'pending', startedAt: null, completedAt: null, message: '' },
        ]
      : INITIAL_MULTI_STAGE_STEPS();

  const review = await Review.create({
    userId: req.user._id,
    repositoryId: repository._id,
    pullRequestId: pullRequest._id,
    status: 'running',
    reviewMode: mode,
    pipelineProgress: initialSteps,
  });

  // Run pipeline asynchronously so the frontend can display genuine step-by-step progress.
  setImmediate(() => {
    executeReviewInBackground({
      reviewId: review._id,
      accessToken,
      repository,
      pullRequest,
      mode,
    });
  });

  res.status(202).json({
    success: true,
    review,
  });
});

export const listReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('repositoryId', 'name fullName htmlUrl')
    .populate('pullRequestId', 'number title author state sourceBranch targetBranch htmlUrl')
    .select('-findings.exampleCode -findings.evidence');

  res.status(200).json({
    success: true,
    count: reviews.length,
    reviews,
  });
});

export const getReviewById = asyncHandler(async (req, res) => {
  const { reviewId } = req.validatedParams;

  const review = await Review.findOne({ _id: reviewId, userId: req.user._id })
    .populate('repositoryId', 'name fullName htmlUrl defaultBranch private')
    .populate('pullRequestId', 'number title author state sourceBranch targetBranch htmlUrl');

  if (!review) {
    throw new AppError('Review not found or access denied.', 404, 'REVIEW_NOT_FOUND');
  }

  res.status(200).json({
    success: true,
    review,
  });
});

export const getReviewStatus = asyncHandler(async (req, res) => {
  const { reviewId } = req.validatedParams;

  const review = await Review.findOne({ _id: reviewId, userId: req.user._id }).select(
    'status reviewMode overallStatus pipelineProgress errorMessage duration filesAnalyzed totalAiRequests'
  );

  if (!review) {
    throw new AppError('Review not found or access denied.', 404, 'REVIEW_NOT_FOUND');
  }

  res.status(200).json({
    success: true,
    review,
  });
});
