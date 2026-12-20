import {
  MULTI_STAGE_SYSTEM_INSTRUCTION,
  buildBugDetectionPrompt,
  buildQualityPrompt,
  buildSecurityPrompt,
  buildTestCoveragePrompt,
  buildUnderstandingPrompt,
} from '../../prompts/multiStagePrompts.js';
import {
  prUnderstandingOutputSchema,
  stageFindingsOutputSchema,
  testAnalysisOutputSchema,
} from '../../validators/reviewValidators.js';
import { getAiProvider } from '../ai/aiProvider.js';
import { buildChangedLinesMap } from './diffParser.js';
import { validateAndDeduplicateFindings } from './findingValidatorService.js';
import { runStaticAnalysis } from './staticAnalysisService.js';

const STAGE_PACING_MS = 350;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const addUsage = (totals, usage) => ({
  promptTokens: totals.promptTokens + (usage?.promptTokens || 0),
  completionTokens: totals.completionTokens + (usage?.completionTokens || 0),
  totalTokens: totals.totalTokens + (usage?.totalTokens || 0),
});

const determineOverallStatus = (findings) => {
  if (findings.some((f) => f.severity === 'critical' || f.severity === 'high')) {
    return 'Issues Found';
  }
  if (findings.length > 0) {
    return 'Needs Attention';
  }
  return 'Looks Good';
};

const buildReportSummary = (understanding, findings) => {
  const base = understanding?.summary || 'Pull request diff analysis completed.';
  if (findings.length === 0) {
    return `${base} No significant potential issues were identified in the analyzed diff; review the limitations section before merging.`;
  }
  const counts = findings.reduce((acc, f) => {
    acc[f.severity] = (acc[f.severity] || 0) + 1;
    return acc;
  }, {});
  const parts = ['critical', 'high', 'medium', 'low']
    .filter((sev) => counts[sev])
    .map((sev) => `${counts[sev]} ${sev}`);

  return `${base} Identified ${findings.length} potential issue(s) (${parts.join(', ')}).`;
};

export const INITIAL_MULTI_STAGE_STEPS = () => [
  { stage: 'fetch_pr', status: 'pending', startedAt: null, completedAt: null, message: '' },
  { stage: 'understanding', status: 'pending', startedAt: null, completedAt: null, message: '' },
  { stage: 'bugs', status: 'pending', startedAt: null, completedAt: null, message: '' },
  { stage: 'security', status: 'pending', startedAt: null, completedAt: null, message: '' },
  { stage: 'quality', status: 'pending', startedAt: null, completedAt: null, message: '' },
  { stage: 'tests', status: 'pending', startedAt: null, completedAt: null, message: '' },
  { stage: 'validation', status: 'pending', startedAt: null, completedAt: null, message: '' },
  { stage: 'report', status: 'pending', startedAt: null, completedAt: null, message: '' },
];

export const runMultiStageReview = async (context, onStageUpdate = async () => {}) => {
  const startedAt = Date.now();
  const provider = getAiProvider('gemini');
  const limitations = [...context.limitations];
  const recommendedTests = [];
  const rawFindings = [];

  let totalAiRequests = 0;
  let tokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  let prUnderstanding = {
    summary: '',
    purpose: '',
    affectedModules: [],
    changeScope: 'small',
    dependencies: [],
  };

  if (context.files.length === 0) {
    return {
      reviewSummary:
        'No analyzable text diffs were found in this pull request (all changed files were skipped or lacked textual patches).',
      overallStatus: 'Needs Attention',
      prUnderstanding,
      findings: [],
      recommendedTests: [],
      validationStats: {
        rawFindingsCount: 0,
        rejectedMalformed: 0,
        duplicatesRemoved: 0,
        verifiedInDiff: 0,
        uncertain: 0,
        staticFindingsCount: 0,
      },
      limitations: [
        ...limitations,
        'AI and static analysis stages were skipped because no analyzable diffs were available.',
      ],
      aiModel: provider.model,
      totalAiRequests: 0,
      tokenUsage,
      duration: Date.now() - startedAt,
    };
  }

  // Deterministic static analysis (ESLint + custom JS rules) — runs locally, 0 AI tokens.
  const staticResult = runStaticAnalysis(context.files);
  rawFindings.push(...staticResult.findings);
  limitations.push(...staticResult.limitations);

  // Stage 1: Pull Request Understanding
  await onStageUpdate('understanding', 'running', 'Analyzing PR intent and scope...');
  const stage1 = await provider.generateStructuredJson({
    systemInstruction: MULTI_STAGE_SYSTEM_INSTRUCTION,
    userPrompt: buildUnderstandingPrompt(context),
    schema: prUnderstandingOutputSchema,
    temperature: 0.1,
  });
  totalAiRequests += stage1.attempts;
  tokenUsage = addUsage(tokenUsage, stage1.tokenUsage);
  prUnderstanding = {
    summary: stage1.data.summary,
    purpose: stage1.data.purpose,
    affectedModules: stage1.data.affectedModules,
    changeScope: stage1.data.changeScope,
    dependencies: stage1.data.dependencies,
  };
  limitations.push(...stage1.data.limitations);
  await onStageUpdate(
    'understanding',
    'completed',
    `Mapped ${prUnderstanding.affectedModules.length || context.files.length} module(s); static checks found ${staticResult.findings.length} item(s).`
  );

  // Stages 2–5 helper with graceful partial-failure isolation
  const runFindingStage = async ({ stageKey, label, prompt, schema, isTestStage = false }) => {
    await sleep(STAGE_PACING_MS);
    await onStageUpdate(stageKey, 'running', `Running ${label}...`);
    try {
      const result = await provider.generateStructuredJson({
        systemInstruction: MULTI_STAGE_SYSTEM_INSTRUCTION,
        userPrompt: prompt,
        schema,
        temperature: 0.1,
      });
      totalAiRequests += result.attempts;
      tokenUsage = addUsage(tokenUsage, result.tokenUsage);
      const tagged = result.data.findings.map((item) =>
        item && typeof item === 'object' ? { ...item, source: 'ai' } : item
      );
      rawFindings.push(...tagged);
      limitations.push(...result.data.limitations);
      if (isTestStage && Array.isArray(result.data.recommendedTests)) {
        recommendedTests.push(...result.data.recommendedTests);
      }
      await onStageUpdate(
        stageKey,
        'completed',
        `${tagged.length} candidate finding(s) produced.`
      );
      return true;
    } catch (error) {
      limitations.push(`${label} could not be completed (${error.message}).`);
      await onStageUpdate(stageKey, 'failed', error.message);
      return false;
    }
  };

  const s2Ok = await runFindingStage({
    stageKey: 'bugs',
    label: 'Bug Detection',
    prompt: buildBugDetectionPrompt(context, prUnderstanding),
    schema: stageFindingsOutputSchema,
  });
  const s3Ok = await runFindingStage({
    stageKey: 'security',
    label: 'Security Analysis',
    prompt: buildSecurityPrompt(context, prUnderstanding),
    schema: stageFindingsOutputSchema,
  });
  const s4Ok = await runFindingStage({
    stageKey: 'quality',
    label: 'Code Quality Review',
    prompt: buildQualityPrompt(context, prUnderstanding),
    schema: stageFindingsOutputSchema,
  });
  const s5Ok = await runFindingStage({
    stageKey: 'tests',
    label: 'Test Coverage Analysis',
    prompt: buildTestCoveragePrompt(context, prUnderstanding),
    schema: testAnalysisOutputSchema,
    isTestStage: true,
  });

  if (!s2Ok && !s3Ok && !s4Ok && !s5Ok) {
    throw new Error('All AI analysis stages failed. Please check Gemini quota/key and retry.');
  }

  // Stage 6: Finding Validation & Deduplication
  await onStageUpdate('validation', 'running', 'Validating schemas, diff lines, and duplicates...');
  const changedLinesMap = buildChangedLinesMap(context.files);
  const knownFiles = context.files.map((f) => f.filename);
  const validationResult = validateAndDeduplicateFindings({
    rawFindings,
    changedLinesMap,
    knownFiles,
  });

  if (validationResult.stats.rejectedMalformed > 0) {
    limitations.push(
      `Stage 6 rejected ${validationResult.stats.rejectedMalformed} malformed AI finding(s).`
    );
  }
  if (validationResult.stats.duplicatesRemoved > 0) {
    limitations.push(
      `Stage 6 merged ${validationResult.stats.duplicatesRemoved} duplicate finding(s) across stages.`
    );
  }
  if (validationResult.stats.uncertain > 0) {
    limitations.push(
      `${validationResult.stats.uncertain} finding(s) referenced files or lines outside visible diff hunks and are marked uncertain.`
    );
  }

  await onStageUpdate(
    'validation',
    'completed',
    `Kept ${validationResult.findings.length} finding(s) (${validationResult.stats.duplicatesRemoved} duplicates merged, ${validationResult.stats.rejectedMalformed} malformed dropped).`
  );

  // Stage 7: Final Review Report
  await onStageUpdate('report', 'running', 'Assembling final review report...');
  const overallStatus = determineOverallStatus(validationResult.findings);
  const reviewSummary = buildReportSummary(prUnderstanding, validationResult.findings);

  const uniqueLimitations = Array.from(new Set(limitations.filter(Boolean)));
  const uniqueTests = Array.from(new Set(recommendedTests.filter(Boolean)));

  await onStageUpdate(
    'report',
    'completed',
    `Report ready: ${overallStatus} (${validationResult.findings.length} finding(s)).`
  );

  return {
    reviewSummary,
    overallStatus,
    prUnderstanding,
    findings: validationResult.findings,
    recommendedTests: uniqueTests,
    validationStats: {
      ...validationResult.stats,
      staticFindingsCount: staticResult.findings.length,
    },
    limitations: uniqueLimitations,
    aiModel: provider.model,
    totalAiRequests,
    tokenUsage,
    duration: Date.now() - startedAt,
  };
};
