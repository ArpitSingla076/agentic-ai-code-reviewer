import { findingOutputSchema } from '../../validators/reviewValidators.js';

const SEVERITY_RANK = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const SOURCE_RANK = {
  custom_rule: 3,
  eslint: 3,
  ai: 1,
};

const tokenize = (text = '') =>
  new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 2)
  );

const jaccardSimilarity = (a, b) => {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
};

const normalizeFilePath = (rawPath = '', knownFiles = []) => {
  const cleaned = String(rawPath).trim().replace(/\\/g, '/').replace(/^\.\//, '');
  if (knownFiles.includes(cleaned)) return cleaned;

  const suffixMatch = knownFiles.find(
    (file) => file.endsWith(`/${cleaned}`) || cleaned.endsWith(`/${file}`)
  );
  return suffixMatch || cleaned;
};

const areDuplicates = (a, b) => {
  if (a.filePath !== b.filePath) return false;

  const linesClose =
    a.lineNumber !== null &&
    b.lineNumber !== null &&
    Math.abs(a.lineNumber - b.lineNumber) <= 3;

  const titleSim = jaccardSimilarity(a.title, b.title);
  const descSim = jaccardSimilarity(`${a.title} ${a.description}`, `${b.title} ${b.description}`);

  if (linesClose && (titleSim >= 0.35 || descSim >= 0.45)) return true;
  if (a.lineNumber === b.lineNumber && a.category === b.category && titleSim >= 0.25) return true;
  if (titleSim >= 0.72) return true;
  return false;
};

const pickBetterFinding = (current, candidate) => {
  const curSeverity = SEVERITY_RANK[current.severity] || 0;
  const candSeverity = SEVERITY_RANK[candidate.severity] || 0;
  if (candSeverity !== curSeverity) {
    return candSeverity > curSeverity ? candidate : current;
  }

  const curSource = SOURCE_RANK[current.source] || 0;
  const candSource = SOURCE_RANK[candidate.source] || 0;
  if (candSource !== curSource) {
    return candSource > curSource ? candidate : current;
  }

  const curRichness = (current.evidence?.length || 0) + (current.suggestedFix?.length || 0);
  const candRichness = (candidate.evidence?.length || 0) + (candidate.suggestedFix?.length || 0);
  return candRichness > curRichness ? candidate : current;
};

/**
 * Stage 6: validates candidate findings against Zod, grounds file paths & line numbers
 * against parsed unified diff hunks, checks evidence quality, and deduplicates overlaps.
 */
export const validateAndDeduplicateFindings = ({
  rawFindings = [],
  changedLinesMap = new Map(),
  knownFiles = [],
}) => {
  let rejectedMalformed = 0;
  const normalized = [];

  for (const raw of rawFindings) {
    const parsed = findingOutputSchema.safeParse(raw);
    if (!parsed.success) {
      rejectedMalformed += 1;
      continue;
    }

    const item = parsed.data;
    const source = ['eslint', 'custom_rule', 'ai'].includes(raw?.source)
      ? raw.source
      : 'ai';
    const filePath = normalizeFilePath(item.filePath, knownFiles);
    const diffInfo = changedLinesMap.get(filePath);

    let validationStatus = 'needs_manual_check';
    let confidence = typeof item.confidence === 'number' ? item.confidence : 0.6;

    if (source === 'eslint' || source === 'custom_rule') {
      validationStatus = 'verified_in_diff';
    } else if (!diffInfo) {
      // File path didn't match any changed file with a text diff.
      validationStatus = 'uncertain';
      confidence = Math.min(confidence, 0.45);
    } else if (item.lineNumber !== null) {
      if (
        diffInfo.hunkLineNumbers.has(item.lineNumber) ||
        diffInfo.addedLineNumbers.has(item.lineNumber)
      ) {
        validationStatus = 'verified_in_diff';
      } else {
        // AI reported a line number outside the visible diff hunk — keep with honest flag.
        validationStatus = 'uncertain';
        confidence = Math.min(confidence, 0.55);
      }
    }

    // Weak-evidence guard (preserve finding, do not silently discard uncertain findings).
    if (
      source === 'ai' &&
      (!item.evidence || item.evidence.trim().length < 5) &&
      validationStatus !== 'uncertain'
    ) {
      validationStatus = 'needs_manual_check';
      confidence = Math.min(confidence, 0.65);
    }

    normalized.push({
      ...item,
      filePath,
      confidence: Math.round(confidence * 100) / 100,
      source,
      validationStatus,
    });
  }

  // Deduplicate overlapping findings
  const deduped = [];
  let duplicatesRemoved = 0;

  for (const finding of normalized) {
    const existingIndex = deduped.findIndex((kept) => areDuplicates(kept, finding));
    if (existingIndex === -1) {
      deduped.push(finding);
    } else {
      duplicatesRemoved += 1;
      deduped[existingIndex] = pickBetterFinding(deduped[existingIndex], finding);
    }
  }

  // Sort by severity desc, then confidence desc, then filePath
  deduped.sort((a, b) => {
    const sevDiff = (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0);
    if (sevDiff !== 0) return sevDiff;
    const confDiff = (b.confidence || 0) - (a.confidence || 0);
    if (confDiff !== 0) return confDiff;
    return a.filePath.localeCompare(b.filePath);
  });

  const verifiedInDiff = deduped.filter((f) => f.validationStatus === 'verified_in_diff').length;
  const uncertain = deduped.filter((f) => f.validationStatus === 'uncertain').length;

  return {
    findings: deduped,
    stats: {
      rawFindingsCount: rawFindings.length,
      rejectedMalformed,
      duplicatesRemoved,
      verifiedInDiff,
      uncertain,
    },
  };
};
