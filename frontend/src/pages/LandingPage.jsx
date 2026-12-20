import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bug,
  CheckCircle2,
  FlaskConical,
  Gauge,
  GitPullRequest,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Workflow,
  Wrench,
} from 'lucide-react';
import { Logo } from '../components/common/Logo.jsx';
import { Badge, SeverityBadge } from '../components/common/Badge.jsx';
import {
  ANALYSIS_CATEGORIES,
  REVIEW_PIPELINE_STAGES,
} from '../utils/constants.js';

const CATEGORY_ICONS = [Bug, ShieldAlert, Wrench, ShieldCheck, FlaskConical, Gauge];

const WORKFLOW_STEPS = [
  {
    step: '1',
    title: 'Connect GitHub (Read-Only)',
    description:
      'Authenticate via OAuth with minimum read-only scope. Tokens remain encrypted on the backend and are never exposed to the browser.',
  },
  {
    step: '2',
    title: 'Select Repository & Pull Request',
    description:
      'Browse accessible repositories, inspect open pull requests, and trigger analysis on the changed diff—not your entire codebase.',
  },
  {
    step: '3',
    title: 'Run Deterministic + Multi-Stage AI Pipeline',
    description:
      'ESLint and custom rule checks run alongside structured Gemini analysis stages validated with Zod schemas and deduplication.',
  },
  {
    step: '4',
    title: 'Inspect Verified, Honest Reports',
    description:
      'Review severity-ranked findings with file paths, line ranges, confidence scores, suggested fixes, and explicit analysis limitations.',
  },
];

const TECHNICAL_HIGHLIGHTS = [
  {
    icon: Workflow,
    title: 'Structured 7-Stage Pipeline',
    description:
      'Separates PR understanding, bug detection, security, quality, tests, validation, and report generation instead of one giant prompt.',
  },
  {
    icon: Terminal,
    title: 'Deterministic Checks + AI Reasoning',
    description:
      'Pairs ESLint and custom JavaScript checks with Gemini contextual analysis so findings do not rely blindly on an LLM alone.',
  },
  {
    icon: Lock,
    title: 'Prompt Injection Isolation',
    description:
      'Treats PR diffs, commit messages, and comments as untrusted input. Never executes repository code or leaks internal prompts.',
  },
  {
    icon: FlaskConical,
    title: 'Measured Evaluation Harness',
    description:
      'Benchmarks single-pass baseline vs. multi-stage review on public bug-fix commits using Precision, Recall, and F1 score.',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0c] text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0a0a0c]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo to="/" />

          <nav aria-label="Primary" className="hidden items-center gap-6 text-sm text-zinc-400 md:flex">
            <a href="#features" className="transition-colors hover:text-white">
              Features
            </a>
            <a href="#workflow" className="transition-colors hover:text-white">
              How it works
            </a>
            <a href="#pipeline" className="transition-colors hover:text-white">
              AI Pipeline
            </a>
            <a href="#engineering" className="transition-colors hover:text-white">
              Engineering
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white"
            >
              Sign in
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-emerald-400"
            >
              Open Dashboard
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="border-b border-zinc-800/70">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
            <div className="max-w-3xl">
              <Badge className="mb-5 border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
                <GitPullRequest className="h-3.5 w-3.5" aria-hidden="true" />
                AI-Powered GitHub Pull Request Analysis
              </Badge>

              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
                Structured, self-validating code reviews for GitHub pull requests.
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
                Agentic AI Code Reviewer combines deterministic static checks with a
                7-stage Gemini review pipeline, Zod schema validation, deduplication,
                and explicit limitation reporting—built for real engineering workflows,
                not generic chat prompts.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/dashboard"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-500 px-5 text-sm font-medium text-zinc-950 transition-colors hover:bg-emerald-400"
                >
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#pipeline"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-zinc-700/90 bg-zinc-900 px-5 text-sm font-medium text-zinc-100 transition-colors hover:bg-zinc-800"
                >
                  Explore 7-Stage Pipeline
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  Read-only GitHub OAuth
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  Zod-validated JSON outputs
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  Reports unanalyzed scope honestly
                </span>
              </div>
            </div>

            {/* Conceptual report schema preview (clearly labeled as schema illustration) */}
            <div className="mt-14 rounded-xl border border-zinc-800 bg-[#0d0d10] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 font-mono text-zinc-400">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>finding.schema.json &middot; Structured Output Contract</span>
                </div>
                <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-400">
                  Schema Illustration (No fabricated metrics)
                </span>
              </div>
              <div className="grid gap-6 p-5 lg:grid-cols-12">
                <div className="lg:col-span-7 overflow-x-auto">
                  <pre className="font-mono text-xs leading-6 text-zinc-300">
{`{
  "category": "security | bug | quality | error_handling | testing | performance",
  "severity": "critical | high | medium | low",
  "title": "Concise issue summary",
  "filePath": "src/path/to/changed-file.js",
  "lineNumber": 42,
  "endLineNumber": 48,
  "evidence": "Diff snippet supporting this potential finding",
  "impact": "Why this matters if present in production",
  "suggestedFix": "Concrete remediation steps",
  "confidence": 0.0,
  "validationStatus": "verified_in_diff | uncertain"
}`}
                  </pre>
                </div>
                <div className="lg:col-span-5 flex flex-col justify-between gap-4 border-t border-zinc-800/80 pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                      Severity Taxonomy
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <SeverityBadge severity="critical" />
                      <SeverityBadge severity="high" />
                      <SeverityBadge severity="medium" />
                      <SeverityBadge severity="low" />
                    </div>
                  </div>
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5 text-xs leading-relaxed text-zinc-400">
                    <span className="font-medium text-zinc-200">
                      Epistemic honesty rule:
                    </span>{' '}
                    AI findings are surfaced as potential issues—never asserted as
                    confirmed vulnerabilities—and every report records skipped files
                    and analysis limitations.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Overview */}
        <section id="features" className="border-b border-zinc-800/70 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                Coverage
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Six focused review dimensions
              </h2>
              <p className="mt-2 text-sm text-zinc-400">
                Each pull request diff is analyzed across distinct engineering categories
                with structured evidence and remediation guidance.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ANALYSIS_CATEGORIES.map((category, index) => {
                const Icon = CATEGORY_ICONS[index];
                return (
                  <div
                    key={category.title}
                    className="rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-5 transition-colors hover:border-zinc-700"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-sm font-semibold text-white">
                      {category.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                      {category.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="workflow" className="border-b border-zinc-800/70 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                Developer Flow
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                How it works
              </h2>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-zinc-800/90 bg-[#0d0d10] p-5"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-emerald-500/30 bg-emerald-500/10 font-mono text-xs font-semibold text-emerald-300">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-sm font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7-Stage Pipeline */}
        <section id="pipeline" className="border-b border-zinc-800/70 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                AI Architecture
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Multi-stage review pipeline
              </h2>
              <p className="mt-2 text-sm text-zinc-400">
                Every stage produces typed JSON validated with Zod before passing context
                forward, reducing hallucinations, duplicates, and malformed reports.
              </p>
            </div>

            <div className="mt-10 divide-y divide-zinc-800/80 rounded-xl border border-zinc-800/90 bg-[#0d0d10]">
              {REVIEW_PIPELINE_STAGES.map((stage) => (
                <div
                  key={stage.step}
                  className="grid gap-3 p-5 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-4 flex items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-emerald-400">
                      STAGE {stage.step}
                    </span>
                    <h3 className="text-sm font-semibold text-white">{stage.title}</h3>
                  </div>
                  <p className="sm:col-span-5 text-xs leading-relaxed text-zinc-400">
                    {stage.description}
                  </p>
                  <div className="sm:col-span-3 sm:text-right">
                    <span className="inline-block rounded-md border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 font-mono text-[11px] text-zinc-300">
                      {stage.output}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Engineering Highlights */}
        <section id="engineering" className="py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                Engineering Standards
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Built as a real developer tool
              </h2>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {TECHNICAL_HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="flex gap-4 rounded-xl border border-zinc-800/90 bg-zinc-900/40 p-5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-emerald-400">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                      {description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-12 flex flex-col items-start justify-between gap-5 rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Ready to inspect the dashboard workspace?
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  Phase 2 provides the complete responsive UI shell. Auth, GitHub OAuth,
                  and live Gemini reviews connect in Phases 3–6.
                </p>
              </div>
              <Link
                to="/dashboard"
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-emerald-500 px-4 text-sm font-medium text-zinc-950 transition-colors hover:bg-emerald-400"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-800/80 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-zinc-500 sm:flex-row sm:items-center sm:px-6">
          <p>Agentic AI Code Reviewer &middot; Portfolio Engineering Project</p>
          <p className="font-mono">
            React &middot; Vite &middot; Tailwind &middot; Express &middot; MongoDB &middot; Gemini
          </p>
        </div>
      </footer>
    </div>
  );
}
