import { Linter } from 'eslint';
import { parseUnifiedDiff } from './diffParser.js';

const JS_FILE_PATTERN = /\.(js|jsx|mjs|cjs)$/i;

const CUSTOM_RULES = [
  {
    id: 'hardcoded-secret-aws',
    pattern: /\bAKIA[0-9A-Z]{16}\b/,
    category: 'security',
    severity: 'critical',
    title: 'Potential hardcoded AWS access key',
    description:
      'An added line matches the format of an AWS access key ID. Storing credentials in source code risks unauthorized access if the repository is exposed.',
    impact: 'Exposed cloud credentials can lead to unauthorized account access and unexpected billing.',
    suggestedFix:
      'Remove the key from source code, rotate it immediately in IAM, and load credentials from environment variables or a secret manager.',
    confidence: 0.92,
  },
  {
    id: 'hardcoded-secret-github',
    pattern: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{30,}\b/,
    category: 'security',
    severity: 'critical',
    title: 'Potential hardcoded GitHub token',
    description:
      'An added line matches the format of a GitHub personal/OAuth access token.',
    impact: 'Anyone with repository access may abuse the token within its granted scopes.',
    suggestedFix:
      'Revoke and regenerate the token in GitHub settings, and store it strictly in environment variables.',
    confidence: 0.94,
  },
  {
    id: 'hardcoded-secret-google',
    pattern: /\bAIza[0-9A-Za-z\-_]{30,}\b/,
    category: 'security',
    severity: 'critical',
    title: 'Potential hardcoded Google API key',
    description:
      'An added line matches the format of a Google Cloud / AI Studio API key.',
    impact: 'Leaked API keys can exhaust quotas or incur unauthorized usage.',
    suggestedFix:
      'Rotate the key in Google Cloud / AI Studio, move it into a server-side .env file, and add key restrictions.',
    confidence: 0.9,
  },
  {
    id: 'hardcoded-private-key',
    pattern: /-----BEGIN (RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/,
    category: 'security',
    severity: 'critical',
    title: 'Potential hardcoded private key',
    description: 'A private key header appears directly in an added line.',
    impact: 'Committing private keys compromises authentication and encryption guarantees.',
    suggestedFix:
      'Remove the private key from Git history, rotate the key pair, and load keys from secure runtime configuration.',
    confidence: 0.95,
  },
  {
    id: 'dangerous-eval',
    pattern: /\b(eval|new\s+Function)\s*\(/,
    category: 'security',
    severity: 'high',
    title: 'Dynamic code execution detected (eval / new Function)',
    description:
      'Use of eval() or new Function() executes strings as JavaScript code at runtime.',
    impact: 'If untrusted input reaches this call, it can enable arbitrary code execution.',
    suggestedFix:
      'Replace dynamic evaluation with safe data parsing (e.g., JSON.parse) or explicit lookup maps.',
    confidence: 0.85,
  },
  {
    id: 'dangerous-innerhtml',
    pattern: /(dangerouslySetInnerHTML|\.innerHTML\s*=)/,
    category: 'security',
    severity: 'high',
    title: 'Potential unsafe HTML injection sink',
    description:
      'Directly writing raw HTML into the DOM or using dangerouslySetInnerHTML can introduce XSS if input is not sanitized.',
    impact: 'Untrusted content could execute malicious scripts in users’ browsers.',
    suggestedFix:
      'Prefer safe text rendering (React JSX / textContent) or sanitize strictly with a vetted sanitizer such as DOMPurify.',
    confidence: 0.78,
  },
  {
    id: 'child-process-exec',
    pattern: /\bexec\s*\(\s*`[^`]*\$\{/,
    category: 'security',
    severity: 'high',
    title: 'Potential command injection via template literal in exec()',
    description:
      'Interpolating variables directly into a shell command string passed to exec() may allow command injection.',
    impact: 'Controlled input could execute unintended shell commands on the host.',
    suggestedFix:
      'Use execFile() or spawn() with an explicit argument array instead of building shell command strings.',
    confidence: 0.82,
  },
  {
    id: 'empty-catch',
    pattern: /catch\s*(?:\([^)]*\))?\s*\{\s*\}/,
    category: 'error_handling',
    severity: 'medium',
    title: 'Empty catch block may swallow errors silently',
    description:
      'An empty catch block suppresses exceptions without logging, recovering, or rethrowing.',
    impact: 'Failures become difficult to diagnose and may leave application state inconsistent.',
    suggestedFix:
      'Log the error with context, return an explicit fallback, or rethrow if the caller should handle it.',
    confidence: 0.8,
  },
  {
    id: 'leftover-debugger',
    pattern: /^\s*debugger\s*;?\s*$/,
    category: 'quality',
    severity: 'low',
    title: 'Leftover debugger statement',
    description: 'A debugger statement was added to production/source code.',
    impact: 'Execution will pause unexpectedly when browser or Node dev tools are attached.',
    suggestedFix: 'Remove the debugger statement before merging.',
    confidence: 0.95,
  },
];

const ESLINT_RULE_SEVERITY = {
  'no-eval': 'high',
  'no-implied-eval': 'high',
  'no-unreachable': 'medium',
  'no-constant-condition': 'medium',
  eqeqeq: 'medium',
  'no-debugger': 'low',
  'no-empty': 'medium',
  'no-dupe-keys': 'high',
  'no-duplicate-case': 'high',
  'no-unsafe-negation': 'high',
};

const runCustomRulesOnFile = (file, parsedDiff) => {
  const findings = [];

  for (const { lineNumber, content } of parsedDiff.addedLines) {
    for (const rule of CUSTOM_RULES) {
      if (!rule.pattern.test(content)) continue;

      // Avoid echoing actual secret material back in evidence!
      const isSecretRule = rule.id.startsWith('hardcoded-');
      const evidence = isSecretRule
        ? '[Redacted matching line to prevent secret exposure]'
        : content.trim().slice(0, 200);

      findings.push({
        category: rule.category,
        severity: rule.severity,
        title: rule.title,
        description: rule.description,
        filePath: file.filename,
        lineNumber,
        endLineNumber: null,
        evidence,
        impact: rule.impact,
        suggestedFix: rule.suggestedFix,
        exampleCode: '',
        confidence: rule.confidence,
        source: 'custom_rule',
        validationStatus: 'verified_in_diff',
      });
    }
  }

  return findings;
};

const runEslintOnAddedSnippet = (file, parsedDiff) => {
  if (!JS_FILE_PATTERN.test(file.filename) || parsedDiff.addedLines.length === 0) {
    return { findings: [], note: null };
  }

  const linter = new Linter({ configType: 'flat' });
  const snippetLines = parsedDiff.addedLines.map((item) => item.content);
  const snippet = snippetLines.join('\n');

  let messages = [];
  try {
    messages = linter.verify(
      snippet,
      [
        {
          languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            parserOptions: {
              ecmaFeatures: { jsx: file.filename.toLowerCase().endsWith('.jsx') },
            },
          },
          rules: {
            'no-eval': 'error',
            'no-implied-eval': 'error',
            'no-unreachable': 'error',
            'no-constant-condition': 'warn',
            eqeqeq: 'warn',
            'no-debugger': 'error',
            'no-empty': 'warn',
            'no-dupe-keys': 'error',
            'no-duplicate-case': 'error',
            'no-unsafe-negation': 'error',
          },
        },
      ],
      file.filename
    );
  } catch {
    return {
      findings: [],
      note: `ESLint could not parse partial diff hunk for ${file.filename}.`,
    };
  }

  const findings = [];
  for (const msg of messages) {
    // Partial diff snippets often produce expected fatal parse errors when hunks cut mid-block.
    if (msg.fatal || !msg.ruleId) continue;

    const sourceLineMeta = parsedDiff.addedLines[(msg.line || 1) - 1];
    if (!sourceLineMeta) continue;

    findings.push({
      category:
        msg.ruleId === 'no-eval' || msg.ruleId === 'no-implied-eval'
          ? 'security'
          : msg.ruleId === 'no-empty'
            ? 'error_handling'
            : msg.ruleId === 'no-dupe-keys' ||
                msg.ruleId === 'no-duplicate-case' ||
                msg.ruleId === 'no-unsafe-negation' ||
                msg.ruleId === 'no-unreachable'
              ? 'bug'
              : 'quality',
      severity: ESLINT_RULE_SEVERITY[msg.ruleId] || 'low',
      title: `ESLint (${msg.ruleId}): ${msg.message}`,
      description: `Deterministic ESLint check flagged rule "${msg.ruleId}" on an added line: ${msg.message}`,
      filePath: file.filename,
      lineNumber: sourceLineMeta.lineNumber,
      endLineNumber: null,
      evidence: sourceLineMeta.content.trim().slice(0, 200),
      impact: 'Deterministic static rules highlight patterns that commonly introduce bugs, security risks, or maintainability issues.',
      suggestedFix: `Update line ${sourceLineMeta.lineNumber} in ${file.filename} to satisfy ESLint rule "${msg.ruleId}".`,
      exampleCode: '',
      confidence: 0.9,
      source: 'eslint',
      validationStatus: 'verified_in_diff',
    });
  }

  return { findings, note: null };
};

export const runStaticAnalysis = (files = []) => {
  const findings = [];
  const limitations = [];
  let eslintFilesChecked = 0;

  for (const file of files) {
    if (!file.hasPatch || !file.patch) continue;
    const parsedDiff = parseUnifiedDiff(file.patch);

    findings.push(...runCustomRulesOnFile(file, parsedDiff));

    if (JS_FILE_PATTERN.test(file.filename)) {
      eslintFilesChecked += 1;
      const { findings: eslintFindings, note } = runEslintOnAddedSnippet(file, parsedDiff);
      findings.push(...eslintFindings);
      if (note) limitations.push(note);
    }
  }

  if (eslintFilesChecked === 0) {
    limitations.push(
      'No JavaScript/JSX files were present in this PR; ESLint checks only ran custom diff pattern rules.'
    );
  } else {
    limitations.push(
      'ESLint ran against extracted added diff lines rather than full AST repository context.'
    );
  }

  return {
    findings,
    limitations,
    eslintFilesChecked,
  };
};
