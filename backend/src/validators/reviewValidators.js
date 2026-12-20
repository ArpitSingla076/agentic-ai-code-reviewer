import mongoose from 'mongoose';
import { z } from 'zod';

const objectIdString = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid resource identifier.');

export const createReviewSchema = z.object({
  body: z.object({
    pullRequestId: objectIdString,
    mode: z.enum(['multi_stage', 'baseline']).optional().default('multi_stage'),
  }),
});

export const reviewIdParamsSchema = z.object({
  params: z.object({
    reviewId: objectIdString,
  }),
});

export const FINDING_CATEGORIES = [
  'bug',
  'security',
  'quality',
  'error_handling',
  'testing',
  'performance',
];

export const FINDING_SEVERITIES = ['critical', 'high', 'medium', 'low'];

export const REVIEW_OVERALL_STATUSES = [
  'Issues Found',
  'Needs Attention',
  'Looks Good',
];

export const findingOutputSchema = z.object({
  category: z.enum(FINDING_CATEGORIES).catch('quality'),
  severity: z.enum(FINDING_SEVERITIES).catch('medium'),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5),
  filePath: z.string().trim().min(1),
  lineNumber: z.number().int().positive().nullable().optional().default(null),
  endLineNumber: z.number().int().positive().nullable().optional().default(null),
  evidence: z.string().optional().default(''),
  impact: z.string().optional().default(''),
  suggestedFix: z.string().optional().default(''),
  exampleCode: z.string().optional().default(''),
  confidence: z.number().min(0).max(1).optional().default(0.6),
});

export const basicReviewOutputSchema = z.object({
  reviewSummary: z.string().trim().min(5),
  overallStatus: z.enum(REVIEW_OVERALL_STATUSES).catch('Needs Attention'),
  findings: z.array(findingOutputSchema).default([]),
  recommendedTests: z.array(z.string().trim().min(2)).default([]),
  limitations: z.array(z.string().trim().min(2)).default([]),
});

export const prUnderstandingOutputSchema = z.object({
  summary: z.string().trim().min(5),
  purpose: z.string().trim().min(3),
  affectedModules: z.array(z.string().trim().min(1)).default([]),
  changeScope: z.string().trim().min(2).default('moderate'),
  dependencies: z.array(z.string().trim().min(1)).default([]),
  limitations: z.array(z.string().trim().min(2)).default([]),
});

// Permissive wrapper so Stage 6 can validate individual findings and count/drop malformed ones
// rather than throwing away an entire valid AI stage because of one bad entry.
export const stageFindingsOutputSchema = z.object({
  findings: z.array(z.unknown()).default([]),
  limitations: z.array(z.string().trim().min(2)).default([]),
});

export const testAnalysisOutputSchema = z.object({
  findings: z.array(z.unknown()).default([]),
  recommendedTests: z.array(z.string().trim().min(2)).default([]),
  limitations: z.array(z.string().trim().min(2)).default([]),
});
