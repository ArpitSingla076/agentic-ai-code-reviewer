export function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-xl border border-zinc-800/90 bg-zinc-900/50 ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800/80 px-5 py-4 ${className}`}
    >
      <div>
        <h2 className="text-sm font-semibold text-zinc-100">{title}</h2>
        {description && (
          <p className="mt-0.5 text-xs text-zinc-400">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ children, className = '' }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}
