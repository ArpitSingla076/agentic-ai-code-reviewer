import { getIntegrationReadiness } from '../config/env.js';
import { EvaluationRun } from '../models/EvaluationRun.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { BENCHMARK_CASES } from '../services/evaluation/benchmarkDataset.js';
import { executeBenchmarkComparison } from '../services/evaluation/evaluationService.js';

export const getEvaluationDataset = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    count: BENCHMARK_CASES.length,
    cases: BENCHMARK_CASES.map((c) => ({
      id: c.id,
      title: c.title,
      sourceRef: c.sourceRef,
      filesCount: c.files.length,
      expectedIssuesCount: c.expectedIssues.length,
    })),
  });
});

export const runEvaluation = asyncHandler(async (req, res) => {
  if (!getIntegrationReadiness().gemini) {
    throw new AppError(
      'GEMINI_API_KEY is not configured. Add your Google AI Studio key to backend/.env before running benchmarks.',
      503,
      'GEMINI_UNCONFIGURED'
    );
  }

  const rawLimit = Number(req.body?.caseLimit ?? 2);
  const caseLimit = Number.isInteger(rawLimit)
    ? Math.max(1, Math.min(BENCHMARK_CASES.length, rawLimit))
    : 2;

  const result = await executeBenchmarkComparison({ caseLimit });

  const saved = await EvaluationRun.create({
    userId: req.user._id,
    ...result,
  });

  res.status(201).json({
    success: true,
    run: saved,
  });
});

export const getEvaluationResults = asyncHandler(async (req, res) => {
  const runs = await EvaluationRun.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(20);

  res.status(200).json({
    success: true,
    count: runs.length,
    runs,
  });
});
