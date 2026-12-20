import { SEVERITY_META, REVIEW_STATUS_META } from '../../utils/constants.js';

export function Badge({ children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-zinc-700/80 bg-zinc-800/70 px-2.5 py-0.5 text-xs font-medium text-zinc-300 ${className}`}
    >
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const key = String(severity || '').toLowerCase();
  const meta = SEVERITY_META[key] || {
    label: severity || 'Unknown',
    className: 'border-zinc-700 bg-zinc-800 text-zinc-300',
    dotClassName: 'bg-zinc-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClassName}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function StatusBadge({ status }) {
  const style =
    REVIEW_STATUS_META[status] || 'border-zinc-700 bg-zinc-800 text-zinc-300';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      {status || 'Unknown'}
    </span>
  );
}
