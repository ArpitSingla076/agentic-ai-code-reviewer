import test from 'node:test';
import assert from 'node:assert/strict';
import { parseModelJson } from '../src/utils/jsonParser.js';
import { basicReviewOutputSchema } from '../src/validators/reviewValidators.js';
import { buildReviewContext } from '../src/services/review/contextBuilder.js';
import { runStaticAnalysis } from '../src/services/review/staticAnalysisService.js';

test('parseModelJson handles plain JSON, markdown code fences, and rejects empty/malformed text', () => {
  assert.deepEqual(parseModelJson('{"ok":true}'), { ok: true });
  assert.deepEqual(parseModelJson('```json\n{"ok":true}\n```'), { ok: true });
  assert.throws(() => parseModelJson(''));
  assert.throws(() => parseModelJson('not json at all'));
});

test('basicReviewOutputSchema validates valid output and normalizes unknown severity/category safely', () => {
  const result = basicReviewOutputSchema.safeParse({
    reviewSummary: 'Found one potential concern in auth handler.',
    overallStatus: 'Needs Attention',
    findings: [
      {
        category: 'unexpected_cat',
        severity: 'super_high',
        title: 'Check edge case',
        description: 'Possible undefined access when user object is absent.',
        filePath: 'src/auth.js',
        lineNumber: 12,
      },
    ],
    recommendedTests: ['Test missing user object'],
    limitations: ['Diff only'],
  });
  assert.equal(result.success, true);
  assert.equal(result.data.findings[0].category, 'quality');
  assert.equal(result.data.findings[0].severity, 'medium');
});

test('contextBuilder skips lockfiles/assets, truncates huge diffs, and handles empty diffs', () => {
  const bigPatch = `+${'a'.repeat(40000)}`;
  const ctx = buildReviewContext({
    repository: { fullName: 'org/repo' },
    pullRequest: { number: 7, title: 'Big PR', sourceBranch: 'feat', targetBranch: 'main' },
    files: [
      { filename: 'package-lock.json', status: 'modified', additions: 100, deletions: 50, hasPatch: true, patch: '+lock' },
      { filename: 'assets/logo.png', status: 'added', additions: 0, deletions: 0, hasPatch: true, patch: 'bin' },
      { filename: 'src/huge.js', status: 'modified', additions: 500, deletions: 0, hasPatch: true, patch: bigPatch },
    ],
  });
  assert.equal(ctx.files.length, 1);
  assert.equal(ctx.files[0].truncated, true);
  assert.equal(ctx.skippedFiles.length, 2);
  assert.ok(ctx.limitations.length >= 1);

  const emptyCtx = buildReviewContext({
    repository: { fullName: 'org/repo' },
    pullRequest: { number: 8, title: 'Empty', sourceBranch: 'a', targetBranch: 'b' },
    files: [],
  });
  assert.equal(emptyCtx.files.length, 0);
  assert.ok(emptyCtx.limitations.some((l) => l.includes('No analyzable')));
});

test('staticAnalysisService detects ESLint + custom rules and redacts hardcoded secrets', () => {
  const fakeGhToken = 'ghp_123456789012345678901234567890123456';
  const result = runStaticAnalysis([
    {
      filename: 'src/unsafe.js',
      hasPatch: true,
      patch: [
        '@@ -1,0 +1,4 @@',
        `+const token = "${fakeGhToken}";`,
        '+const out = eval(input);',
        '+try { work(); } catch (e) {}',
        '+debugger;',
      ].join('\n'),
    },
  ]);

  assert.ok(result.findings.length >= 4);
  const sources = new Set(result.findings.map((f) => f.source));
  assert.ok(sources.has('custom_rule'));
  assert.ok(sources.has('eslint'));

  const secretFinding = result.findings.find((f) => f.title.includes('GitHub token'));
  assert.ok(secretFinding);
  assert.ok(!secretFinding.evidence.includes(fakeGhToken));
  assert.ok(secretFinding.evidence.includes('[Redacted'));
});
