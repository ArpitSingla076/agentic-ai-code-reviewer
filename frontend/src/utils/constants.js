export const REVIEW_PIPELINE_STAGES = [
  {
    step: '01',
    title: 'Pull Request Understanding',
    description:
      'Summarizes PR intent, affected modules, scope of change, and cross-file dependencies before running issue checks.',
    output: 'Structured PR context summary',
  },
  {
    step: '02',
    title: 'Bug & Logic Detection',
    description:
      'Inspects diffs for incorrect conditionals, null/undefined handling, boundary errors, loops, and state hazards.',
    output: 'Typed bug findings',
  },
  {
    step: '03',
    title: 'Security Analysis',
    description:
      'Scans for potential injection patterns, XSS, insecure auth/authz, hardcoded secrets, and unsafe input handling.',
    output: 'Evidence-backed security warnings',
  },
  {
    step: '04',
    title: 'Code Quality & Maintainability',
    description:
      'Evaluates readability, error handling, duplication, and separation of concerns without elevating style nitpicks.',
    output: 'Actionable quality suggestions',
  },
  {
    step: '05',
    title: 'Test Coverage Analysis',
    description:
      'Flags missing tests for changed behavior, edge cases, error paths, and likely regressions without claiming execution.',
    output: 'Recommended test scenarios',
  },
  {
    step: '06',
    title: 'Validation & Deduplication',
    description:
      'Validates JSON via Zod, removes duplicates, checks reported lines against diff hunks, and records limitations.',
    output: 'Verified finding set',
  },
  {
    step: '07',
    title: 'Final Review Report',
    description:
      'Assembles severity/category breakdowns, top issues, suggested fixes, status verdict, and unanalyzed file notes.',
    output: 'Persisted MongoDB report',
  },
];

export const ANALYSIS_CATEGORIES = [
  {
    title: 'Bugs & Logic Errors',
    description: 'Off-by-one loops, null dereferences, inverted conditions, and edge-case failures.',
  },
  {
    title: 'Security Weaknesses',
    description: 'Injection risks, XSS, broken access checks, secret exposure, and unsafe APIs.',
  },
  {
    title: 'Code Quality',
    description: 'Readability, maintainability, duplicated logic, and separation of concerns.',
  },
  {
    title: 'Error Handling',
    description: 'Unhandled rejections, swallowed exceptions, and missing boundary validation.',
  },
  {
    title: 'Missing Test Cases',
    description: 'Untested behavior changes, error branches, and regression-prone paths.',
  },
  {
    title: 'Performance Risks',
    description: 'Unnecessary re-renders, N+1 queries, and avoidable heavy loops where identifiable.',
  },
];

export const SEVERITY_META = {
  critical: {
    label: 'Critical',
    className: 'border-red-500/30 bg-red-500/10 text-red-300',
    dotClassName: 'bg-red-400',
  },
  high: {
    label: 'High',
    className: 'border-orange-500/30 bg-orange-500/10 text-orange-300',
    dotClassName: 'bg-orange-400',
  },
  medium: {
    label: 'Medium',
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    dotClassName: 'bg-amber-400',
  },
  low: {
    label: 'Low',
    className: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    dotClassName: 'bg-sky-400',
  },
};

export const REVIEW_STATUS_META = {
  'Issues Found': 'border-red-500/30 bg-red-500/10 text-red-300',
  'Needs Attention': 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  'Looks Good': 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  Pending: 'border-zinc-700 bg-zinc-800/80 text-zinc-300',
  Running: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  Failed: 'border-red-500/30 bg-red-500/10 text-red-300',
};

export const INTEGRATION_LABELS = [
  { key: 'mongodb', label: 'MongoDB Atlas', phase: 'Phase 3' },
  { key: 'jwt', label: 'JWT Auth Secret', phase: 'Phase 3' },
  { key: 'githubOAuth', label: 'GitHub OAuth App', phase: 'Phase 4' },
  { key: 'gemini', label: 'Google Gemini API', phase: 'Phase 5' },
];
