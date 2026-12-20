import { Repository } from '../models/Repository.js';
import { Review } from '../models/Review.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAnalyticsOverview = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const [
    repositoriesConnected,
    summaryAgg,
    topFilesAgg,
    recentReviewsDocs,
  ] = await Promise.all([
    Repository.countDocuments({ userId }),
    Review.aggregate([
      { $match: { userId } },
      {
        $project: {
          status: 1,
          duration: 1,
          totalAiRequests: 1,
          totalTokens: '$tokenUsage.totalTokens',
          findingsCount: { $size: { $ifNull: ['$findings', []] } },
          criticalHighCount: {
            $size: {
              $filter: {
                input: { $ifNull: ['$findings', []] },
                as: 'f',
                cond: { $in: ['$$f.severity', ['critical', 'high']] },
              },
            },
          },
        },
      },
      {
        $group: {
          _id: null,
          totalReviews: { $sum: 1 },
          completedReviews: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
          failedReviews: {
            $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] },
          },
          totalFindings: { $sum: '$findingsCount' },
          criticalHighFindings: { $sum: '$criticalHighCount' },
          totalAiRequests: { $sum: { $ifNull: ['$totalAiRequests', 0] } },
          totalTokens: { $sum: { $ifNull: ['$totalTokens', 0] } },
          avgDurationMs: {
            $avg: {
              $cond: [
                { $and: [{ $eq: ['$status', 'completed'] }, { $gt: ['$duration', 0] }] },
                '$duration',
                null,
              ],
            },
          },
        },
      },
    ]),
    Review.aggregate([
      { $match: { userId, status: 'completed' } },
      { $unwind: '$findings' },
      {
        $group: {
          _id: '$findings.filePath',
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 5 },
      {
        $project: {
          _id: 0,
          filePath: '$_id',
          count: 1,
        },
      },
    ]),
    Review.find({ userId })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('repositoryId', 'name fullName')
      .populate('pullRequestId', 'number title')
      .select('status overallStatus findings duration createdAt repositoryId pullRequestId reviewMode'),
  ]);

  const stats = summaryAgg[0] || {
    totalReviews: 0,
    completedReviews: 0,
    failedReviews: 0,
    totalFindings: 0,
    criticalHighFindings: 0,
    totalAiRequests: 0,
    totalTokens: 0,
    avgDurationMs: null,
  };

  const finishedCount = stats.completedReviews + stats.failedReviews;
  const successRate =
    finishedCount > 0
      ? Math.round((stats.completedReviews / finishedCount) * 1000) / 10
      : null;

  const recentReviews = recentReviewsDocs.map((review) => ({
    id: review._id.toString(),
    status: review.status,
    overallStatus: review.overallStatus,
    reviewMode: review.reviewMode || 'multi_stage',
    findingsCount: review.findings?.length || 0,
    duration: review.duration || 0,
    createdAt: review.createdAt,
    repositoryName: review.repositoryId?.fullName || null,
    pullRequestNumber: review.pullRequestId?.number ?? null,
    pullRequestTitle: review.pullRequestId?.title || null,
  }));

  res.status(200).json({
    success: true,
    overview: {
      totalReviews: stats.totalReviews,
      completedReviews: stats.completedReviews,
      failedReviews: stats.failedReviews,
      successRate,
      repositoriesConnected,
      totalFindings: stats.totalFindings,
      criticalHighFindings: stats.criticalHighFindings,
      totalAiRequests: stats.totalAiRequests,
      totalTokens: stats.totalTokens,
      avgDurationMs:
        typeof stats.avgDurationMs === 'number'
          ? Math.round(stats.avgDurationMs)
          : null,
      mostAffectedFiles: topFilesAgg,
      recentReviews,
    },
  });
});

export const getSeverityAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const [severityAgg, categoryAgg] = await Promise.all([
    Review.aggregate([
      { $match: { userId, status: 'completed' } },
      { $unwind: '$findings' },
      { $group: { _id: '$findings.severity', count: { $sum: 1 } } },
    ]),
    Review.aggregate([
      { $match: { userId, status: 'completed' } },
      { $unwind: '$findings' },
      { $group: { _id: '$findings.category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  const severityMap = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const row of severityAgg) {
    if (row._id in severityMap) severityMap[row._id] = row.count;
  }

  const bySeverity = [
    { key: 'critical', label: 'Critical', count: severityMap.critical },
    { key: 'high', label: 'High', count: severityMap.high },
    { key: 'medium', label: 'Medium', count: severityMap.medium },
    { key: 'low', label: 'Low', count: severityMap.low },
  ];

  const byCategory = categoryAgg.map((row) => ({
    key: row._id,
    label: String(row._id || 'other')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase()),
    count: row.count,
  }));

  const totalFindings = bySeverity.reduce((sum, item) => sum + item.count, 0);

  res.status(200).json({
    success: true,
    totalFindings,
    bySeverity,
    byCategory,
  });
});

export const getActivityAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const activityAgg = await Review.aggregate([
    { $match: { userId } },
    {
      $project: {
        date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        findingsCount: { $size: { $ifNull: ['$findings', []] } },
      },
    },
    {
      $group: {
        _id: '$date',
        reviews: { $sum: 1 },
        findings: { $sum: '$findingsCount' },
      },
    },
    { $sort: { _id: 1 } },
    { $limit: 30 },
    {
      $project: {
        _id: 0,
        date: '$_id',
        reviews: 1,
        findings: 1,
      },
    },
  ]);

  res.status(200).json({
    success: true,
    activity: activityAgg,
  });
});
