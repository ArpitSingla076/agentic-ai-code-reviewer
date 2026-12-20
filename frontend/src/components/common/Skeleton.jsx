export function Skeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-zinc-800/70 ${className}`}
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-7 w-7 rounded-lg" />
      </div>
      <Skeleton className="mt-4 h-7 w-16" />
      <Skeleton className="mt-2 h-3 w-32" />
    </div>
  );
}

export function TableRowSkeleton({ columns = 4 }) {
  return (
    <div className="grid grid-cols-4 gap-4 border-b border-zinc-800/70 px-5 py-3.5">
      {Array.from({ length: columns }).map((_, index) => (
        <Skeleton key={index} className="h-4 w-full max-w-[160px]" />
      ))}
    </div>
  );
}
