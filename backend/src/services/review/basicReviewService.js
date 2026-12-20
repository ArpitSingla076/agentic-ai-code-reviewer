import {
  BASIC_REVIEW_SYSTEM_INSTRUCTION,
  buildBasicReviewUserPrompt,
} from '../../prompts/basicReviewPrompt.js';
import { basicReviewOutputSchema } from '../../validators/reviewValidators.js';
import { getAiProvider } from '../ai/aiProvider.js';

export const runBasicReview = async (context) => {
  const startedAt = Date.now();
  const provider = getAiProvider('gemini');

  if (context.files.length === 0) {
    return {
      reviewSummary:
        'No analyzable text diffs were found in this pull request (all changed files were skipped or lacked textual patches).',
      overallStatus: 'Needs Attention',
      findings: [],
      recommendedTests: [],
      limitations: [
        ...context.limitations,
        'AI analysis was skipped because there were no analyzable code diffs.',
      ],
      aiModel: provider.model,
      totalAiRequests: 0,
      tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      duration: Date.now() - startedAt,
    };
  }

  const aiResult = await provider.generateStructuredJson({
    systemInstruction: BASIC_REVIEW_SYSTEM_INSTRUCTION,
    userPrompt: buildBasicReviewUserPrompt(context),
    schema: basicReviewOutputSchema,
    temperature: 0.1,
  });

  const normalizedFindings = aiResult.data.findings.map((finding) => ({
    ...finding,
    source: 'ai',
    validationStatus: 'needs_manual_check',
  }));

  const mergedLimitations = Array.from(
    new Set([
      ...context.limitations,
      ...aiResult.data.limitations,
      'Static analysis (ESLint), multi-stage specialization, and automated diff-line verification will be added in Phase 6.',
    ])
  );

  return {
    reviewSummary: aiResult.data.reviewSummary,
    overallStatus: aiResult.data.overallStatus,
    findings: normalizedFindings,
    recommendedTests: aiResult.data.recommendedTests,
    limitations: mergedLimitations,
    aiModel: aiResult.model,
    totalAiRequests: aiResult.attempts,
    tokenUsage: aiResult.tokenUsage,
    duration: Date.now() - startedAt,
  };
};
