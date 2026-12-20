import { env } from '../../config/env.js';
import { runBasicReview } from '../review/basicReviewService.js';
import { runMultiStageReview } from '../review/multiStageReviewService.js';
import { BENCHMARK_CASES, buildBenchmarkContext } from './benchmarkDataset.js';
import { aggregateModeMetrics, evaluateCaseFindings } from './metricsCalculator.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const runSingleModeCase = async (mode, context, expectedIssues) => {
  const startedAt = Date.now();
  try {
    const result =
      mode === 'baseline'
        ? await runBasicReview(context)
        : await runMultiStageReview(context);

    const scored = evaluateCaseFindings(result.findings, expectedIssues);
    return {
      succeeded: true,
      ...scored,
      durationMs: Date.now() - startedAt,
      aiRequests: result.totalAiRequests || 0,
      totalTokens: result.tokenUsage?.totalTokens || 0,
      duplicatesRemoved: result.validationStats?.duplicatesRemoved || 0,
      errorMessage: null,
    };
  } catch (error) {
    return {
      succeeded: false,
      truePositives: 0,
      falsePositives: 0,
      falseNegatives: expectedIssues.length,
      durationMs: Date.now() - startedAt,
      aiRequests: 0,
      totalTokens: 0,
      duplicatesRemoved: 0,
      errorMessage: error.message || 'Evaluation case failed.',
    };
  }
};

export const executeBenchmarkComparison = async ({ caseLimit = 2 } = {}) => {
  const clampedLimit = Math.max(1, Math.min(BENCHMARK_CASES.length, Number(caseLimit) || 2));
  const selectedCases = BENCHMARK_CASES.slice(0, clampedLimit);
  const startedAt = Date.now();

  const baselineRuns = [];
  const multiStageRuns = [];
  const caseResults = [];

  for (const testCase of selectedCases) {
    const context = buildBenchmarkContext(testCase);

    const baselineRun = await runSingleModeCase('baseline', context, testCase.expectedIssues);
    baselineRuns.push(baselineRun);

    await sleep(400);

    const multiRun = await runSingleModeCase('multi_stage', context, testCase.expectedIssues);
    multiStageRuns.push(multiRun);

    caseResults.push({
      caseId: testCase.id,
      title: testCase.title,
      expectedCount: testCase.expectedIssues.length,
      baseline: {
        succeeded: baselineRun.succeeded,
        truePositives: baselineRun.truePositives,
        falsePositives: baselineRun.falsePositives,
        falseNegatives: baselineRun.falseNegatives,
        durationMs: baselineRun.durationMs,
        errorMessage: baselineRun.errorMessage,
      },
      multiStage: {
        succeeded: multiRun.succeeded,
        truePositives: multiRun.truePositives,
        falsePositives: multiRun.falsePositives,
        falseNegatives: multiRun.falseNegatives,
        duplicatesRemoved: multiRun.duplicatesRemoved,
        durationMs: multiRun.durationMs,
        errorMessage: multiRun.errorMessage,
      },
    });

    await sleep(400);
  }

  return {
    aiModel: env.geminiModel,
    casesCount: selectedCases.length,
    durationMs: Date.now() - startedAt,
    baseline: aggregateModeMetrics(baselineRuns),
    multiStage: aggregateModeMetrics(multiStageRuns),
    caseResults,
    notes:
      'Advisory category="testing" findings are excluded from false-positive counts when a benchmark case has no expected testing issues. All metrics are computed from live executed runs.',
  };
};
