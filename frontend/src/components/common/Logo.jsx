import { Link } from 'react-router-dom';

export function Logo({ to = '/', compact = false }) {
  const content = (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 3v12" />
          <circle cx="18" cy="6" r="3" />
          <circle cx="6" cy="18" r="3" />
          <path d="M18 9a9 9 0 0 1-9 9" />
          <path d="m14 14 2 2 4-4" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-sm font-semibold tracking-tight text-white">
            Agentic Reviewer
          </span>
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mt-0.5">
            PR Analysis
          </span>
        </span>
      )}
    </span>
  );

  if (!to) return content;

  return (
    <Link
      to={to}
      className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 rounded-lg"
    >
      {content}
    </Link>
  );
}
