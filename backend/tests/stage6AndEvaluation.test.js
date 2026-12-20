import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChangedLinesMap } from '../src/services/review/diffParser.js';
import { validateAndDeduplicateFindings } from '../src/services/review/findingValidatorService.js';
import { BENCHMARK_CASES } from '../src/services/evaluation/benchmarkDataset.js';
import {
  aggregateModeMetrics,
  evaluateCaseFindings,
} from '../src/services/evaluation/metricsCalculator.js';

test('Stage 6 drops malformed entries, merges duplicates, verifies in-diff lines, and preserves uncertain ones', () => {
  const files = [
    {
      filename: 'src/app.js',
      hasPatch: true,
      patch: ['@@ -1,1 +10,2 @@', '+const x = eval(input);', '+return x;'].join('\n'),
    },
  ];
  const changedLinesMap = buildChangedLinesMap(files);

  const { findings, stats } = validateAndDeduplicateFindings({
    rawFindings: [
      {
        category: 'security',
        severity: 'high',
        title: 'Dynamic code execution detected (eval)',
        description: 'eval executes strings as code.',
        filePath: 'src/app.js',
        lineNumber: 10,
        evidence: 'const x = eval(input);',
        source: 'custom_rule',
        confidence: 0.85,
      },
      {
        category: 'security',
        severity: 'medium',
        title: 'Dynamic code execution via eval()',
        description: 'Avoid eval() on dynamic input.',
        filePath: 'src/app.js',
        lineNumber: 10,
        evidence: 'eval(input)',
        source: 'ai',
        confidence: 0.7,
      },
      { category: 'bug', lineNumber: 10 }, // malformed
      {
        category: 'bug',
        severity: 'low',
        title: 'Check line outside hunk',
        description: 'Reported on line 500 outside visible diff.',
        filePath: 'src/app.js',
        lineNumber: 500,
        evidence: 'something',
        source: 'ai',
        confidence: 0.9,
      },
    ],
    changedLinesMap,
    knownFiles: ['src/app.js'],
  });

  assert.equal(stats.rejectedMalformed, 1);
  assert.equal(stats.duplicatesRemoved, 1);
  assert.equal(findings.length, 2);

  const keptEval = findings.find((f) => f.lineNumber === 10);
  assert.equal(keptEval.source, 'custom_rule');
  assert.equal(keptEval.severity, 'high');
  assert.equal(keptEval.validationStatus, 'verified_in_diff');

  const uncertain = findings.find((f) => f.lineNumber === 500);
  assert.equal(uncertain.validationStatus, 'uncertain');
  assert.ok(uncertain.confidence <= 0.55);
});

test('Evaluation metrics calculate exact Precision, Recall, F1 and completion rate', () => {
  const c1 = BENCHMARK_CASES[0]; // 3 expected issues
  const scored = evaluateCaseFindings(
    [
      { filePath: 'src/utils/pluginRunner.js', lineNumber: 1, category: 'security', title: 'Hardcoded GitHub token' },
      { filePath: 'src/utils/pluginRunner.js', lineNumber: 5, category: 'security', title: 'Dynamic eval usage' },
      { filePath: 'src/utils/pluginRunner.js', lineNumber: 9, category: 'quality', title: 'Spurious warning' }, // FP
    ],
    c1.expectedIssues
  );

  assert.equal(scored.truePositives, 2);
  assert.equal(scored.falsePositives, 1);
  assert.equal(scored.falseNegatives, 1);

  const agg = aggregateModeMetrics([
    { succeeded: true, ...scored, durationMs: 2000, aiRequests: 1, totalTokens: 1000, duplicatesRemoved: 0 },
    { succeeded: false, durationMs: 500 },
  ]);

  assert.equal(agg.precision, 0.667);
  assert.equal(agg.recall, 0.667);
  assert.equal(agg.f1Score, 0.667);
  assert.equal(agg.completionRate, 50);
  assert.equal(agg.apiFailures, 1);
});

test('Negative control benchmark case counts non-testing findings as false positives', () => {
  const cleanCase = BENCHMARK_CASES.find((c) => c.expectedIssues.length === 0);
  assert.ok(cleanCase);

  const scored = evaluateCaseFindings(
    [
      { filePath: 'src/utils/formatCurrency.js', lineNumber: 2, category: 'testing', title: 'Add unit tests' },
      { filePath: 'src/utils/formatCurrency.js', lineNumber: 5, category: 'bug', title: 'False alarm' },
    ],
    cleanCase.expectedIssues
  );
  assert.equal(scored.truePositives, 0);
  assert.equal(scored.falsePositives, 1);
  assert.equal(scored.falseNegatives, 0);
});
