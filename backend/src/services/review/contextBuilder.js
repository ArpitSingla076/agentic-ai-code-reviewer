const MAX_TOTAL_DIFF_CHARS = 35000;
const MAX_FILES_FOR_AI = 25;

const IGNORED_FILE_PATTERNS = [
  /package-lock\.json$/i,
  /yarn\.lock$/i,
  /pnpm-lock\.yaml$/i,
  /\.min\.(js|css)$/i,
  /\.map$/i,
  /\.svg$/i,
  /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|eot|pdf|zip)$/i,
  /^dist\//i,
  /^build\//i,
  /^coverage\//i,
];

const shouldSkipFile = (filename) =>
  IGNORED_FILE_PATTERNS.some((pattern) => pattern.test(filename));

export const buildReviewContext = ({
  repository,
  pullRequest,
  files,
  initialSkippedFiles = [],
  initialLimitations = [],
}) => {
  const skippedFiles = [...initialSkippedFiles];
  const limitations = [...initialLimitations];
  const includedFiles = [];
  let usedChars = 0;

  for (const file of files) {
    if (!file.hasPatch || !file.patch) {
      continue; // Already recorded in initialSkippedFiles by githubService
    }

    if (shouldSkipFile(file.filename)) {
      skippedFiles.push({
        filePath: file.filename,
        reason: 'Skipped generated, lockfile, minified, or non-code asset.',
      });
      continue;
    }

    if (includedFiles.length >= MAX_FILES_FOR_AI) {
      skippedFiles.push({
        filePath: file.filename,
        reason: `Exceeded max AI analysis limit of ${MAX_FILES_FOR_AI} files per review.`,
      });
      continue;
    }

    const patchLength = file.patch.length;
    if (usedChars + patchLength > MAX_TOTAL_DIFF_CHARS) {
      const remaining = MAX_TOTAL_DIFF_CHARS - usedChars;
      if (remaining > 500) {
        includedFiles.push({
          ...file,
          patch: `${file.patch.slice(0, remaining)}\n... [truncated due to context budget]`,
          truncated: true,
        });
        usedChars += remaining;
        limitations.push(
          `Diff for ${file.filename} was truncated to stay within the ${MAX_TOTAL_DIFF_CHARS}-character context budget.`
        );
      } else {
        skippedFiles.push({
          filePath: file.filename,
          reason: `Exceeded total diff context budget (${MAX_TOTAL_DIFF_CHARS} characters).`,
        });
      }
      continue;
    }

    includedFiles.push(file);
    usedChars += patchLength;
  }

  if (includedFiles.length === 0) {
    limitations.push('No analyzable text diffs were available in this pull request.');
  }

  return {
    repositoryName: repository.fullName,
    pullRequestNumber: pullRequest.number,
    pullRequestTitle: pullRequest.title,
    pullRequestDescription: (pullRequest.description || '').slice(0, 4000),
    sourceBranch: pullRequest.sourceBranch,
    targetBranch: pullRequest.targetBranch,
    files: includedFiles,
    skippedFiles,
    limitations,
    totalDiffChars: usedChars,
  };
};

export const formatDiffContextBlock = (context) => {
  const fileSections = context.files.map((file) => {
    const header = `FILE: ${file.filename} (${file.status}, +${file.additions}/-${file.deletions})`;
    return `${header}\n${file.patch}`;
  });

  return [
    `Repository: ${context.repositoryName}`,
    `PR #${context.pullRequestNumber}: ${context.pullRequestTitle}`,
    `Branches: ${context.sourceBranch} -> ${context.targetBranch}`,
    `Description:\n${context.pullRequestDescription || '(none)'}`,
    '',
    'Changed Files & Diffs:',
    fileSections.join('\n\n---\n\n'),
  ].join('\n');
};
