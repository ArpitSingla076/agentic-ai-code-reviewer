import { CheckCircle2, Circle, Loader2, XCircle } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../common/Card.jsx';

const STAGE_LABELS = {
  fetch_pr: { title: 'Fetching pull request', step: '1' },
  understanding: { title: 'Understanding changes & static checks', step: '2' },
  bugs: { title: 'Detecting bugs & logic errors', step: '3' },
  security: { title: 'Checking security weaknesses', step: '4' },
  quality: { title: 'Reviewing code quality & performance', step: '5' },
  tests: { title: 'Checking test coverage', step: '6' },
  validation: { title: 'Validating & deduplicating findings', step: '7' },
  report: { title: 'Generating final report', step: '8' },
  basic_ai_review: { title: 'Running single-pass baseline review', step: '2' },
};

const renderIcon = (status) => {
  if (status === 'completed') {
    return <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />;
  }
  if (status === 'running') {
    return <Loader2 className="h-4 w-4 text-sky-400 animate-spin shrink-0" aria-hidden="true" />;
  }
  if (status === 'failed') {
    return <XCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />;
  }
  return <Circle className="h-4 w-4 text-zinc-600 shrink-0" aria-hidden="true" />;
};

export function ReviewProgressTracker({ steps = [], reviewMode = 'multi_stage' }) {
  const completedCount = steps.filter((s) => s.status === 'completed').length;
  const percent = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  return (
    <Card>
      <CardHeader
        title="Live Review Pipeline Progress"
        description={
          reviewMode === 'baseline'
            ? 'Single-pass baseline review — synced with backend status.'
            : 'Real stage-by-stage status polled from the backend multi-stage engine.'
        }
        action={
          <span className="font-mono text-xs font-medium text-emerald-400">
            {completedCount}/{steps.length} &middot; {percent}%
          </span>
        }
      />
      <CardBody className="space-y-4">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>

        <ol className="space-y-2.5">
          {steps.map((step, index) => {
            const meta = STAGE_LABELS[step.stage] || {
              title: step.stage,
              step: String(index + 1),
            };
            return (
              <li
                key={step.stage}
                className={`flex items-start gap-3 rounded-lg border px-3.5 py-2.5 text-xs transition-colors ${
                  step.status === 'running'
                    ? 'border-sky-500/30 bg-sky-500/5'
                    : step.status === 'completed'
                      ? 'border-zinc-800/80 bg-zinc-950/60'
                      : step.status === 'failed'
                        ? 'border-red-500/30 bg-red-500/5'
                        : 'border-zinc-800/40 bg-zinc-950/30 opacity-70'
                }`}
              >
                <span className="mt-0.5">{renderIcon(step.status)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-100">
                      {meta.step}. {meta.title}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      {step.status}
                    </span>
                  </div>
                  {step.message && (
                    <p className="mt-0.5 text-[11px] text-zinc-400">{step.message}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </CardBody>
    </Card>
  );
}
