const roundRatio = (num, den) => {
  if (den <= 0) return null;
  return Math.round((num / den) * 1000) / 1000;
};

const normalizeText = (text = '') => String(text).toLowerCase();

const findingMatchesExpected = (finding, expected) => {
  if (!finding || !expected) return false;

  const sameFile =
    normalizeText(finding.filePath).endsWith(normalizeText(expected.filePath)) ||
    normalizeText(expected.filePath).endsWith(normalizeText(finding.filePath));
  if (!sameFile) return false;

  const lineOk =
    expected.approxLine === null ||
    finding.lineNumber === null ||
    finding.lineNumber === undefined ||
    Math.abs(finding.lineNumber - expected.approxLine) <= 6;

  const haystack = normalizeText(
    `${finding.title || ''} ${finding.description || ''} ${finding.evidence || ''}`
  );
  const keywordMatch = (expected.keywords || []).some((kw) =>
    haystack.includes(normalizeText(kw))
  );
  const categoryMatch =
    finding.category === expected.category ||
    (expected.category === 'error_handling' && finding.category === 'bug');

  if (lineOk && keywordMatch) return true;
  if (categoryMatch && keywordMatch) return true;
  return false;
};

/**
 * Evaluates reported findings against expected ground-truth issues.
 * Missing-test advisory findings (category === "testing") are excluded from bug/security
 * false-positive counts when a benchmark case does not specify testing expectations.
 */
export const evaluateCaseFindings = (findings = [], expectedIssues = []) => {
  const expectsTesting = expectedIssues.some((item) => item.category === 'testing');
  const scorableFindings = expectsTesting
    ? findings
    : findings.filter((f) => f.category !== 'testing');

  const matchedExpectedIds = new Set();
  const matchedFindingIndices = new Set();

  for (const expected of expectedIssues) {
    const matchIndex = scorableFindings.findIndex(
      (finding, idx) =>
        !matchedFindingIndices.has(idx) && findingMatchesExpected(finding, expected)
    );
    if (matchIndex !== -1) {
      matchedExpectedIds.add(expected.id);
      matchedFindingIndices.add(matchIndex);
    }
  }

  // Also allow additional findings referencing an already-matched expected issue to avoid
  // unfairly double-counting duplicate reports only? NO — extra unmerged duplicates SHOULD
  // count as false positives so deduplication measurably improves precision!
  const truePositives = matchedExpectedIds.size;
  const falsePositives = Math.max(0, scorableFindings.length - matchedFindingIndices.size);
  const falseNegatives = Math.max(0, expectedIssues.length - truePositives);

  return {
    truePositives,
    falsePositives,
    falseNegatives,
    totalScorableFindings: scorableFindings.length,
    matchedExpectedIds: Array.from(matchedExpectedIds),
    missedExpectedIds: expectedIssues
      .filter((e) => !matchedExpectedIds.has(e.id))
      .map((e) => e.id),
  };
};

export const aggregateModeMetrics = (caseRuns = []) => {
  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;
  let totalDurationMs = 0;
  let completedCases = 0;
  let apiFailures = 0;
  let totalAiRequests = 0;
  let totalTokens = 0;
  let duplicatesRemoved = 0;

  for (const run of caseRuns) {
    if (run.succeeded) {
      completedCases += 1;
      truePositives += run.truePositives || 0;
      falsePositives += run.falsePositives || 0;
      falseNegatives += run.falseNegatives || 0;
      totalDurationMs += run.durationMs || 0;
      totalAiRequests += run.aiRequests || 0;
      totalTokens += run.totalTokens || 0;
      duplicatesRemoved += run.duplicatesRemoved || 0;
    } else {
      apiFailures += 1;
    }
  }

  const precision = roundRatio(truePositives, truePositives + falsePositives);
  const recall = roundRatio(truePositives, truePositives + falseNegatives);
  const f1Score =
    precision !== null && recall !== null && precision + recall > 0
      ? Math.round(((2 * precision * recall) / (precision + recall)) * 1000) / 1000
      : precision === 0 || recall === 0
        ? 0
        : null;

  return {
    truePositives,
    falsePositives,
    falseNegatives,
    precision,
    recall,
    f1Score,
    avgLatencyMs: completedCases > 0 ? Math.round(totalDurationMs / completedCases) : null,
    completionRate:
      caseRuns.length > 0 ? Math.round((completedCases / caseRuns.length) * 1000) / 10 : null,
    apiFailures,
    totalAiRequests,
    totalTokens,
    duplicatesRemoved,
  };
};
