/**
 * Parses a GitHub unified diff patch into structured new-file line numbers
 * and added line records without executing or modifying repository code.
 */
export const parseUnifiedDiff = (patch = '') => {
  const lines = String(patch || '').split('\n');
  const addedLines = [];
  const hunkLineNumbers = new Set();
  const addedLineNumbers = new Set();

  let newLine = 0;
  let inHunk = false;

  for (const rawLine of lines) {
    const hunkMatch = rawLine.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunkMatch) {
      newLine = Number.parseInt(hunkMatch[1], 10);
      inHunk = true;
      continue;
    }

    if (!inHunk) continue;
    if (rawLine.startsWith('\\ No newline')) continue;

    if (rawLine.startsWith('+') && !rawLine.startsWith('+++')) {
      addedLines.push({ lineNumber: newLine, content: rawLine.slice(1) });
      addedLineNumbers.add(newLine);
      hunkLineNumbers.add(newLine);
      newLine += 1;
    } else if (rawLine.startsWith('-') && !rawLine.startsWith('---')) {
      // Removed lines do not advance the new-file line counter.
      continue;
    } else {
      hunkLineNumbers.add(newLine);
      newLine += 1;
    }
  }

  return { addedLines, hunkLineNumbers, addedLineNumbers };
};

export const buildChangedLinesMap = (files = []) => {
  const map = new Map();
  for (const file of files) {
    if (!file.hasPatch || !file.patch) continue;
    map.set(file.filename, parseUnifiedDiff(file.patch));
  }
  return map;
};
